/* ============================================================
 * 数学公式输入工具栏（原生 JS，零依赖）
 * - 挂载到任意 <input class="fill-input">，在原输入框旁增加「∑ 公式」按钮
 * - 展开可折叠公式键盘：数字、拉丁字母、希腊字母、四则运算、分式、根号、上下标、
 *   积分（含上下限）、极限、π 与常用数学符号
 * - 支持「纯文本 / LaTeX」模式切换，实时预览复用 math-render.js（无需 KaTeX/MathJax）
 * ============================================================ */
(function (root) {
  'use strict';

  const instances = new Map(); // input -> handle
  let active = null;           // 最近聚焦的输入框实例
  let lastMode = 'plain';

  const escHtml = s => (root.MathText ? root.MathText.escHtml(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  /* 按键定义：plain/latex 各自文本与插入后的光标位置 */
  const BASE_KEYS = [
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
    { id: 'cube', label: 'x³', title: '插入立方 x³', plain: 'x³', pCaret: 2, latex: 'x^{3}', lCaret: 5 },
    { id: 'supN', label: 'xⁿ', title: '插入 n 次方 xⁿ', plain: 'xⁿ', pCaret: 2, latex: 'x^{n}', lCaret: 5 },
    { id: 'sub1', label: 'x₁', title: '插入下标 x₁', plain: 'x₁', pCaret: 2, latex: 'x_{1}', lCaret: 5 },
    { id: 'sub2', label: 'x₂', title: '插入下标 x₂', plain: 'x₂', pCaret: 2, latex: 'x_{2}', lCaret: 5 },
    { id: 'paren', label: '()', title: '插入括号', plain: '()', pCaret: 1, latex: '\\left(\\right)', lCaret: 6 },
    { id: 'y=', label: 'y=', title: '插入 y=', plain: 'y=', pCaret: 2, latex: 'y=', lCaret: 2 },
    { id: 'ln', label: 'ln', title: '插入 ln()', plain: 'ln()', pCaret: 3, latex: '\\ln()', lCaret: 4 },
    { id: 'lim', label: 'lim', title: '插入极限', plain: 'lim(x→0)', pCaret: 11, latex: '\\lim_{x \\to 0} ', lCaret: 16 },
    { id: 'le', label: '≤', title: '插入 ≤', plain: '≤', pCaret: 1, latex: '\\le ', lCaret: 4 },
    { id: 'ge', label: '≥', title: '插入 ≥', plain: '≥', pCaret: 1, latex: '\\ge ', lCaret: 4 },
    { id: 'ne', label: '≠', title: '插入 ≠', plain: '≠', pCaret: 1, latex: '\\ne ', lCaret: 4 },
    { id: 'inf', label: '∞', title: '插入无穷 ∞', plain: '∞', pCaret: 1, latex: '\\infty ', lCaret: 7 },
    { id: 'int', label: '∫', title: '插入积分号', plain: '∫', pCaret: 1, latex: '\\int ', lCaret: 5 },
    { id: 'intLim', label: '∫ₐᵇ', title: '插入带上下限的积分', plain: '∫_{}^{} ', pCaret: 3, latex: '\\int_{}^{} ', lCaret: 6 }
  ];
  const OP_KEYS = [
    { id: 'opAdd', label: '+', title: '插入加号', plain: '+', pCaret: 1, latex: '+', lCaret: 1 },
    { id: 'opSub', label: '−', title: '插入减号', plain: '−', pCaret: 1, latex: '-', lCaret: 1 },
    { id: 'opMul', label: '×', title: '插入乘号', plain: '×', pCaret: 1, latex: '\\times ', lCaret: 7 },
    { id: 'opDiv', label: '÷', title: '插入除号', plain: '÷', pCaret: 1, latex: '\\div ', lCaret: 5 },
    { id: 'opPm', label: '±', title: '插入正负号', plain: '±', pCaret: 1, latex: '\\pm ', lCaret: 4 },
    { id: 'opDot', label: '·', title: '插入点乘', plain: '·', pCaret: 1, latex: '\\cdot ', lCaret: 6 },
    { id: 'opEq', label: '=', title: '插入等号', plain: '=', pCaret: 1, latex: '=', lCaret: 1 },
    { id: 'opLt', label: '<', title: '插入小于号', plain: '<', pCaret: 1, latex: '<', lCaret: 1 },
    { id: 'opGt', label: '>', title: '插入大于号', plain: '>', pCaret: 1, latex: '>', lCaret: 1 },
    { id: 'opApprox', label: '≈', title: '插入约等号', plain: '≈', pCaret: 1, latex: '\\approx ', lCaret: 8 },
    { id: 'opArrow', label: '→', title: '插入箭头', plain: '→', pCaret: 1, latex: '\\to ', lCaret: 4 },
    { id: 'opSum', label: '∑', title: '插入求和号', plain: '∑', pCaret: 1, latex: '\\sum ', lCaret: 5 },
    { id: 'opPartial', label: '∂', title: '插入偏导符号', plain: '∂', pCaret: 1, latex: '\\partial ', lCaret: 9 }
  ];
  const DIGIT_KEYS = '0123456789'.split('').map(ch => ({
    id: 'd' + ch, label: ch, title: '插入数字 ' + ch, plain: ch, pCaret: 1, latex: ch, lCaret: 1
  }));
  const LETTER_KEYS = 'abcdefghijklmnopqrstuvwxyz'.split('').map(ch => ({
    id: 'l' + ch, label: ch, title: '插入字母 ' + ch, plain: ch, pCaret: 1, latex: ch, lCaret: 1
  }));
  const GREEK_KEYS = [
    ['alpha', 'α'], ['beta', 'β'], ['gamma', 'γ'], ['delta', 'δ'], ['epsilon', 'ε'], ['theta', 'θ'],
    ['lambda', 'λ'], ['mu', 'μ'], ['xi', 'ξ'], ['rho', 'ρ'], ['sigma', 'σ'], ['phi', 'φ'], ['omega', 'ω'],
    ['Delta', 'Δ'], ['Sigma', 'Σ'], ['Omega', 'Ω']
  ].map(([name, ch]) => ({
    id: 'g' + name, label: ch, title: '插入希腊字母 ' + ch, plain: ch, pCaret: 1, latex: '\\' + name + ' ', lCaret: name.length + 2
  }));
  const KEYS = BASE_KEYS.concat(OP_KEYS, DIGIT_KEYS, LETTER_KEYS, GREEK_KEYS);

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
      '<div class="mi-tip">点击按键插入到光标处；可直接在输入框中编辑，支持纯文本与 LaTeX 两种写法。</div>';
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
    if (handle.open) {
      updatePreview(handle);
      // 手机/小屏展开公式键盘后，把键盘滚动到可视区域内，避免输入框或提交按钮被挡
      requestAnimationFrame(() => {
        try { handle.panel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
      });
    }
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

  function closeAll() {
    let closed = false;
    instances.forEach(h => {
      if (h.open) { setOpen(h, false); closed = true; }
    });
    return closed;
  }

  function detachAll() {
    instances.forEach(h => { if (h.wrap && h.wrap.parentNode) h.wrap.parentNode.replaceChild(h.input, h.wrap); });
    instances.clear();
    active = null;
  }

  root.MathInput = { attach, detachAll, closeAll, KEYS: KEYS.map(k => k.id) };
})(typeof window !== 'undefined' ? window : globalThis);
