package com.qione.mathquiz;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * 草稿纸小窗几何（单位：dp / 密度无关坐标）与设备模式判断。
 * 纯 Java 逻辑，便于 JVM 单元测试；与 Web state.panel {x,y,w,h} 完全一致。
 */
public class ScratchpadPanel {
    public static final float DEFAULT_W = 400f;
    public static final float DEFAULT_H = 320f;
    public static final float MIN_W = 300f;
    public static final float MIN_H = 320f;
    public static final float EDGE_MARGIN = 12f;
    public static final float TABLET_MIN_WIDTH_DP = 600f;
    public static final float TABLET_MIN_HEIGHT_DP = 480f;

    public static class Panel {
        public Double x = null;
        public Double y = null;
        public float w = DEFAULT_W;
        public float h = DEFAULT_H;

        public Panel() {}

        public Panel(Double x, Double y, float w, float h) {
            this.x = x;
            this.y = y;
            this.w = w;
            this.h = h;
        }

        public Panel copy() {
            return new Panel(x, y, w, h);
        }
    }

    public static Panel sanitize(Panel raw) {
        Panel p = new Panel();
        if (raw == null) return p;
        if (raw.x != null && !raw.x.isNaN() && !raw.x.isInfinite()) p.x = raw.x;
        if (raw.y != null && !raw.y.isNaN() && !raw.y.isInfinite()) p.y = raw.y;
        float w = raw.w;
        if (Float.isNaN(w) || Float.isInfinite(w) || w <= 0f) w = DEFAULT_W;
        float h = raw.h;
        if (Float.isNaN(h) || Float.isInfinite(h) || h <= 0f) h = DEFAULT_H;
        p.w = Math.max(MIN_W, w);
        p.h = Math.max(MIN_H, h);
        return p;
    }

    /**
     * 手机竖屏/手机横屏/矮屏横屏保持全屏；平板或达到平板宽度且可用高度足够时使用小窗。
     */
    public static boolean isTabletMode(float smallestWidthDp, float availableHeightDp) {
        return smallestWidthDp >= TABLET_MIN_WIDTH_DP && availableHeightDp >= TABLET_MIN_HEIGHT_DP;
    }

    /**
     * 按当前屏幕安全区夹紧小窗几何；x/y 为空时默认放在右下区域。
     * 所有输入输出均为 dp。
     */
    public static Panel layout(Panel raw, float screenW, float screenH,
                               float insetLeft, float insetTop, float insetRight, float insetBottom) {
        Panel p = sanitize(raw);
        if (!(screenW > 0f) || !(screenH > 0f)) return p;
        float margin = EDGE_MARGIN;
        float safeLeft = Math.max(0f, insetLeft) + margin;
        float safeTop = Math.max(0f, insetTop) + margin;
        float safeRight = Math.max(safeLeft, screenW - Math.max(0f, insetRight) - margin);
        float safeBottom = Math.max(safeTop, screenH - Math.max(0f, insetBottom) - margin);
        float availW = Math.max(1f, safeRight - safeLeft);
        float availH = Math.max(1f, safeBottom - safeTop);

        float w = Math.min(p.w, availW);
        if (w < MIN_W) w = Math.min(MIN_W, availW);
        float h = Math.min(p.h, availH);
        if (h < MIN_H) h = Math.min(MIN_H, availH);

        double x = p.x != null ? p.x : (safeRight - w);
        double y = p.y != null ? p.y : (safeBottom - h);
        float maxX = Math.max(safeLeft, safeRight - w);
        float maxY = Math.max(safeTop, safeBottom - h);
        if (x < safeLeft) x = safeLeft;
        if (x > maxX) x = maxX;
        if (y < safeTop) y = safeTop;
        if (y > maxY) y = maxY;

        Panel out = new Panel();
        out.x = x;
        out.y = y;
        out.w = w;
        out.h = h;
        return out;
    }

    public static boolean same(Panel a, Panel b) {
        if (a == null || b == null) return a == b;
        if ((a.x == null) != (b.x == null)) return false;
        if ((a.y == null) != (b.y == null)) return false;
        if (a.x != null && Math.abs(a.x - b.x) > 0.01d) return false;
        if (a.y != null && Math.abs(a.y - b.y) > 0.01d) return false;
        return Math.abs(a.w - b.w) <= 0.01f && Math.abs(a.h - b.h) <= 0.01f;
    }

    public static JSONObject toJson(Panel raw) {
        Panel p = sanitize(raw);
        JSONObject obj = new JSONObject();
        try {
            obj.put("x", p.x != null ? p.x : JSONObject.NULL);
            obj.put("y", p.y != null ? p.y : JSONObject.NULL);
            obj.put("w", (double) p.w);
            obj.put("h", (double) p.h);
        } catch (JSONException ignored) {
        }
        return obj;
    }

    public static Panel fromJson(JSONObject obj) {
        if (obj == null) return new Panel();
        Panel raw = new Panel();
        if (obj.has("x") && !obj.isNull("x")) {
            double x = obj.optDouble("x", Double.NaN);
            if (!Double.isNaN(x) && !Double.isInfinite(x)) raw.x = x;
        }
        if (obj.has("y") && !obj.isNull("y")) {
            double y = obj.optDouble("y", Double.NaN);
            if (!Double.isNaN(y) && !Double.isInfinite(y)) raw.y = y;
        }
        double w = obj.optDouble("w", Double.NaN);
        double h = obj.optDouble("h", Double.NaN);
        raw.w = (float) w;
        raw.h = (float) h;
        return sanitize(raw);
    }
}
