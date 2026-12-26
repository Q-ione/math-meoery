package com.qione.mathquiz;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class NativeFileNamesTest {
    @Test
    public void keepsChineseAndStripsIllegalCharacters() {
        assertEquals("高数试卷_2026-12-27.docx", NativeFileNames.sanitize("高数试卷_2026-12-27.docx", "导出", ""));
        assertEquals("a_b_c_d_.docx", NativeFileNames.sanitize("a/b:c*d?.docx", "导出", ""));
        assertEquals("高数学习数据_2026-12-27.json", NativeFileNames.sanitize("高数学习数据_2026-12-27.json", "导出", ""));
    }

    @Test
    public void fallsBackWhenEmptyAndAppendsExtensionOnce() {
        assertEquals("导出文件.json", NativeFileNames.sanitize("  ", "导出文件", ".json"));
        assertEquals("试卷.docx", NativeFileNames.sanitize("试卷", "导出", "docx"));
        assertEquals("试卷.docx", NativeFileNames.sanitize("试卷.docx", "导出", ".docx"));
        assertEquals("___", NativeFileNames.sanitize("///", "fallback", ""));
        assertEquals("fallback.json", NativeFileNames.sanitize("...", "fallback", ".json"));
    }
}
