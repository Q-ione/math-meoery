package com.qione.mathquiz;

import android.content.res.Configuration;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * 本地 Capacitor 插件：NativeScratchpad。
 * 打开全屏原生 Canvas 画板；每次落笔结束/撤销/重做/清空/关闭都把最新笔迹通过事件同步回 Web。
 */
@CapacitorPlugin(name = "NativeScratchpad")
public class NativeScratchpadPlugin extends Plugin {
    private static final String EVENT_STATE_CHANGED = "stateChanged";
    private static final String TEMP_FILE_NAME = "native_scratchpad_state.json";

    private ScratchpadModel model = new ScratchpadModel();
    private NativeScratchpadOverlay overlay;
    private OnBackPressedCallback backCallback;
    private File tempFile;

    @Override
    public void load() {
        tempFile = new File(getContext().getFilesDir(), TEMP_FILE_NAME);
        loadTempState();
    }

    private void loadTempState() {
        if (tempFile == null || !tempFile.exists()) return;
        try {
            String raw = readFile(tempFile);
            if (raw == null || raw.trim().isEmpty()) return;
            JSONObject obj = new JSONObject(raw);
            model.setStrokes(ScratchpadModel.strokesFromJson(obj.optString("strokesJson", "[]")));
            model.setTool(obj.optString("tool", ScratchpadModel.DEFAULT_TOOL));
            model.setColor(obj.optString("color", ScratchpadModel.DEFAULT_COLOR));
            model.setSize((float) obj.optDouble("size", ScratchpadModel.DEFAULT_SIZE));
            if (obj.has("panel")) {
                model.setPanel(ScratchpadPanel.fromJson(obj.optJSONObject("panel")));
            }
        } catch (Exception ignored) {
        }
    }

