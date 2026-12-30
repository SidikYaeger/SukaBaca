package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.model.Subscription;
import com.sukabaca.model.User;
import com.sukabaca.repository.SubscriptionRepository;
import com.sukabaca.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SubscriptionServiceTest {

    @Test
    void checkoutFreeDowngradesAndCancelsRemoteStripeSubscription() {
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        StripeGateway stripeGateway = mock(StripeGateway.class);

        User user = new User("budi", "h", "Budi", "user");
        user.setId(5L);
        Subscription proSub = new Subscription(user, "active", "pro", LocalDateTime.now().plusMonths(1), -1);
        proSub.setStripeSubscriptionId("sub_123");
        when(subRepo.findByUserId(5L)).thenReturn(Optional.of(proSub));
        when(subRepo.save(any(Subscription.class))).thenAnswer(inv -> inv.getArgument(0));

        SubscriptionService service = new SubscriptionService(subRepo, mock(UserRepository.class), stripeGateway);
        Map<String, Object> dto = service.checkout(user, Map.of("plan", "free"));

        assertEquals("free", dto.get("rawPlan"));
        assertNull(proSub.getStripeSubscriptionId());
        verify(stripeGateway, times(1)).cancelRemoteSubscription("sub_123");
    }

    @Test
    void useAiQuotaDecrementsAndEnforcesOwnership() {
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        User owner = new User("owner", "h", "Owner", "user");
        owner.setId(1L);
        User other = new User("other", "h", "Other", "user");
        other.setId(2L);

        Subscription sub = new Subscription(owner, "active", "free", LocalDateTime.now().plusMonths(1), 2);
        sub.setSubscriptionId(100L);
        when(subRepo.findById(100L)).thenReturn(Optional.of(sub));
        when(subRepo.save(any(Subscription.class))).thenAnswer(inv -> inv.getArgument(0));

        SubscriptionService service = new SubscriptionService(subRepo, mock(UserRepository.class), mock(StripeGateway.class));

        ApiException forbidden = assertThrows(ApiException.class, () -> service.useAiQuota(100L, other));
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatus());

        assertEquals(Optional.of(1), service.useAiQuota(100L, owner));
        assertEquals(Optional.of(0), service.useAiQuota(100L, owner));
        assertEquals(Optional.empty(), service.useAiQuota(100L, owner));
    }
}
