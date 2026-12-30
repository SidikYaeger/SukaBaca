package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.*;
import com.sukabaca.repository.*;
import com.sukabaca.security.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.*;

@Service
public class JournalQueryService {

    private final JournalRepository journalRepository;
    private final ReviewRepository reviewRepository;
    private final RingkasanRepository ringkasanRepository;
    private final SavedJournalRepository savedJournalRepository;
    private final UserHistoryRepository userHistoryRepository;
    private final UserRepository userRepository;
    private final SummaryPdfService summaryPdfService;
    private final JournalMapper mapper;

    public JournalQueryService(JournalRepository journalRepository,
                               ReviewRepository reviewRepository,
                               RingkasanRepository ringkasanRepository,
                               SavedJournalRepository savedJournalRepository,
                               UserHistoryRepository userHistoryRepository,
                               UserRepository userRepository,
                               SummaryPdfService summaryPdfService,
                               JournalMapper mapper) {
        this.journalRepository = journalRepository;
        this.reviewRepository = reviewRepository;
        this.ringkasanRepository = ringkasanRepository;
        this.savedJournalRepository = savedJournalRepository;
        this.userHistoryRepository = userHistoryRepository;
        this.userRepository = userRepository;
        this.summaryPdfService = summaryPdfService;
        this.mapper = mapper;
    }

    public record GeneratedPdf(byte[] bytes, String journalTitle) {}

    public List<Map<String, Object>> getAllJournals(String search, Long userId, HttpServletRequest request) {
        List<Journal> list = fetchJournals(search, userId);
        Set<Long> savedIds = resolveSavedIds(request);
        Map<Long, JournalRatingStats> statsMap = fetchRatingStats(list);
        List<Map<String, Object>> dtos = new ArrayList<>(list.size());
        for (Journal j : list) {
            dtos.add(mapper.toJournalDto(j, savedIds, statsMap.get(j.getId())));
        }
        return dtos;
    }

    public Optional<Map<String, Object>> getJournalById(Long id, HttpServletRequest request) {
        Set<Long> savedIds = resolveSavedIds(request);
        return journalRepository.findById(id).map(j -> {
            JournalRatingStats stats = fetchSingleRatingStats(j.getId());
            return mapper.toJournalDto(j, savedIds, stats);
        });
    }

    public Optional<Journal> findJournal(Long id) {
        return journalRepository.findById(id);
    }

    public Journal requireJournal(Long id) {
        return journalRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Jurnal tidak ditemukan"));
    }

    public Map<String, Object> smartSearch(SmartSearch searchCriteria, HttpServletRequest request) {
        List<Journal> allJournals = journalRepository.findAll();
        List<Journal> filtered = searchCriteria == null ? allJournals : searchCriteria.applyFilterAndSort(allJournals);
        Set<Long> savedIds = resolveSavedIds(request);
        Map<Long, JournalRatingStats> statsMap = fetchRatingStats(filtered);

        Double minRating = searchCriteria != null ? searchCriteria.getMinRating() : null;
        List<Map<String, Object>> dtos = buildFilteredDtos(filtered, savedIds, statsMap, minRating);
        maybeSortByRating(dtos, searchCriteria);

        return Map.of(
                "total", dtos.size(),
                "journals", dtos,
                "yearCounts", computeYearCounts(allJournals),
                "ratingSummary", mapper.buildRatingSummary(dtos, statsMap)
        );
    }

    public List<Map<String, Object>> getUserHistory(User user) {
        Set<Long> savedIds = resolveSavedIdsForUser(user.getId());
        List<UserHistory> rows = userHistoryRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
        Map<Long, JournalRatingStats> statsMap = fetchRatingStats(rows.stream().map(UserHistory::getJournal).toList());
        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (UserHistory h : rows) {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("historyId", h.getId());
            entry.put("actionType", h.getActionType());
            entry.put("createdAt", h.getCreatedAt().toString());
            entry.put("journal", mapper.toJournalDto(h.getJournal(), savedIds, statsMap.get(h.getJournal().getId())));
            result.add(entry);
        }
        return result;
    }

