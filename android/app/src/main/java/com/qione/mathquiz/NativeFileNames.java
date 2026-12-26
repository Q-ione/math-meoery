package com.qione.mathquiz;

/**
 * 原生导出文件名清理：保留中文，移除文件系统非法字符和控制字符。
 */
public class NativeFileNames {
    private static final int MAX_BASE_LENGTH = 80;

    public static String sanitize(String rawName, String fallbackBase, String extension) {
        String ext = extension == null ? "" : extension.trim();
        if (!ext.isEmpty() && !ext.startsWith(".")) ext = "." + ext;
        String base = rawName == null ? "" : rawName;
        // 去掉已经传入的扩展名，统一在末尾补
        if (!ext.isEmpty() && base.toLowerCase().endsWith(ext.toLowerCase())) {
            base = base.substring(0, base.length() - ext.length());
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < base.length(); i++) {
            char c = base.charAt(i);
            if (c < 0x20 || c == 0x7f) continue;
            if ("\\/:*?\"<>|".indexOf(c) >= 0) {
                sb.append('_');
            } else {
                sb.append(c);
            }
        }
        String cleaned = sb.toString().trim();
        while (cleaned.endsWith(".") || cleaned.endsWith(" ")) {
            cleaned = cleaned.substring(0, cleaned.length() - 1).trim();
        }
        if (cleaned.isEmpty()) cleaned = fallbackBase == null || fallbackBase.trim().isEmpty() ? "导出文件" : fallbackBase.trim();
        if (cleaned.length() > MAX_BASE_LENGTH) cleaned = cleaned.substring(0, MAX_BASE_LENGTH).trim();
        if (cleaned.isEmpty()) cleaned = "导出文件";
        return cleaned + ext;
    }
}
