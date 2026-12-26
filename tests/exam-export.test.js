'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const ExamExport = require('../js/exam-export.js');

const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function sampleExam() {
  return {
    mode: 'mock',
    _paperTitle: '2026 高等数学模拟卷（测试）',
    full: 100,
    questions: [
      {
        id: 'q1', type: 'choice', examSection: '单选题', examScore: 4,
        stem: '设 $f(x)=x^2$，则 $f\'(1)=$（ ）',
        options: ['0', '1', '2', '3'],
        answer: 'SECRET_CHOICE_ANSWER', analysis: 'SECRET_ANALYSIS'
      },
      {
        id: 'q2', type: 'fill', examSection: '填空题', examScore: 4,
        stem: '极限 \\lim_{x\\to 0} \\frac{\\sin x}{x}=____',
        answer: 'SECRET_FILL_ANSWER'
      },
      {
        id: 'q3', type: 'solve', examSection: '计算题', examScore: 7,
        stem: '计算定积分 $\\int_0^1 x dx$',
        answer: 'SECRET_SOLVE_ANSWER'
      }
    ]
  };
}

function readStoredZip(bytes) {
  const buf = Buffer.from(bytes);
  assert.ok(buf.length > 22);
  assert.equal(buf.readUInt32LE(0), 0x04034b50, '必须是 ZIP 本地文件头');
  const entries = {};
  let off = 0;
  while (off + 30 <= buf.length && buf.readUInt32LE(off) === 0x04034b50) {
    const method = buf.readUInt16LE(off + 8);
    assert.equal(method, 0, '使用 STORE 存储');
    const crc = buf.readUInt32LE(off + 14);
    const size = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.slice(off + 30, off + 30 + nameLen).toString('ascii');
    const dataStart = off + 30 + nameLen + extraLen;
    const data = buf.slice(dataStart, dataStart + size);
    entries[name] = { data, crc, text: data.toString('utf8') };
    off = dataStart + size;
  }
  assert.equal(buf.readUInt32LE(off), 0x02014b50, '必须包含 ZIP 中央目录');
  assert.equal(buf.readUInt32LE(buf.length - 22), 0x06054b50, '必须包含 ZIP EOCD');
  return entries;
}

test('Word 导出生成真实 .docx（OOXML），包含标题/题型/题目/选项/分值/答题留白/中文', () => {
  const exam = sampleExam();
  const built = ExamExport.buildWordDocx(exam);
  assert.equal(built.mimeType, WORD_MIME);
  assert.equal(built.fileName, '2026 高等数学模拟卷（测试）.docx');
  assert.ok(built.bytes instanceof Uint8Array && built.bytes.length > 500);
  assert.equal(Buffer.from(built.bytes.slice(0, 2)).toString('ascii'), 'PK');

  const entries = readStoredZip(built.bytes);
  for (const name of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/_rels/document.xml.rels', 'docProps/core.xml', 'docProps/app.xml']) {
    assert.ok(entries[name], '缺少 docx 部件 ' + name);
  }
  assert.match(entries['[Content_Types].xml'].text, /wordprocessingml\.document\.main\+xml/);
  assert.match(entries['word/styles.xml'].text, /Normal/);

  const xml = entries['word/document.xml'].text;
  assert.match(xml, /<w:document/);
  assert.match(xml, /2026 高等数学模拟卷（测试）/);
  assert.match(xml, /考试时间：120 分钟/);
  assert.match(xml, /姓名：______________/);
  assert.match(xml, /一、单选题（共 1 题，共 4 分）/);
  assert.match(xml, /二、填空题（共 1 题，共 4 分）/);
  assert.match(xml, /三、计算题（共 1 题，共 7 分）/);
  assert.match(xml, /设 f\(x\)=x\^2，则 f&apos;\(1\)=（ ）/);
  assert.match(xml, /A\. 0/);
  assert.match(xml, /B\. 1/);
  assert.match(xml, /C\. 2/);
  assert.match(xml, /D\. 3/);
  assert.match(xml, /极限 lim_x→ 0 \(sin x\)\/\(x\)=____/);
  assert.match(xml, /计算定积分 \\int_0\^1 x dx|计算定积分/);
  const blankLines = (xml.match(/<w:pBdr><w:bottom w:val="dotted"/g) || []).length;
  assert.equal(blankLines, 5, '计算题应保留 5 行答题留白');
  assert.match(xml, /试卷结束/);
  assert.doesNotMatch(xml, /SECRET_CHOICE_ANSWER|SECRET_FILL_ANSWER|SECRET_SOLVE_ANSWER|SECRET_ANALYSIS/, '空白试卷不包含答案与解析');
  assert.doesNotMatch(entries['word/document.xml'].text, /导出 PDF|打印试卷/);
});

