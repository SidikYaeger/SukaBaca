package com.sukabaca.service;

import com.sukabaca.model.Journal;
import com.sukabaca.model.Ringkasan;
import com.sukabaca.model.User;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class JournalMapper {

    public Map<String, Object> toJournalDto(Journal j, Set<Long> savedIds, JournalRatingStats stats) {
        JournalRatingStats safeStats = stats != null ? stats : JournalRatingStats.empty();
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", j.getId());
        dto.put("user", toPublicUserDto(j.getUser()));
        dto.put("ownerId", j.getUser() != null ? j.getUser().getId() : null);
        dto.put("title", j.getTitle());
        dto.put("author", j.getAuthor());
        dto.put("snippet", j.getSnippet());
        dto.put("content", j.getContent());
        dto.put("publishDate", j.getPublishDate());
        dto.put("category", j.getCategory());
        dto.put("abstractText", j.getAbstractText());
        dto.put("fileName", j.getFileName());
        dto.put("formatFile", j.getFormatFile());
        dto.put("download", j.getDownload());
        dto.put("views", j.getViews());
        dto.put("createdAt", j.getCreatedAt() != null ? j.getCreatedAt().toString() : null);
        dto.put("averageRating", safeStats.averageRating());
        dto.put("reviewCount", safeStats.reviewCount());
        dto.put("ratingDistribution", safeStats.distribution());
        dto.put("isSaved", savedIds.contains(j.getId()));
        return dto;
    }

    public Map<String, Object> buildRatingSummary(List<Map<String, Object>> dtos,
                                                  Map<Long, JournalRatingStats> statsByJournal) {
        Map<String, Long> distribution = JournalRatingStats.zeroDistribution();
        long totalReviews = 0L;
        long totalScore = 0L;
        int ratedJournalsCount = 0;

        for (Map<String, Object> dto : dtos) {
            Long journalId = ((Number) dto.get("id")).longValue();
            JournalRatingStats stats = statsByJournal.get(journalId);
            if (stats == null || stats.reviewCount() == 0) {
                continue;
            }
            ratedJournalsCount++;
            totalReviews += stats.reviewCount();
            totalScore += stats.totalScore();
            mergeDistribution(distribution, stats.distribution());
        }

        double averageRating = totalReviews == 0L
                ? 0.0
                : JournalRatingStats.roundOneDecimal((double) totalScore / totalReviews);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("averageRating", averageRating);
        summary.put("totalReviews", totalReviews);
        summary.put("ratedJournalsCount", ratedJournalsCount);
        summary.put("totalJournals", dtos.size());
        summary.put("distribution", distribution);
        return summary;
    }

    public String buildDefaultAbstractExcerpt(String text, int maxChars) {
        if (text == null) {
            return "";
        }
        String cleaned = text.trim();
        if (cleaned.length() <= maxChars) {
            return cleaned;
        }
        int dot = cleaned.lastIndexOf(". ", maxChars);
        if (dot >= maxChars / 2) {
            return cleaned.substring(0, dot + 1).trim();
        }
        int space = cleaned.lastIndexOf(' ', maxChars);
        if (space >= maxChars / 2) {
            return cleaned.substring(0, space).trim() + "...";
        }
        return cleaned.substring(0, maxChars).trim() + "...";
    }

    public Map<String, Object> serializeJob(SummarizeJob job) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("jobId", job.getJobId());
        out.put("journalId", job.getJournalId());
        out.put("model", job.getModel());
        out.put("status", job.getStatus());
        out.put("stage", job.getStage());
        out.put("currentPart", job.getCurrentPart());
        out.put("totalParts", job.getTotalParts());
        out.put("message", job.getMessage());
        if (job.getError() != null) {
            out.put("error", job.getError());
        }
        if (job.getRemainingUsage() != null) {
            out.put("remainingUsage", job.getRemainingUsage());
        }
        if (job.getRingkasan() != null) {
            Ringkasan r = job.getRingkasan();
            out.put("ringkasan", Map.of(
                    "ringkasanId", r.getRingkasanId(),
                    "model", r.getModel(),
                    "isi", r.getIsi(),
                    "tanggalDibuat", r.getTanggalDibuat().toString()
            ));
        }
        return out;
    }

    private static Map<String, Object> toPublicUserDto(User user) {
        if (user == null) {
            return null;
        }
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", user.getId());
        dto.put("username", user.getUsername());
        dto.put("name", user.getName());
        dto.put("role", user.getRole());
        return dto;
    }

    private static void mergeDistribution(Map<String, Long> target, Map<String, Long> source) {
        for (Map.Entry<String, Long> entry : source.entrySet()) {
            target.merge(entry.getKey(), entry.getValue(), Long::sum);
        }
    }
}
