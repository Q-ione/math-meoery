package com.qione.mathquiz;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class ScratchpadModelTest {

    private ScratchpadModel.Stroke makeStroke(float x, float y) {
        ScratchpadModel.Stroke st = new ScratchpadModel.Stroke();
        st.tool = "pen";
        st.color = "#2563eb";
        st.size = 4f;
        st.baseW = 300f;
        st.baseH = 200f;
        st.points.add(new ScratchpadModel.Point(x, y, 0.5f));
        return st;
    }

    @Test
    public void serializationRoundTripUsesWebFormat() throws Exception {
        ScratchpadModel.Stroke st = new ScratchpadModel.Stroke();
        st.tool = "pen";
        st.color = "#dc2626";
        st.size = 8f;
        st.baseW = 360f;
        st.baseH = 640f;
        st.points.add(new ScratchpadModel.Point(10f, 20f, 0.4f));
        st.points.add(new ScratchpadModel.Point(30f, 40f, 0.8f));

        String json = ScratchpadModel.strokesToJson(java.util.Collections.singletonList(st));
        JSONArray arr = new JSONArray(json);
        assertEquals(1, arr.length());
        JSONObject obj = arr.getJSONObject(0);
        assertEquals("pen", obj.getString("tool"));
        assertEquals("#dc2626", obj.getString("color"));
        assertEquals(8f, (float) obj.getDouble("size"), 0.001f);
        assertEquals(360f, (float) obj.getDouble("baseW"), 0.001f);
        assertEquals(640f, (float) obj.getDouble("baseH"), 0.001f);
        JSONObject p0 = obj.getJSONArray("points").getJSONObject(0);
        assertTrue(p0.has("x") && p0.has("y") && p0.has("p"));

        List<ScratchpadModel.Stroke> parsed = ScratchpadModel.strokesFromJson(json);
        assertEquals(1, parsed.size());
        ScratchpadModel.Stroke copy = parsed.get(0);
        assertEquals("pen", copy.tool);
        assertEquals("#dc2626", copy.color);
        assertEquals(8f, copy.size, 0.001f);
        assertEquals(360f, copy.baseW, 0.001f);
        assertEquals(2, copy.points.size());
        assertEquals(0.4f, copy.points.get(0).p, 0.001f);
        assertEquals(0.8f, copy.points.get(1).p, 0.001f);
    }

    @Test
    public void oldDraftWithoutPressureOrBaseSizeIsCompatible() {
        String oldDraft = "[{\"tool\":\"pen\",\"color\":\"#1f2329\",\"size\":4,"
            + "\"points\":[{\"x\":10,\"y\":20},{\"x\":30,\"y\":40}]},"
            + "{\"tool\":\"eraser\",\"color\":\"#1f2329\",\"size\":4,\"baseW\":100,\"baseH\":100,\"points\":[]},"
            + "{\"tool\":\"pen\",\"color\":\"bad\",\"size\":-1,\"baseW\":-5,\"baseH\":0,"
            + "\"points\":[{\"x\":1,\"y\":2,\"p\":2},{\"x\":\"bad\",\"y\":3}]}]";
        List<ScratchpadModel.Stroke> parsed = ScratchpadModel.strokesFromJson(oldDraft);
        assertEquals(2, parsed.size());
        ScratchpadModel.Stroke first = parsed.get(0);
        assertEquals(0f, first.baseW, 0.001f);
        assertEquals(0f, first.baseH, 0.001f);
        assertEquals(0.5f, first.points.get(0).p, 0.001f);
        ScratchpadModel.Stroke second = parsed.get(1);
        assertEquals(ScratchpadModel.DEFAULT_COLOR, second.color);
        assertEquals(ScratchpadModel.DEFAULT_SIZE, second.size, 0.001f);
        assertEquals(0f, second.baseW, 0.001f);
        assertEquals(1, second.points.size());
        assertEquals(0.5f, second.points.get(0).p, 0.001f);
        assertTrue(ScratchpadModel.strokesFromJson("not-json").isEmpty());
        assertTrue(ScratchpadModel.strokesFromJson("[]").isEmpty());
    }

    @Test
    public void undoRedoClearAndHistoryLimitWork() {
        ScratchpadModel model = new ScratchpadModel();
        model.beginStroke(makeStroke(10f, 10f));
        model.beginStroke(makeStroke(20f, 20f));
        assertEquals(2, model.getStrokes().size());
        assertTrue(model.undo());
        assertEquals(1, model.getStrokes().size());
        assertTrue(model.redo());
        assertEquals(2, model.getStrokes().size());
        assertTrue(model.clearAll());
        assertEquals(0, model.getStrokes().size());
        assertTrue(model.canUndo());
        assertTrue(model.undo());
        assertEquals(2, model.getStrokes().size());
        assertTrue(model.redo());
        assertEquals(0, model.getStrokes().size());
        assertFalse(model.clearAll());

        ScratchpadModel limited = new ScratchpadModel();
        for (int i = 0; i < 60; i++) limited.beginStroke(makeStroke(10f + i, 10f));
        assertEquals(ScratchpadModel.HISTORY_LIMIT, limited.historySize());
        int undone = 0;
        while (limited.undo()) undone++;
        assertEquals(ScratchpadModel.HISTORY_LIMIT, undone);
        assertEquals(10, limited.getStrokes().size());
    }

    @Test
    public void cancelStrokeRestoresPreviousState() {
        ScratchpadModel model = new ScratchpadModel();
        model.beginStroke(makeStroke(10f, 10f));
        ScratchpadModel.Stroke active = makeStroke(30f, 30f);
        model.beginStroke(active);
        assertEquals(2, model.getStrokes().size());
        assertTrue(model.cancelStroke(active));
        assertEquals(1, model.getStrokes().size());
        assertFalse(model.canRedo());
    }

    @Test
    public void pressureFilteringIgnoresFingerAndInvalidStylusValues() {
        assertEquals(0.5f, ScratchpadModel.normalizePressure(false, 0.9f), 0.0001f);
        assertEquals(0.5f, ScratchpadModel.normalizePressure(false, 0.05f), 0.0001f);
        assertEquals(0.7f, ScratchpadModel.normalizePressure(true, 0.7f), 0.0001f);
        assertEquals(0.5f, ScratchpadModel.normalizePressure(true, 0f), 0.0001f);
        assertEquals(0.5f, ScratchpadModel.normalizePressure(true, 1.5f), 0.0001f);
        assertEquals(0.5f, ScratchpadModel.normalizePressure(true, Float.NaN), 0.0001f);

        ScratchpadModel.Stroke finger = new ScratchpadModel.Stroke();
        finger.tool = "pen";
        finger.size = 4f;
        // 手指原始压力 0.9 先被过滤为 0.5，再按固定 0.5 计算线宽
        assertEquals(4f, ScratchpadModel.strokeWidth(finger, ScratchpadModel.normalizePressure(false, 0.9f)), 0.0001f);
        assertEquals(8f * (0.35f + 1.3f * 0.8f), ScratchpadModel.strokeWidth(
            new ScratchpadModel.Stroke() {{ tool = "pen"; size = 8f; }}, 0.8f), 0.0001f);
        ScratchpadModel.Stroke eraser = new ScratchpadModel.Stroke();
        eraser.tool = "eraser";
        assertEquals(20f, ScratchpadModel.strokeWidth(eraser, 0.2f), 0.0001f);

        ScratchpadModel.Stroke st = new ScratchpadModel.Stroke();
        assertTrue(ScratchpadModel.appendPoint(st, 10f, 10f, 0.5f));
        assertFalse(ScratchpadModel.appendPoint(st, 10.2f, 10.1f, 0.5f));
        assertTrue(ScratchpadModel.appendPoint(st, 10.8f, 10f, 0.5f));
        assertEquals(2, st.points.size());
    }

    @Test
    public void palmGuardIgnoresFingerDuringPenAndShortWindowAfter() {
        PalmGuard guard = new PalmGuard();
        assertTrue(guard.shouldAccept(false, 1000L));
        guard.onPenDown(1000L);
        assertTrue(guard.isPenActive());
        assertTrue(guard.shouldAccept(true, 1000L));
        assertFalse(guard.shouldAccept(false, 1000L));
        assertFalse(guard.shouldAccept(false, 2500L));
        guard.onPenUp(2500L);
        assertFalse(guard.isPenActive());
        assertFalse(guard.shouldAccept(false, 2500L));
        assertFalse(guard.shouldAccept(false, 4299L));
        assertTrue(guard.shouldAccept(false, 4300L));
        assertTrue(guard.shouldAccept(true, 4300L));
        guard.onPenDown(5000L);
        assertFalse(guard.shouldAccept(false, 5000L));
    }
}
