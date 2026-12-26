/* ============================================================
 * 试卷导出（零依赖）：只导出 Word（.docx，Office Open XML）
 * - 标题、考试信息、分题型排版、题目、选项、分值与答题留白，不含答案
 * - 生成真实 .docx，避免 Word HTML（.doc）格式警告；浏览器下载，Android 走原生缓存 + 系统分享
 * - 打印类导出入口已下线；正式流程不打开新窗口打印页，也不调用打印 API
 * ============================================================ */
(function (root) {
  'use strict';

  const SEC_ORDER = ['单选题', '填空题', '计算题', '综合题'];
  const SEC_CN = { '单选题': '一', '填空题': '二', '计算题': '三', '综合题': '四' };
  const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const WORD_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  }
  /* Word 导出用的纯文本数学式：LaTeX → 常见 Unicode 写法，避免 Word 不识别排版类名 */
  function plainMathText(raw) {
    let s = String(raw == null ? '' : raw);
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, '');
    s = s.replace(/\\dfrac|\\tfrac|\\cfrac/g, '\\frac');
    for (let i = 0; i < 20; i++) {
      const n = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)');
      if (n === s) break;
      s = n;
    }
    s = s.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, '($2)^(1/($1))');
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
    s = s.replace(/\\left|\\right|\\,|\\;|\\!|\\quad|\\qquad/g, '');
    s = s.replace(/\\pi(?![a-z])/g, 'π').replace(/\\cdot|\\times/g, '×').replace(/\\div/g, '÷');
    s = s.replace(/\\le(?![a-z])/g, '≤').replace(/\\ge(?![a-z])/g, '≥').replace(/\\ne(?![a-z])/g, '≠');
    s = s.replace(/\\infty/g, '∞').replace(/\\to(?![a-z])/g, '→').replace(/\\pm/g, '±');
    s = s.replace(/\\(sin|cos|tan|cot|ln|lg|log|arcsin|arccos|arctan|lim|max|min)/g, '$1');
    s = s.replace(/\^\{([^{}]*)\}/g, '^$1').replace(/_\{([^{}]*)\}/g, '_$1');
    s = s.replace(/[{}]/g, '').replace(/\s+/g, ' ');
    return s;
  }
  function plainMath(raw) {
    return escHtml(plainMathText(raw));
  }

  function paperTitle(exam) {
    if (exam && exam._paperTitle) return exam._paperTitle;
    const mode = exam && exam.mode;
    return mode === 'real' ? '浙江专升本高等数学模拟试卷（真题标准卷）'
      : mode === 'ai' ? '浙江专升本高等数学模拟试卷（AI 智能组卷）'
      : '浙江专升本高等数学模拟试卷';
  }
  function grouped(exam) {
    const qs = (exam && exam.questions) || [];
    const groups = SEC_ORDER.map(sec => ({ sec, list: qs.map((q, i) => ({ q, i })).filter(x => x.q.examSection === sec) })).filter(g => g.list.length);
    // 无 examSection 字段时按题型兜底分组
    if (!groups.length) {
      const byType = { choice: '单选题', fill: '填空题', solve: '计算题' };
      const qs2 = qs.map((q, i) => ({ q, i }));
      SEC_ORDER.forEach(sec => {
        const list = qs2.filter(x => byType[x.q.type] === sec);
        if (list.length) groups.push({ sec, list });
      });
    }
    return groups;
  }
  function totalFull(exam, groups) {
    if (exam && exam.full) return exam.full;
    let s = 0;
    groups.forEach(g => g.list.forEach(x => { s += x.q.examScore || 0; }));
    return s;
  }

  /* ---------- Word（.docx，Office Open XML） ---------- */
  const WORD_CSS = `
    @page WordSection1 { size: 595.3pt 841.9pt; margin: 56.7pt 56.7pt 56.7pt 56.7pt; }
    div.WordSection1 { page: WordSection1; }
    body { font-family: "宋体", SimSun, serif; font-size: 10.5pt; line-height: 1.7; color:#000; }
    p { margin: 0 0 4pt 0; }
    .w-title { text-align:center; font-family:"黑体", SimHei, sans-serif; font-size: 16pt; font-weight: bold; margin: 0 0 4pt 0; }
    .w-sub { text-align:center; font-size: 9.5pt; color:#333; margin: 0 0 8pt 0; }
    .w-info { border-top: 1.5pt solid #000; border-bottom: 1.5pt solid #000; padding: 3pt 0; font-size: 10pt; margin: 0 0 10pt 0; }
    .w-sec { font-family:"黑体", SimHei, sans-serif; font-size: 12pt; font-weight: bold; margin: 10pt 0 4pt 0; }
    .w-q { margin: 0 0 5pt 0; }
    .w-opts { margin: 1pt 0 2pt 0; }
    .w-opt { display: inline-block; width: 46%; vertical-align: top; }
    .w-space { margin: 2pt 0 4pt 0; }
    .w-foot { text-align:center; font-size: 8.5pt; color:#666; margin-top: 12pt; }
  `;
  /* 保留旧 Word HTML 生成函数用于历史兼容；正式导出使用 buildWordDocx */
  function buildWordHtml(exam) {
    const groups = grouped(exam);
    const full = totalFull(exam, groups);
    let qno = 0;
    const sections = groups.map(g => {
      const sub = g.list.reduce((s, x) => s + (x.q.examScore || 0), 0);
      const items = g.list.map(({ q }) => {
        qno++;
        let html = `<p class="w-q"><b>${qno}.</b> ${plainMath(q.stem)}</p>`;
        if (q.type === 'choice' && Array.isArray(q.options)) {
          html += `<p class="w-opts">${q.options.map((o, j) => `<span class="w-opt">${'ABCD'[j]}. ${plainMath(o)}</span>`).join('')}</p>`;
        } else if (q.type === 'solve') {
          const lines = g.sec === '综合题' ? 8 : 5;
          html += `<div class="w-space">${Array.from({ length: lines }, () => '<p>&nbsp;</p>').join('')}</div>`;
        }
        return html;
      }).join('');
      return `<p class="w-sec">${SEC_CN[g.sec] || ''}、${g.sec}（共 ${g.list.length} 题，共 ${sub} 分）</p>${items}`;
    }).join('');
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>${escHtml(paperTitle(exam))}</title>
      <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
      <style>${WORD_CSS}</style></head>
      <body><div class="WordSection1">
        <p class="w-title">${escHtml(paperTitle(exam))}</p>
        <p class="w-sub">（考试时间：120 分钟　满分：${full} 分）</p>
        <p class="w-info">姓名：______________　　班级：______________　　得分：______________</p>
        ${sections}
        <p class="w-foot">— 试卷结束 · 由「专升本高数刷题宝」组卷导出 —</p>
      </div></body></html>`;
  }

  function rPr(opts) {
    const o = opts || {};
    const font = o.hei
      ? '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="黑体" w:cs="Arial"/>'
      : '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/>';
    const size = o.size || 21;
    let xml = '<w:rPr>' + font;
    if (o.bold) xml += '<w:b/><w:bCs/>';
    if (o.color) xml += '<w:color w:val="' + o.color + '"/>';
    xml += '<w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr>';
    return xml;
  }
  function wRun(text, runProps) {
    return '<w:r>' + runProps + '<w:t xml:space="preserve">' + xmlEsc(text) + '</w:t></w:r>';
  }
  function wRuns(text, runProps) {
    const parts = String(text == null ? '' : text).split(/\r?\n/);
    let out = '';
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) out += '<w:r>' + runProps + '<w:br/></w:r>';
      if (parts[i].length) out += wRun(parts[i], runProps);
    }
    return out;
  }
  function wPara(runsXml, pPrXml) {
    return '<w:p>' + (pPrXml || '') + runsXml + '</w:p>';
  }
  function spacingXml(after, before, line, lineRule) {
    let xml = '<w:spacing';
    xml += ' w:before="' + (before || 0) + '"';
    xml += ' w:after="' + (after == null ? 80 : after) + '"';
    if (line) xml += ' w:line="' + line + '" w:lineRule="' + (lineRule || 'auto') + '"';
    xml += '/>';
    return xml;
  }

  function buildWordDocumentXml(exam) {
    const groups = grouped(exam);
    const full = totalFull(exam, groups);
    const title = paperTitle(exam);
    const normal = rPr({ size: 21 });
    const bold = rPr({ size: 21, bold: true });
    const titleR = rPr({ size: 32, bold: true, hei: true });
    const subR = rPr({ size: 19, color: '333333' });
    const infoR = rPr({ size: 20 });
    const secR = rPr({ size: 24, bold: true, hei: true });
    const footR = rPr({ size: 17, color: '666666' });
    let body = '';

    body += wPara(wRun(title, titleR), '<w:pPr><w:jc w:val="center"/>' + spacingXml(80, 0) + '</w:pPr>');
    body += wPara(wRun('（考试时间：120 分钟　满分：' + full + ' 分）', subR), '<w:pPr><w:jc w:val="center"/>' + spacingXml(160, 0) + '</w:pPr>');
    body += wPara(
      wRun('姓名：______________　　班级：______________　　得分：______________', infoR),
      '<w:pPr><w:pBdr><w:top w:val="single" w:sz="12" w:space="4" w:color="000000"/><w:bottom w:val="single" w:sz="12" w:space="4" w:color="000000"/></w:pBdr>' + spacingXml(200, 0) + '</w:pPr>'
    );

    let qno = 0;
    groups.forEach(g => {
      const sub = g.list.reduce((s, x) => s + (x.q.examScore || 0), 0);
      body += wPara(
        wRun((SEC_CN[g.sec] || '') + '、' + g.sec + '（共 ' + g.list.length + ' 题，共 ' + sub + ' 分）', secR),
        '<w:pPr><w:keepNext/>' + spacingXml(80, 160) + '</w:pPr>'
      );
      g.list.forEach(({ q }) => {
        qno++;
        body += wPara(
          '<w:r>' + bold + '<w:t xml:space="preserve">' + qno + '.</w:t></w:r>' +
            wRun(' ' + plainMathText(q.stem), normal),
          '<w:pPr><w:keepNext/>' + spacingXml(80, 0) + '</w:pPr>'
        );
        if (q.type === 'choice' && Array.isArray(q.options)) {
          for (let i = 0; i < q.options.length; i += 2) {
            let runs = wRun('ABCD'[i] + '. ' + plainMathText(q.options[i]), normal);
            if (i + 1 < q.options.length) {
              runs += '<w:r>' + normal + '<w:tab/></w:r>';
              runs += wRun('ABCD'[i + 1] + '. ' + plainMathText(q.options[i + 1]), normal);
            }
            body += wPara(
              runs,
              '<w:pPr><w:tabs><w:tab w:val="left" w:pos="4800"/></w:tabs>' + spacingXml(40, 0) + '</w:pPr>'
            );
          }
        } else if (q.type === 'solve') {
          const lines = g.sec === '综合题' ? 8 : 5;
          for (let i = 0; i < lines; i++) {
            body += wPara(
              '<w:r>' + normal + '<w:t xml:space="preserve"> </w:t></w:r>',
              '<w:pPr><w:pBdr><w:bottom w:val="dotted" w:sz="4" w:space="1" w:color="999999"/></w:pBdr>' +
                '<w:spacing w:before="0" w:after="0" w:line="420" w:lineRule="exact"/></w:pPr>'
            );
          }
        }
      });
    });

    body += wPara(
      wRun('— 试卷结束 · 由「专升本高数刷题宝」组卷导出 —', footR),
      '<w:pPr><w:jc w:val="center"/>' + spacingXml(240, 200) + '</w:pPr>'
    );

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="' + WORD_NS + '"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="720" w:footer="720" w:gutter="0"/>' +
      '</w:sectPr></w:body></w:document>';
  }

  function buildWordStylesXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="' + WORD_NS + '">' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' +
      '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/>' +
      '<w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
      '</w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
      '</w:styles>';
  }

  function buildWordParts(exam) {
    const title = xmlEsc(paperTitle(exam));
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
      '</Types>';
    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
      '</Relationships>';
    const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + title + '</dc:title><dc:creator>专升本高数刷题宝</dc:creator>' +
      '</cp:coreProperties>';
    const app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
      '<Application>专升本高数刷题宝</Application></Properties>';
    return [
      { name: '[Content_Types].xml', text: contentTypes },
      { name: '_rels/.rels', text: rootRels },
      { name: 'word/document.xml', text: buildWordDocumentXml(exam) },
      { name: 'word/styles.xml', text: buildWordStylesXml() },
      { name: 'word/_rels/document.xml.rels', text: docRels },
      { name: 'docProps/core.xml', text: core },
      { name: 'docProps/app.xml', text: app }
    ];
  }

  /* ---------- 零依赖 ZIP（STORE 存储，Office Open XML 可直接打开） ---------- */
  let crcTable = null;
  function crc32(bytes) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        crcTable[n] = c >>> 0;
      }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      else out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }
  function asciiBytes(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xFF;
    return out;
  }
  function zipStore(entries) {
    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    const locals = [];
    const centrals = [];
    let offset = 0;
    entries.forEach(entry => {
      const nameBytes = asciiBytes(entry.name);
      const data = typeof entry.text === 'string' ? utf8Bytes(entry.text) : entry.data;
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      locals.push(local, data);
      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centrals.push(central);
      offset += local.length + data.length;
    });
    const centralSize = centrals.reduce((s, c) => s + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    const all = locals.concat(centrals, [eocd]);
    let total = 0;
    all.forEach(p => { total += p.length; });
    const out = new Uint8Array(total);
    let pos = 0;
    all.forEach(p => { out.set(p, pos); pos += p.length; });
    return out;
  }

  function sanitizeWordFileName(title) {
    let base = String(title == null ? '' : title).replace(/[\x00-\x1f\x7f]/g, '').replace(/[\\/:*?"<>|]/g, '_').trim();
    while (base.length && (base.endsWith('.') || base.endsWith(' '))) base = base.slice(0, -1).trim();
    if (!base) base = '高数试卷';
    if (base.length > 80) base = base.slice(0, 80).trim() || '高数试卷';
    return base + '.docx';
  }

  function buildWordDocx(exam) {
    const parts = buildWordParts(exam);
    const bytes = zipStore(parts);
    return {
      bytes,
      fileName: sanitizeWordFileName(paperTitle(exam)),
      mimeType: WORD_MIME,
      documentXml: parts.find(p => p.name === 'word/document.xml').text
    };
  }

  async function exportWord(exam) {
    if (!exam || !exam.questions || !exam.questions.length) {
      if (typeof root.toast === 'function') root.toast('当前没有可导出的试卷', 'error');
      return false;
    }
    const built = buildWordDocx(exam);
    try {
      let res;
      if (root.NativeFiles && typeof root.NativeFiles.exportFile === 'function') {
        res = await root.NativeFiles.exportFile({
          fileName: built.fileName,
          mimeType: WORD_MIME,
          bytes: built.bytes,
          title: '分享 Word 试卷'
        });
      } else {
        const blob = new Blob([built.bytes], { type: WORD_MIME });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = built.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) { /* 忽略 */ } }, 1000);
        res = { mode: 'download', fileName: built.fileName };
      }
      if (typeof root.toast === 'function') {
        root.toast(
          res && res.mode === 'share'
            ? '已生成 Word，已打开分享面板'
            : 'Word 试卷已导出（.docx，可用 Word / WPS 打开）',
          'success'
        );
      }
      return true;
    } catch (err) {
      if (typeof root.toast === 'function') {
        root.toast('Word 导出失败：' + ((err && err.message) || '请重试'), 'error');
      }
      return false;
    }
  }

  root.ExamExport = {
    exportWord,
    buildWordHtml,
    buildWordDocx,
    buildWordDocumentXml,
    buildWordParts,
    WORD_MIME
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ExamExport;
})(typeof window !== 'undefined' ? window : globalThis);
