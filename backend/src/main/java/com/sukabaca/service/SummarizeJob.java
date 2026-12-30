package com.sukabaca.service;

import com.sukabaca.model.Ringkasan;

public class SummarizeJob {

    private final String jobId;
    private final Long journalId;
    private final Long userId;
    private final String model;
    private final long createdAtMs;

    private volatile String status = "PROCESSING";
    private volatile String stage = "QUEUED";
    private volatile int currentPart = 0;
    private volatile int totalParts = 1;
    private volatile String message = "Menyiapkan ringkasan AI...";
    private volatile String error;
    private volatile Ringkasan ringkasan;
    private volatile Integer remainingUsage;

    public SummarizeJob(String jobId, Long journalId, Long userId, String model) {
        this.jobId = jobId;
        this.journalId = journalId;
        this.userId = userId;
        this.model = model;
        this.createdAtMs = System.currentTimeMillis();
    }

    public void updateProgress(String stage, int currentPart, int totalParts, String message) {
        this.stage = stage;
        this.currentPart = currentPart;
        this.totalParts = totalParts;
        this.message = message;
    }

    public void updateMessage(String message) {
        this.message = message;
    }

    public void complete(Ringkasan ringkasan, Integer remainingUsage) {
        this.ringkasan = ringkasan;
        this.remainingUsage = remainingUsage;
        this.stage = "DONE";
        this.status = "COMPLETED";
        this.message = "Ringkasan berhasil dibuat";
    }

    public void fail(String error) {
        this.error = error;
        this.stage = "ERROR";
        this.status = "FAILED";
        this.message = error;
    }

    public boolean isTerminal() {
        return "COMPLETED".equals(status) || "FAILED".equals(status);
    }

    public String getJobId() { return jobId; }
    public Long getJournalId() { return journalId; }
    public Long getUserId() { return userId; }
    public String getModel() { return model; }
    public long getCreatedAtMs() { return createdAtMs; }
    public String getStatus() { return status; }
    public String getStage() { return stage; }
    public int getCurrentPart() { return currentPart; }
    public int getTotalParts() { return totalParts; }
    public String getMessage() { return message; }
    public String getError() { return error; }
    public Ringkasan getRingkasan() { return ringkasan; }
    public Integer getRemainingUsage() { return remainingUsage; }
}