test('Word 文件名清理非法字符且保留中文', () => {
  const exam = sampleExam();
  exam._paperTitle = '高数/模拟:卷*?"<>|';
  const built = ExamExport.buildWordDocx(exam);
  assert.equal(built.fileName, '高数_模拟_卷______.docx');
});

test('exportWord 通过 NativeFiles 导出：成功提示准确，失败提示错误且不误报成功', async () => {
  const exam = sampleExam();
  const oldFiles = globalThis.NativeFiles;
  const oldToast = globalThis.toast;
  const toasts = [];
  globalThis.toast = (msg, type) => toasts.push({ msg, type });
  try {
    let captured = null;
    globalThis.NativeFiles = {
      async exportFile(opts) {
        captured = opts;
        return { mode: 'share', fileName: opts.fileName, shared: true };
      }
    };
    const ok = await ExamExport.exportWord(exam);
    assert.equal(ok, true);
    assert.ok(captured);
    assert.equal(captured.mimeType, WORD_MIME);
    assert.equal(captured.fileName, '2026 高等数学模拟卷（测试）.docx');
    assert.ok(captured.bytes instanceof Uint8Array && captured.bytes.length > 500);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].msg, '已生成 Word，已打开分享面板');
    assert.doesNotMatch(toasts[0].msg, /已发送|发送成功/);

    toasts.length = 0;
    globalThis.NativeFiles = {
      async exportFile() {
        const err = new Error('没有可用于分享的应用，请安装 WPS、Word 或文件管理器后重试');
        err.code = 'NO_SHARE_APP';
        throw err;
      }
    };
    const failed = await ExamExport.exportWord(exam);
    assert.equal(failed, false);
    assert.equal(toasts.length, 1);
    assert.equal(toasts[0].type, 'error');
    assert.match(toasts[0].msg, /^Word 导出失败：没有可用于分享的应用/);
    assert.doesNotMatch(toasts[0].msg, /已生成 Word|已打开分享面板/);
  } finally {
    if (oldFiles === undefined) delete globalThis.NativeFiles; else globalThis.NativeFiles = oldFiles;
    if (oldToast === undefined) delete globalThis.toast; else globalThis.toast = oldToast;
  }
});

test('PDF/打印入口与正式调用已移除，ExamExport 不再暴露 PDF 导出', () => {
  assert.equal(ExamExport.exportPDF, undefined);
  assert.equal(ExamExport.buildPrintHtml, undefined);
  const examExport = read('js/exam-export.js');
  assert.doesNotMatch(examExport, /window\.open|window\.print|exportPDF|buildPrintHtml/);
  const app = read('js/app.js');
  assert.doesNotMatch(app, /导出 PDF|导出 PDF（打印）|打印试卷|eExportPdf/);
  assert.doesNotMatch(app, /window\.open\(|window\.print\(/);
  const html = read('index.html');
  assert.doesNotMatch(html, /导出 PDF|打印试卷/);
  // 考试页与成绩页仍保留导出 Word
  assert.match(app, /id="eExportWord"/);
  assert.match(app, /id="eExportWord2"/);
});
