package com.sukabaca.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sukabaca.exception.ApiException;
import com.sukabaca.exception.ContextLengthExceededException;
import com.sukabaca.security.EnvLoader;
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

    private static final String NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
    private static final String GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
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
        if (selection.isPro()) {
            return callGemini(userPrompt, selection, job, stageLabel);
        }
        return callNvidia(userPrompt, selection, job, stageLabel);
    }

    private String callGemini(String userPrompt,
                              AiSummarizationService.ModelSelection selection,
                              SummarizeJob job,
                              String stageLabel) {
        String apiKey = requireEnvKey("GEMINI_API_KEY",
                "GEMINI_API_KEY belum diatur. Tambahkan GEMINI_API_KEY di file .env lalu restart backend.");
        String payload = buildGeminiPayload(userPrompt);
        String url = GEMINI_BASE_URL + selection.modelId() + ":streamGenerateContent?alt=sse";
        return executeWithRetry(
                () -> executeStream(url, "x-goog-api-key", apiKey, payload, true, selection, job, stageLabel),
                selection, job, stageLabel, "Gagal menghubungi layanan SukaBaca AI (Gemini)"
        );
    }

    private String callNvidia(String userPrompt,
                              AiSummarizationService.ModelSelection selection,
                              SummarizeJob job,
                              String stageLabel) {
        String apiKey = requireEnvKey("NVIDIA_API_KEY", "Layanan ringkasan AI sedang tidak tersedia");
        String payload = buildNvidiaPayload(userPrompt, selection);
        return executeWithRetry(
                () -> executeStream(NVIDIA_URL, "Authorization", "Bearer " + apiKey, payload, false, selection, job, stageLabel),
                selection, job, stageLabel, "Gagal menghubungi layanan SukaBaca AI"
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
                                 boolean geminiFormat,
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
            handleErrorStatus(resp, geminiFormat);
        }
        return consumeSseStream(resp.body(), geminiFormat, selection, job, stageLabel);
    }

    private String consumeSseStream(Stream<String> lineStream,
                                    boolean geminiFormat,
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
                if (geminiFormat) {
                    appendGeminiChunk(chunk, contentBuilder, reasoningCounter, selection, job, stageLabel);
                } else {
                    appendNvidiaChunk(chunk, contentBuilder, reasoningCounter, selection, job, stageLabel);
                }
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

    private void appendNvidiaChunk(JsonNode chunk, StringBuilder contentBuilder, int[] reasoningCounter,
                                   AiSummarizationService.ModelSelection selection, SummarizeJob job, String stageLabel) {
        JsonNode choices = chunk.path("choices");
        if (!choices.isArray() || choices.isEmpty()) {
            return;
        }
        JsonNode delta = choices.get(0).path("delta");
        if (delta.hasNonNull("reasoning_content") && !delta.get("reasoning_content").asText("").isEmpty()) {
            reportReasoning(reasoningCounter, selection, job, stageLabel);
        }
        if (delta.hasNonNull("content")) {
            appendContent(contentBuilder, delta.get("content").asText(""), job, stageLabel);
        }
    }

    private void handleErrorStatus(HttpResponse<Stream<String>> resp, boolean geminiFormat) {
        String errBody;
        try (Stream<String> lines = resp.body()) {
            errBody = lines.collect(Collectors.joining("\n"));
        }
        int status = resp.statusCode();
        if (status == 400 || status == 413 || status == 422) {
            if (isContextLengthError(errBody)) {
                throw new ContextLengthExceededException("Context length exceeded");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Permintaan ringkasan AI tidak dapat diproses saat ini");
        }
        if (status == 401 || status == 403) {
            String msg = geminiFormat
                    ? "Layanan ringkasan AI (Gemini) sedang tidak tersedia"
                    : "Layanan ringkasan AI sedang tidak tersedia";
            throw new ApiException(HttpStatus.BAD_GATEWAY, msg);
        }
        throw new ApiException(HttpStatus.BAD_GATEWAY, "Layanan SukaBaca AI sedang sibuk, silakan coba beberapa saat lagi");
    }

    private String buildGeminiPayload(String userPrompt) {
        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", 0.25);
        generationConfig.put("topP", 0.95);
        generationConfig.put("maxOutputTokens", 16384);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", AiChunkFormatter.SYSTEM_PROMPT))));
        body.put("contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))));
        body.put("generationConfig", generationConfig);
        return toJson(body);
    }

    private String buildNvidiaPayload(String userPrompt, AiSummarizationService.ModelSelection selection) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", selection.modelId());
        body.put("messages", List.of(
                Map.of("role", "system", "content", AiChunkFormatter.SYSTEM_PROMPT),
                Map.of("role", "user", "content", userPrompt)
        ));
        body.put("temperature", selection.isPro() ? 0.25 : 0.3);
        body.put("top_p", 0.95);
        body.put("max_tokens", selection.isPro() ? 16384 : 4096);
        body.put("stream", true);
        if (selection.isPro()) {
            body.put("chat_template_kwargs", Map.of("enable_thinking", true));
        } else {
            body.put("reasoning_effort", "low");
        }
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

    private static String requireEnvKey(String keyName, String errorMessage) {
        String apiKey = EnvLoader.get(keyName);
        if (apiKey == null || apiKey.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, errorMessage);
        }
        return apiKey;
    }
}
