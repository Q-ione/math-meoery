package com.qione.mathquiz;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AlertDialog;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 全屏原生草稿纸界面：顶部标题/关闭、两行中文工具栏、Canvas 画布、底部状态与完成按钮。
 * 通过 WindowInsets 尊重状态栏、刘海和底部安全区。
 */
public class NativeScratchpadOverlay extends LinearLayout {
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
    private final ScratchpadCanvasView canvas;
    private final TextView statusText;
    private TextView penBtn, eraserBtn, undoBtn, redoBtn, clearBtn;
    private final List<TextView> colorButtons = new ArrayList<>();
    private final List<TextView> sizeButtons = new ArrayList<>();
    private final Map<String, TextView> colorMap = new LinkedHashMap<>();

    public NativeScratchpadOverlay(Context context, ScratchpadModel model, Listener listener) {
        super(context);
        this.model = model;
        this.listener = listener;
        setOrientation(VERTICAL);
        setBackgroundColor(Color.parseColor("#F8FAFC"));
        setOnApplyWindowInsetsListener((v, insets) -> {
            int left, top, right, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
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
            setPadding(left, top, right, bottom);
            return insets;
        });

        // 顶部标题栏
        LinearLayout topBar = new LinearLayout(context);
        topBar.setOrientation(HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.WHITE);
        topBar.setPadding(dp(16), dp(4), dp(8), dp(4));
        TextView title = new TextView(context);
        title.setText("草稿纸");
        title.setTextSize(18);
        title.setTextColor(Color.parseColor("#111827"));
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setContentDescription("草稿纸");
        topBar.addView(title, new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f));
        TextView closeTop = makeButton("关闭");
        closeTop.setOnClickListener(v -> listener.onRequestClose());
        topBar.addView(closeTop);
        addView(topBar, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));

        // 工具栏第一行：画笔/橡皮 + 四种颜色
        LinearLayout row1 = new LinearLayout(context);
        row1.setOrientation(HORIZONTAL);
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
        addView(wrapScroll(row1), new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));

        // 工具栏第二行：三档粗细 + 撤销/重做/清空
        LinearLayout row2 = new LinearLayout(context);
        row2.setOrientation(HORIZONTAL);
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
        addView(wrapScroll(row2), new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));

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
        addView(canvas, new LayoutParams(LayoutParams.MATCH_PARENT, 0, 1f));

        // 底部状态与完成按钮
        LinearLayout bottomBar = new LinearLayout(context);
        bottomBar.setOrientation(HORIZONTAL);
        bottomBar.setGravity(Gravity.CENTER_VERTICAL);
        bottomBar.setBackgroundColor(Color.WHITE);
        bottomBar.setPadding(dp(16), dp(4), dp(8), dp(4));
        statusText = new TextView(context);
        statusText.setText("手指 / 手写笔均可书写");
        statusText.setTextSize(12);
        statusText.setTextColor(Color.parseColor("#6B7280"));
        bottomBar.addView(statusText, new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f));
        TextView done = makeButton("完成");
        done.setContentDescription("完成并关闭画板");
        done.setOnClickListener(v -> listener.onRequestClose());
        bottomBar.addView(done);
        addView(bottomBar, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));

        updateToolbar();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private HorizontalScrollView wrapScroll(LinearLayout row) {
        HorizontalScrollView scroll = new HorizontalScrollView(getContext());
        scroll.setHorizontalScrollBarEnabled(false);
        scroll.setFillViewport(true);
        scroll.addView(row, new HorizontalScrollView.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT));
        return scroll;
    }

    private View makeSeparator() {
        View sep = new View(getContext());
        sep.setBackgroundColor(Color.parseColor("#E5E7EB"));
        LayoutParams lp = new LayoutParams(dp(1), dp(24));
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
        LayoutParams lp = new LayoutParams(LayoutParams.WRAP_CONTENT, dp(44));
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
        bg.setStroke(selected ? dp(3) : dp(1), selected ? Color.parseColor("#111827") : Color.parseColor("#CBD5E1"));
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

    public void refreshFromModel() {
        updateToolbar();
        canvas.invalidate();
    }

    public void resetStatus() {
        statusText.setText("手指 / 手写笔均可书写");
    }
}
