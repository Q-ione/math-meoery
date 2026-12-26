package com.qione.mathquiz;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AlertDialog;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 原生草稿纸界面：
 * - 手机竖屏/手机横屏/矮屏横屏：全屏显示；
 * - 平板竖屏/平板横屏/大屏：可拖动、可缩放的浮窗（只占自身矩形，不遮挡浮窗外 WebView 交互）。
 * - 浮窗几何与 Web state.panel 一致，使用 dp 密度无关坐标。
 */
public class NativeScratchpadOverlay extends FrameLayout {
    public interface Listener {
        void onStateChanged(String reason);
        void onRequestClose();
    }

    private static final String[] COLOR_LABELS = {"黑", "蓝", "红", "绿"};
    private static final String[] COLOR_VALUES = {"#1f2329", "#2563eb", "#dc2626", "#16a34a"};
    private static final String[] SIZE_LABELS = {"细", "中", "粗"};
    private static final float[] SIZE_VALUES = {2f, 4f, 8f};

    private final ScratchpadModel model;
    private final Listener listener;
    private final float density;
    private final LinearLayout content;
    private final LinearLayout topBar;
    private TextView titleView;
    private final LinearLayout bottomBar;
    private final ScratchpadCanvasView canvas;
    private final View resizeHandle;
    private final TextView statusText;
    private TextView penBtn, eraserBtn, undoBtn, redoBtn, clearBtn;
    private final List<TextView> colorButtons = new ArrayList<>();
    private final List<TextView> sizeButtons = new ArrayList<>();
    private final Map<String, TextView> colorMap = new LinkedHashMap<>();

    private boolean floating = false;
    private boolean updatingLayout = false;
    private int safeLeft = 0, safeTop = 0, safeRight = 0, safeBottom = 0;
    private int hostInsetLeft = 0, hostInsetTop = 0, hostInsetRight = 0, hostInsetBottom = 0;
    private View layoutHost;
    private int lastParentW = 0, lastParentH = 0;
    private String lastConfigKey = "";

    private ScratchpadPanel.Panel dragStart, dragCurrent;
    private float touchStartRawX, touchStartRawY;
    private ScratchpadPanel.Panel resizeStart, resizeCurrent;

    private final View.OnLayoutChangeListener parentLayoutListener =
        (v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
            int w = right - left;
            int h = bottom - top;
            Configuration cfg = getResources().getConfiguration();
            String key = w + "x" + h + ":" + cfg.smallestScreenWidthDp + ":" + cfg.orientation + ":" + cfg.densityDpi;
            if (w != lastParentW || h != lastParentH || !key.equals(lastConfigKey)) {
                lastParentW = w;
                lastParentH = h;
                lastConfigKey = key;
                updateLayoutForEnvironment(true);
            }
        };

    public NativeScratchpadOverlay(Context context, ScratchpadModel model, Listener listener) {
        super(context);
        this.model = model;
        this.listener = listener;
        this.density = getResources().getDisplayMetrics().density;
        setBackgroundColor(Color.parseColor("#F8FAFC"));

        content = new LinearLayout(context);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setBackgroundColor(Color.parseColor("#F8FAFC"));
        addView(content, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        setOnApplyWindowInsetsListener((v, insets) -> {
            int left, top, right, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime());
                left = i.left;
                top = i.top;
                right = i.right;
                bottom = i.bottom;
            } else {
                left = insets.getSystemWindowInsetLeft();
                top = insets.getSystemWindowInsetTop();
                right = insets.getSystemWindowInsetRight();
                bottom = insets.getSystemWindowInsetBottom();
            }
            safeLeft = left;
            safeTop = top;
            safeRight = right;
            safeBottom = bottom;
            updateLayoutForEnvironment(true);
            return insets;
        });

