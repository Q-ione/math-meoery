package com.qione.mathquiz;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * 本地文件能力插件（NativeFiles）：
 * - writeAndShare：写入应用缓存目录 exports/，再通过 FileProvider + ACTION_SEND 打开系统分享面板；
 * - pickJsonFile：通过系统 SAF（ACTION_OPEN_DOCUMENT）选择 JSON 文件并读取文本内容。
 * 不申请任何存储权限，不使用 a[download] 假下载。
 */
@CapacitorPlugin(name = "NativeFiles")
public class NativeFilesPlugin extends Plugin {
    private static final int MAX_PICK_BYTES = 20 * 1024 * 1024;

    @PluginMethod
    public void writeAndShare(PluginCall call) {
        String fileName = NativeFileNames.sanitize(
            call.getString("fileName", ""),
            "导出文件",
            ""
        );
        String mimeType = call.getString("mimeType", "application/octet-stream");
        if (mimeType == null || mimeType.trim().isEmpty()) mimeType = "application/octet-stream";
        String title = call.getString("title", "");
        String content = call.getString("content", null);
        String base64 = call.getString("base64", null);

        final byte[] data;
        try {
            if (base64 != null) {
                data = Base64.decode(base64, Base64.DEFAULT);
            } else if (content != null) {
                data = content.getBytes(StandardCharsets.UTF_8);
            } else {
                call.reject("文件内容为空", "EMPTY_CONTENT");
                return;
            }
        } catch (Exception e) {
            call.reject("文件内容编码失败，请重试", "ENCODE_FAILED", e);
            return;
        }
        if (data.length == 0) {
            call.reject("文件内容为空，无法导出", "EMPTY_CONTENT");
            return;
        }

        final File file;
        try {
            File dir = new File(getContext().getCacheDir(), "exports");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("无法创建应用缓存目录，导出失败", "WRITE_FAILED");
                return;
            }
            file = new File(dir, fileName);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(data);
            }
        } catch (Exception e) {
            call.reject("写入缓存文件失败：" + safeMessage(e), "WRITE_FAILED", e);
            return;
        }

        final AppCompatActivity activity = getActivity();
        if (activity == null) {
            call.reject("当前页面不可用，无法打开分享面板", "NO_ACTIVITY");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                file
            );
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mimeType);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            if (title != null && !title.trim().isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            PackageManager pm = getContext().getPackageManager();
            List<ResolveInfo> targets = pm.queryIntentActivities(send, PackageManager.MATCH_DEFAULT_ONLY);
            if (targets == null || targets.isEmpty()) {
                call.reject("没有可用于分享的应用，请安装 WPS、Word 或文件管理器后重试", "NO_SHARE_APP");
                return;
            }
            Intent chooser = Intent.createChooser(send, title != null && !title.trim().isEmpty() ? title : "分享文件");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.runOnUiThread(() -> {
                try {
                    activity.startActivity(chooser);
                    JSObject ret = new JSObject();
                    ret.put("fileName", fileName);
                    ret.put("size", data.length);
                    ret.put("shared", true);
                    call.resolve(ret);
                } catch (ActivityNotFoundException e) {
                    call.reject("没有可用于分享的应用，请安装 WPS、Word 或文件管理器后重试", "NO_SHARE_APP");
                } catch (Exception e) {
                    call.reject("打开分享面板失败：" + safeMessage(e), "SHARE_FAILED", e);
                }
            });
        } catch (Exception e) {
            call.reject("分享失败：" + safeMessage(e), "SHARE_FAILED", e);
        }
    }

    @PluginMethod
    public void pickJsonFile(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                "application/json",
                "text/json",
                "text/plain",
                "application/octet-stream"
            });
            startActivityForResult(call, intent, "pickJsonResult");
        } catch (ActivityNotFoundException e) {
            call.reject("系统文件选择器不可用，请使用粘贴文本导入", "NO_PICKER");
        } catch (Exception e) {
            call.reject("打开系统文件选择器失败：" + safeMessage(e), "PICK_FAILED", e);
        }
    }

    @ActivityCallback
    private void pickJsonResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        Intent data = result.getData();
        Uri uri = data != null ? data.getData() : null;
        if (uri == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        String fileName = queryDisplayName(uri);
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) {
                call.reject("读取文件失败：无法打开所选文件", "READ_FAILED");
                return;
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            int total = 0;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_PICK_BYTES) {
                    call.reject("所选文件过大，无法导入", "FILE_TOO_LARGE");
                    return;
                }
                out.write(buf, 0, n);
            }
            String content = out.toString(StandardCharsets.UTF_8.name());
            if (content.startsWith("\uFEFF")) content = content.substring(1);
            if (content.trim().isEmpty()) {
                call.reject("所选文件为空", "EMPTY_FILE");
                return;
            }
            JSObject ret = new JSObject();
            ret.put("cancelled", false);
            ret.put("fileName", fileName);
            ret.put("content", content);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("读取文件失败：" + safeMessage(e), "READ_FAILED", e);
        }
    }

    private String queryDisplayName(Uri uri) {
        String name = null;
        try (Cursor c = getContext().getContentResolver().query(
            uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = c.getString(idx);
            }
        } catch (Exception ignored) {
        }
        if (name == null || name.trim().isEmpty()) {
            String last = uri.getLastPathSegment();
            name = last != null && !last.trim().isEmpty() ? last : "backup.json";
        }
        return name;
    }

    private static String safeMessage(Exception e) {
        String msg = e.getMessage();
        return msg == null || msg.trim().isEmpty() ? e.getClass().getSimpleName() : msg;
    }
}
