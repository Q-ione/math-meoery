/* ============================================================
 * 数学公式输入工具栏（原生 JS，零依赖）
 * - 挂载到任意 <input class="fill-input">，在原输入框旁增加「∑ 公式」按钮
 * - 展开可折叠公式键盘：分数、根号、π、sin/cos/tan、反三角、x²、括号、y= 等
 * - 支持「纯文本 / LaTeX」模式切换，实时预览复用 math-render.js（无需 KaTeX/MathJax）
 * - 提供 MathInput.fill() 供草稿纸 OCR 结果回填当前输入框（结果可继续编辑，不自动提交）
 * ============================================================ */
(function (root) {
  'use strict';

  const instances = new Map(); // input -> handle
  let active = null;           // 最近聚焦的输入框实例
  let lastMode = 'plain';

  const escHtml = s => (root.MathText ? root.MathText.escHtml(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  /* 按键定义：plain/latex 各自文本与插入后的光标位置 */
  const KEYS = [
    { id: 'frac', label: '分数', title: '插入分数', plain: '()/()', pCaret: 1, latex: '\\frac{}{}', lCaret: 6 },
    { id: 'sqrt', label: '√', title: '插入根号', plain: '√()', pCaret: 2, latex: '\\sqrt{}', lCaret: 6 },
    { id: 'pi', label: 'π', title: '插入圆周率 π', plain: 'π', pCaret: 1, latex: '\\pi ', lCaret: 4 },
    { id: 'sin', label: 'sin', title: '插入 sin()', plain: 'sin()', pCaret: 4, latex: '\\sin()', lCaret: 5 },
    { id: 'cos', label: 'cos', title: '插入 cos()', plain: 'cos()', pCaret: 4, latex: '\\cos()', lCaret: 5 },
    { id: 'tan', label: 'tan', title: '插入 tan()', plain: 'tan()', pCaret: 4, latex: '\\tan()', lCaret: 5 },
    { id: 'arcsin', label: 'arcsin', title: '插入 arcsin()', plain: 'arcsin()', pCaret: 7, latex: '\\arcsin()', lCaret: 8 },
    { id: 'arccos', label: 'arccos', title: '插入 arccos()', plain: 'arccos()', pCaret: 7, latex: '\\arccos()', lCaret: 8 },
    { id: 'arctan', label: 'arctan', title: '插入 arctan()', plain: 'arctan()', pCaret: 7, latex: '\\arctan()', lCaret: 8 },
    { id: 'sq', label: 'x²', title: '插入平方 x²', plain: 'x²', pCaret: 2, latex: 'x^{2}', lCaret: 5 },
    { id: 'paren', label: '()', title: '插入括号', plain: '()', pCaret: 1, latex: '\\left(\\right)', lCaret: 6 },
    { id: 'y=', label: 'y=', title: '插入 y=', plain: 'y=', pCaret: 2, latex: 'y=', lCaret: 2 },
    { id: 'ln', label: 'ln', title: '插入 ln()', plain: 'ln()', pCaret: 3, latex: '\\ln()', lCaret: 4 },
    { id: 'lim', label: 'lim', title: '插入极限', plain: 'lim(x→0)', pCaret: 11, latex: '\\lim_{x \\to 0} ', lCaret: 16 },
    { id: 'le', label: '≤', title: '插入 ≤', plain: '≤', pCaret: 1, latex: '\\le ', lCaret: 4 },
    { id: 'ge', label: '≥', title: '插入 ≥', plain: '≥', pCaret: 1, latex: '\\ge ', lCaret: 4 },
    { id: 'ne', label: '≠', title: '插入 ≠', plain: '≠', pCaret: 1, latex: '\\ne ', lCaret: 4 },
    { id: 'inf', label: '∞', title: '插入无穷 ∞', plain: '∞', pCaret: 1, latex: '\\infty ', lCaret: 7 },
    { id: 'int', label: '∫', title: '插入积分号', plain: '∫', pCaret: 1, latex: '\\int ', lCaret: 5 }
  ];

  function pruneStale() {
    instances.forEach((h, el) => {
      if (!document.contains(el)) {
        instances.delete(el);
        if (active === h) active = null;
      }
    });
  }

  function buildPanel(handle) {
    const panel = document.createElement('div');
    panel.className = 'mi-panel';
    panel.hidden = true;
    panel.innerHTML =
      '<div class="mi-panel-head">' +
        '<span class="mi-panel-title">数学公式输入</span>' +
        '<div class="mi-mode-switch" role="group" aria-label="输入模式">' +
          '<button type="button" data-mi-mode="plain">纯文本</button>' +
          '<button type="button" data-mi-mode="latex">LaTeX</button>' +
        '</div>' +
        '<button type="button" class="mi-panel-close" aria-label="收起公式键盘">✕</button>' +
      '</div>' +
      '<div class="mi-keys"></div>' +
      '<div class="mi-preview"><span class="mi-preview-label">预览</span><div class="mi-preview-body"></div></div>' +
      '<div class="mi-tip">点击按键插入到光标处；可直接在输入框中编辑。草稿纸「识别公式」的结果会填入这里，可继续修改后再提交。</div>';
    const keysEl = panel.querySelector('.mi-keys');
    KEYS.forEach(k => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mi-key';
      b.textContent = k.label;
      b.title = k.title;
      b.dataset.miKey = k.id;
      b.addEventListener('click', () => insertKey(handle, k));
      keysEl.appendChild(b);
    });
    panel.querySelector('.mi-panel-close').addEventListener('click', () => setOpen(handle, false));
    panel.querySelectorAll('[data-mi-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        setMode(handle, btn.dataset.miMode);
        updatePreview(handle);
      });
    });
    return panel;
  }

  function insertKey(handle, key) {
    const input = handle.input;
    if (input.disabled || input.readOnly) return;
    const latex = handle.mode === 'latex';
    const text = latex ? key.latex : key.plain;
    const caret = latex ? key.lCaret : key.pCaret;
    const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
    const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : input.value.length;
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    const pos = start + Math.min(caret, text.length);
    input.focus();
    try { input.setSelectionRange(pos, pos); } catch (e) { /* 忽略 */ }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    updatePreview(handle);
  }

  function setMode(handle, mode) {
    handle.mode = mode === 'latex' ? 'latex' : 'plain';
    lastMode = handle.mode;
    handle.panel.querySelectorAll('[data-mi-mode]').forEach(b => b.classList.toggle('active', b.dataset.miMode === handle.mode));
    updatePreview(handle);
  }

  function updatePreview(handle) {
    const body = handle.panel.querySelector('.mi-preview-body');
    const v = handle.input.value || '';
    if (!v.trim()) {
      body.innerHTML = '<span class="mi-preview-empty">输入内容后在此实时预览</span>';
      return;
    }
    if (root.MathText) {
      try {
        body.innerHTML = handle.mode === 'latex' ? root.MathText.renderLatex(v) : root.MathText.render(v);
      } catch (e) {
        body.textContent = v;
      }
    } else {
      body.textContent = v;
    }
  }

  function setOpen(handle, open) {
    handle.open = !!open;
    handle.panel.hidden = !handle.open;
    handle.toggle.classList.toggle('expanded', handle.open);
    handle.toggle.setAttribute('aria-expanded', String(handle.open));
    if (handle.open) updatePreview(handle);
  }

  /* 以程序方式写入识别结果（不自动提交，用户可继续编辑） */
  function setValue(handle, value, opts) {
    const input = handle.input;
    if (!input || input.disabled || input.readOnly) return false;
    const val = String(value == null ? '' : value).trim();
    if (!val) return false;
    input.value = val;
    const mode = (opts && opts.mode) || (/\\[a-zA-Z]+|[\^_{}]/.test(val) ? 'latex' : handle.mode);
    setMode(handle, mode);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    updatePreview(handle);
    setOpen(handle, true);
    input.classList.remove('mi-flash');
    void input.offsetWidth; // 重启动画
    input.classList.add('mi-flash');
    try { input.focus(); } catch (e) { /* 忽略 */ }
    return true;
  }

  function attach(input, opts) {
    if (!input) return null;
    pruneStale();
    if (instances.has(input)) return instances.get(input);
    if (input.disabled) return null; // 已作答/交卷后的输入框不需要公式工具栏

    const wrap = document.createElement('div');
    wrap.className = 'mi-wrap';
    const bar = document.createElement('div');
    bar.className = 'mi-bar';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(bar);
    bar.appendChild(input);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mi-toggle';
    toggle.textContent = '∑ 公式';
    toggle.title = '展开 / 收起数学公式键盘';
    toggle.setAttribute('aria-expanded', 'false');
    bar.appendChild(toggle);

    const handle = { input, wrap, bar, toggle, panel: null, open: false, mode: lastMode };
    handle.panel = buildPanel(handle);
    wrap.appendChild(handle.panel);
    instances.set(input, handle);

    toggle.addEventListener('click', () => {
      setOpen(handle, !handle.open);
      if (!handle.open) input.focus();
    });
    input.addEventListener('input', () => updatePreview(handle));
    input.addEventListener('focus', () => { active = handle; pruneStale(); });
    if (opts && typeof opts.onReady === 'function') opts.onReady(handle);

    // 已有内容（如错题重做回填）推断模式并预览
    if (/\\[a-zA-Z]+|[\^_{}]/.test(input.value || '')) setMode(handle, 'latex');
    else setMode(handle, handle.mode);
    return handle;
  }

  /* 把识别/外部结果填入当前（或最近聚焦、否则第一个可用）的填空输入框 */
  function fill(value, opts) {
    pruneStale();
    let handle = active;
    if (!handle || !document.contains(handle.input) || handle.input.disabled) {
      const enabled = Array.from(document.querySelectorAll('.fill-input')).find(el => !el.disabled && !el.readOnly);
      if (!enabled) return false;
      handle = instances.get(enabled) || attach(enabled);
    }
    if (!handle) return false;
    return setValue(handle, value, opts);
  }

  /* 打开当前可编辑填空输入框的公式键盘（OCR 未配置/失败时回退到工具栏） */
  function openActive() {
    pruneStale();
    let handle = active;
    if (!handle || !document.contains(handle.input) || handle.input.disabled) {
      const enabled = Array.from(document.querySelectorAll('.fill-input')).find(el => !el.disabled && !el.readOnly);
      if (!enabled) return false;
      handle = instances.get(enabled) || attach(enabled);
    }
    if (!handle) return false;
    setOpen(handle, true);
    try { handle.input.focus(); } catch (e) { /* 忽略 */ }
    return true;
  }

  function detachAll() {
    instances.forEach(h => { if (h.wrap && h.wrap.parentNode) h.wrap.parentNode.replaceChild(h.input, h.wrap); });
    instances.clear();
    active = null;
  }

  root.MathInput = { attach, fill, openActive, detachAll, KEYS: KEYS.map(k => k.id) };
})(typeof window !== 'undefined' ? window : globalThis);
