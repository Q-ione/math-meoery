package com.qione.mathquiz;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;

/**
 * 原生草稿画布：Canvas 绘制、手指/手写笔输入、历史采样点、压力过滤与防手掌误触。
 */
public class ScratchpadCanvasView extends View {
    public interface Listener {
        void onStateChanged(String reason);
        void onPenModeChanged(boolean penActive);
    }

    private final ScratchpadModel model;
    private final Listener listener;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final PalmGuard palmGuard = new PalmGuard();
    private int activePointerId = -1;
    private ScratchpadModel.Stroke activeStroke = null;
    private boolean activeStylus = false;
    private boolean lastPenActive = false;

    public ScratchpadCanvasView(Context context, ScratchpadModel model, Listener listener) {
        super(context);
        this.model = model;
        this.listener = listener;
        setBackgroundColor(Color.WHITE);
        setFocusable(true);
        setWillNotDraw(false);
        paint.setAntiAlias(true);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;
        for (ScratchpadModel.Stroke st : model.getStrokes()) {
            drawStroke(canvas, st, w, h);
        }
    }

    private static ScratchpadModel.Point mid(ScratchpadModel.Point a, ScratchpadModel.Point b) {
        return new ScratchpadModel.Point((a.x + b.x) / 2f, (a.y + b.y) / 2f, 0.5f);
    }

    private int colorOf(ScratchpadModel.Stroke st) {
        if ("eraser".equals(st.tool)) return Color.WHITE;
        try {
            return Color.parseColor(ScratchpadModel.sanitizeColor(st.color));
        } catch (IllegalArgumentException e) {
            return Color.parseColor(ScratchpadModel.DEFAULT_COLOR);
        }
    }

    private void drawStroke(Canvas canvas, ScratchpadModel.Stroke st, int w, int h) {
        if (st == null || st.points == null || st.points.isEmpty()) return;
        float sx = w / (st.baseW > 0f ? st.baseW : w);
        float sy = h / (st.baseH > 0f ? st.baseH : h);
        float scale = (sx + sy) / 2f;
        paint.setColor(colorOf(st));
        paint.setStyle(Paint.Style.STROKE);
        java.util.List<ScratchpadModel.Point> pts = st.points;
        if (pts.size() == 1) {
            ScratchpadModel.Point pt = pts.get(0);
            paint.setStyle(Paint.Style.FILL);
            canvas.drawCircle(pt.x * sx, pt.y * sy, ScratchpadModel.strokeWidth(st, pt.p) * scale / 2f, paint);
            paint.setStyle(Paint.Style.STROKE);
            return;
        }
        for (int i = 1; i < pts.size(); i++) {
            ScratchpadModel.Point p0 = pts.get(i - 1);
            ScratchpadModel.Point p1 = pts.get(i);
            ScratchpadModel.Point m0 = i >= 2 ? mid(pts.get(i - 2), p0) : p0;
            ScratchpadModel.Point m1 = mid(p0, p1);
            Path path = new Path();
            path.moveTo(m0.x * sx, m0.y * sy);
            path.quadTo(p0.x * sx, p0.y * sy, m1.x * sx, m1.y * sy);
            paint.setStrokeWidth(ScratchpadModel.strokeWidth(st, p0.p) * scale);
            canvas.drawPath(path, paint);
        }
        ScratchpadModel.Point last = pts.get(pts.size() - 1);
        ScratchpadModel.Point m = mid(pts.get(pts.size() - 2), last);
        paint.setStrokeWidth(ScratchpadModel.strokeWidth(st, last.p) * scale);
        canvas.drawLine(m.x * sx, m.y * sy, last.x * sx, last.y * sy, paint);
    }

    private void startStroke(MotionEvent event, int pointerIndex, boolean stylus, int toolType) {
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;
        float x = event.getX(pointerIndex);
        float y = event.getY(pointerIndex);
        float raw = event.getAxisValue(MotionEvent.AXIS_PRESSURE, pointerIndex);
        float p = ScratchpadModel.normalizePressure(stylus, raw);
        ScratchpadModel.Stroke st = new ScratchpadModel.Stroke();
        st.tool = toolType == MotionEvent.TOOL_TYPE_ERASER ? "eraser" : model.getTool();
        st.color = model.getColor();
        st.size = model.getSize();
        st.baseW = w;
        st.baseH = h;
        st.points.add(new ScratchpadModel.Point(x, y, p));
        model.beginStroke(st);
        activePointerId = event.getPointerId(pointerIndex);
        activeStroke = st;
        activeStylus = stylus;
        if (stylus) {
            lastPenActive = true;
            if (listener != null) listener.onPenModeChanged(true);
        }
        invalidate();
    }

