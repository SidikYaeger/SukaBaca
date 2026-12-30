package com.sukabaca.model;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

final class JournalSearchEngine {

    private JournalSearchEngine() {}

    static List<Journal> apply(SmartSearch criteria, List<Journal> source) {
        if (source == null || source.isEmpty()) {
            return new ArrayList<>();
        }
        String kw = normalizeLower(criteria.getKeyword());
        String authorLower = normalizeLower(criteria.getPenulis());
        String yearTrim = normalizeTrim(criteria.getTahunTerbit());
        String formatTrim = normalizeTrim(criteria.getFormatFile());
        String catLower = normalizeLower(criteria.getCategory());
        boolean requireAbstract = Boolean.TRUE.equals(criteria.getHasAbstract());
        boolean requireFile = Boolean.TRUE.equals(criteria.getHasFile());
        long minV = criteria.getMinViews() != null && criteria.getMinViews() > 0 ? criteria.getMinViews() : 0L;
        long minD = criteria.getMinDownload() != null && criteria.getMinDownload() > 0 ? criteria.getMinDownload() : 0L;

        List<Journal> result = new ArrayList<>(source.size());
        for (Journal j : source) {
            if (matches(j, criteria, kw, authorLower, yearTrim, formatTrim, catLower,
                    requireAbstract, requireFile, minV, minD)) {
                result.add(j);
            }
        }
        sort(result, criteria.getSortBy(), criteria.getSortOrder());
        return result;
    }

    static int parseYear(String publishDate) {
        if (publishDate == null || publishDate.isBlank()) {
            return 0;
        }
        String trimmed = publishDate.trim();
        try {
            return Integer.parseInt(trimmed.substring(0, Math.min(4, trimmed.length())));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static boolean matches(Journal j, SmartSearch c, String kw, String authorLower, String yearTrim,
                                   String formatTrim, String catLower, boolean requireAbstract,
                                   boolean requireFile, long minV, long minD) {
        if (kw != null && !matchesKeyword(j, kw)) return false;
        if (authorLower != null && !containsIgnoreCase(j.getAuthor(), authorLower)) return false;
        if (yearTrim != null && (j.getPublishDate() == null || !j.getPublishDate().contains(yearTrim))) return false;
        if (formatTrim != null && (j.getFormatFile() == null || !j.getFormatFile().equalsIgnoreCase(formatTrim))) return false;
        if (catLower != null && !containsIgnoreCase(j.getCategory(), catLower)) return false;
        if (!matchesYearRange(j, c.getMinYear(), c.getMaxYear())) return false;
        if (requireAbstract && isBlank(j.getAbstractText()) && isBlank(j.getContent())) return false;
        if (requireFile && isBlank(j.getFileName())) return false;
        if (minV > 0 && j.viewCount() < minV) return false;
        return minD == 0 || j.downloadCount() >= minD;
    }

    private static boolean matchesKeyword(Journal j, String kw) {
        return containsIgnoreCase(j.getTitle(), kw)
                || containsIgnoreCase(j.getAuthor(), kw)
                || containsIgnoreCase(j.getCategory(), kw)
                || containsIgnoreCase(j.getSnippet(), kw);
    }

    private static boolean matchesYearRange(Journal j, Integer minYear, Integer maxYear) {
        if (minYear == null && maxYear == null) {
            return true;
        }
        int y = parseYear(j.getPublishDate());
        if (minYear != null && y < minYear) return false;
        return maxYear == null || y <= maxYear;
    }

    private static void sort(List<Journal> result, String sortBy, String sortOrder) {
        boolean asc = "ASC".equalsIgnoreCase(sortOrder);
        Comparator<Journal> comparator;
        if ("download".equalsIgnoreCase(sortBy)) {
            comparator = Comparator.comparing(Journal::downloadCount);
        } else if ("title".equalsIgnoreCase(sortBy)) {
            comparator = Comparator.comparing(j -> j.getTitle() != null ? j.getTitle() : "", String.CASE_INSENSITIVE_ORDER);
        } else if ("date".equalsIgnoreCase(sortBy) || "recent".equalsIgnoreCase(sortBy)) {
            comparator = Comparator
                    .comparingInt((Journal j) -> parseYear(j.getPublishDate()))
                    .thenComparing(j -> j.getCreatedAt() != null ? j.getCreatedAt().toString() : "");
        } else {
            comparator = Comparator.comparing(Journal::viewCount);
        }
        result.sort(asc ? comparator : comparator.reversed());
    }

    private static boolean containsIgnoreCase(String field, String needleLower) {
        return field != null && field.toLowerCase(Locale.ROOT).contains(needleLower);
    }

    private static String normalizeLower(String val) {
        return isBlank(val) ? null : val.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizeTrim(String val) {
        return isBlank(val) ? null : val.trim();
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
