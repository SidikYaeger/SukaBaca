package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.User;
import com.sukabaca.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class JournalCommandServiceTest {

    private JournalCommandService createService(JournalRepository journalRepo,
                                                ReviewRepository reviewRepo,
                                                RingkasanRepository ringkasanRepo,
                                                UserHistoryRepository historyRepo,
                                                SavedJournalRepository savedRepo,
                                                UserHistoryService historyService,
                                                JournalFileService fileService,
                                                JournalQueryService queryService) {
        return new JournalCommandService(journalRepo, reviewRepo, ringkasanRepo, historyRepo,
                savedRepo, historyService, fileService, queryService, new JournalMapper());
    }

    @Test
    void uploadTextJournalSucceedsWithValidInputs() {
        JournalRepository journalRepo = mock(JournalRepository.class);
        UserHistoryService historyService = mock(UserHistoryService.class);
        JournalFileService fileService = new JournalFileService(new DocumentTextExtractor());
        JournalQueryService queryService = mock(JournalQueryService.class);
        when(journalRepo.save(any(Journal.class))).thenAnswer(inv -> {
            Journal j = inv.getArgument(0);
            j.setId(99L);
            return j;
        });

        JournalCommandService service = createService(
                journalRepo, mock(ReviewRepository.class), mock(RingkasanRepository.class),
                mock(UserHistoryRepository.class), mock(SavedJournalRepository.class),
                historyService, fileService, queryService);

        User user = new User("author1", "hash", "Dr. Ani", "user");
        user.setId(1L);
        var req = new JournalCommandService.UploadRequest(
                "Analisis Kompleksitas", "Dr. Ani", "Teknik & Informatika", "2026", "PDF",
                "Abstrak penelitian yang cukup panjang untuk memenuhi minimal 30 karakter validasi.",
                null, null, null);

        Map<String, Object> result = service.uploadJournal(user, req);
        assertEquals("success", result.get("status"));
        assertEquals(99L, result.get("journalId"));
        assertEquals("2026", result.get("publishDate"));
        verify(historyService, times(1)).recordLatest(eq(user), any(Journal.class), eq("UPLOADED"));
    }

    @Test
    void validateFileSignatureRejectsCorruptPdfAndDocx() {
        JournalFileService fileService = new JournalFileService(new DocumentTextExtractor());

        ApiException pdfErr = assertThrows(ApiException.class,
                () -> fileService.validateFileSignature("pdf", "NOTPDF".getBytes(StandardCharsets.UTF_8)));
        assertEquals(HttpStatus.BAD_REQUEST, pdfErr.getStatus());

        ApiException docxErr = assertThrows(ApiException.class,
                () -> fileService.validateFileSignature("docx", "ZZ".getBytes(StandardCharsets.UTF_8)));
        assertEquals(HttpStatus.BAD_REQUEST, docxErr.getStatus());

        assertDoesNotThrow(() -> fileService.validateFileSignature("pdf", "%PDF-1.7".getBytes(StandardCharsets.UTF_8)));
        assertDoesNotThrow(() -> fileService.validateFileSignature("docx", new byte[]{'P', 'K', 3, 4}));
    }

    @Test
    void parsePublishYearValidatesFourDigitRange() {
        assertEquals("2026", JournalCommandService.parsePublishYear("2026"));
        assertEquals("1999", JournalCommandService.parsePublishYear("1999"));
        ApiException err = assertThrows(ApiException.class, () -> JournalCommandService.parsePublishYear("1899"));
        assertEquals(HttpStatus.BAD_REQUEST, err.getStatus());
    }

    @Test
    void deleteJournalBlocksNonOwnerAndAllowsOwner() {
        JournalRepository journalRepo = mock(JournalRepository.class);
        ReviewRepository reviewRepo = mock(ReviewRepository.class);
        RingkasanRepository ringkasanRepo = mock(RingkasanRepository.class);
        UserHistoryRepository historyRepo = mock(UserHistoryRepository.class);
        SavedJournalRepository savedRepo = mock(SavedJournalRepository.class);
        JournalFileService fileService = mock(JournalFileService.class);
        JournalQueryService queryService = mock(JournalQueryService.class);

        User owner = new User("owner", "h", "Owner", "user");
        owner.setId(10L);
        User stranger = new User("stranger", "h", "Stranger", "user");
        stranger.setId(20L);
        Journal journal = new Journal(owner, "Title", "Owner", "Snip", "Body", "2026");
        journal.setId(55L);
        when(queryService.requireJournal(55L)).thenReturn(journal);
        when(queryService.findJournal(55L)).thenReturn(Optional.of(journal));

        JournalCommandService service = createService(
                journalRepo, reviewRepo, ringkasanRepo, historyRepo, savedRepo,
                mock(UserHistoryService.class), fileService, queryService);

        ApiException forbidden = assertThrows(ApiException.class, () -> service.deleteJournal(55L, stranger));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatus());
        verify(journalRepo, never()).delete(any());

        service.deleteJournal(55L, owner);
        verify(reviewRepo, times(1)).deleteByJournalId(55L);
        verify(ringkasanRepo, times(1)).deleteByJournalId(55L);
        verify(historyRepo, times(1)).deleteByJournalId(55L);
        verify(savedRepo, times(1)).deleteByJournalId(55L);
        verify(journalRepo, times(1)).delete(journal);
    }
}
