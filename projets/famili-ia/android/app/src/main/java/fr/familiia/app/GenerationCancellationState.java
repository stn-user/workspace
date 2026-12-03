package fr.familiia.app;

final class GenerationCancellationState {
    private long nextRequestId;
    private long activeRequestId;
    private long cancelledRequestId;

    synchronized long begin(Runnable resetNativeCancellation) {
        if (activeRequestId != 0) return 0;
        resetNativeCancellation.run();
        nextRequestId++;
        if (nextRequestId == 0) nextRequestId++;
        activeRequestId = nextRequestId;
        cancelledRequestId = 0;
        return activeRequestId;
    }

    synchronized long cancel(Runnable signalNativeCancellation) {
        if (activeRequestId == 0) return 0;
        cancelledRequestId = activeRequestId;
        signalNativeCancellation.run();
        return activeRequestId;
    }

    synchronized boolean isCancelled(long requestId) {
        return activeRequestId == requestId && cancelledRequestId == requestId;
    }

    synchronized boolean complete(long requestId) {
        if (activeRequestId != requestId) return false;
        boolean wasCancelled = cancelledRequestId == requestId;
        activeRequestId = 0;
        cancelledRequestId = 0;
        return !wasCancelled;
    }

    synchronized void finish(long requestId) {
        if (activeRequestId == requestId) {
            activeRequestId = 0;
            cancelledRequestId = 0;
        }
    }
}
