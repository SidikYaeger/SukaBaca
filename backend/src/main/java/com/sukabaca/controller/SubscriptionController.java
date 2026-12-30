package com.sukabaca.controller;

import com.sukabaca.model.User;
import com.sukabaca.repository.UserRepository;
import com.sukabaca.security.TokenService;
import com.sukabaca.service.SubscriptionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/subscriptions")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;
    private final UserRepository userRepository;

    public SubscriptionController(SubscriptionService subscriptionService,
                                  UserRepository userRepository) {
        this.subscriptionService = subscriptionService;
        this.userRepository = userRepository;
    }

    @GetMapping("/current")
    public ResponseEntity<?> getCurrentSubscription(HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(subscriptionService.getCurrentSubscriptionDto(actor));
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getSubscriptionByUserId(@PathVariable Long userId, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(subscriptionService.getSubscriptionByUserId(userId, actor));
    }

    @PostMapping("/checkout")
    public ResponseEntity<?> createCheckoutSession(@RequestBody(required = false) Map<String, Object> requestBody,
                                                   HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(subscriptionService.checkout(user, requestBody));
    }

    @PostMapping("/checkout/confirm")
    public ResponseEntity<?> confirmCheckoutSession(@RequestBody(required = false) Map<String, Object> requestBody,
                                                    HttpServletRequest request) {
        User user = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(subscriptionService.confirmCheckout(user, requestBody));
    }

    @PostMapping("/webhook")
    public ResponseEntity<?> handleStripeWebhook(@RequestBody String payload,
                                                 @RequestHeader(value = "Stripe-Signature", required = false) String sigHeader) {
        subscriptionService.handleWebhook(payload, sigHeader);
        return ResponseEntity.ok(Map.of("received", true));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancelSubscription(@PathVariable Long id, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return ResponseEntity.ok(subscriptionService.cancelSubscription(id, actor));
    }

    @PostMapping("/{id}/use-ai")
    public ResponseEntity<?> useAiQuota(@PathVariable Long id, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return toQuotaResponse(subscriptionService.useAiQuota(id, actor));
    }

    @PostMapping("/user/{userId}/use-ai")
    public ResponseEntity<?> useAiQuotaByUser(@PathVariable Long userId, HttpServletRequest request) {
        User actor = TokenService.requireUser(request, userRepository);
        return toQuotaResponse(subscriptionService.useAiQuotaByUser(userId, actor));
    }

    private static ResponseEntity<?> toQuotaResponse(Optional<Integer> remainingOpt) {
        if (remainingOpt.isPresent()) {
            return ResponseEntity.ok(Map.of("status", "success", "remainingUsage", remainingOpt.get()));
        }
        return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "message", "Kuota harian AI telah habis. Silakan upgrade ke paket Pro."
        ));
    }
}
