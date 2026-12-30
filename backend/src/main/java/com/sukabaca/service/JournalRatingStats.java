package com.sukabaca.service;

import com.sukabaca.model.Review;

import java.util.*;

public record JournalRatingStats(double averageRating, int reviewCount, long totalScore,
                                 Map<String, Long> distribution) {

    public static JournalRatingStats empty() {
        return new JournalRatingStats(0.0, 0, 0L, zeroDistribution());
    }

    public static Map<String, Long> zeroDistribution() {
        Map<String, Long> map = new LinkedHashMap<>();
        for (int star = 5; star >= 1; star--) {
            map.put(String.valueOf(star), 0L);
        }
        return map;
    }

    public static Map<Long, JournalRatingStats> fromGroupedCounts(List<Object[]> rows) {
        if (rows == null || rows.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<Long, long[]> buckets = new HashMap<>();
        for (Object[] row : rows) {
            if (row == null || row.length < 3 || row[0] == null || row[1] == null || row[2] == null) {
                continue;
            }
            Long journalId = ((Number) row[0]).longValue();
            int star = clampStar(((Number) row[1]).intValue());
            long count = ((Number) row[2]).longValue();
            long[] arr = buckets.computeIfAbsent(journalId, k -> new long[6]);
            arr[star] += count;
        }

        Map<Long, JournalRatingStats> result = new HashMap<>(buckets.size());
        for (Map.Entry<Long, long[]> entry : buckets.entrySet()) {
            result.put(entry.getKey(), fromStarBuckets(entry.getValue()));
        }
        return result;
    }

    public static JournalRatingStats fromReviews(List<Review> reviews) {
        if (reviews == null || reviews.isEmpty()) {
            return empty();
        }
        long[] arr = new long[6];
        for (Review review : reviews) {
            if (review.getRating() != null) {
                arr[clampStar(review.getRating())]++;
            }
        }
        return fromStarBuckets(arr);
    }

    private static JournalRatingStats fromStarBuckets(long[] arr) {
        Map<String, Long> dist = zeroDistribution();
        long totalReviews = 0L;
        long totalScore = 0L;
        for (int star = 5; star >= 1; star--) {
            long c = arr[star];
            dist.put(String.valueOf(star), c);
            totalReviews += c;
            totalScore += c * star;
        }
        double avg = totalReviews == 0L ? 0.0 : roundOneDecimal((double) totalScore / totalReviews);
        return new JournalRatingStats(avg, (int) totalReviews, totalScore, dist);
    }

    public static double roundOneDecimal(double val) {
        return Math.round(val * 10.0) / 10.0;
    }

    private static int clampStar(int rating) {
        return Math.max(1, Math.min(5, rating));
    }
}
