package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Journal;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;

@Service
public class JournalFileService {

    public static final Path UPLOAD_DIR = Paths.get("uploads").toAbsolutePath().normalize();
    public static final long MAX_FILE_BYTES = 25L * 1024 * 1024;
    private static final Map<String, String> MEDIA_TYPES = Map.of(
            "pdf", "application/pdf",
            "txt", "text/plain;charset=UTF-8",
            "doc", "application/msword",
            "docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private final DocumentTextExtractor textExtractor;

    public JournalFileService(DocumentTextExtractor textExtractor) {
        this.textExtractor = textExtractor;
    }

    public record LoadedFile(byte[] bytes, String mediaType, ContentDisposition disposition) {}

    public String sanitizeFileName(String rawFileName) {
        if (rawFileName == null || rawFileName.isBlank()) {
            return null;
        }
        return Paths.get(rawFileName).getFileName().toString().replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    public String extensionOf(String fileName) {
        if (fileName == null) {
            return null;
        }
        int dot = fileName.lastIndexOf('.');
        if (dot < 0 || dot == fileName.length() - 1) {
            return null;
        }
        String ext = fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
        return MEDIA_TYPES.containsKey(ext) ? ext : null;
    }

    public void validateFileSignature(String ext, byte[] bytes) {
        if ("pdf".equals(ext) && !hasPdfHeader(bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Berkas PDF tidak valid");
        }
        if ("docx".equals(ext) && !hasZipHeader(bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Berkas DOCX tidak valid");
        }
    }

    public String validateAndExtract(String ext, byte[] fileBytes) {
        if (ext == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Format berkas harus .pdf, .docx, .doc, atau .txt");
        }
        if (fileBytes.length > MAX_FILE_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "Ukuran berkas melebihi batas 25 MB");
        }
        validateFileSignature(ext, fileBytes);
        String extracted = textExtractor.extractTextFromBytes(ext, fileBytes);
        if (extracted == null && ("pdf".equals(ext) || "docx".equals(ext))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Berkas " + ext.toUpperCase(Locale.ROOT) + " rusak atau tidak dapat dibaca");
        }
        return extracted;
    }

    public void saveFile(Long journalId, String ext, byte[] fileBytes) throws IOException {
        Files.createDirectories(UPLOAD_DIR);
        Path dest = resolveSafePath(journalId, ext);
        if (dest == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Nama berkas tidak valid");
        }
        Files.write(dest, fileBytes);
        textExtractor.clearCacheForPath(dest);
    }

    public void deleteFileIfPresent(Long journalId, String fileName) {
        String ext = extensionOf(fileName);
        if (ext == null) {
            return;
        }
        Path path = resolveSafePath(journalId, ext);
        if (path == null) {
            return;
        }
        textExtractor.clearCacheForPath(path);
        try {
            Files.deleteIfExists(path);
        } catch (IOException ignored) {}
    }

    public Optional<LoadedFile> loadJournalFile(Journal journal, boolean download) {
        String ext = extensionOf(journal.getFileName());
        Path path = ext != null ? resolveSafePath(journal.getId(), ext) : null;
        if (path == null || !Files.isRegularFile(path)) {
            return Optional.empty();
        }
        try {
            byte[] bytes = Files.readAllBytes(path);
            ContentDisposition disposition = ContentDisposition
                    .builder(download ? "attachment" : "inline")
                    .filename(journal.getFileName(), StandardCharsets.UTF_8)
                    .build();
            return Optional.of(new LoadedFile(bytes, MEDIA_TYPES.get(ext), disposition));
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Gagal membaca berkas jurnal");
        }
    }

    public Optional<Map<String, Object>> loadDocxPreview(Journal journal) {
        String ext = extensionOf(journal.getFileName());
        Path path = ext != null ? resolveSafePath(journal.getId(), ext) : null;
        if (path == null || !Files.isRegularFile(path)) {
            return Optional.empty();
        }
        try {
            List<Map<String, Object>> blocks = "docx".equals(ext)
                    ? textExtractor.extractDocxPreviewBlocksForPath(path)
                    : Collections.emptyList();
            String rawText = textExtractor.extractTextForPath(ext, path);
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("id", journal.getId());
            out.put("title", journal.getTitle());
            out.put("fileName", journal.getFileName());
            out.put("formatFile", ext.toUpperCase(Locale.ROOT));
            out.put("blocks", blocks);
            out.put("text", rawText != null ? rawText : "");
            return Optional.of(out);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Gagal membaca pratinjau berkas DOCX");
        }
    }

    public ContentDisposition buildSummaryPdfDisposition(String title, boolean download) {
        String baseName = (title != null ? title : "Ringkasan").replaceAll("[^a-zA-Z0-9._-]+", "_");
        if (baseName.length() > 45) {
            baseName = baseName.substring(0, 45);
        }
        return (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename("Ringkasan_" + baseName + ".pdf", StandardCharsets.UTF_8)
                .build();
    }

    private static Path resolveSafePath(Long journalId, String ext) {
        Path path = UPLOAD_DIR.resolve(journalId + "." + ext).normalize();
        return path.startsWith(UPLOAD_DIR) ? path : null;
    }

    private static boolean hasPdfHeader(byte[] bytes) {
        return bytes.length >= 4 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F';
    }

    private static boolean hasZipHeader(byte[] bytes) {
        return bytes.length >= 2 && bytes[0] == 'P' && bytes[1] == 'K';
    }
}
