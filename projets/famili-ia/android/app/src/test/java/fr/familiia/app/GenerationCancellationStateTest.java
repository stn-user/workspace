package fr.familiia.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.concurrent.atomic.AtomicInteger;

import org.junit.Test;

public class GenerationCancellationStateTest {
    @Test
    public void cancellationBeforeWorkerStartsIsNotResetByAnotherRequest() {
        GenerationCancellationState state = new GenerationCancellationState();
        AtomicInteger resets = new AtomicInteger();
        AtomicInteger cancellations = new AtomicInteger();

        long requestId = state.begin(resets::incrementAndGet);
        assertEquals(1L, requestId);
        assertEquals(requestId, state.cancel(cancellations::incrementAndGet));
        assertTrue(state.isCancelled(requestId));
        assertEquals(0L, state.begin(resets::incrementAndGet));
        assertEquals(1, resets.get());
        assertEquals(1, cancellations.get());
        assertFalse(state.complete(requestId));
    }

    @Test
    public void idleCancellationDoesNotInvokeNativeBridge() {
        GenerationCancellationState state = new GenerationCancellationState();
        AtomicInteger cancellations = new AtomicInteger();

        assertEquals(0L, state.cancel(cancellations::incrementAndGet));
        assertEquals(0, cancellations.get());
    }

    @Test
    public void staleCompletionCannotClearANewerRequest() {
        GenerationCancellationState state = new GenerationCancellationState();
        AtomicInteger resets = new AtomicInteger();

        long firstRequest = state.begin(resets::incrementAndGet);
        assertTrue(state.complete(firstRequest));
        long secondRequest = state.begin(resets::incrementAndGet);

        state.finish(firstRequest);
        assertEquals(secondRequest, state.cancel(() -> {}));
        assertTrue(state.isCancelled(secondRequest));
    }
}
