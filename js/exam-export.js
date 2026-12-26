/* ============================================================
 * 试卷导出（零依赖）：PDF（浏览器打印/另存为 PDF）与 Word（.doc）
 * - 导出空白试卷：标题、考试信息、分题型排版、答题留白，不含答案
 * - PDF 版本保留数学排版样式；Word 版本转为 Word/WPS 兼容的简洁 HTML
 * ============================================================ */
(function (root) {
  'use strict';

  const SEC_ORDER = ['单选题', '填空题', '计算题', '综合题'];
  const SEC_CN = { '单选题': '一', '填空题': '二', '计算题': '三', '综合题': '四' };

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function mhtml(s) {
    return (root.MathText && typeof root.MathText.render === 'function') ? root.MathText.render(s) : escHtml(s);
  }
  /* Word 导出用的纯文本数学式：LaTeX → 常见 Unicode 写法，避免 Word 不识别排版类名 */
  function plainMath(raw) {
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
    return escHtml(s);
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

  /* ---------- PDF（打印页面） ---------- */
  const PRINT_CSS = `
    @page { size: A4; margin: 17mm 15mm 16mm; }
    * { box-sizing: border-box; }
    body { font-family: "SimSun","Songti SC","STSong","Times New Roman",serif; color:#111; font-size: 11.5pt; line-height: 1.9; margin: 0; }
    .paper-title { text-align:center; font-size: 18pt; font-weight: 700; letter-spacing: 1px; margin: 0 0 4mm; font-family:"SimHei","Heiti SC","Microsoft YaHei",sans-serif; }
    .paper-sub { text-align:center; font-size: 10pt; color:#333; margin-bottom: 5mm; }
    .paper-info { display:flex; justify-content:space-between; border-top:1.5px solid #111; border-bottom:1.5px solid #111; padding: 2mm 0; margin-bottom: 6mm; font-size: 10.5pt; }
    .sec-title { font-size: 12.5pt; font-weight: 700; margin: 5mm 0 2.5mm; font-family:"SimHei","Heiti SC","Microsoft YaHei",sans-serif; }
    .sec-title small { font-weight: 400; font-size: 9.5pt; color:#333; margin-left: 4px; }
    .q { margin: 0 0 3.2mm; page-break-inside: avoid; break-inside: avoid; }
    .q-stem { position: relative; padding-left: 7mm; }
    .q-no { position:absolute; left:0; top:0; font-weight:700; }
    .opts { display:grid; grid-template-columns: 1fr 1fr; gap: 1mm 10mm; padding-left: 7mm; margin-top: 1mm; }
    .opts.two { grid-template-columns: 1fr; }
    .opts span { display:block; }
    .solve-space { height: 34mm; margin: 1mm 0 0 7mm; border-bottom: 0.4mm dotted #999; }
    .solve-space.tall { height: 52mm; }
    .paper-foot { margin-top: 8mm; text-align:center; font-size: 9pt; color:#666; border-top:1px solid #ccc; padding-top: 2mm; }
    .m-math,.math-text{ font-family:"Cambria Math","Latin Modern Math","STIX Two Math","Times New Roman",Georgia,"SimSun",serif; white-space:normal; }
    .m-math .m-v,.math-text .m-v{ font-style:italic; }
    .m-math .m-fn,.math-text .m-fn{ font-style:normal; margin:0 .06em; }
    .m-math .m-text{ font-style:normal; }
    .m-math sub,.m-math sup,.math-text sub,.math-text sup{ font-size:.7em; line-height:0; font-style:normal; margin:0 .02em; }
    .m-math sub,.math-text sub{ vertical-align:-.28em; } .m-math sup,.math-text sup{ vertical-align:.55em; }
    .m-frac{ display:inline-flex; flex-direction:column; align-items:center; vertical-align:middle; margin:0 .16em; line-height:1.15; font-size:.96em; }
    .m-frac .m-num{ padding:0 .18em 1px; } .m-frac .m-den{ border-top:1.2px solid currentColor; padding:1px .18em 0; }
    .m-sqrt{ display:inline-flex; align-items:stretch; vertical-align:middle; margin:0 .08em; }
    .m-sqrt .m-radical{ font-size:1.05em; line-height:1; padding-right:1px; align-self:center; }
    .m-sqrt .m-radicand{ border-top:1.2px solid currentColor; padding:.05em .16em 0; line-height:1.4; }
    .m-stack{ display:inline-flex; flex-direction:column; align-items:center; vertical-align:middle; line-height:1.05; margin:0 .14em; }
    .m-stack .m-ss-row{ display:block; } .m-stack .m-ss-sup,.m-stack .m-ss-sub{ font-size:.68em; } .m-stack .m-ss-main{ font-size:1.06em; }
    .m-op-glyph{ font-size:1.32em; line-height:1; }
  `;

  function buildPrintHtml(exam) {
    const groups = grouped(exam);
    const full = totalFull(exam, groups);
    let qno = 0;
    const sections = groups.map(g => {
      const sub = g.list.reduce((s, x) => s + (x.q.examScore || 0), 0);
      const items = g.list.map(({ q }) => {
        qno++;
        let body = `<div class="q-stem"><span class="q-no">${qno}.</span>${mhtml(q.stem)}</div>`;
        if (q.type === 'choice' && Array.isArray(q.options)) {
          body += `<div class="opts${q.options.some(o => String(o).length > 22) ? ' two' : ''}">${q.options.map((o, j) => `<span>${'ABCD'[j]}. ${mhtml(o)}</span>`).join('')}</div>`;
        } else if (q.type === 'solve') {
          body += `<div class="solve-space${g.sec === '综合题' ? ' tall' : ''}"></div>`;
        }
        return `<div class="q">${body}</div>`;
      }).join('');
      return `<div class="exam-section"><div class="sec-title">${SEC_CN[g.sec] || ''}、${g.sec} <small>（共 ${g.list.length} 题，共 ${sub} 分）</small></div>${items}</div>`;
    }).join('');
    return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${escHtml(paperTitle(exam))}</title><style>${PRINT_CSS}</style></head>
      <body>
        <div class="paper-title">${escHtml(paperTitle(exam))}</div>
        <div class="paper-sub">（考试时间：120 分钟　满分：${full} 分）</div>
        <div class="paper-info"><span>姓名：______________</span><span>班级：______________</span><span>得分：______________</span></div>
        ${sections}
        <div class="paper-foot">— 试卷结束 · 由「专升本高数刷题宝」组卷导出 —</div>
      </body></html>`;
  }

  function exportPDF(exam) {
    if (!exam || !exam.questions || !exam.questions.length) {
      if (typeof root.toast === 'function') root.toast('当前没有可导出的试卷', 'error');
      return;
    }
    const html = buildPrintHtml(exam);
    const win = window.open('', '_blank');
    if (!win) {
      if (typeof root.toast === 'function') root.toast('浏览器拦截了新窗口，请允许弹窗后重试', 'error');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    const trigger = () => {
      try { win.focus(); win.print(); } catch (e) { /* 忽略 */ }
    };
    if (win.document.readyState === 'complete') setTimeout(trigger, 200);
    else win.addEventListener('load', () => setTimeout(trigger, 200));
    if (typeof root.toast === 'function') root.toast('已打开打印页，选择「另存为 PDF / Microsoft Print to PDF」即可保存', 'success');
  }

  /* ---------- Word（.doc，Word/WPS 可直接打开编辑） ---------- */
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
  function exportWord(exam) {
    if (!exam || !exam.questions || !exam.questions.length) {
      if (typeof root.toast === 'function') root.toast('当前没有可导出的试卷', 'error');
      return;
    }
    const html = buildWordHtml(exam);
    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const a = document.createElement('a');
    const safeTitle = paperTitle(exam).replace(/[\\/:*?"<>|]/g, '_');
    a.href = URL.createObjectURL(blob);
    a.download = safeTitle + '.doc';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch (e) { /* 忽略 */ } }, 3000);
    if (typeof root.toast === 'function') root.toast('Word 试卷已导出（可用 Word / WPS 打开并另存为 .docx）', 'success');
  }

  root.ExamExport = { exportPDF, exportWord, buildPrintHtml, buildWordHtml };
})(typeof window !== 'undefined' ? window : globalThis);
