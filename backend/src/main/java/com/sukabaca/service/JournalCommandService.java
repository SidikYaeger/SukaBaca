package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.SavedJournal;
import com.sukabaca.model.User;
import com.sukabaca.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.Year;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class JournalCommandService {

    private static final Pattern YEAR_PATTERN = Pattern.compile("^(?:19|20)\\d{2}$");

    private final JournalRepository journalRepository;
    private final ReviewRepository reviewRepository;
    private final RingkasanRepository ringkasanRepository;
    private final UserHistoryRepository userHistoryRepository;
    private final SavedJournalRepository savedJournalRepository;
    private final UserHistoryService userHistoryService;
    private final JournalFileService fileService;
    private final JournalQueryService queryService;
    private final JournalMapper mapper;

    public JournalCommandService(JournalRepository journalRepository,
                                 ReviewRepository reviewRepository,
                                 RingkasanRepository ringkasanRepository,
                                 UserHistoryRepository userHistoryRepository,
                                 SavedJournalRepository savedJournalRepository,
                                 UserHistoryService userHistoryService,
                                 JournalFileService fileService,
                                 JournalQueryService queryService,
                                 JournalMapper mapper) {
        this.journalRepository = journalRepository;
        this.reviewRepository = reviewRepository;
        this.ringkasanRepository = ringkasanRepository;
        this.userHistoryRepository = userHistoryRepository;
        this.savedJournalRepository = savedJournalRepository;
        this.userHistoryService = userHistoryService;
        this.fileService = fileService;
        this.queryService = queryService;
        this.mapper = mapper;
    }

    public record UploadRequest(Object title, Object author, Object category, Object publishDate,
                                Object formatFile, Object abstractParam, Object contentParam,
                                String fileName, byte[] fileBytes) {}

    public Map<String, Object> uploadJournal(User user, UploadRequest req) {
        String title = validateBoundedText(req.title(), "Judul", 3, 255);
        String author = validateBoundedText(resolveAuthor(req.author(), user), "Penulis", 2, 150);
        String category = validateBoundedText(resolveCategory(req.category()), "Kategori", 2, 100);
        String publishDate = parsePublishYear(req.publishDate());
        String originalName = fileService.sanitizeFileName(req.fileName());
        String ext = fileService.extensionOf(originalName);
        String extracted = req.fileBytes() != null ? fileService.validateAndExtract(ext, req.fileBytes()) : null;

        String providedAbstract = trimToEmpty(req.abstractParam());
        String providedContent = trimToEmpty(req.contentParam());
        ensureHasMinimumText(req.fileBytes(), providedAbstract, providedContent);

        String content = resolveContent(req.fileBytes(), trimToEmpty(extracted), providedContent, providedAbstract, title, author);
        String abstractText = resolveAbstract(providedAbstract, providedContent, content);
        String resolvedFormat = resolveFormat(ext, req.formatFile());

        Journal journal = new Journal(user, title, author, toSnippet(abstractText), content, publishDate);
        journal.setCategory(category);
        journal.setAbstractText(abstractText);
        journal.setFormatFile(resolvedFormat);
        journalRepository.save(journal);

        persistUploadedFile(journal, ext, originalName, req.fileBytes());
        userHistoryService.recordLatest(user, journal, "UPLOADED");

        Map<String, Object> response = new LinkedHashMap<>(
                mapper.toJournalDto(journal, Collections.emptySet(), JournalRatingStats.empty()));
        response.put("status", "success");
        response.put("message", "Jurnal berhasil diunggah");
        response.put("journalId", journal.getId());
        return response;
    }

    public Map<String, Object> updateJournal(Long id, Map<String, Object> body, User actor) {
        Journal journal = queryService.requireJournal(id);
        assertCanManage(journal, actor);
        if (body == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Body permintaan wajib diisi");
        }
        String abstractText = validateBoundedText(body.get("abstract"), "Abstrak", 30, 10000);
        journal.setTitle(validateBoundedText(body.get("title"), "Judul", 3, 255));
        journal.setAuthor(validateBoundedText(body.get("author"), "Penulis", 2, 150));
        journal.setCategory(validateBoundedText(body.get("category"), "Kategori", 2, 100));
        journal.setAbstractText(abstractText);
        journal.setSnippet(toSnippet(abstractText));
        journal.setPublishDate(parsePublishYear(body.get("publishDate")));
        applyUpdatedContent(journal, body.get("content"), abstractText);
        journalRepository.save(journal);

        Set<Long> savedIds = queryService.resolveSavedIdsForUser(actor.getId());
        return mapper.toJournalDto(journal, savedIds, queryService.fetchSingleRatingStats(id));
    }

    @Transactional
    public void deleteJournal(Long id, User actor) {
        Journal journal = queryService.requireJournal(id);
        assertCanManage(journal, actor);
        reviewRepository.deleteByJournalId(id);
        ringkasanRepository.deleteByJournalId(id);
        userHistoryRepository.deleteByJournalId(id);
        savedJournalRepository.deleteByJournalId(id);
        fileService.deleteFileIfPresent(id, journal.getFileName());
        journalRepository.delete(journal);
    }

    public long recordView(Long id, Optional<User> actorOpt) {
        Journal journal = queryService.requireJournal(id);
        journal.incrementViews();
        journalRepository.save(journal);
        actorOpt.ifPresent(user -> userHistoryService.recordLatest(user, journal, "VIEWED"));
        return journal.getViews();
    }

    public long recordDownload(Long id, Optional<User> actorOpt) {
        Journal journal = queryService.requireJournal(id);
        journal.incrementDownload();
        journalRepository.save(journal);
        actorOpt.ifPresent(user -> userHistoryService.recordLatest(user, journal, "DOWNLOADED"));
        return journal.getDownload();
    }

    public void saveJournal(Long id, User user) {
        Journal journal = queryService.requireJournal(id);
        if (savedJournalRepository.findByUserIdAndJournalId(user.getId(), id).isEmpty()) {
            savedJournalRepository.save(new SavedJournal(user, journal));
        }
    }

    public void unsaveJournal(Long id, User user) {
        savedJournalRepository.findByUserIdAndJournalId(user.getId(), id)
                .ifPresent(savedJournalRepository::delete);
    }

    private void persistUploadedFile(Journal journal, String ext, String originalName, byte[] fileBytes) {
        if (fileBytes == null) {
            return;
        }
        try {
            fileService.saveFile(journal.getId(), ext, fileBytes);
            journal.setFileName(originalName);
            journalRepository.save(journal);
        } catch (IOException e) {
            journalRepository.delete(journal);
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Gagal menyimpan berkas jurnal");
        }
    }

    private String resolveAbstract(String providedAbstract, String providedContent, String content) {
        String userTyped = !providedAbstract.isEmpty() ? providedAbstract : providedContent;
        String candidate = !userTyped.isEmpty() ? userTyped : mapper.buildDefaultAbstractExcerpt(content, 850);
        return candidate.length() > 10000 ? candidate.substring(0, 10000) : candidate;
    }

    private static void applyUpdatedContent(Journal journal, Object rawContent, String abstractText) {
        String content = trimToEmpty(rawContent);
        if (!content.isEmpty()) {
            journal.setContent(content);
        } else if (journal.getFileName() == null) {
            journal.setContent(abstractText);
        }
    }

    private static void ensureHasMinimumText(byte[] fileBytes, String providedAbstract, String providedContent) {
        if (fileBytes != null) {
            return;
        }
        if (providedAbstract.isEmpty() && providedContent.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Unggah berkas naskah (.pdf atau .docx) atau isi teks naskah terlebih dahulu");
        }
        if (Math.max(providedAbstract.length(), providedContent.length()) < 30) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Abstrak atau teks naskah minimal 30 karakter");
        }
    }

    private static String resolveContent(byte[] fileBytes, String cleanExtracted, String providedContent,
                                         String providedAbstract, String title, String author) {
        if (fileBytes != null && !cleanExtracted.isEmpty()) return cleanExtracted;
        if (!providedContent.isEmpty()) return providedContent;
        if (!providedAbstract.isEmpty()) return providedAbstract;
        return "Dokumen jurnal akademik \"" + title + "\" oleh " + author + ".";
    }

    private static Object resolveAuthor(Object rawAuthor, User user) {
        if (hasText(rawAuthor)) {
            return rawAuthor;
        }
        return user.getName() != null ? user.getName() : user.getUsername();
    }

    private static Object resolveCategory(Object rawCategory) {
        return hasText(rawCategory) ? rawCategory : "Umum";
    }

    private static String resolveFormat(String ext, Object rawFormatFile) {
        if (ext != null) {
            return ext.toUpperCase(Locale.ROOT);
        }
        String provided = trimToEmpty(rawFormatFile);
        return provided.isEmpty() ? "PDF" : provided.toUpperCase(Locale.ROOT);
    }

    public static void assertCanManage(Journal journal, User actor) {
        boolean isOwner = journal.getUser() != null && journal.getUser().getId().equals(actor.getId());
        boolean isAdmin = "admin".equalsIgnoreCase(actor.getRole());
        if (!isOwner && !isAdmin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Anda hanya dapat mengubah atau menghapus jurnal milik sendiri");
        }
    }

    public static String validateBoundedText(Object raw, String fieldLabel, int min, int max) {
        String val = trimToEmpty(raw);
        if (val.length() < min) {
            throw new ApiException(HttpStatus.BAD_REQUEST, fieldLabel + " minimal " + min + " karakter");
        }
        if (val.length() > max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, fieldLabel + " maksimal " + max + " karakter");
        }
        return val;
    }

    public static String parsePublishYear(Object raw) {
        String str = trimToEmpty(raw);
        if (str.isEmpty()) {
            return String.valueOf(Year.now().getValue());
        }
        if (!YEAR_PATTERN.matcher(str).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tahun terbit harus 4 digit angka (contoh: 2026)");
        }
        return str;
    }

    private static String toSnippet(String text) {
        return text.length() > 160 ? text.substring(0, 160) + "..." : text;
    }

    private static boolean hasText(Object raw) {
        return raw != null && !String.valueOf(raw).isBlank();
    }

    private static String trimToEmpty(Object raw) {
        return raw != null ? String.valueOf(raw).trim() : "";
    }
}
