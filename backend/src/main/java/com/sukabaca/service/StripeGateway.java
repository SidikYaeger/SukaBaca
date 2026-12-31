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

import java.net.URI;
import java.util.Locale;

@Component
public class StripeGateway {

    private static final String DEFAULT_STRIPE_PRICE_PRO = "price_1UesMDCtu6Uo3JBpGgqbA8Wx";
    private static final String DEFAULT_FRONTEND_URL = "http://localhost:5173";

    public Session createProCheckoutSession(User user) {
        return createProCheckoutSession(user, null);
    }

    public Session createProCheckoutSession(User user, String requestOrigin) {
        Stripe.apiKey = requireStripeSecretKey();
        String priceId = EnvLoader.get("STRIPE_PRICE_PRO");
        if (priceId == null || priceId.isBlank()) {
            priceId = DEFAULT_STRIPE_PRICE_PRO;
        }
        String frontendUrl = resolveFrontendUrl(requestOrigin);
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
        return resolveFrontendUrl(null);
    }

    public String resolveFrontendUrl(String requestOrigin) {
        String configured = normalizeOrigin(EnvLoader.get("FRONTEND_URL"));
        String candidate = normalizeOrigin(requestOrigin);
        if (candidate != null && isAllowedReturnOrigin(candidate, configured)) {
            return candidate;
        }
        if (configured != null) {
            return configured;
        }
        return DEFAULT_FRONTEND_URL;
    }

    private static String normalizeOrigin(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(raw.trim());
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null) {
                return null;
            }
            scheme = scheme.toLowerCase(Locale.ROOT);
            if (!"http".equals(scheme) && !"https".equals(scheme)) {
                return null;
            }
            int port = uri.getPort();
            boolean defaultPort = port == -1
                    || ("http".equals(scheme) && port == 80)
                    || ("https".equals(scheme) && port == 443);
            return scheme + "://" + host.toLowerCase(Locale.ROOT) + (defaultPort ? "" : ":" + port);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static boolean isAllowedReturnOrigin(String origin, String configuredOrigin) {
        if (origin.equalsIgnoreCase(configuredOrigin)) {
            return true;
        }
        try {
            URI uri = URI.create(origin);
            String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
            String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
            if ("localhost".equals(host) || "127.0.0.1".equals(host)) {
                return true;
            }
            return "https".equals(scheme) && (
                    host.endsWith(".ngrok-free.dev")
                    || host.endsWith(".ngrok-free.app")
                    || host.endsWith(".ngrok.io")
            );
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
