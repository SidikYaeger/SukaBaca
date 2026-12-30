package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.Review;
import com.sukabaca.model.User;
import com.sukabaca.repository.JournalRepository;
import com.sukabaca.repository.ReviewRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final JournalRepository journalRepository;

    public ReviewService(ReviewRepository reviewRepository, JournalRepository journalRepository) {
        this.reviewRepository = reviewRepository;
        this.journalRepository = journalRepository;
    }

    public Map<String, Object> getReviewsByJournal(Long journalId) {
        List<Review> reviews = reviewRepository.findByJournalId(journalId);
        return Map.of(
                "journalId", journalId,
                "totalReviews", reviews.size(),
                "averageRating", Review.hitungRataRataRating(reviews),
                "reviews", reviews
        );
    }

    public Long createReview(User user, Map<String, Object> body) {
        if (body == null || !body.containsKey("journalId") || !body.containsKey("rating")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "journalId dan rating wajib diisi");
        }
        long journalId = parseLongField(body.get("journalId"));
        int rating = parseRating(body.get("rating"));
        String komentar = validateComment(body.get("komentar"));

        Journal journal = journalRepository.findById(journalId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Jurnal tidak ditemukan"));
        Review review = new Review(user, journal, rating, komentar);
        reviewRepository.save(review);
        return review.getReviewId();
    }

    public void deleteReview(Long id, User actor) {
        Review review = reviewRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Ulasan tidak ditemukan"));
        boolean isOwner = review.getUser() != null && review.getUser().getId().equals(actor.getId());
        boolean isAdmin = "admin".equalsIgnoreCase(actor.getRole());
        if (!isOwner && !isAdmin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Anda hanya dapat menghapus ulasan Anda sendiri");
        }
        review.hapusReview();
        reviewRepository.delete(review);
    }

    private static long parseLongField(Object raw) {
        try {
            return Long.parseLong(String.valueOf(raw));
        } catch (NumberFormatException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Format journalId atau rating harus berupa angka");
        }
    }

    private static int parseRating(Object raw) {
        int rating;
        try {
            rating = Integer.parseInt(String.valueOf(raw));
        } catch (NumberFormatException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Format journalId atau rating harus berupa angka");
        }
        if (rating < 1 || rating > 5) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Rating harus antara 1 sampai 5 bintang");
        }
        return rating;
    }

    private static String validateComment(Object raw) {
        String komentar = raw != null ? String.valueOf(raw).trim() : "";
        if (komentar.length() < 3 || komentar.length() > 2000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Komentar harus terdiri dari 3–2000 karakter");
        }
        return komentar;
    }
}
