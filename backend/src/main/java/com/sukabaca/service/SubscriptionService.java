package com.sukabaca.service;

import com.stripe.model.Event;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Subscription;
import com.sukabaca.model.User;
import com.sukabaca.repository.SubscriptionRepository;
import com.sukabaca.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class SubscriptionService {

    public static final int FREE_DAILY_QUOTA = 10;

    private final SubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;
    private final StripeGateway stripeGateway;

    public SubscriptionService(SubscriptionRepository subscriptionRepository,
                               UserRepository userRepository,
                               StripeGateway stripeGateway) {
        this.subscriptionRepository = subscriptionRepository;
        this.userRepository = userRepository;
        this.stripeGateway = stripeGateway;
    }

    public Map<String, Object> getCurrentSubscriptionDto(User actor) {
        return toSubscriptionDto(getOrCreateSubscription(actor));
    }

    public Subscription getSubscriptionByUserId(Long userId, User actor) {
        assertSelfOrAdmin(userId, actor, "Tidak diizinkan melihat langganan pengguna lain");
        Optional<Subscription> subOpt = subscriptionRepository.findByUserId(userId);
        if (subOpt.isPresent()) {
            Subscription sub = subOpt.get();
            if (sub.refreshDailyQuotaIfNeeded()) {
                subscriptionRepository.save(sub);
            }
            return sub;
        }
        return subscriptionRepository.save(
                new Subscription(actor, "active", "free", LocalDateTime.now().plusMonths(1), FREE_DAILY_QUOTA));
    }

    public Map<String, Object> checkout(User user, Map<String, Object> requestBody) {
        return checkout(user, requestBody, null);
    }

    public Map<String, Object> checkout(User user, Map<String, Object> requestBody, String requestOrigin) {
        String requestedPlan = parseRequestedPlan(requestBody);
        if ("free".equals(requestedPlan)) {
            Subscription sub = downgradeToFree(getOrCreateSubscription(user));
            return toSubscriptionDto(sub);
        }
        Session session = requestOrigin != null && !requestOrigin.isBlank()
                ? stripeGateway.createProCheckoutSession(user, requestOrigin)
                : stripeGateway.createProCheckoutSession(user);
        Subscription sub = getOrCreateSubscription(user);
        sub.createCheckoutSession();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("status", "success");
        out.put("checkoutUrl", session.getUrl());
        out.put("sessionId", session.getId());
        return out;
    }

    public Map<String, Object> confirmCheckout(User user, Map<String, Object> requestBody) {
        String sessionId = (requestBody != null && requestBody.get("sessionId") != null)
                ? String.valueOf(requestBody.get("sessionId")).trim()
                : "";
        if (sessionId.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "sessionId wajib diisi");
        }
        Session session = stripeGateway.retrieveSession(sessionId);
        verifyCheckoutOwnership(session, user);
        ensureSessionPaid(session);
        return toSubscriptionDto(activateProSubscription(user, session.getCustomer(), session.getSubscription()));
    }

    public void handleWebhook(String payload, String sigHeader) {
        Event event = stripeGateway.constructWebhookEvent(payload, sigHeader);
        Optional<StripeObject> objOpt = event.getDataObjectDeserializer().getObject();
        if (objOpt.isEmpty()) {
            return;
        }
        StripeObject dataObj = objOpt.get();
        if ("checkout.session.completed".equals(event.getType()) && dataObj instanceof Session session) {
            handleCheckoutCompleted(session);
        } else if ("customer.subscription.deleted".equals(event.getType())
                && dataObj instanceof com.stripe.model.Subscription stripeSub) {
            handleSubscriptionDeleted(stripeSub);
        }
    }

    public Map<String, Object> cancelSubscription(Long id, User actor) {
        Subscription sub = requireSubscription(id);
        assertSelfOrAdmin(sub.getUser().getId(), actor, "Tidak diizinkan membatalkan langganan ini");
        downgradeToFree(sub);
        Map<String, Object> dto = toSubscriptionDto(sub);
        dto.put("statusMessage", "Langganan Pro dibatalkan. Akun kembali ke paket Free.");
        return dto;
    }

    public Optional<Integer> useAiQuota(Long id, User actor) {
        Subscription sub = requireSubscription(id);
        assertSelfOrAdmin(sub.getUser().getId(), actor, "Akses kuota ditolak");
        return tryConsume(sub);
    }

    public Optional<Integer> useAiQuotaByUser(Long userId, User actor) {
        assertSelfOrAdmin(userId, actor, "Akses kuota ditolak");
        return tryConsume(getOrCreateSubscription(actor));
    }

    public Subscription getOrCreateSubscription(User user) {
        Optional<Subscription> subOpt = subscriptionRepository.findByUserId(user.getId());
        if (subOpt.isPresent()) {
            Subscription sub = subOpt.get();
            if (sub.refreshDailyQuotaIfNeeded()) {
                subscriptionRepository.save(sub);
            }
            return sub;
        }
        return subscriptionRepository.save(
                new Subscription(user, "active", "free", LocalDateTime.now().plusMonths(1), FREE_DAILY_QUOTA));
    }

    public Map<String, Object> toSubscriptionDto(Subscription sub) {
        boolean proActive = sub.isProActive();
        int remaining = proActive ? 9999 : Math.max(0, sub.getUsage() != null ? sub.getUsage() : FREE_DAILY_QUOTA);
        int dailyQuota = proActive ? 9999 : FREE_DAILY_QUOTA;
        int usedToday = proActive ? 0 : Math.max(0, FREE_DAILY_QUOTA - remaining);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", sub.getSubscriptionId());
        dto.put("subscriptionId", sub.getSubscriptionId());
        dto.put("plan", proActive ? "Ultra Academic Pro" : "Free Access");
        dto.put("rawPlan", proActive ? "pro" : "free");
        dto.put("status", sub.getStatus());
        dto.put("dailyQuota", dailyQuota);
        dto.put("usedToday", usedToday);
        dto.put("remainingUsage", proActive ? -1 : remaining);
        dto.put("periodEnd", sub.getCurrentPeriodEnd() != null ? sub.getCurrentPeriodEnd().toString() : null);
        return dto;
    }

    private Subscription requireSubscription(Long id) {
        return subscriptionRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Langganan tidak ditemukan"));
    }

    private Optional<Integer> tryConsume(Subscription sub) {
        if (sub.decrementUsage()) {
            subscriptionRepository.save(sub);
            return Optional.of(sub.getUsage());
        }
        return Optional.empty();
    }

    private Subscription downgradeToFree(Subscription sub) {
        stripeGateway.cancelRemoteSubscription(sub.getStripeSubscriptionId());
        sub.cancelSubscription();
        sub.setStripeSubscriptionId(null);
        return subscriptionRepository.save(sub);
    }

    private Subscription activateProSubscription(User user, String customerId, String stripeSubId) {
        Subscription sub = subscriptionRepository.findByUserId(user.getId())
                .orElse(new Subscription(user, "active", "pro", LocalDateTime.now().plusMonths(1), -1));
        sub.setStatus("active");
        sub.setPlan("pro");
        sub.setCurrentPeriodEnd(LocalDateTime.now().plusMonths(1));
        sub.setUsage(-1);
        if (customerId != null && !customerId.isBlank()) {
            sub.setStripeCustomerId(customerId);
        }
        if (stripeSubId != null && !stripeSubId.isBlank()) {
            sub.setStripeSubscriptionId(stripeSubId);
        }
        return subscriptionRepository.save(sub);
    }

    private void handleCheckoutCompleted(Session session) {
        String userIdStr = session.getClientReferenceId();
        if ((userIdStr == null || userIdStr.isBlank()) && session.getMetadata() != null) {
            userIdStr = session.getMetadata().get("userId");
        }
        if (userIdStr == null || userIdStr.isBlank()) {
            return;
        }
        try {
            Long uid = Long.parseLong(userIdStr);
            userRepository.findById(uid).ifPresent(user -> {
                Subscription sub = activateProSubscription(user, session.getCustomer(), session.getSubscription());
                sub.handleWebhook();
            });
        } catch (NumberFormatException ignored) {}
    }

    private void handleSubscriptionDeleted(com.stripe.model.Subscription stripeSub) {
        subscriptionRepository.findByStripeSubscriptionId(stripeSub.getId()).ifPresent(sub -> {
            sub.cancelSubscription();
            sub.setStripeSubscriptionId(null);
            sub.handleWebhook();
            subscriptionRepository.save(sub);
        });
    }

    private static String parseRequestedPlan(Map<String, Object> requestBody) {
        String rawPlan = (requestBody != null && requestBody.containsKey("plan"))
                ? String.valueOf(requestBody.get("plan")).trim().toLowerCase(Locale.ROOT)
                : "pro";
        String plan = rawPlan.contains("pro") ? "pro" : rawPlan;
        if (!"pro".equals(plan) && !"free".equals(plan)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Paket langganan harus 'free' atau 'pro'");
        }
        return plan;
    }

    private static void verifyCheckoutOwnership(Session session, User user) {
        String refUserId = session.getClientReferenceId();
        if (refUserId != null && !refUserId.equals(String.valueOf(user.getId())) && !"admin".equalsIgnoreCase(user.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Sesi pembayaran tidak cocok dengan akun Anda");
        }
    }

    private static void ensureSessionPaid(Session session) {
        String paymentStatus = session.getPaymentStatus();
        boolean isPaid = "paid".equalsIgnoreCase(paymentStatus) || "no_payment_required".equalsIgnoreCase(paymentStatus);
        boolean isComplete = "complete".equalsIgnoreCase(session.getStatus());
        if (!isPaid && !isComplete) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "Pembayaran belum selesai di Stripe");
        }
    }

    private static void assertSelfOrAdmin(Long targetUserId, User actor, String message) {
        if (!actor.getId().equals(targetUserId) && !"admin".equalsIgnoreCase(actor.getRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, message);
        }
    }
}
