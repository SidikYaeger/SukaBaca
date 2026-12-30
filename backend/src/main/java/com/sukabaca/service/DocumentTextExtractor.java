package com.sukabaca.service;

import com.sukabaca.model.Journal;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;

@Service
public class DocumentTextExtractor {

    private static final Path UPLOAD_DIR = Paths.get("uploads").toAbsolutePath().normalize();
    private static final int MAX_CACHE_ENTRIES = 64;

    private final Map<String, String> textCache = createLruCache();
    private final Map<String, List<Map<String, Object>>> previewCache = createLruCache();

    public String extractDocumentText(Journal journal) {
        StringBuilder sb = new StringBuilder();
        sb.append("Judul: ").append(safe(journal.getTitle())).append('\n');
        sb.append("Penulis: ").append(safe(journal.getAuthor())).append('\n');
        if (hasText(journal.getCategory())) {
            sb.append("Kategori: ").append(journal.getCategory()).append('\n');
        }
        if (hasText(journal.getAbstractText())) {
            sb.append("\nAbstrak:\n").append(journal.getAbstractText().trim()).append('\n');
        }
        appendBodyText(sb, journal);
        return sb.toString().trim();
    }

    private void appendBodyText(StringBuilder sb, Journal journal) {
        String fileText = extractFromStoredFile(journal);
        if (hasText(fileText)) {
            sb.append("\nIsi Dokumen:\n").append(fileText.trim());
            return;
        }
        if (hasText(journal.getContent())) {
            String trimmed = journal.getContent().trim();
            if (journal.getAbstractText() == null || !trimmed.equals(journal.getAbstractText().trim())) {
                sb.append("\nIsi Dokumen:\n").append(trimmed);
            }
            return;
        }
        if (hasText(journal.getSnippet())) {
            sb.append("\nRingkasan Awal:\n").append(journal.getSnippet().trim());
        }
    }

    private String extractFromStoredFile(Journal journal) {
        Path filePath = resolveStoredFilePath(journal);
        if (filePath == null) {
            return null;
        }
        try {
            return extractTextForPath(extractExtension(journal.getFileName()), filePath);
        } catch (IOException ignored) {
            return null;
        }
    }

    public List<Map<String, Object>> extractDocxPreviewBlocksForPath(Path filePath) throws IOException {
        String cacheKey = buildFileCacheKey(filePath);
        if (cacheKey != null) {
            List<Map<String, Object>> cached = previewCache.get(cacheKey);
            if (cached != null) {
                return cached;
            }
        }
        List<Map<String, Object>> blocks = DocxPreviewExtractor.extractBlocks(Files.readAllBytes(filePath));
        if (cacheKey != null && !blocks.isEmpty()) {
            previewCache.put(cacheKey, Collections.unmodifiableList(blocks));
        }
        return blocks;
    }

    public String extractTextForPath(String ext, Path filePath) throws IOException {
        String cacheKey = buildFileCacheKey(filePath);
        if (cacheKey != null) {
            String cached = textCache.get(cacheKey);
            if (cached != null) {
                return cached;
            }
        }
        String extracted = extractTextFromBytes(ext, Files.readAllBytes(filePath));
        if (cacheKey != null && extracted != null) {
            textCache.put(cacheKey, extracted);
        }
        return extracted;
    }

    public void clearCacheForPath(Path filePath) {
        if (filePath == null) {
            return;
        }
        String prefix = filePath.toAbsolutePath().normalize() + "|";
        textCache.keySet().removeIf(k -> k.startsWith(prefix));
        previewCache.keySet().removeIf(k -> k.startsWith(prefix));
    }

    public String extractTextFromBytes(String ext, byte[] bytes) {
        if (ext == null || bytes == null || bytes.length == 0) {
            return null;
        }
        String normalizedExt = ext.toLowerCase(Locale.ROOT);
        try {
            return switch (normalizedExt) {
                case "txt" -> new String(bytes, StandardCharsets.UTF_8);
                case "pdf" -> extractPdfText(bytes);
                case "docx" -> extractDocxText(bytes);
                default -> "";
            };
        } catch (Exception ignored) {
            return null;
        }
    }

    public List<Map<String, Object>> extractDocxPreviewBlocks(byte[] bytes) {
        return DocxPreviewExtractor.extractBlocks(bytes);
    }

    private static String extractPdfText(byte[] bytes) throws IOException {
        try (PDDocument doc = Loader.loadPDF(bytes)) {
            return new PDFTextStripper().getText(doc);
        }
    }

    private static String extractDocxText(byte[] bytes) throws IOException {
        try (XWPFDocument doc = new XWPFDocument(new ByteArrayInputStream(bytes));
             XWPFWordExtractor extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText();
        }
    }

    private static Path resolveStoredFilePath(Journal journal) {
        String ext = extractExtension(journal.getFileName());
        if (ext == null) {
            return null;
        }
        Path filePath = UPLOAD_DIR.resolve(journal.getId() + "." + ext).normalize();
        return (filePath.startsWith(UPLOAD_DIR) && Files.isRegularFile(filePath)) ? filePath : null;
    }

    private static String extractExtension(String fileName) {
        if (fileName == null) {
            return null;
        }
        int dot = fileName.lastIndexOf('.');
        return (dot >= 0 && dot < fileName.length() - 1)
                ? fileName.substring(dot + 1).toLowerCase(Locale.ROOT)
                : null;
    }

    private static String buildFileCacheKey(Path filePath) {
        try {
            long mtime = Files.getLastModifiedTime(filePath).toMillis();
            long size = Files.size(filePath);
            return filePath.toAbsolutePath().normalize() + "|" + mtime + "|" + size;
        } catch (IOException e) {
            return null;
        }
    }

    private static <V> Map<String, V> createLruCache() {
        return Collections.synchronizedMap(new LinkedHashMap<>(MAX_CACHE_ENTRIES + 1, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, V> eldest) {
                return size() > MAX_CACHE_ENTRIES;
            }
        });
    }

    private static boolean hasText(String val) {
        return val != null && !val.isBlank();
    }

    private static String safe(String val) {
        return val != null ? val : "";
    }
}
