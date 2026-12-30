package com.sukabaca.service;

import com.sukabaca.model.Journal;
import com.sukabaca.model.SmartSearch;
import com.sukabaca.model.User;
import com.sukabaca.repository.*;
import com.sukabaca.security.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.*;

class JournalQueryServiceTest {

    @Test
    @SuppressWarnings("unchecked")
    void getAllJournalsAndSmartSearchEliminateNPlusOneQueries() {
        JournalRepository journalRepo = mock(JournalRepository.class);
        ReviewRepository reviewRepo = mock(ReviewRepository.class);
        RingkasanRepository ringkasanRepo = mock(RingkasanRepository.class);
        SavedJournalRepository savedRepo = mock(SavedJournalRepository.class);
        UserHistoryRepository historyRepo = mock(UserHistoryRepository.class);
        UserRepository userRepo = mock(UserRepository.class);
        SummaryPdfService pdfService = mock(SummaryPdfService.class);

        User owner = new User("sidik", "hash", "Sidik", "user");
        owner.setId(7L);
        String token = TokenService.createToken(owner);

        HttpServletRequest req = mock(HttpServletRequest.class);
        when(req.getHeader("Authorization")).thenReturn("Bearer " + token);
        when(userRepo.findById(7L)).thenReturn(Optional.of(owner));
        when(savedRepo.findJournalIdsByUserId(7L)).thenReturn(List.of(1L, 5L));

        List<Journal> journals = new ArrayList<>();
        for (long i = 1; i <= 200; i++) {
            Journal j = new Journal(owner, "Paper " + i, "Author " + (i % 5), "Snippet " + i, "Content " + i,
                    String.valueOf(2020 + (i % 7)));
            j.setId(i);
            j.setCategory(i % 2 == 0 ? "AI" : "Networks");
            j.setViews(i * 10);
            journals.add(j);
        }

        when(journalRepo.findAll()).thenReturn(journals);
        List<Object[]> groupedRows = List.of(
                new Object[]{1L, 5, 2L},
                new Object[]{1L, 4, 2L},
                new Object[]{2L, 3, 1L}
        );
        when(reviewRepo.countRatingsByJournalIds(anyCollection())).thenReturn(groupedRows);

        JournalQueryService service = new JournalQueryService(
                journalRepo, reviewRepo, ringkasanRepo, savedRepo, historyRepo, userRepo, pdfService, new JournalMapper());

        List<Map<String, Object>> allDtos = service.getAllJournals(null, null, req);
        assertEquals(200, allDtos.size());
        assertEquals(4.5, allDtos.get(0).get("averageRating"));
        assertEquals(4, allDtos.get(0).get("reviewCount"));
        assertEquals(true, allDtos.get(0).get("isSaved"));
        assertEquals(false, allDtos.get(1).get("isSaved"));

        verify(reviewRepo, times(1)).countRatingsByJournalIds(anyCollection());
        verify(reviewRepo, never()).findByJournalId(anyLong());
        verify(savedRepo, times(1)).findJournalIdsByUserId(7L);
        verify(savedRepo, never()).findByUserIdOrderBySavedAtDesc(anyLong());

        clearInvocations(reviewRepo, savedRepo);

        SmartSearch criteria = new SmartSearch();
        criteria.setCategory("AI");
        criteria.setSortBy("rating");
        criteria.setSortOrder("DESC");
        Map<String, Object> searchResult = service.smartSearch(criteria, req);

        assertEquals(100, searchResult.get("total"));
        Map<String, Object> ratingSummary = (Map<String, Object>) searchResult.get("ratingSummary");
        assertEquals(1L, ratingSummary.get("totalReviews"));
        assertEquals(3.0, ratingSummary.get("averageRating"));
        Map<String, Long> yearCounts = (Map<String, Long>) searchResult.get("yearCounts");
        assertFalse(yearCounts.isEmpty());

        verify(reviewRepo, times(1)).countRatingsByJournalIds(anyCollection());
        verify(reviewRepo, never()).findByJournalId(anyLong());
        verify(savedRepo, times(1)).findJournalIdsByUserId(7L);
    }
}