        // 顶部标题栏（浮窗模式下按住此处拖动）
        topBar = new LinearLayout(context);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.WHITE);
        topBar.setPadding(dp(16), dp(4), dp(8), dp(4));
        titleView = new TextView(context);
        titleView.setText("草稿纸");
        titleView.setTextSize(18);
        titleView.setTextColor(Color.parseColor("#111827"));
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setContentDescription("草稿纸");
        topBar.addView(titleView, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView closeTop = makeButton("关闭");
        closeTop.setOnClickListener(v -> listener.onRequestClose());
        topBar.addView(closeTop);
        topBar.setOnTouchListener(this::onTitleTouch);
        content.addView(topBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // 工具栏第一行：画笔/橡皮 + 四种颜色
        LinearLayout row1 = new LinearLayout(context);
        row1.setOrientation(LinearLayout.HORIZONTAL);
        row1.setGravity(Gravity.CENTER_VERTICAL);
        row1.setPadding(dp(6), dp(2), dp(6), dp(2));
        penBtn = makeButton("画笔");
        eraserBtn = makeButton("橡皮");
        penBtn.setOnClickListener(v -> selectTool("pen"));
        eraserBtn.setOnClickListener(v -> selectTool("eraser"));
        row1.addView(penBtn);
        row1.addView(eraserBtn);
        row1.addView(makeSeparator());
        for (int i = 0; i < COLOR_VALUES.length; i++) {
            final String color = COLOR_VALUES[i];
            TextView b = makeColorButton(COLOR_LABELS[i], color);
            b.setOnClickListener(v -> selectColor(color));
            colorButtons.add(b);
            colorMap.put(color, b);
            row1.addView(b);
        }
        content.addView(wrapScroll(row1), new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // 工具栏第二行：三档粗细 + 撤销/重做/清空
        LinearLayout row2 = new LinearLayout(context);
        row2.setOrientation(LinearLayout.HORIZONTAL);
        row2.setGravity(Gravity.CENTER_VERTICAL);
        row2.setPadding(dp(6), dp(2), dp(6), dp(2));
        for (int i = 0; i < SIZE_VALUES.length; i++) {
            final float size = SIZE_VALUES[i];
            TextView b = makeButton(SIZE_LABELS[i]);
            b.setContentDescription(SIZE_LABELS[i] + "，粗细 " + (int) size);
            b.setOnClickListener(v -> selectSize(size));
            sizeButtons.add(b);
            row2.addView(b);
        }
        row2.addView(makeSeparator());
        undoBtn = makeButton("撤销");
        redoBtn = makeButton("重做");
        clearBtn = makeButton("清空");
        undoBtn.setOnClickListener(v -> {
            if (model.undo()) {
                refreshFromModel();
                listener.onStateChanged("undo");
            }
        });
        redoBtn.setOnClickListener(v -> {
            if (model.redo()) {
                refreshFromModel();
                listener.onStateChanged("redo");
            }
        });
        clearBtn.setOnClickListener(v -> confirmClear());
        row2.addView(undoBtn);
        row2.addView(redoBtn);
        row2.addView(clearBtn);
        content.addView(wrapScroll(row2), new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // 底部状态与完成按钮（先创建 statusText，供画布监听器使用）
        bottomBar = new LinearLayout(context);
        bottomBar.setOrientation(LinearLayout.HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER_VERTICAL);
        bottomBar.setBackgroundColor(Color.WHITE);
        bottomBar.setPadding(dp(16), dp(4), dp(8), dp(4));
        statusText = new TextView(context);
        statusText.setText("手指 / 手写笔均可书写");
        statusText.setTextSize(12);
        statusText.setTextColor(Color.parseColor("#6B7280"));
        bottomBar.addView(statusText, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView done = makeButton("完成");
        done.setContentDescription("完成并关闭画板");
        done.setOnClickListener(v -> listener.onRequestClose());
        bottomBar.addView(done);

        // 画布
        canvas = new ScratchpadCanvasView(context, model, new ScratchpadCanvasView.Listener() {
            @Override
            public void onStateChanged(String reason) {
                updateToolbar();
                listener.onStateChanged(reason);
            }

            @Override
            public void onPenModeChanged(boolean penActive) {
                statusText.setText(penActive ? "手写笔书写中（已忽略手掌/手指）" : "手指 / 手写笔均可书写");
            }
        });
        content.addView(canvas, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        content.addView(bottomBar, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        // 右下角缩放手柄（仅浮窗模式显示，44dp 触摸区域，不把触摸传给画布）
        resizeHandle = new ResizeHandleView(context);
        resizeHandle.setContentDescription("拖动调整画板大小");
        resizeHandle.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        resizeHandle.setOnTouchListener(this::onResizeTouch);
        resizeHandle.setVisibility(GONE);
        LayoutParams handleLp = new LayoutParams(dp(44), dp(44));
        handleLp.gravity = Gravity.BOTTOM | Gravity.END;
        addView(resizeHandle, handleLp);

        updateToolbar();
    }

    private int dp(int value) {
        return Math.round(value * density);
    }

    private int dpFloat(float value) {
        return Math.round(value * density);
    }

    private HorizontalScrollView wrapScroll(LinearLayout row) {
        HorizontalScrollView scroll = new HorizontalScrollView(getContext());
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.setFillViewport(true);
        scroll.addView(row, new HorizontalScrollView.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        return scroll;
    }

    private View makeSeparator() {
        View sep = new View(getContext());
        sep.setBackgroundColor(Color.parseColor("#E5E7EB"));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(1), dp(24));
        lp.setMargins(dp(5), 0, dp(5), 0);
        sep.setLayoutParams(lp);
        return sep;
    }

    private TextView makeButton(String text) {
        TextView b = new TextView(getContext());
        b.setText(text);
        b.setContentDescription(text);
        b.setTextSize(14);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(44));
        b.setMinWidth(dp(56));
        b.setPadding(dp(10), 0, dp(10), 0);
        b.setClickable(true);
        b.setFocusable(true);
        b.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, dp(44));
        lp.setMargins(dp(3), dp(3), dp(3), dp(3));
        b.setLayoutParams(lp);
        styleButton(b, false, false);
        return b;
    }

    private TextView makeColorButton(String label, String colorValue) {
        TextView b = makeButton(label);
        b.setTextColor(Color.WHITE);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(dp(10));
        bg.setColor(Color.parseColor(colorValue));
        bg.setStroke(dp(1), Color.parseColor("#CBD5E1"));
        b.setBackground(bg);
        b.setContentDescription(label + "色");
        return b;
    }

    private void styleButton(TextView b, boolean selected, boolean disabled) {
        if (b == null) return;
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(dp(10));
        if (disabled) {
            bg.setColor(Color.parseColor("#F1F5F9"));
            bg.setStroke(dp(1), Color.parseColor("#E2E8F0"));
            b.setTextColor(Color.parseColor("#94A3B8"));
        } else if (selected) {
            bg.setColor(Color.parseColor("#4F46E5"));
            bg.setStroke(dp(1), Color.parseColor("#4F46E5"));
            b.setTextColor(Color.WHITE);
        } else {
            bg.setColor(Color.WHITE);
            bg.setStroke(dp(1), Color.parseColor("#CBD5E1"));
            b.setTextColor(Color.parseColor("#374151"));
        }
        b.setBackground(bg);
        b.setEnabled(!disabled);
        b.setAlpha(disabled ? 0.65f : 1f);
    }

    private void updateColorButton(TextView b, String colorValue, boolean selected) {
        if (b == null) return;
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(dp(10));
        bg.setColor(Color.parseColor(colorValue));
        bg.setStroke(selected ? dp(3) : dp(1),
            selected ? Color.parseColor("#111827") : Color.parseColor("#CBD5E1"));
        b.setBackground(bg);
        b.setTextColor(Color.WHITE);
        b.setEnabled(true);
        b.setAlpha(1f);
    }

    private void selectTool(String tool) {
        model.setTool(tool);
        updateToolbar();
        listener.onStateChanged("tool");
    }

    private void selectColor(String color) {
        model.setColor(color);
        model.setTool("pen");
        updateToolbar();
        listener.onStateChanged("tool");
    }

    private void selectSize(float size) {
        model.setSize(size);
        model.setTool("pen");
        updateToolbar();
        listener.onStateChanged("tool");
    }

    private void confirmClear() {
        if (model.getStrokes().isEmpty()) return;
        new AlertDialog.Builder(getContext())
            .setTitle("清空画布")
            .setMessage("确定清空全部笔迹吗？清空后仍可点击撤销恢复。")
            .setPositiveButton("清空", (dialog, which) -> {
                if (model.clearAll()) {
                    refreshFromModel();
                    listener.onStateChanged("clear");
                }
            })
            .setNegativeButton("取消", null)
            .show();
    }

    private void updateToolbar() {
        boolean pen = "pen".equals(model.getTool());
        boolean eraser = "eraser".equals(model.getTool());
        styleButton(penBtn, pen, false);
        styleButton(eraserBtn, eraser, false);
        for (int i = 0; i < colorButtons.size(); i++) {
            String value = COLOR_VALUES[i];
            updateColorButton(colorButtons.get(i), value, pen && value.equalsIgnoreCase(model.getColor()));
        }
        for (int i = 0; i < sizeButtons.size(); i++) {
            styleButton(sizeButtons.get(i), pen && Math.abs(SIZE_VALUES[i] - model.getSize()) < 0.01f, false);
        }
        styleButton(undoBtn, false, !model.canUndo());
        styleButton(redoBtn, false, !model.canRedo());
        styleButton(clearBtn, false, model.getStrokes().isEmpty());
    }

    /* ---------- 小窗几何、模式与安全区 ---------- */
    private View hostView() {
        ViewParent p = getParent();
        if (p instanceof View) return (View) p;
        return getRootView();
    }

    private float screenWdp() {
        View host = hostView();
        int w = host != null && host.getWidth() > 0 ? host.getWidth() : getResources().getDisplayMetrics().widthPixels;
        return w / density;
    }

    private float screenHdp() {
        View host = hostView();
        int h = host != null && host.getHeight() > 0 ? host.getHeight() : getResources().getDisplayMetrics().heightPixels;
        return h / density;
    }

    /**
     * 直接从根窗口读取安全区，避免浮窗作为后加入的 decorView 子视图拿到被前序子视图消费后的零 insets。
     */
    private void refreshSafeInsets() {
        WindowInsets wi = null;
        View root = getRootView();
        if (root != null) wi = root.getRootWindowInsets();
        if (wi == null) wi = getRootWindowInsets();
        if (wi == null) return;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = wi.getInsets(WindowInsets.Type.systemBars()
                | WindowInsets.Type.displayCutout()
                | WindowInsets.Type.ime());
            safeLeft = i.left;
            safeTop = i.top;
            safeRight = i.right;
            safeBottom = i.bottom;
        } else {
            safeLeft = wi.getSystemWindowInsetLeft();
            safeTop = wi.getSystemWindowInsetTop();
            safeRight = wi.getSystemWindowInsetRight();
            safeBottom = wi.getSystemWindowInsetBottom();
        }
    }

    /**
     * 将屏幕安全区换算为浮窗父容器坐标系内的 insets。
     * 父容器（android.R.id.content）可能已从状态栏下方开始并避开导航栏，也可能在 edge-to-edge 下铺满全屏。
     */
    private void refreshHostInsets(int hostW, int hostH) {
        refreshSafeInsets();
        View root = getRootView();
        int screenW = root != null && root.getWidth() > 0 ? root.getWidth() : getResources().getDisplayMetrics().widthPixels;
        int screenH = root != null && root.getHeight() > 0 ? root.getHeight() : getResources().getDisplayMetrics().heightPixels;
        View host = hostView();
        int[] loc = new int[2];
        if (host != null) host.getLocationOnScreen(loc);
        int safeLeftHost = clampInt(safeLeft - loc[0], 0, hostW);
        int safeTopHost = clampInt(safeTop - loc[1], 0, hostH);
        int safeRightHost = clampInt((screenW - safeRight) - loc[0], 0, hostW);
        int safeBottomHost = clampInt((screenH - safeBottom) - loc[1], 0, hostH);
        hostInsetLeft = safeLeftHost;
        hostInsetTop = safeTopHost;
        hostInsetRight = Math.max(0, hostW - safeRightHost);
        hostInsetBottom = Math.max(0, hostH - safeBottomHost);
    }

    private static int clampInt(int value, int min, int max) {
        if (value < min) return min;
        if (value > max) return max;
        return value;
    }

    private float insetLeftDp() { return hostInsetLeft / density; }
    private float insetTopDp() { return hostInsetTop / density; }
    private float insetRightDp() { return hostInsetRight / density; }
    private float insetBottomDp() { return hostInsetBottom / density; }

    private ScratchpadPanel.Panel currentFloatingPanel() {
        ScratchpadPanel.Panel p = model.getPanel();
        if (floating && getWidth() > 0 && getHeight() > 0) {
            LayoutParams lp = (LayoutParams) getLayoutParams();
            if (lp != null) {
                p.x = lp.leftMargin / (double) density;
                p.y = lp.topMargin / (double) density;
            }
            p.w = getWidth() / density;
            p.h = getHeight() / density;
        }
        return ScratchpadPanel.sanitize(p);
    }

    private boolean applyPanelLayout(ScratchpadPanel.Panel p) {
        if (p == null || p.x == null || p.y == null) return false;
        LayoutParams old = (LayoutParams) getLayoutParams();
        int left = dpFloat(p.x.floatValue());
        int top = dpFloat(p.y.floatValue());
        int w = dpFloat(p.w);
        int h = dpFloat(p.h);
        if (old != null && old.gravity == (Gravity.TOP | Gravity.START)
            && old.leftMargin == left && old.topMargin == top
            && old.width == w && old.height == h) {
            return false;
        }
        LayoutParams lp = new LayoutParams(w, h);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.leftMargin = left;
        lp.topMargin = top;
        setLayoutParams(lp);
        return true;
    }

    private void applyFloatingStyle() {
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(dp(12));
        bg.setColor(Color.WHITE);
        setBackground(bg);
        setClipToOutline(true);
        setElevation(dp(10));
    }

    private void applyFullscreenStyle() {
        setBackgroundColor(Color.parseColor("#F8FAFC"));
        setClipToOutline(false);
        setElevation(0f);
    }

    public void updateLayoutForEnvironment(boolean emitPanelChange) {
        if (updatingLayout) return;
        View host = hostView();
        int parentW = host != null && host.getWidth() > 0 ? host.getWidth() : getResources().getDisplayMetrics().widthPixels;
        int parentH = host != null && host.getHeight() > 0 ? host.getHeight() : getResources().getDisplayMetrics().heightPixels;
        if (parentW <= 0 || parentH <= 0) return;
        refreshHostInsets(parentW, parentH);
        updatingLayout = true;
        try {
            float screenWdp = parentW / density;
            float screenHdp = parentH / density;
            float availHdp = Math.max(0f, (parentH - hostInsetTop - hostInsetBottom) / density);
            Configuration cfg = getResources().getConfiguration();
            float smallestWidthDp = cfg.smallestScreenWidthDp > 0
                ? cfg.smallestScreenWidthDp
                : Math.min(screenWdp, screenHdp);
            boolean shouldFloat = ScratchpadPanel.isTabletMode(smallestWidthDp, availHdp);
            if (shouldFloat) {
                floating = true;
                content.setPadding(0, 0, 0, 0);
                bottomBar.setPadding(dp(16), dp(4), dp(48), dp(4));
                applyFloatingStyle();
                resizeHandle.setVisibility(VISIBLE);
                if (titleView != null) titleView.setContentDescription("草稿纸，可按住标题栏拖动窗口");
                ScratchpadPanel.Panel before = model.getPanel();
                ScratchpadPanel.Panel laid = ScratchpadPanel.layout(
                    before, screenWdp, screenHdp,
                    insetLeftDp(), insetTopDp(), insetRightDp(), insetBottomDp());
                applyPanelLayout(laid);
                model.setPanel(laid);
                if (emitPanelChange && !ScratchpadPanel.same(before, laid)) {
                    listener.onStateChanged("panel");
                }
            } else {
                floating = false;
                content.setPadding(hostInsetLeft, hostInsetTop, hostInsetRight, hostInsetBottom);
                bottomBar.setPadding(dp(16), dp(4), dp(8), dp(4));
                applyFullscreenStyle();
                resizeHandle.setVisibility(GONE);
                if (titleView != null) titleView.setContentDescription("草稿纸");
                LayoutParams old = (LayoutParams) getLayoutParams();
                if (old == null || old.width != LayoutParams.MATCH_PARENT || old.height != LayoutParams.MATCH_PARENT) {
                    LayoutParams lp = new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT);
                    lp.gravity = Gravity.TOP | Gravity.START;
                    setLayoutParams(lp);
                }
            }
        } finally {
            updatingLayout = false;
        }
    }

    /* ---------- 拖动标题栏 / 右下角缩放 ---------- */
    private boolean onTitleTouch(View v, MotionEvent event) {
        if (!floating) return false;
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                dragStart = currentFloatingPanel();
                dragCurrent = dragStart.copy();
                touchStartRawX = event.getRawX();
                touchStartRawY = event.getRawY();
                return true;
            case MotionEvent.ACTION_MOVE:
                if (dragStart == null || dragStart.x == null || dragStart.y == null) return true;
                float dx = (event.getRawX() - touchStartRawX) / density;
                float dy = (event.getRawY() - touchStartRawY) / density;
                ScratchpadPanel.Panel p = dragStart.copy();
                p.x = dragStart.x + dx;
                p.y = dragStart.y + dy;
                p = ScratchpadPanel.layout(p, screenWdp(), screenHdp(),
                    insetLeftDp(), insetTopDp(), insetRightDp(), insetBottomDp());
                dragCurrent = p;
                applyPanelLayout(p);
                return true;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                if (dragStart == null) return true;
                if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                    dragCurrent = dragStart;
                    applyPanelLayout(dragStart);
                } else if (dragCurrent != null) {
                    applyPanelLayout(dragCurrent);
                    if (!ScratchpadPanel.same(dragStart, dragCurrent)) {
                        model.setPanel(dragCurrent);
                        listener.onStateChanged("panel");
                    }
                }
                dragStart = null;
                dragCurrent = null;
                return true;
            default:
                return true;
        }
    }

    private boolean onResizeTouch(View v, MotionEvent event) {
        if (!floating) return false;
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                resizeStart = currentFloatingPanel();
                resizeCurrent = resizeStart.copy();
                touchStartRawX = event.getRawX();
                touchStartRawY = event.getRawY();
                return true;
            case MotionEvent.ACTION_MOVE:
                if (resizeStart == null || resizeStart.x == null || resizeStart.y == null) return true;
                float dx = (event.getRawX() - touchStartRawX) / density;
                float dy = (event.getRawY() - touchStartRawY) / density;
                ScratchpadPanel.Panel p = resizeStart.copy();
                float sw = screenWdp();
                float sh = screenHdp();
                float maxW = sw - insetRightDp() - ScratchpadPanel.EDGE_MARGIN - (float) (p.x != null ? p.x : 0d);
                float maxH = sh - insetBottomDp() - ScratchpadPanel.EDGE_MARGIN - (float) (p.y != null ? p.y : 0d);
                float wantedW = resizeStart.w + dx;
                float wantedH = resizeStart.h + dy;
                p.w = Math.max(ScratchpadPanel.MIN_W, Math.min(wantedW, Math.max(ScratchpadPanel.MIN_W, maxW)));
                p.h = Math.max(ScratchpadPanel.MIN_H, Math.min(wantedH, Math.max(ScratchpadPanel.MIN_H, maxH)));
                p = ScratchpadPanel.layout(p, sw, sh,
                    insetLeftDp(), insetTopDp(), insetRightDp(), insetBottomDp());
                resizeCurrent = p;
                applyPanelLayout(p);
                return true;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                if (resizeStart == null) return true;
                if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                    resizeCurrent = resizeStart;
                    applyPanelLayout(resizeStart);
                } else if (resizeCurrent != null) {
                    applyPanelLayout(resizeCurrent);
                    if (!ScratchpadPanel.same(resizeStart, resizeCurrent)) {
                        model.setPanel(resizeCurrent);
                        listener.onStateChanged("panel");
                    }
                }
                resizeStart = null;
                resizeCurrent = null;
                return true;
            default:
                return true;
        }
    }

    public void onHostConfigurationChanged() {
        post(() -> {
            if (!isAttachedToWindow()) return;
            updateLayoutForEnvironment(true);
        });
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        layoutHost = hostView();
        if (layoutHost != null) {
            layoutHost.addOnLayoutChangeListener(parentLayoutListener);
            lastParentW = layoutHost.getWidth();
            lastParentH = layoutHost.getHeight();
        }
        post(() -> {
            if (!isAttachedToWindow()) return;
            updateLayoutForEnvironment(false);
            requestApplyInsets();
        });
    }

    @Override
    protected void onDetachedFromWindow() {
        if (layoutHost != null) {
            layoutHost.removeOnLayoutChangeListener(parentLayoutListener);
            layoutHost = null;
        }
        super.onDetachedFromWindow();
    }

    public void refreshFromModel() {
        updateToolbar();
        updateLayoutForEnvironment(false);
        canvas.invalidate();
    }

    public void resetStatus() {
        statusText.setText("手指 / 手写笔均可书写");
    }

    /** 右下角缩放角标，44dp 触摸区域。 */
    private static class ResizeHandleView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float density;

        ResizeHandleView(Context context) {
            super(context);
            density = context.getResources().getDisplayMetrics().density;
            paint.setColor(Color.parseColor("#64748B"));
            paint.setStrokeWidth(2f * density);
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            setBackgroundColor(Color.TRANSPARENT);
            setClickable(true);
            setFocusable(true);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w = getWidth();
            float h = getHeight();
            float m = 10f * density;
            float len = 12f * density;
            float gap = 6f * density;
            // 两条清晰的右下角缩放斜线
            canvas.drawLine(w - m - len, h - m, w - m, h - m, paint);
            canvas.drawLine(w - m, h - m - len, w - m, h - m, paint);
            canvas.drawLine(w - m - len + gap, h - m, w - m, h - m - len + gap, paint);
            canvas.drawLine(w - m - len + 2 * gap, h - m, w - m, h - m - len + 2 * gap, paint);
        }
    }
}