    private static String readFile(File file) {
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return null;
        }
    }

    private void saveTempState() {
        if (tempFile == null) return;
        try {
            JSONObject obj = new JSONObject();
            obj.put("strokesJson", ScratchpadModel.strokesToJson(model.getStrokes()));
            obj.put("tool", model.getTool());
            obj.put("color", model.getColor());
            obj.put("size", (double) model.getSize());
            obj.put("panel", ScratchpadPanel.toJson(model.getPanel()));
            byte[] data = obj.toString().getBytes(StandardCharsets.UTF_8);
            File parent = tempFile.getParentFile();
            if (parent != null && !parent.exists()) parent.mkdirs();
            try (FileOutputStream out = new FileOutputStream(tempFile)) {
                out.write(data);
            }
        } catch (Exception ignored) {
        }
    }

    private JSObject statePayload(String reason) {
        JSObject data = new JSObject();
        try {
            data.put("strokesJson", ScratchpadModel.strokesToJson(model.getStrokes()));
            data.put("tool", model.getTool());
            data.put("color", model.getColor());
            data.put("size", (double) model.getSize());
            data.put("panel", ScratchpadPanel.toJson(model.getPanel()));
            if (reason != null) data.put("reason", reason);
        } catch (Exception ignored) {
        }
        return data;
    }

    private void notifyState(String reason) {
        saveTempState();
        notifyListeners(EVENT_STATE_CHANGED, statePayload(reason));
    }

    private void applyCallState(PluginCall call, boolean preferPassed) {
        String strokesJson = call.getString("strokesJson", null);
        if (strokesJson != null) {
            model.setStrokes(ScratchpadModel.strokesFromJson(strokesJson));
        } else if (preferPassed) {
            loadTempState();
        }
        if (call.getData().has("tool")) model.setTool(call.getString("tool", model.getTool()));
        if (call.getData().has("color")) model.setColor(call.getString("color", model.getColor()));
        if (call.getData().has("size")) {
            Double size = call.getDouble("size", null);
            if (size != null) model.setSize(size.floatValue());
        }
        JSONObject panelObj = call.getData().optJSONObject("panel");
        if (panelObj != null) {
            model.setPanel(ScratchpadPanel.fromJson(panelObj));
        } else {
            String panelJson = call.getString("panelJson", null);
            if (panelJson != null) {
                try {
                    model.setPanel(ScratchpadPanel.fromJson(new JSONObject(panelJson)));
                } catch (Exception ignored) {
                }
            }
        }
    }

    private void runOnUi(Runnable runnable) {
        AppCompatActivity activity = getActivity();
        if (activity == null) {
            runnable.run();
            return;
        }
        activity.runOnUiThread(runnable);
    }

    private void addBackCallback() {
        AppCompatActivity activity = getActivity();
        if (activity == null || backCallback != null) return;
        backCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                closeNative("back", null);
            }
        };
        activity.getOnBackPressedDispatcher().addCallback(activity, backCallback);
    }

    private void removeBackCallback() {
        if (backCallback == null) return;
        backCallback.setEnabled(false);
        backCallback.remove();
        backCallback = null;
    }

    private void ensureOverlay() {
        AppCompatActivity activity = getActivity();
        if (activity == null) return;
        if (overlay == null) {
            overlay = new NativeScratchpadOverlay(activity, model, new NativeScratchpadOverlay.Listener() {
                @Override
                public void onStateChanged(String reason) {
                    notifyState(reason);
                }

                @Override
                public void onRequestClose() {
                    runOnUi(() -> closeNative("button", null));
                }
            });
        }
        ViewParent parent = overlay.getParent();
        if (parent == null) {
            ViewGroup host = activity.findViewById(android.R.id.content);
            if (host == null) host = (ViewGroup) activity.getWindow().getDecorView();
            host.addView(overlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            ));
        }
        overlay.bringToFront();
        overlay.requestApplyInsets();
    }

    private void removeOverlay() {
        if (overlay == null) return;
        overlay.clearFocus();
        ViewParent parent = overlay.getParent();
        if (parent instanceof ViewGroup) {
            ((ViewGroup) parent).removeView(overlay);
        }
        // 关闭原生画板后把焦点还给 WebView，避免回到原页面后第一次点击被吞掉
        try {
            WebView webView = getBridge().getWebView();
            if (webView != null) webView.requestFocus();
        } catch (Exception ignored) {
        }
    }

    private void closeNative(String reason, PluginCall call) {
        boolean wasOpen = overlay != null && overlay.getParent() != null;
        removeOverlay();
        removeBackCallback();
        saveTempState();
        if (wasOpen) {
            notifyListeners(EVENT_STATE_CHANGED, statePayload(reason == null ? "close" : reason));
        }
        if (call != null) {
            JSObject ret = statePayload("close");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }
        runOnUi(() -> {
            try {
                applyCallState(call, true);
                ensureOverlay();
                overlay.refreshFromModel();
                overlay.resetStatus();
                addBackCallback();
                saveTempState();
                JSObject ret = statePayload("open");
                ret.put("opened", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to open native scratchpad", e);
            }
        });
    }

    @PluginMethod
    public void close(PluginCall call) {
        if (getActivity() == null) {
            call.resolve(statePayload("close"));
            return;
        }
        runOnUi(() -> {
            try {
                closeNative("close", call);
            } catch (Exception e) {
                call.reject("Failed to close native scratchpad", e);
            }
        });
    }

    @PluginMethod
    public void syncState(PluginCall call) {
        if (getActivity() == null) {
            call.reject("Activity unavailable");
            return;
        }
        runOnUi(() -> {
            try {
                applyCallState(call, false);
                if (overlay != null) overlay.refreshFromModel();
                saveTempState();
                JSObject ret = statePayload("sync");
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to sync native scratchpad state", e);
            }
        });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        call.resolve(statePayload("get"));
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        if (overlay != null) overlay.onHostConfigurationChanged();
    }

    @Override
    protected void handleOnPause() {
        saveTempState();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        removeOverlay();
        removeBackCallback();
        saveTempState();
        super.handleOnDestroy();
    }
}
