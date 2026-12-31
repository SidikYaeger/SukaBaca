package com.sukabaca.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sukabaca.exception.ApiException;
import com.sukabaca.exception.ContextLengthExceededException;
import com.sukabaca.security.EnvLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Component
public class AiProviderClient {

    private static final Logger LOG = LoggerFactory.getLogger(AiProviderClient.class);
    private static final String DEFAULT_VERTEX_PROJECT_ID = "gen-lang-client-0112433354";
    private static final String DEFAULT_VERTEX_LOCATION = "global";
    private static final String VERTEX_BASE_URL = "https://aiplatform.googleapis.com/v1/";
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(240);

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(30))
            .build();

    @FunctionalInterface
    private interface StreamExecutor {
        String execute() throws Exception;
    }

    public String callAiApi(String userPrompt,
                            AiSummarizationService.ModelSelection selection,
                            SummarizeJob job,
                            String stageLabel) {
        return callVertexGemini(userPrompt, selection, job, stageLabel);
    }

    private String callVertexGemini(String userPrompt,
                                    AiSummarizationService.ModelSelection selection,
                                    SummarizeJob job,
                                    String stageLabel) {
        String apiKey = requireEnvKey("VERTEX_API_KEY",
                "VERTEX_API_KEY belum diatur. Tambahkan VERTEX_API_KEY di file .env lalu restart backend.");
        String projectId = optionalEnv("VERTEX_PROJECT_ID", DEFAULT_VERTEX_PROJECT_ID);
        String location = optionalEnv("VERTEX_LOCATION", DEFAULT_VERTEX_LOCATION);
        String payload = buildVertexGeminiPayload(userPrompt, selection);
        String url = VERTEX_BASE_URL
                + "projects/" + projectId
                + "/locations/" + location
                + "/publishers/google/models/" + selection.modelId()
                + ":streamGenerateContent?alt=sse";
        return executeWithRetry(
                () -> executeStream(url, "x-goog-api-key", apiKey, payload, selection, job, stageLabel),
                selection, job, stageLabel, "Gagal menghubungi layanan SukaBaca AI (Vertex AI)"
        );
    }

    private String executeWithRetry(StreamExecutor call,
                                    AiSummarizationService.ModelSelection selection,
                                    SummarizeJob job,
                                    String stageLabel,
                                    String fallbackError) {
        ApiException lastTransient = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                return call.execute();
            } catch (ContextLengthExceededException e) {
                throw e;
            } catch (ApiException e) {
                if (attempt >= 2 || !isRetryable(e)) {
                    throw e;
                }
                lastTransient = e;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Proses ringkasan AI terhenti");
            } catch (Exception e) {
                ApiException wrapped = new ApiException(HttpStatus.BAD_GATEWAY, fallbackError);
                if (attempt >= 2) {
                    throw wrapped;
                }
                lastTransient = wrapped;
            }
            sleepBeforeRetry(selection, job, stageLabel);
        }
        throw lastTransient != null ? lastTransient : new ApiException(HttpStatus.BAD_GATEWAY, fallbackError);
    }

    private String executeStream(String url,
                                 String authHeaderName,
                                 String authHeaderValue,
                                 String payloadJson,
                                 AiSummarizationService.ModelSelection selection,
                                 SummarizeJob job,
                                 String stageLabel) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(REQUEST_TIMEOUT)
                .header(authHeaderName, authHeaderValue)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payloadJson))
                .build();

        HttpResponse<Stream<String>> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofLines());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            handleErrorStatus(resp);
        }
        return consumeSseStream(resp.body(), selection, job, stageLabel);
    }

    private String consumeSseStream(Stream<String> lineStream,
                                    AiSummarizationService.ModelSelection selection,
                                    SummarizeJob job,
                                    String stageLabel) throws Exception {
        StringBuilder contentBuilder = new StringBuilder();
        int[] reasoningCounter = new int[1];
        try (Stream<String> lines = lineStream) {
            for (String rawLine : (Iterable<String>) lines::iterator) {
                String payload = extractSsePayload(rawLine);
                if (payload == null) {
                    continue;
                }
                JsonNode chunk = mapper.readTree(payload);
                appendGeminiChunk(chunk, contentBuilder, reasoningCounter, selection, job, stageLabel);
            }
        }
        String content = contentBuilder.toString().trim();
        if (content.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Respon AI kosong");
        }
        return content;
    }

    private void appendGeminiChunk(JsonNode chunk, StringBuilder contentBuilder, int[] reasoningCounter,
                                   AiSummarizationService.ModelSelection selection, SummarizeJob job, String stageLabel) {
        JsonNode candidates = chunk.path("candidates");
        if (!candidates.isArray() || candidates.isEmpty()) {
            return;
        }
        JsonNode parts = candidates.get(0).path("content").path("parts");
        if (!parts.isArray()) {
            return;
        }
        for (JsonNode part : parts) {
            String text = part.path("text").asText("");
            if (text.isEmpty()) {
                continue;
            }
            if (part.path("thought").asBoolean(false)) {
                reportReasoning(reasoningCounter, selection, job, stageLabel);
            } else {
                appendContent(contentBuilder, text, job, stageLabel);
            }
        }
    }

    private void handleErrorStatus(HttpResponse<Stream<String>> resp) {
        String errBody;
        try (Stream<String> lines = resp.body()) {
            errBody = lines.collect(Collectors.joining("\n"));
        }
        int status = resp.statusCode();
        LOG.warn("AI provider Vertex AI returned HTTP {}", status);
        if (status == 400 || status == 413 || status == 422) {
            if (isContextLengthError(errBody)) {
                throw new ContextLengthExceededException("Context length exceeded");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Permintaan ringkasan AI tidak dapat diproses saat ini");
        }
        if (status == 401 || status == 403) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Akses layanan SukaBaca AI (Vertex AI) ditolak. Periksa VERTEX_API_KEY dan izin IAM aiplatform.user.");
        }
        if (status == 402) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Kredit GCP untuk layanan SukaBaca AI (Vertex AI) telah habis. Periksa billing proyek Google Cloud.");
        }
        if (status == 404 || status == 410) {
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Model ringkasan Vertex AI tidak ditemukan atau tidak tersedia pada proyek ini.");
        }
        throw new ApiException(HttpStatus.BAD_GATEWAY, "Layanan SukaBaca AI sedang sibuk, silakan coba beberapa saat lagi");
    }

    private String buildVertexGeminiPayload(String userPrompt, AiSummarizationService.ModelSelection selection) {
        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", 0.25);
        generationConfig.put("topP", 0.95);
        generationConfig.put("maxOutputTokens", selection.isPro() ? 8192 : 4096);
        if (selection.isPro()) {
            generationConfig.put("thinkingConfig", Map.of("thinkingLevel", "LOW"));
        } else {
            generationConfig.put("thinkingConfig", Map.of("thinkingBudget", 128));
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", AiChunkFormatter.SYSTEM_PROMPT))));
        body.put("contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))));
        body.put("generationConfig", generationConfig);
        return toJson(body);
    }

    private String toJson(Map<String, Object> body) {
        try {
            return mapper.writeValueAsString(body);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Gagal menyusun permintaan AI");
        }
    }

    private static String extractSsePayload(String rawLine) {
        String line = rawLine.trim();
        if (!line.startsWith("data:")) {
            return null;
        }
        String payload = line.substring(5).trim();
        return (payload.isEmpty() || "[DONE]".equals(payload)) ? null : payload;
    }

    private static void reportReasoning(int[] counter, AiSummarizationService.ModelSelection selection,
                                        SummarizeJob job, String stageLabel) {
        counter[0]++;
        if (counter[0] == 1 || counter[0] % 25 == 0) {
            job.updateMessage(selection.label() + " sedang menganalisis (" + stageLabel + ")...");
        }
    }

    private static void appendContent(StringBuilder builder, String token, SummarizeJob job, String stageLabel) {
        if (token.isEmpty()) {
            return;
        }
        builder.append(token);
        if (builder.length() % 80 < token.length()) {
            job.updateMessage("Menyusun ringkasan " + stageLabel + " (" + builder.length() + " karakter)...");
        }
    }

    private static boolean isContextLengthError(String errBody) {
        String lower = errBody.toLowerCase(Locale.ROOT);
        return lower.contains("context") || lower.contains("token")
                || lower.contains("length") || lower.contains("too long");
    }

    private static boolean isRetryable(ApiException e) {
        String msg = e.getMessage() != null ? e.getMessage() : "";
        return e.getStatus() == HttpStatus.BAD_GATEWAY
                && (msg.contains("sedang sibuk") || msg.contains("Gagal menghubungi") || msg.contains("Respon AI kosong"));
    }

    private static void sleepBeforeRetry(AiSummarizationService.ModelSelection selection,
                                         SummarizeJob job,
                                         String stageLabel) {
        job.updateMessage("Menghubungkan ulang ke " + selection.label() + " (" + stageLabel + ")...");
        try {
            Thread.sleep(1200);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Proses ringkasan AI terhenti");
        }
    }

    private static String optionalEnv(String keyName, String defaultValue) {
        String val = EnvLoader.get(keyName);
        return (val != null && !val.isBlank()) ? val : defaultValue;
    }

    private static String requireEnvKey(String keyName, String errorMessage) {
        String apiKey = EnvLoader.get(keyName);
        if (apiKey == null || apiKey.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, errorMessage);
        }
        return apiKey;
    }
}