    public List<Map<String, Object>> getSavedJournals(User user) {
        Set<Long> savedIds = resolveSavedIdsForUser(user.getId());
        List<SavedJournal> rows = savedJournalRepository.findByUserIdOrderBySavedAtDesc(user.getId());
        Map<Long, JournalRatingStats> statsMap = fetchRatingStats(rows.stream().map(SavedJournal::getJournal).toList());
        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (SavedJournal s : rows) {
            Map<String, Object> dto = mapper.toJournalDto(s.getJournal(), savedIds, statsMap.get(s.getJournal().getId()));
            dto.put("savedAt", s.getSavedAt() != null ? s.getSavedAt().toString() : null);
            result.add(dto);
        }
        return result;
    }

    public List<Ringkasan> getRingkasanByJournalId(Long journalId) {
        return ringkasanRepository.findByJournalId(journalId);
    }

    public GeneratedPdf generateRingkasanPdf(Long journalId) {
        Journal journal = requireJournal(journalId);
        Ringkasan ringkasan = ringkasanRepository.findTopByJournalIdOrderByTanggalDibuatDesc(journalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ringkasan AI belum tersedia"));
        try {
            return new GeneratedPdf(summaryPdfService.generateSummaryPdf(journal, ringkasan), journal.getTitle());
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Gagal membuat dokumen PDF ringkasan");
        }
    }

    public Map<Long, JournalRatingStats> fetchRatingStats(List<Journal> journals) {
        if (journals == null || journals.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Long> ids = journals.stream().map(Journal::getId).filter(Objects::nonNull).distinct().toList();
        if (ids.isEmpty()) {
            return Collections.emptyMap();
        }
        return JournalRatingStats.fromGroupedCounts(reviewRepository.countRatingsByJournalIds(ids));
    }

    public JournalRatingStats fetchSingleRatingStats(Long journalId) {
        if (journalId == null) {
            return JournalRatingStats.empty();
        }
        Map<Long, JournalRatingStats> map = JournalRatingStats.fromGroupedCounts(
                reviewRepository.countRatingsByJournalIds(List.of(journalId))
        );
        return map.getOrDefault(journalId, JournalRatingStats.empty());
    }

    public Set<Long> resolveSavedIds(HttpServletRequest request) {
        return TokenService.optionalUser(request, userRepository)
                .map(u -> resolveSavedIdsForUser(u.getId()))
                .orElse(Collections.emptySet());
    }

    public Set<Long> resolveSavedIdsForUser(Long userId) {
        List<Long> ids = savedJournalRepository.findJournalIdsByUserId(userId);
        return ids.isEmpty() ? Collections.emptySet() : new HashSet<>(ids);
    }

    private List<Journal> fetchJournals(String search, Long userId) {
        if (userId != null) {
            return journalRepository.findByUserId(userId);
        }
        if (search != null && !search.trim().isEmpty()) {
            return journalRepository.findByTitleContainingIgnoreCase(search.trim());
        }
        return journalRepository.findAll();
    }

    private List<Map<String, Object>> buildFilteredDtos(List<Journal> filtered, Set<Long> savedIds,
                                                        Map<Long, JournalRatingStats> statsMap, Double minRating) {
        List<Map<String, Object>> dtos = new ArrayList<>(filtered.size());
        for (Journal j : filtered) {
            JournalRatingStats stats = statsMap.getOrDefault(j.getId(), JournalRatingStats.empty());
            if (minRating != null && minRating > 0 && stats.averageRating() < minRating) {
                continue;
            }
            dtos.add(mapper.toJournalDto(j, savedIds, stats));
        }
        return dtos;
    }

    private static void maybeSortByRating(List<Map<String, Object>> dtos, SmartSearch criteria) {
        if (criteria == null || !"rating".equalsIgnoreCase(criteria.getSortBy())) {
            return;
        }
        boolean asc = "ASC".equalsIgnoreCase(criteria.getSortOrder());
        dtos.sort((a, b) -> {
            double ra = ((Number) a.get("averageRating")).doubleValue();
            double rb = ((Number) b.get("averageRating")).doubleValue();
            return asc ? Double.compare(ra, rb) : Double.compare(rb, ra);
        });
    }

    private static Map<String, Long> computeYearCounts(List<Journal> allJournals) {
        Map<String, Long> yearCounts = new TreeMap<>();
        for (Journal j : allJournals) {
            String y = j.getPublishDate();
            if (y != null && y.trim().length() >= 4) {
                yearCounts.merge(y.trim().substring(0, 4), 1L, Long::sum);
            }
        }
        return yearCounts;
    }
}
