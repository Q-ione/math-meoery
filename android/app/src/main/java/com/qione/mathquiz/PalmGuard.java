package com.qione.mathquiz;

/**
 * 手写笔优先的防手掌误触逻辑：
 * - 手写笔书写期间忽略所有手指触摸；
 * - 手写笔抬起后 GUARD_MS 内继续忽略手指，之后手指可正常书写；
 * - 手写笔本身永远接受。
 */
public class PalmGuard {
    public static final long GUARD_MS = 1800L;

    private boolean penActive = false;
    private long lastPenTime = Long.MIN_VALUE;

    public boolean shouldAccept(boolean stylus, long nowMs) {
        if (stylus) return true;
        if (penActive) return false;
        if (lastPenTime == Long.MIN_VALUE) return true;
        return nowMs - lastPenTime >= GUARD_MS;
    }

    public void onPenDown(long nowMs) {
        penActive = true;
        lastPenTime = nowMs;
    }

    public void onPenUp(long nowMs) {
        penActive = false;
        lastPenTime = nowMs;
    }

    public boolean isPenActive() {
        return penActive;
    }
}
