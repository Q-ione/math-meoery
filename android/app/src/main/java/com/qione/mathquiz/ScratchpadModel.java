package com.qione.mathquiz;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * 草稿纸纯逻辑模型：与网页版共用 {tool,color,size,baseW,baseH,points:[{x,y,p}]} 格式。
 * 不依赖 Android 类，便于 JVM 单元测试。
 */
public class ScratchpadModel {
    public static final int HISTORY_LIMIT = 50;
    public static final String DEFAULT_TOOL = "pen";
    public static final String DEFAULT_COLOR = "#1f2329";
    public static final float DEFAULT_SIZE = 4f;
    public static final float ERASER_SIZE = 20f;
    public static final float MIN_POINT_DISTANCE = 0.5f;

    public static class Point {
        public float x;
        public float y;
        public float p;

        public Point(float x, float y, float p) {
            this.x = x;
            this.y = y;
            this.p = p;
        }
    }

    public static class Stroke {
        public String tool = DEFAULT_TOOL;
        public String color = DEFAULT_COLOR;
        public float size = DEFAULT_SIZE;
        public float baseW = 0f;
        public float baseH = 0f;
        public List<Point> points = new ArrayList<>();

        public Stroke copy() {
            Stroke s = new Stroke();
            s.tool = tool;
            s.color = color;
            s.size = size;
            s.baseW = baseW;
            s.baseH = baseH;
            for (Point pt : points) s.points.add(new Point(pt.x, pt.y, pt.p));
            return s;
        }
    }

    private List<Stroke> strokes = new ArrayList<>();
    private final Deque<String> history = new ArrayDeque<>();
    private final Deque<String> future = new ArrayDeque<>();
    private String tool = DEFAULT_TOOL;
    private String color = DEFAULT_COLOR;
    private float size = DEFAULT_SIZE;
    private ScratchpadPanel.Panel panel = new ScratchpadPanel.Panel();

    public static String sanitizeTool(String value) {
        return "eraser".equals(value) ? "eraser" : DEFAULT_TOOL;
    }

    public static String sanitizeColor(String value) {
        if (value != null && value.matches("^#[0-9a-fA-F]{6}$")) return value;
        return DEFAULT_COLOR;
    }

    public static float sanitizeSize(float value) {
        if (Float.isNaN(value) || Float.isInfinite(value) || value <= 0f || value > 100f) return DEFAULT_SIZE;
        return value;
    }

    /**
     * 压力过滤：手指永远使用固定 0.5，不受设备上报的伪压力影响；
     * 手写笔仅在压力有效时采用，异常值回退 0.5。
     */
    public static float normalizePressure(boolean stylus, float rawPressure) {
        if (!stylus) return 0.5f;
        if (Float.isNaN(rawPressure) || Float.isInfinite(rawPressure)) return 0.5f;
        if (rawPressure > 0.01f && rawPressure <= 1f) return rawPressure;
        return 0.5f;
    }

    public static float strokeWidth(Stroke stroke, float pressure) {
        if ("eraser".equals(stroke.tool)) return ERASER_SIZE;
        float p = normalizePressure(true, pressure);
        return stroke.size * (0.35f + 1.3f * p);
    }

    public static boolean appendPoint(Stroke stroke, float x, float y, float pressure) {
        if (stroke == null || Float.isNaN(x) || Float.isNaN(y)) return false;
        float p = (Float.isNaN(pressure) || pressure <= 0f || pressure > 1f) ? 0.5f : pressure;
        if (stroke.points.isEmpty()) {
            stroke.points.add(new Point(x, y, p));
            return true;
        }
        Point last = stroke.points.get(stroke.points.size() - 1);
        double dist = Math.hypot(x - last.x, y - last.y);
        if (dist < MIN_POINT_DISTANCE) return false;
        stroke.points.add(new Point(x, y, p));
        return true;
    }

    public static String strokesToJson(List<Stroke> list) {
        JSONArray arr = new JSONArray();
        if (list != null) {
            for (Stroke st : list) {
                if (st == null || st.points == null || st.points.isEmpty()) continue;
                try {
                    JSONObject o = new JSONObject();
                    o.put("tool", sanitizeTool(st.tool));
                    o.put("color", sanitizeColor(st.color));
                    o.put("size", (double) sanitizeSize(st.size));
                    o.put("baseW", (double) st.baseW);
                    o.put("baseH", (double) st.baseH);
                    JSONArray pts = new JSONArray();
                    for (Point pt : st.points) {
                        if (pt == null) continue;
                        JSONObject po = new JSONObject();
                        po.put("x", (double) pt.x);
                        po.put("y", (double) pt.y);
                        po.put("p", (double) (Float.isNaN(pt.p) || pt.p <= 0f || pt.p > 1f ? 0.5f : pt.p));
                        pts.put(po);
                    }
                    if (pts.length() == 0) continue;
                    o.put("points", pts);
                    arr.put(o);
                } catch (JSONException ignored) {
                }
            }
        }
        return arr.toString();
    }

