package com.sukabaca.service;

import com.sukabaca.exception.ApiException;
import com.sukabaca.exception.ContextLengthExceededException;
import com.sukabaca.model.Journal;
import com.sukabaca.model.Ringkasan;
import com.sukabaca.model.Subscription;
import com.sukabaca.model.User;
import com.sukabaca.repository.RingkasanRepository;
import com.sukabaca.repository.SubscriptionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class AiSummarizationServiceTest {

    @Test
    void resolveAndAuthorizeModelBlocksFreeUserFromProModel() {
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        User user = new User("freeuser", "h", "Free", "user");
        user.setId(1L);
        Subscription freeSub = new Subscription(user, "active", "free", LocalDateTime.now().plusMonths(1), 5);
        when(subRepo.findByUserId(1L)).thenReturn(Optional.of(freeSub));

        AiSummarizationService service = new AiSummarizationService(
                mock(DocumentTextExtractor.class), mock(RingkasanRepository.class),
                subRepo, mock(UserHistoryService.class), mock(AiProviderClient.class));

        ApiException ex = assertThrows(ApiException.class,
                () -> service.resolveAndAuthorizeModel(AiSummarizationService.PRO_LABEL, user));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void multiChunkSummarizationRunsInParallelAndPreservesOrder() {
        DocumentTextExtractor extractor = mock(DocumentTextExtractor.class);
        RingkasanRepository ringkasanRepo = mock(RingkasanRepository.class);
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        UserHistoryService historyService = mock(UserHistoryService.class);
        AiProviderClient provider = mock(AiProviderClient.class);

        User user = new User("prouser", "h", "Pro", "user");
        user.setId(2L);
        Subscription proSub = new Subscription(user, "active", "pro", LocalDateTime.now().plusMonths(1), -1);
        Journal journal = new Journal(user, "Long Paper", "Author", "Snip", "Content", "2026");
        journal.setId(11L);

        String longText = "Paragraf akademik panjang. ".repeat(11_500); // > 280k chars -> 3 chunks
        when(extractor.extractDocumentText(journal)).thenReturn(longText);
        when(subRepo.findByUserId(2L)).thenReturn(Optional.of(proSub));
        when(subRepo.save(any(Subscription.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ringkasanRepo.save(any(Ringkasan.class))).thenAnswer(inv -> inv.getArgument(0));

        when(provider.callAiApi(anyString(), any(), any(), anyString())).thenAnswer(inv -> {
            String stage = inv.getArgument(3);
            if ("sintesis akhir".equals(stage)) {
                String prompt = inv.getArgument(0);
                int idx1 = prompt.indexOf("[Bagian 1/3]");
                int idx2 = prompt.indexOf("[Bagian 2/3]");
                int idx3 = prompt.indexOf("[Bagian 3/3]");
                assertTrue(idx1 >= 0 && idx2 > idx1 && idx3 > idx2, "Chunks must remain in order: " + prompt.substring(0, Math.min(200, prompt.length())));
                return "RINGKASAN FINAL TERPADU";
            }
            Thread.sleep(25);
            return "Poin dari " + stage;
        });

        AiSummarizationService service = new AiSummarizationService(extractor, ringkasanRepo, subRepo, historyService, provider);
        Ringkasan result = service.summarizeSynchronously(journal, user, AiSummarizationService.PRO_LABEL);

        assertEquals("RINGKASAN FINAL TERPADU", result.getIsi());
        verify(provider, times(4)).callAiApi(anyString(), any(), any(), anyString()); // 3 chunks + 1 synthesis
        verify(historyService, times(1)).recordLatest(user, journal, "SUMMARIZED");
    }

    @Test
    void autoSplitRetriesWhenContextLengthExceeded() {
        DocumentTextExtractor extractor = mock(DocumentTextExtractor.class);
        RingkasanRepository ringkasanRepo = mock(RingkasanRepository.class);
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        AiProviderClient provider = mock(AiProviderClient.class);

        User user = new User("u3", "h", "User 3", "user");
        user.setId(3L);
        Subscription sub = new Subscription(user, "active", "free", LocalDateTime.now().plusMonths(1), 5);
        Journal journal = new Journal(user, "Dense Paper", "Author", "Snip", "Content", "2026");
        journal.setId(12L);

        when(extractor.extractDocumentText(journal)).thenReturn("Kalimat ilmiah padat. ".repeat(600));
        when(subRepo.findByUserId(3L)).thenReturn(Optional.of(sub));
        when(subRepo.save(any(Subscription.class))).thenAnswer(inv -> inv.getArgument(0));
        when(ringkasanRepo.save(any(Ringkasan.class))).thenAnswer(inv -> inv.getArgument(0));

        AtomicInteger calls = new AtomicInteger(0);
        when(provider.callAiApi(anyString(), any(), any(), anyString())).thenAnswer(inv -> {
            int n = calls.incrementAndGet();
            if (n == 1) {
                throw new ContextLengthExceededException("too long");
            }
            return "Sub-ringkasan " + n;
        });

        AiSummarizationService service = new AiSummarizationService(
                extractor, ringkasanRepo, subRepo, mock(UserHistoryService.class), provider);
        Ringkasan res = service.summarizeSynchronously(journal, user, AiSummarizationService.BASIC_LABEL);

        assertEquals("Sub-ringkasan 2\n\nSub-ringkasan 3", res.getIsi());
        assertEquals(3, calls.get());
    }
}
