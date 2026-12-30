package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.exception.ContextLengthExceededException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.Ringkasan;
import com.sukabaca.model.Subscription;
import com.sukabaca.model.User;
import com.sukabaca.repository.RingkasanRepository;
import com.sukabaca.repository.SubscriptionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class AiSummarizationService {

    public static final String BASIC_LABEL = "Basic SukaBaca AI";
    public static final String PRO_LABEL = "Pro SukaBaca AI";
    public static final String BASIC_MODEL_ID = "mistralai/mistral-large-4-1t-a52b";
    public static final String PRO_MODEL_ID = "gemini-3.8-flash";

    private static final long JOB_TTL_MS = 30L * 60 * 1000;
    private static final int MAX_TRACKED_JOBS = 500;
    private static final int CHUNK_WORKERS = 4;

    private final ExecutorService jobExecutor = Executors.newCachedThreadPool();
    private final ExecutorService chunkExecutor = Executors.newFixedThreadPool(CHUNK_WORKERS);
    private final ConcurrentHashMap<String, SummarizeJob> jobs = new ConcurrentHashMap<>();

    private final DocumentTextExtractor textExtractor;
    private final RingkasanRepository ringkasanRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final UserHistoryService userHistoryService;
    private final AiProviderClient providerClient;

    public AiSummarizationService(DocumentTextExtractor textExtractor,
                                  RingkasanRepository ringkasanRepository,
                                  SubscriptionRepository subscriptionRepository,
                                  UserHistoryService userHistoryService) {
        this(textExtractor, ringkasanRepository, subscriptionRepository, userHistoryService, new AiProviderClient());
    }

    @Autowired
    public AiSummarizationService(DocumentTextExtractor textExtractor,
                                  RingkasanRepository ringkasanRepository,
                                  SubscriptionRepository subscriptionRepository,
                                  UserHistoryService userHistoryService,
                                  AiProviderClient providerClient) {
        this.textExtractor = textExtractor;
        this.ringkasanRepository = ringkasanRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.userHistoryService = userHistoryService;
        this.providerClient = providerClient;
    }

    public ModelSelection resolveAndAuthorizeModel(String requestedModel, User user) {
        boolean wantsPro = isProModelRequested(requestedModel);
        Subscription sub = loadOrCreateSubscription(user);
        if (wantsPro && !sub.isProActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Model Pro SukaBaca AI hanya tersedia untuk pelanggan Pro aktif");
        }
        if (sub.getUsage() != null && sub.getUsage() == 0 && !sub.isProActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Kuota harian ringkasan AI Anda telah habis. Upgrade ke Pro untuk kuota tanpa batas.");
        }
        return sub.isProActive()
                ? new ModelSelection(PRO_LABEL, PRO_MODEL_ID, true, sub)
                : new ModelSelection(BASIC_LABEL, BASIC_MODEL_ID, false, sub);
    }

    public SummarizeJob startJob(Journal journal, User user, String requestedModel) {
        evictExpiredJobs();
        ModelSelection selection = resolveAndAuthorizeModel(requestedModel, user);
        String jobId = UUID.randomUUID().toString();
        SummarizeJob job = new SummarizeJob(jobId, journal.getId(), user.getId(), selection.label());
        jobs.put(jobId, job);
        jobExecutor.submit(() -> runJob(job, journal, user, selection));
        return job;
    }

    public SummarizeJob getJob(String jobId, Long requesterUserId) {
        evictExpiredJobs();
        SummarizeJob job = jobs.get(jobId);
        if (job == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Proses ringkasan tidak ditemukan");
        }
        if (!job.getUserId().equals(requesterUserId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Akses ke status ringkasan ditolak");
        }
        return job;
    }

    public Ringkasan summarizeSynchronously(Journal journal, User user, String requestedModel) {
        ModelSelection selection = resolveAndAuthorizeModel(requestedModel, user);
        SummarizeJob job = new SummarizeJob("sync", journal.getId(), user.getId(), selection.label());
        runJob(job, journal, user, selection);
        if ("FAILED".equals(job.getStatus())) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, job.getError());
        }
        return job.getRingkasan();
    }

    public static List<String> splitIntoChunks(String text, int maxChars) {
        return AiChunkFormatter.splitIntoChunks(text, maxChars);
    }

    private void runJob(SummarizeJob job, Journal journal, User user, ModelSelection selection) {
        try {
            job.updateProgress("EXTRACTING", 0, 1, "Mengekstrak teks dokumen jurnal...");
            String fullText = textExtractor.extractDocumentText(journal);
            if (fullText.length() < 20) {
                throw new IllegalArgumentException("Konten dokumen terlalu pendek untuk diringkas");
            }
            String finalSummary = generateSummary(journal.getTitle(), fullText, selection, job);
            Subscription sub = consumeQuota(user, selection);
            Ringkasan ringkasan = ringkasanRepository.save(new Ringkasan(journal, selection.label(), finalSummary));
            userHistoryService.recordLatest(user, journal, "SUMMARIZED");
            job.complete(ringkasan, sub.getUsage());
        } catch (Exception e) {
            String message = (e.getMessage() != null && !e.getMessage().isBlank())
                    ? e.getMessage()
                    : "Gagal memproses ringkasan AI";
            job.fail(message);
        }
    }

    private String generateSummary(String title, String fullText, ModelSelection selection, SummarizeJob job) {
        List<String> chunks = AiChunkFormatter.splitIntoChunks(fullText, AiChunkFormatter.MAX_CHUNK_CHARS);
        int totalParts = chunks.size();
        if (totalParts == 1) {
            job.updateProgress("SUMMARIZING", 1, 1, "Meringkas dokumen dengan " + selection.label() + "...");
            return summarizeChunkWithAutoSplit(chunks.get(0), title, 1, 1, selection, job);
        }
        List<String> partSummaries = summarizeChunksInParallel(chunks, title, selection, job);
        job.updateProgress("SYNTHESIZING", totalParts, totalParts,
                "Menyatukan " + totalParts + " bagian menjadi ringkasan terstruktur...");
        return synthesizeParts(title, partSummaries, selection, job);
    }

    private List<String> summarizeChunksInParallel(List<String> chunks, String title,
                                                   ModelSelection selection, SummarizeJob job) {
        int totalParts = chunks.size();
        AtomicInteger completed = new AtomicInteger(0);
        job.updateProgress("SUMMARIZING", 0, totalParts,
                "Memproses dokumen panjang secara paralel (" + totalParts + " bagian)...");

        List<CompletableFuture<String>> futures = new ArrayList<>(totalParts);
        for (int i = 0; i < totalParts; i++) {
            final int partNum = i + 1;
            final String chunkText = chunks.get(i);
            futures.add(CompletableFuture.supplyAsync(() -> {
                String partResult = summarizeChunkWithAutoSplit(chunkText, title, partNum, totalParts, selection, job);
                int done = completed.incrementAndGet();
                job.updateProgress("SUMMARIZING", done, totalParts,
                        "Selesai meringkas " + done + " dari " + totalParts + " bagian...");
                return "[Bagian " + partNum + "/" + totalParts + "]\n" + partResult;
            }, chunkExecutor));
        }

        List<String> orderedResults = new ArrayList<>(totalParts);
        for (CompletableFuture<String> future : futures) {
            orderedResults.add(future.join());
        }
        return orderedResults;
    }

    private String summarizeChunkWithAutoSplit(String text, String title, int partNum, int totalParts,
                                               ModelSelection selection, SummarizeJob job) {
        try {
            String prompt = AiChunkFormatter.buildChunkPrompt(text, title, partNum, totalParts);
            return providerClient.callAiApi(prompt, selection, job, "bagian " + partNum + "/" + totalParts);
        } catch (ContextLengthExceededException ex) {
            if (text.length() <= AiChunkFormatter.MIN_RETRY_CHUNK_CHARS) {
                throw new ApiException(HttpStatus.BAD_GATEWAY,
                        "Dokumen terlalu padat untuk diringkas sekaligus, coba kurangi ukuran berkas");
            }
            return splitAndMergeChunk(text, title, partNum, totalParts, selection, job);
        }
    }

    private String splitAndMergeChunk(String text, String title, int partNum, int totalParts,
                                      ModelSelection selection, SummarizeJob job) {
        int mid = AiChunkFormatter.findSplitIndex(text, text.length() / 2);
        job.updateMessage("Mengoptimalkan bagian " + partNum + " agar ringkasan tetap akurat...");
        String s1 = summarizeChunkWithAutoSplit(text.substring(0, mid).trim(), title, partNum, totalParts, selection, job);
        String s2 = summarizeChunkWithAutoSplit(text.substring(mid).trim(), title, partNum, totalParts, selection, job);
        boolean empty1 = AiChunkFormatter.isEmptyChunkSummary(s1);
        boolean empty2 = AiChunkFormatter.isEmptyChunkSummary(s2);
        if (empty1 && empty2) return "Tidak ada poin inti.";
        if (empty1) return s2;
        if (empty2) return s1;
        return s1 + "\n\n" + s2;
    }

    private String synthesizeParts(String title, List<String> partSummaries,
                                   ModelSelection selection, SummarizeJob job) {
        String prompt = AiChunkFormatter.buildSynthesisPrompt(title, partSummaries);
        try {
            return providerClient.callAiApi(prompt, selection, job, "sintesis akhir");
        } catch (ContextLengthExceededException e) {
            return String.join("\n\n", partSummaries);
        }
    }

    private Subscription loadOrCreateSubscription(User user) {
        Subscription sub = subscriptionRepository.findByUserId(user.getId())
                .orElseGet(() -> subscriptionRepository.save(
                        new Subscription(user, "active", "free", LocalDateTime.now().plusMonths(1), 10)
                ));
        if (sub.refreshDailyQuotaIfNeeded()) {
            subscriptionRepository.save(sub);
        }
        return sub;
    }

    private Subscription consumeQuota(User user, ModelSelection selection) {
        Subscription sub = subscriptionRepository.findByUserId(user.getId()).orElse(selection.subscription());
        if (!sub.decrementUsage()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Kuota harian ringkasan AI Anda telah habis");
        }
        return subscriptionRepository.save(sub);
    }

    private void evictExpiredJobs() {
        long cutoff = System.currentTimeMillis() - JOB_TTL_MS;
        jobs.entrySet().removeIf(e -> e.getValue().isTerminal() && e.getValue().getCreatedAtMs() < cutoff);
        if (jobs.size() > MAX_TRACKED_JOBS) {
            jobs.entrySet().removeIf(e -> e.getValue().isTerminal());
        }
    }

    private static boolean isProModelRequested(String requestedModel) {
        if (requestedModel == null) {
            return false;
        }
        String lower = requestedModel.toLowerCase(Locale.ROOT);
        return requestedModel.equalsIgnoreCase(PRO_LABEL)
                || requestedModel.equalsIgnoreCase(PRO_MODEL_ID)
                || lower.contains("pro")
                || lower.contains("nemotron")
                || lower.contains("gemini");
    }

    public record ModelSelection(String label, String modelId, boolean isPro, Subscription subscription) {}
}
