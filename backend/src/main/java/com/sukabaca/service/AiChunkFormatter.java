package com.sukabaca.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

public final class AiChunkFormatter {

    public static final int MAX_CHUNK_CHARS = 140_000;
    public static final int MIN_RETRY_CHUNK_CHARS = 8_000;
    public static final String SYSTEM_PROMPT = """
            Anda adalah asisten riset akademik SukaBaca yang bertugas membuat ringkasan super padat.
            Aturan ketat:
            - Gunakan hanya fakta dari dokumen; jangan mengarang data atau menambah opini.
            - Buang detail minor: abaikan latar belakang umum, tinjauan pustaka/sitasi penelitian terdahulu, rincian tabel mentah, definisi dasar, serta kalimat pembuka/penutup.
            - Fokus hanya pada: masalah utama, metode inti, hasil/angka paling signifikan, dan kesimpulan.
            - Tulis dengan kalimat pendek dan langsung ke inti (maksimal 1â€“2 kalimat per poin).
            - Jika bernalar secara internal, lakukan dengan sangat singkat dan langsung ke poin utama tanpa mengulang isi teks.
            - Hindari garis pemisah markdown (--- atau ***), jangan menyalin instruksi batas kata dalam kurung ke hasil akhir, dan jangan tambahkan sapaan atau komentar di luar ringkasan.""";

    private static final Pattern PART_HEADER_PATTERN = Pattern.compile("^\\[Bagian\\s+\\d+/\\d+]\\s*");
    private static final Pattern LEADING_DECOR_PATTERN = Pattern.compile("^[\"'â€œâ€˜*\\s]+");
    private static final Pattern TRAILING_DECOR_PATTERN = Pattern.compile("[.!?;:\"'â€â€™*\\s]+$");

    private AiChunkFormatter() {}

    public static String buildChunkPrompt(String text, String title, int partNum, int totalParts) {
        if (totalParts == 1) {
            return "Ringkas jurnal \"" + title + "\" dalam Bahasa Indonesia menggunakan format ketat berikut (total maksimal 250â€“300 kata):\n\n"
                    + "**Inti Jurnal** (maks. 2 kalimat: masalah yang diteliti dan tujuan utama)\n"
                    + "**Metode** (maks. 2â€“3 poin singkat: pendekatan, data/sampel, dan teknik utama saja)\n"
                    + "**Temuan Utama** (maks. 3â€“5 poin: hanya hasil paling penting beserta angka/metrik kuncinya)\n"
                    + "**Kesimpulan** (maks. 2 kalimat: jawaban atas tujuan penelitian dan implikasi utama)\n\n"
                    + "Abaikan detail teknis minor, kutipan penelitian lain, dan daftar pustaka.\n\n" + text;
        }
        return "Ini adalah bagian " + partNum + " dari " + totalParts + " dari jurnal \"" + title + "\". "
                + "Ekstrak HANYA fakta paling krusial pada bagian ini dalam Bahasa Indonesia (maksimal 5 poin, masing-masing 1 kalimat pendek).\n"
                + "Abaikan pengantar umum, sitasi peneliti lain, dan detail minor. Jika bagian ini hanya berisi daftar pustaka, ucapan terima kasih, atau tidak memuat metode/temuan penting, cukup tulis: \"Tidak ada poin inti.\"\n\n" + text;
    }

    public static String buildSynthesisPrompt(String title, List<String> partSummaries) {
        List<String> filtered = partSummaries.stream()
                .filter(part -> !isEmptyChunkSummary(part))
                .toList();
        List<String> effectiveParts = filtered.isEmpty() ? partSummaries : filtered;
        String combined = String.join("\n\n", effectiveParts);
        if (combined.length() > MAX_CHUNK_CHARS) {
            combined = combined.substring(0, MAX_CHUNK_CHARS);
        }
        return "Gabungkan poin-poin per bagian berikut dari jurnal \"" + title + "\" menjadi SATU ringkasan akademik yang sangat padat dalam Bahasa Indonesia (total maksimal 300â€“350 kata). Hapus informasi yang berulang dan sisakan hanya poin paling berdampak.\n\n"
                + "Gunakan format ketat ini:\n"
                + "**Ringkasan Eksekutif** (maks. 2â€“3 kalimat)\n"
                + "**Metodologi** (maks. 3 poin singkat)\n"
                + "**Temuan Utama** (maks. 4â€“5 poin terpenting saja, sertakan angka kunci jika ada)\n"
                + "**Kesimpulan** (maks. 2 kalimat)\n\n" + combined;
    }

    public static boolean isEmptyChunkSummary(String raw) {
        if (raw == null) {
            return true;
        }
        String strippedHeader = PART_HEADER_PATTERN.matcher(raw.trim()).replaceFirst("");
        String normalized = TRAILING_DECOR_PATTERN.matcher(
                LEADING_DECOR_PATTERN.matcher(strippedHeader).replaceFirst("")
        ).replaceFirst("").trim();
        return normalized.isEmpty() || normalized.equalsIgnoreCase("Tidak ada poin inti");
    }

    public static List<String> splitIntoChunks(String text, int maxChars) {
        List<String> chunks = new ArrayList<>();
        int start = 0;
        int len = text.length();
        while (start < len) {
            int end = Math.min(len, start + maxChars);
            if (end < len) {
                end = findSplitIndex(text, end);
                if (end <= start) {
                    end = Math.min(len, start + maxChars);
                }
            }
            chunks.add(text.substring(start, end).trim());
            start = end;
        }
        return chunks;
    }

    public static int findSplitIndex(String text, int target) {
        int windowStart = Math.max(0, target - 4000);
        int para = text.lastIndexOf("\n\n", target);
        if (para > windowStart) return para + 2;
        int nl = text.lastIndexOf('\n', target);
        if (nl > windowStart) return nl + 1;
        int dot = text.lastIndexOf(". ", target);
        if (dot > windowStart) return dot + 2;
        int space = text.lastIndexOf(' ', target);
        if (space > windowStart) return space + 1;
        return target;
    }
}