    private float historicalPressure(MotionEvent event, int pointerIndex, int historyPos) {
        try {
            return event.getHistoricalAxisValue(MotionEvent.AXIS_PRESSURE, historyPos, pointerIndex);
        } catch (Exception e) {
            return event.getAxisValue(MotionEvent.AXIS_PRESSURE, pointerIndex);
        }
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        int action = event.getActionMasked();
        long now = SystemClock.uptimeMillis();
        switch (action) {
            case MotionEvent.ACTION_DOWN: {
                int idx = event.getActionIndex();
                int toolType = event.getToolType(idx);
                boolean stylus = toolType == MotionEvent.TOOL_TYPE_STYLUS || toolType == MotionEvent.TOOL_TYPE_ERASER;
                if (stylus) {
                    palmGuard.onPenDown(now);
                    // 手掌/手指已先落笔时，手写笔优先：取消未完成的手指笔划，避免丢笔
                    if (activeStroke != null && !activeStylus) {
                        model.cancelStroke(activeStroke);
                        activeStroke = null;
                        activePointerId = -1;
                        activeStylus = false;
                        invalidate();
                    }
                }
                if (!palmGuard.shouldAccept(stylus, now)) return true;
                if (activePointerId != -1) return true;
                startStroke(event, idx, stylus, toolType);
                return true;
            }
            case MotionEvent.ACTION_POINTER_DOWN: {
                // 额外手指/手掌按下：忽略，不启动第二笔
                return true;
            }
            case MotionEvent.ACTION_MOVE: {
                if (activePointerId == -1 || activeStroke == null) return true;
                int idx = event.findPointerIndex(activePointerId);
                if (idx < 0) return true;
                if (activeStylus) palmGuard.onPenDown(now);
                int historySize = event.getHistorySize();
                boolean added = false;
                for (int h = 0; h < historySize; h++) {
                    float x = event.getHistoricalX(idx, h);
                    float y = event.getHistoricalY(idx, h);
                    float raw = activeStylus ? historicalPressure(event, idx, h) : 0.5f;
                    float p = ScratchpadModel.normalizePressure(activeStylus, raw);
                    if (ScratchpadModel.appendPoint(activeStroke, x, y, p)) added = true;
                }
                float x = event.getX(idx);
                float y = event.getY(idx);
                float raw = event.getAxisValue(MotionEvent.AXIS_PRESSURE, idx);
                float p = ScratchpadModel.normalizePressure(activeStylus, raw);
                if (ScratchpadModel.appendPoint(activeStroke, x, y, p)) added = true;
                if (added || historySize > 0) invalidate();
                return true;
            }
            case MotionEvent.ACTION_POINTER_UP:
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL: {
                if (activePointerId == -1 || activeStroke == null) return true;
                int idx = event.findPointerIndex(activePointerId);
                boolean activeUp;
                if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                    activeUp = true;
                } else {
                    activeUp = idx >= 0 && event.getActionIndex() == idx;
                }
                if (!activeUp) return true;
                boolean wasStylus = activeStylus;
                if (action == MotionEvent.ACTION_CANCEL) {
                    model.cancelStroke(activeStroke);
                } else if (idx >= 0) {
                    float x = event.getX(idx);
                    float y = event.getY(idx);
                    float raw = event.getAxisValue(MotionEvent.AXIS_PRESSURE, idx);
                    ScratchpadModel.appendPoint(activeStroke, x, y, ScratchpadModel.normalizePressure(wasStylus, raw));
                }
                activePointerId = -1;
                activeStroke = null;
                activeStylus = false;
                if (wasStylus) palmGuard.onPenUp(now);
                invalidate();
                if (listener != null) {
                    listener.onStateChanged(action == MotionEvent.ACTION_CANCEL ? "cancel" : "stroke");
                    boolean penActive = palmGuard.isPenActive();
                    if (lastPenActive != penActive) {
                        lastPenActive = penActive;
                        listener.onPenModeChanged(penActive);
                    }
                }
                return true;
            }
            default:
                return super.onTouchEvent(event);
        }
    }
}