    public static List<Stroke> strokesFromJson(String json) {
        List<Stroke> result = new ArrayList<>();
        if (json == null || json.trim().isEmpty()) return result;
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                JSONArray pts = o.optJSONArray("points");
                if (pts == null || pts.length() == 0) continue;
                Stroke st = new Stroke();
                st.tool = sanitizeTool(o.optString("tool", DEFAULT_TOOL));
                st.color = sanitizeColor(o.optString("color", DEFAULT_COLOR));
                st.size = sanitizeSize((float) o.optDouble("size", DEFAULT_SIZE));
                st.baseW = (float) o.optDouble("baseW", 0d);
                st.baseH = (float) o.optDouble("baseH", 0d);
                if (Float.isNaN(st.baseW) || Float.isInfinite(st.baseW) || st.baseW < 0f) st.baseW = 0f;
                if (Float.isNaN(st.baseH) || Float.isInfinite(st.baseH) || st.baseH < 0f) st.baseH = 0f;
                for (int j = 0; j < pts.length(); j++) {
                    JSONObject po = pts.optJSONObject(j);
                    if (po == null) continue;
                    double x = po.optDouble("x", Double.NaN);
                    double y = po.optDouble("y", Double.NaN);
                    if (Double.isNaN(x) || Double.isNaN(y) || Double.isInfinite(x) || Double.isInfinite(y)) continue;
                    float p = (float) po.optDouble("p", 0.5d);
                    if (Float.isNaN(p) || p <= 0f || p > 1f) p = 0.5f;
                    st.points.add(new Point((float) x, (float) y, p));
                }
                if (!st.points.isEmpty()) result.add(st);
            }
        } catch (JSONException ignored) {
        }
        return result;
    }

    public List<Stroke> getStrokes() {
        return strokes;
    }

    public String getTool() { return tool; }
    public String getColor() { return color; }
    public float getSize() { return size; }

    public void setTool(String value) { tool = sanitizeTool(value); }
    public void setColor(String value) { color = sanitizeColor(value); }
    public void setSize(float value) { size = sanitizeSize(value); }

    public ScratchpadPanel.Panel getPanel() {
        return panel != null ? panel.copy() : new ScratchpadPanel.Panel();
    }

    public void setPanel(ScratchpadPanel.Panel value) {
        panel = ScratchpadPanel.sanitize(value);
    }

    public void setStrokes(List<Stroke> next) {
        List<Stroke> copied = new ArrayList<>();
        if (next != null) {
            for (Stroke st : next) {
                if (st != null && st.points != null && !st.points.isEmpty()) copied.add(st.copy());
            }
        }
        strokes = copied;
        history.clear();
        future.clear();
    }

    private void pushHistory() {
        history.push(strokesToJson(strokes));
        while (history.size() > HISTORY_LIMIT) history.removeLast();
        future.clear();
    }

    public boolean beginStroke(Stroke stroke) {
        if (stroke == null || stroke.points == null || stroke.points.isEmpty()) return false;
        pushHistory();
        strokes.add(stroke);
        return true;
    }

    public boolean cancelStroke(Stroke stroke) {
        if (stroke == null || strokes.isEmpty()) return false;
        if (strokes.get(strokes.size() - 1) == stroke) {
            strokes.remove(strokes.size() - 1);
            if (!history.isEmpty()) history.pop();
            return true;
        }
        return false;
    }

    public boolean canUndo() { return !history.isEmpty(); }
    public boolean canRedo() { return !future.isEmpty(); }
    public int historySize() { return history.size(); }

    public boolean undo() {
        if (history.isEmpty()) return false;
        future.push(strokesToJson(strokes));
        while (future.size() > HISTORY_LIMIT) future.removeLast();
        strokes = strokesFromJson(history.pop());
        return true;
    }

    public boolean redo() {
        if (future.isEmpty()) return false;
        history.push(strokesToJson(strokes));
        while (history.size() > HISTORY_LIMIT) history.removeLast();
        strokes = strokesFromJson(future.pop());
        return true;
    }

    public boolean clearAll() {
        if (strokes.isEmpty()) return false;
        pushHistory();
        strokes = new ArrayList<>();
        return true;
    }
}
