package com.sukabaca.repository;

import com.sukabaca.model.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    List<Review> findByJournalId(Long journalId);
    List<Review> findByUserId(Long userId);
    void deleteByJournalId(Long journalId);

    @Query("SELECT r.journal.id, r.rating, COUNT(r) FROM Review r " +
           "WHERE r.journal.id IN :journalIds AND r.rating IS NOT NULL " +
           "GROUP BY r.journal.id, r.rating")
    List<Object[]> countRatingsByJournalIds(@Param("journalIds") Collection<Long> journalIds);
}
