package com.qione.mathquiz;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class ScratchpadPanelTest {

    @Test
    public void oldOrInvalidPanelFallsBackToDefaultsAndMinSize() {
        ScratchpadPanel.Panel empty = ScratchpadPanel.sanitize(null);
        assertNull(empty.x);
        assertNull(empty.y);
        assertEquals(400f, empty.w, 0.001f);
        assertEquals(320f, empty.h, 0.001f);

        ScratchpadPanel.Panel tiny = new ScratchpadPanel.Panel(null, null, 80f, -20f);
        ScratchpadPanel.Panel sanitized = ScratchpadPanel.sanitize(tiny);
        assertEquals(ScratchpadPanel.MIN_W, sanitized.w, 0.001f);
        assertEquals(ScratchpadPanel.MIN_H, sanitized.h, 0.001f);

        ScratchpadPanel.Panel bad = new ScratchpadPanel.Panel(Double.NaN, Double.POSITIVE_INFINITY, Float.NaN, 0f);
        ScratchpadPanel.Panel fixed = ScratchpadPanel.sanitize(bad);
        assertNull(fixed.x);
        assertNull(fixed.y);
        assertEquals(400f, fixed.w, 0.001f);
        assertEquals(320f, fixed.h, 0.001f);
    }

    @Test
    public void tabletModeDistinguishesPhoneAndShortLandscapeFromTablet() {
        // 手机竖屏 / 手机横屏 / 矮屏横屏：全屏
        assertFalse(ScratchpadPanel.isTabletMode(411f, 891f));
        assertFalse(ScratchpadPanel.isTabletMode(411f, 411f));
        assertFalse(ScratchpadPanel.isTabletMode(600f, 400f));
        assertFalse(ScratchpadPanel.isTabletMode(891f, 411f));
        // 平板竖屏 / 平板横屏 / 大屏：浮窗
        assertTrue(ScratchpadPanel.isTabletMode(800f, 1280f));
        assertTrue(ScratchpadPanel.isTabletMode(800f, 800f));
        assertTrue(ScratchpadPanel.isTabletMode(600f, 520f));
        assertTrue(ScratchpadPanel.isTabletMode(1024f, 600f));
    }

    @Test
    public void layoutDefaultsToBottomRightInsideSafeArea() {
        ScratchpadPanel.Panel p = new ScratchpadPanel.Panel();
        ScratchpadPanel.Panel laid = ScratchpadPanel.layout(p, 800f, 1280f, 0f, 24f, 0f, 48f);
        assertEquals(400f, laid.w, 0.001f);
        assertEquals(320f, laid.h, 0.001f);
        assertEquals(800f - 12f - 400f, laid.x, 0.01f);
        assertEquals(1280f - 48f - 12f - 320f, laid.y, 0.01f);
    }

    @Test
    public void layoutClampsPositionAndSizeWithinSafeArea() {
        ScratchpadPanel.Panel offscreen = new ScratchpadPanel.Panel(5000d, -500d, 900f, 900f);
        ScratchpadPanel.Panel laid = ScratchpadPanel.layout(offscreen, 800f, 1280f, 0f, 24f, 0f, 48f);
        assertTrue(laid.w <= 800f - 24f);
        assertTrue(laid.h <= 1280f - 24f - 48f);
        assertTrue(laid.x >= 12f);
        assertTrue(laid.y >= 36f);
        assertTrue(laid.x + laid.w <= 800f - 12f + 0.01f);
        assertTrue(laid.y + laid.h <= 1280f - 48f - 12f + 0.01f);

        // 小于最小尺寸的请求被夹到最小尺寸
        ScratchpadPanel.Panel small = new ScratchpadPanel.Panel(100d, 100d, 50f, 50f);
        ScratchpadPanel.Panel min = ScratchpadPanel.layout(small, 800f, 1280f, 0f, 0f, 0f, 0f);
        assertEquals(ScratchpadPanel.MIN_W, min.w, 0.001f);
        assertEquals(ScratchpadPanel.MIN_H, min.h, 0.001f);
        assertEquals(100d, min.x, 0.01f);
        assertEquals(100d, min.y, 0.01f);
    }

    @Test
    public void layoutReclampsAfterRotationOrNewInsets() {
        ScratchpadPanel.Panel stored = new ScratchpadPanel.Panel(400d, 900d, 400f, 320f);
        // 平板竖屏 800x1280 -> 平板横屏 1280x800（底部 48dp 安全区）
        ScratchpadPanel.Panel landscape = ScratchpadPanel.layout(stored, 1280f, 800f, 0f, 24f, 0f, 48f);
        assertEquals(400d, landscape.x, 0.01f);
        assertTrue(landscape.y + landscape.h <= 800f - 48f - 12f + 0.01f);
        // 切回竖屏后原尺寸位置仍能再次夹紧
        ScratchpadPanel.Panel portrait = ScratchpadPanel.layout(landscape, 800f, 1280f, 0f, 24f, 0f, 48f);
        assertEquals(400f, portrait.w, 0.001f);
        assertEquals(320f, portrait.h, 0.001f);
    }

    @Test
    public void panelJsonRoundTripPreservesNullPositionAndOldData() throws Exception {
        ScratchpadPanel.Panel defaults = new ScratchpadPanel.Panel();
        JSONObject json = ScratchpadPanel.toJson(defaults);
        assertTrue(json.has("x") && json.isNull("x"));
        assertTrue(json.has("y") && json.isNull("y"));
        assertEquals(400f, (float) json.getDouble("w"), 0.001f);
        assertEquals(320f, (float) json.getDouble("h"), 0.001f);

        ScratchpadPanel.Panel parsed = ScratchpadPanel.fromJson(json);
        assertNull(parsed.x);
        assertNull(parsed.y);
        assertEquals(400f, parsed.w, 0.001f);

        ScratchpadPanel.Panel moved = new ScratchpadPanel.Panel(123.5d, 456.25d, 520f, 440f);
        ScratchpadPanel.Panel round = ScratchpadPanel.fromJson(ScratchpadPanel.toJson(moved));
        assertTrue(ScratchpadPanel.same(moved, round));

        ScratchpadPanel.Panel old = ScratchpadPanel.fromJson(new JSONObject("{\"w\":10,\"h\":-1}"));
        assertEquals(ScratchpadPanel.MIN_W, old.w, 0.001f);
        assertEquals(ScratchpadPanel.MIN_H, old.h, 0.001f);
        assertNull(old.x);
        assertNull(old.y);

        ScratchpadPanel.Panel missing = ScratchpadPanel.fromJson(null);
        assertEquals(400f, missing.w, 0.001f);
        assertEquals(320f, missing.h, 0.001f);
    }

    @Test
    public void modelPanelIsCopiedAndSanitized() {
        ScratchpadModel model = new ScratchpadModel();
        assertEquals(400f, model.getPanel().w, 0.001f);
        ScratchpadPanel.Panel p = new ScratchpadPanel.Panel(10d, 20d, 500f, 360f);
        model.setPanel(p);
        ScratchpadPanel.Panel got = model.getPanel();
        assertEquals(10d, got.x, 0.001d);
        assertEquals(500f, got.w, 0.001f);
        got.w = 999f;
        assertEquals(500f, model.getPanel().w, 0.001f);
    }
}
