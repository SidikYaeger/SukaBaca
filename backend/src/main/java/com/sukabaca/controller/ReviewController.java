package com.sukabaca.controller;

import com.sukabaca.model.User;
import com.sukabaca.repository.UserRepository;
import com.sukabaca.security.TokenService;
import com.sukabaca.service.ReviewService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;
    private final UserRepository userRepository;

    public ReviewController(ReviewService reviewService, UserRepository userRepository) {
        this.reviewService = reviewService;
        this.userRepository = userRepository;
    }

    @GetMapping("/journal/{journalId}")
    public ResponseEntity<?> getReviewsByJournal(@PathVariable Long journalId) {
        return ResponseEntity.ok(reviewService.getReviewsByJournal(journalId));
    }

    @PostMapping
    public ResponseEntity<?> createReview(@RequestBody Map<String, Object> requestBody,
                                          HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        Long reviewId = reviewService.createReview(user, requestBody);
        return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "Ulasan berhasil disimpan",
                "reviewId", reviewId
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteReview(@PathVariable Long id, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        reviewService.deleteReview(id, actor);
        return ResponseEntity.ok(Map.of("status", "success", "message", "Ulasan berhasil dihapus"));
    }
}
