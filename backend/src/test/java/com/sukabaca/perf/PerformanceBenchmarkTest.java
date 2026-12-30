package com.sukabaca.perf;

import com.sukabaca.model.Journal;
import com.sukabaca.model.Ringkasan;
import com.sukabaca.model.SmartSearch;
import com.sukabaca.service.DocumentTextExtractor;
import com.sukabaca.service.SummaryPdfService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class PerformanceBenchmarkTest {

    @TempDir
    Path tempDir;

    @Test
    void vettedBenchmarksReportMedianAndRange() throws IOException {
        benchmarkSmartSearchSinglePass();
        benchmarkSummaryPdfCache();
        benchmarkDocumentTextExtractorCache();
    }

    private void benchmarkSmartSearchSinglePass() {
        List<Journal> dataset = new ArrayList<>(5000);
        for (int i = 0; i < 5000; i++) {
            Journal j = new Journal("Research Paper " + (i % 50) + " AI Systems",
                    "Author " + (i % 20), "Abstract snippet for machine learning benchmark " + i,
                    "Full text body " + i, String.valueOf(2015 + (i % 12)));
            j.setId((long) i);
            j.setCategory(i % 3 == 0 ? "AI & ML" : "Engineering");
            j.setFormatFile(i % 2 == 0 ? "PDF" : "DOCX");
            j.setFileName("paper_" + i + ".pdf");
            j.setAbstractText("Non-empty abstract text for " + i);
            j.setViews((long) (i * 7 % 1000));
            j.setDownload((long) (i * 3 % 500));
            dataset.add(j);
        }

        SmartSearch criteria = new SmartSearch("ai", "Author 1", "202", "PDF", "views", "DESC");
        criteria.setCategory("ai");
        criteria.setMinYear(2018);
        criteria.setMaxYear(2026);
        criteria.setHasAbstract(true);
        criteria.setHasFile(true);
        criteria.setMinViews(50L);
        criteria.setMinDownload(10L);

        // Warmup JVM JIT for both sides
        List<Journal> expected = null;
        List<Journal> actual = null;
        for (int w = 0; w < 5; w++) {
            expected = legacyMultiPassFilter(dataset, criteria);
            actual = criteria.applyFilterAndSort(dataset);
        }
        assertEquals(expected.size(), actual.size());
        for (int i = 0; i < expected.size(); i++) {
            assertEquals(expected.get(i).getId(), actual.get(i).getId());
        }

        int runs = 7;
        double[] oldMs = new double[runs];
        double[] newMs = new double[runs];
        long sink = 0;
        for (int r = 0; r < runs; r++) {
            long t0 = System.nanoTime();
            List<Journal> oRes = legacyMultiPassFilter(dataset, criteria);
            oldMs[r] = (System.nanoTime() - t0) / 1e6;
            sink += oRes.size();

            long t1 = System.nanoTime();
            List<Journal> nRes = criteria.applyFilterAndSort(dataset);
            newMs[r] = (System.nanoTime() - t1) / 1e6;
            sink += nRes.size();
            assertEquals(oRes.size(), nRes.size());
        }
        assertTrue(sink > 0);
        printStats("SmartSearch (5000 journals, 7 alternating runs)", oldMs, newMs);
    }

    private void benchmarkSummaryPdfCache() throws IOException {
        Journal j = new Journal("Benchmarking OO Metrics", "Sidik", "Snip", "Body", "2026");
        j.setId(77L);
        j.setCategory("Engineering");
        Ringkasan r = new Ringkasan(j, "Basic SukaBaca AI",
                "**Ringkasan Eksekutif**\n- Hasil pengukuran menunjukkan peningkatan performa.\n"
                        + "- Kompleksitas kelas menurun drastis.\n".repeat(12));
        r.setRingkasanId(123L);
        r.setTanggalDibuat(LocalDateTime.of(2026, 12, 30, 12, 0));

        // Warmup JVM/PDFBox fonts
        SummaryPdfService warmupSvc = new SummaryPdfService();
        byte[] ref = warmupSvc.generateSummaryPdf(j, r);
        assertTrue(ref.length > 500);

        int runs = 7;
        double[] coldMs = new double[runs];
        double[] cachedMs = new double[runs];
        SummaryPdfService cachedSvc = new SummaryPdfService();
        byte[] first = cachedSvc.generateSummaryPdf(j, r);
        assertEquals(ref.length, first.length);
        assertEquals('%', first[0]);
        assertEquals('P', first[1]);
        assertEquals('D', first[2]);
        assertEquals('F', first[3]);

        for (int i = 0; i < runs; i++) {
            SummaryPdfService fresh = new SummaryPdfService();
            long t0 = System.nanoTime();
            byte[] cBytes = fresh.generateSummaryPdf(j, r);
            coldMs[i] = (System.nanoTime() - t0) / 1e6;
            assertEquals(first.length, cBytes.length);

            long t1 = System.nanoTime();
            byte[] hBytes = cachedSvc.generateSummaryPdf(j, r);
            cachedMs[i] = (System.nanoTime() - t1) / 1e6;
            assertArrayEquals(first, hBytes);
        }
        printStats("SummaryPdfService (cold vs LRU cache, 7 alternating runs)", coldMs, cachedMs);
    }

    private void benchmarkDocumentTextExtractorCache() throws IOException {
        Path pdfPath = tempDir.resolve("sample.pdf");
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                cs.newLineAtOffset(50, 720);
                for (int i = 0; i < 30; i++) {
                    cs.showText("SukaBaca academic benchmark paragraph line " + i + " for PDF extraction.");
                    cs.newLineAtOffset(0, -16);
                }
                cs.endText();
            }
            doc.save(pdfPath.toFile());
        }

        DocumentTextExtractor warm = new DocumentTextExtractor();
        String expected = warm.extractTextForPath("pdf", pdfPath);
        assertTrue(expected.contains("SukaBaca academic benchmark"));

        DocumentTextExtractor cached = new DocumentTextExtractor();
        assertEquals(expected, cached.extractTextForPath("pdf", pdfPath));

        int runs = 7;
        double[] coldMs = new double[runs];
        double[] cachedMs = new double[runs];
        for (int i = 0; i < runs; i++) {
            DocumentTextExtractor fresh = new DocumentTextExtractor();
            long t0 = System.nanoTime();
            String cText = fresh.extractTextForPath("pdf", pdfPath);
            coldMs[i] = (System.nanoTime() - t0) / 1e6;
            assertEquals(expected, cText);

            long t1 = System.nanoTime();
            String hText = cached.extractTextForPath("pdf", pdfPath);
            cachedMs[i] = (System.nanoTime() - t1) / 1e6;
            assertEquals(expected, hText);
        }
        printStats("DocumentTextExtractor PDF (cold vs LRU cache, 7 alternating runs)", coldMs, cachedMs);
    }

    private static List<Journal> legacyMultiPassFilter(List<Journal> source, SmartSearch s) {
        List<Journal> result = new ArrayList<>(source);
        String kw = s.getKeyword().toLowerCase();
        result = result.stream().filter(j ->
                (j.getTitle() != null && j.getTitle().toLowerCase().contains(kw)) ||
                (j.getAuthor() != null && j.getAuthor().toLowerCase().contains(kw)) ||
                (j.getCategory() != null && j.getCategory().toLowerCase().contains(kw)) ||
                (j.getSnippet() != null && j.getSnippet().toLowerCase().contains(kw))).collect(Collectors.toList());
        result = s.filterByPenulis(result, s.getPenulis());
        result = s.filterByTahun(result, s.getTahunTerbit());
        result = s.filterByFormat(result, s.getFormatFile());
        String cat = s.getCategory().trim().toLowerCase();
        result = result.stream().filter(j -> j.getCategory() != null && j.getCategory().toLowerCase().contains(cat)).collect(Collectors.toList());
        result = result.stream().filter(j -> Integer.parseInt(j.getPublishDate()) >= s.getMinYear()).collect(Collectors.toList());
        result = result.stream().filter(j -> Integer.parseInt(j.getPublishDate()) <= s.getMaxYear()).collect(Collectors.toList());
        result = result.stream().filter(j -> (j.getAbstractText() != null && !j.getAbstractText().isBlank()) || (j.getContent() != null && !j.getContent().isBlank())).collect(Collectors.toList());
        result = result.stream().filter(j -> j.getFileName() != null && !j.getFileName().isBlank()).collect(Collectors.toList());
        result = result.stream().filter(j -> j.viewCount() >= s.getMinViews()).collect(Collectors.toList());
        result = result.stream().filter(j -> j.downloadCount() >= s.getMinDownload()).collect(Collectors.toList());
        return s.sortByViews(result, false);
    }

    private static void printStats(String name, double[] beforeMs, double[] afterMs) {
        double[] b = beforeMs.clone();
        double[] a = afterMs.clone();
        Arrays.sort(b);
        Arrays.sort(a);
        double bMed = b[b.length / 2];
        double aMed = a[a.length / 2];
        double ratio = aMed > 0 ? bMed / aMed : 0;
        System.out.printf(Locale.ROOT,
                "[BENCH] %s | before median=%.4f ms (range %.4f–%.4f) | after median=%.4f ms (range %.4f–%.4f) | speedup=%.1fx%n",
                name, bMed, b[0], b[b.length - 1], aMed, a[0], a[a.length - 1], ratio);
    }
}
