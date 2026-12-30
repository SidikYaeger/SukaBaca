package com.sukabaca.service;

import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.checkout.SessionCreateParams;
import com.sukabaca.exception.ApiException;
import com.sukabaca.model.User;
import com.sukabaca.security.EnvLoader;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class StripeGateway {

    private static final String DEFAULT_STRIPE_PRICE_PRO = "price_1UesMDCtu6Uo3JBpGgqbA8Wx";
    private static final String DEFAULT_FRONTEND_URL = "http://localhost:5173";

    public Session createProCheckoutSession(User user) {
        Stripe.apiKey = requireStripeSecretKey();
        String priceId = EnvLoader.get("STRIPE_PRICE_PRO");
        if (priceId == null || priceId.isBlank()) {
            priceId = DEFAULT_STRIPE_PRICE_PRO;
        }
        String frontendUrl = resolveFrontendUrl();
        try {
            SessionCreateParams params = SessionCreateParams.builder()
                    .setMode(SessionCreateParams.Mode.SUBSCRIPTION)
                    .setSuccessUrl(frontendUrl + "/upload?checkout=success&session_id={CHECKOUT_SESSION_ID}")
                    .setCancelUrl(frontendUrl + "/upload?checkout=cancel")
                    .setClientReferenceId(String.valueOf(user.getId()))
                    .putMetadata("userId", String.valueOf(user.getId()))
                    .putMetadata("username", user.getUsername())
                    .putMetadata("plan", "pro")
                    .addLineItem(SessionCreateParams.LineItem.builder()
                            .setPrice(priceId)
                            .setQuantity(1L)
                            .build())
                    .build();
            return Session.create(params);
        } catch (StripeException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Gagal membuat sesi pembayaran Stripe: " + e.getMessage());
        }
    }

    public Session retrieveSession(String sessionId) {
        Stripe.apiKey = requireStripeSecretKey();
        try {
            return Session.retrieve(sessionId);
        } catch (StripeException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Gagal memverifikasi pembayaran Stripe: " + e.getMessage());
        }
    }

    public Event constructWebhookEvent(String payload, String sigHeader) {
        String webhookSecret = EnvLoader.get("STRIPE_WEBHOOK_SECRET");
        if (webhookSecret == null || webhookSecret.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "STRIPE_WEBHOOK_SECRET belum dikonfigurasi");
        }
        if (sigHeader == null || sigHeader.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Header Stripe-Signature tidak ditemukan");
        }
        try {
            return Webhook.constructEvent(payload, sigHeader, webhookSecret);
        } catch (SignatureVerificationException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Signature webhook Stripe tidak valid");
        }
    }

    public void cancelRemoteSubscription(String stripeSubId) {
        String secretKey = EnvLoader.get("STRIPE_SECRET_KEY");
        if (stripeSubId == null || stripeSubId.isBlank() || secretKey == null || secretKey.isBlank()) {
            return;
        }
        Stripe.apiKey = secretKey;
        try {
            com.stripe.model.Subscription remote = com.stripe.model.Subscription.retrieve(stripeSubId);
            if (!"canceled".equalsIgnoreCase(remote.getStatus())) {
                remote.cancel();
            }
        } catch (StripeException ignored) {
            // Proceed with local downgrade if already canceled or missing in sandbox
        }
    }

    public String requireStripeSecretKey() {
        String secretKey = EnvLoader.get("STRIPE_SECRET_KEY");
        if (secretKey == null || secretKey.isBlank()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "STRIPE_SECRET_KEY belum diatur. Tambahkan STRIPE_SECRET_KEY=sk_test_... di file .env lalu restart backend."
            );
        }
        return secretKey;
    }

    public String resolveFrontendUrl() {
        String configured = EnvLoader.get("FRONTEND_URL");
        if (configured != null && !configured.isBlank()) {
            return configured.endsWith("/") ? configured.substring(0, configured.length() - 1) : configured;
        }
        return DEFAULT_FRONTEND_URL;
    }
}
