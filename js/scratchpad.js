/* ============================================================
 * 草稿纸悬浮组件（原生 JS，零依赖，独立挂载）
 * - 挂载点：document.body 末尾，不改动现有 DOM / 路由 / 状态管理
 * - 绘制：Canvas 2D + Pointer Events，支持鼠标 / 触控 / 手写笔压感
 * ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'zsbk_scratchpad_v1';
  const HISTORY_LIMIT = 50;          // 撤销栈上限（>= 20 步）
  const PALM_GUARD_MS = 1800;        // 检测到 pen 后忽略 touch 的保护时长
  const MIN_W = 260, MIN_H = 200;    // 面板最小尺寸
  const ERASER_SIZE = 20;
  const COLORS = [
    { name: '黑', value: '#1f2329' },
    { name: '蓝', value: '#2563eb' },
    { name: '红', value: '#dc2626' },
    { name: '绿', value: '#16a34a' }
  ];
  const SIZES = [
    { name: '细', v: 2 },
    { name: '中', v: 4 },
    { name: '粗', v: 8 }
  ];

  const state = {
    open: false,
    tool: 'pen',                     // 'pen' | 'eraser'
    color: COLORS[0].value,
    size: SIZES[1].v,
    strokes: [],                     // { tool, color, size, baseW, baseH, points:[{x,y,p}] }
    history: [],                     // strokes 的 JSON 快照
    future: [],
    panel: { x: null, y: null, w: 400, h: 320 }
  };

  let root, fab, panel, head, canvasWrap, canvas, ctx, toolsEl, modeEl, toastEl, resizeHandle;
  let resizeObserver = null, saveTimer = null, toastTimer = null, rafId = null;
  let activePointerId = null, currentStroke = null;
  let penDetected = false, penWriting = false, lastPenTime = 0;
  let ocrBusy = false, ocrBtn = null;
  const cleanups = [];

  /* ---------- 事件注册与统一清理 ---------- */
  function on(el, ev, fn, opts) {
    el.addEventListener(ev, fn, opts);
    cleanups.push(() => el.removeEventListener(ev, fn, opts));
  }
  function destroy() {
    cleanups.forEach(fn => fn());
    cleanups.length = 0;
    if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
    if (saveTimer) clearTimeout(saveTimer);
    if (toastTimer) clearTimeout(toastTimer);
    if (rafId) cancelAnimationFrame(rafId);
    if (root && root.parentNode) root.parentNode.removeChild(root);
  }

  /* ---------- 本地持久化 ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return;
      if (typeof s.open === 'boolean') state.open = s.open;
      if (s.tool === 'pen' || s.tool === 'eraser') state.tool = s.tool;
      if (COLORS.some(c => c.value === s.color)) state.color = s.color;
      if (SIZES.some(x => x.v === s.size)) state.size = s.size;
      if (Array.isArray(s.strokes)) {
        state.strokes = s.strokes.filter(st => st && Array.isArray(st.points) && st.points.length);
      }
      if (s.panel && typeof s.panel === 'object') {
        state.panel.w = Math.max(MIN_W, Number(s.panel.w) || 400);
        state.panel.h = Math.max(MIN_H, Number(s.panel.h) || 320);
        state.panel.x = typeof s.panel.x === 'number' ? s.panel.x : null;
        state.panel.y = typeof s.panel.y === 'number' ? s.panel.y : null;
      }
    } catch (e) { /* 损坏数据忽略，使用默认状态 */ }
  }
  function saveNow() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        open: state.open,
        tool: state.tool,
        color: state.color,
        size: state.size,
        strokes: state.strokes,
        panel: state.panel
      }));
    } catch (e) { showToast('本地存储空间不足'); }
  }
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 250);
  }

  /* ---------- 构建独立 DOM ---------- */
  function buildDOM() {
    root = document.createElement('div');
    root.id = 'scratchpad-root';

    // 右下角悬浮入口按钮（笔形图标）
    fab = document.createElement('button');
    fab.className = 'sp-fab';
    fab.type = 'button';
    fab.setAttribute('aria-label', '草稿纸');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>';

    panel = document.createElement('div');
    panel.className = 'sp-panel';
    panel.hidden = true;

    head = document.createElement('div');
    head.className = 'sp-head';
    head.innerHTML = '<span class="sp-title">草稿纸</span>';
    modeEl = document.createElement('span');
    modeEl.className = 'sp-mode';
    head.appendChild(modeEl);
    const btnClearDraft = document.createElement('button');
    btnClearDraft.type = 'button';
    btnClearDraft.className = 'sp-head-btn danger';
    btnClearDraft.textContent = '清除草稿';
    btnClearDraft.title = '彻底清除全部草稿与本地记录';
    head.appendChild(btnClearDraft);
    const btnClose = document.createElement('button');
    btnClose.type = 'button';
    btnClose.className = 'sp-head-btn';
    btnClose.textContent = '✕';
    btnClose.title = '收起';
    head.appendChild(btnClose);

    toolsEl = document.createElement('div');
    toolsEl.className = 'sp-tools';

    canvasWrap = document.createElement('div');
    canvasWrap.className = 'sp-canvas-wrap';
    canvas = document.createElement('canvas');
    canvas.className = 'sp-canvas';
    canvasWrap.appendChild(canvas);
    resizeHandle = document.createElement('div');
    resizeHandle.className = 'sp-resize';
    resizeHandle.title = '拖动调整大小';
    canvasWrap.appendChild(resizeHandle);
    toastEl = document.createElement('div');
    toastEl.className = 'sp-toast';
    canvasWrap.appendChild(toastEl);

    panel.appendChild(head);
    panel.appendChild(toolsEl);
    panel.appendChild(canvasWrap);
    root.appendChild(panel);
    root.appendChild(fab);
    document.body.appendChild(root);

    ctx = canvas.getContext('2d', { desynchronized: true }); // 低延迟绘制
    renderTools();
    btnClearDraft.addEventListener('click', () => clearDraft());
    btnClose.addEventListener('click', () => toggle(false));
    fab.addEventListener('click', () => toggle());
    on(window, 'pagehide', saveNow);
    on(window, 'beforeunload', saveNow);
  }

  /* ---------- 工具栏 ---------- */
  function mkBtn(text, title, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sp-tool' + (cls ? ' ' + cls : '');
    b.textContent = text;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  }
  function mkSep() {
    const s = document.createElement('span');
    s.className = 'sp-sep';
    return s;
  }
  function renderTools() {
    const btns = {};
    btns.pen = mkBtn('✎ 画笔', '画笔', '', () => { state.tool = 'pen'; updateTools(); scheduleSave(); });
    btns.eraser = mkBtn('橡皮', '橡皮擦', '', () => { state.tool = 'eraser'; updateTools(); scheduleSave(); });
    toolsEl.appendChild(btns.pen);
    toolsEl.appendChild(btns.eraser);
    toolsEl.appendChild(mkSep());

    const colorBtns = COLORS.map(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-color';
      b.style.background = c.value;
      b.title = c.name;
      b.addEventListener('click', () => {
        state.color = c.value;
        state.tool = 'pen';
        updateTools();
        scheduleSave();
      });
      toolsEl.appendChild(b);
      return b;
    });
    toolsEl.appendChild(mkSep());

    const sizeBtns = SIZES.map(s => mkBtn(s.name, s.v + 'px 粗细', '', () => {
      state.size = s.v;
      state.tool = 'pen';
      updateTools();
      scheduleSave();
    }));
    sizeBtns.forEach(b => toolsEl.appendChild(b));
    toolsEl.appendChild(mkSep());

    btns.undo = mkBtn('↶', '撤销', '', undo);
    btns.redo = mkBtn('↷', '重做', '', redo);
    btns.clear = mkBtn('清空', '清空画布（可撤销）', '', clearCanvas);
    btns.export = mkBtn('导出', '导出为 PNG 图片', '', exportPNG);
    [btns.undo, btns.redo, btns.clear, btns.export].forEach(b => toolsEl.appendChild(b));
    // 草稿纸工具栏：「识别公式」按钮（手写公式 → OCR → 填入当前填空输入框，可编辑后再提交）
    ocrBtn = mkBtn('∑ 识别公式', '识别草稿纸上的手写公式并填入当前填空输入框', 'sp-ocr', recognizeFormula);
    toolsEl.appendChild(ocrBtn);

    function updateTools() {
      btns.pen.classList.toggle('active', state.tool === 'pen');
      btns.eraser.classList.toggle('active', state.tool === 'eraser');
      colorBtns.forEach((b, i) => b.classList.toggle('active', state.tool === 'pen' && COLORS[i].value === state.color));
      sizeBtns.forEach((b, i) => b.classList.toggle('active', state.tool === 'pen' && SIZES[i].v === state.size));
      btns.undo.disabled = !state.history.length;
      btns.redo.disabled = !state.future.length;
      modeEl.textContent = penDetected ? '仅手写笔' : '';
    }
    toolsEl._updateTools = updateTools;
    updateTools();
  }

  /* ---------- 历史记录（撤销/重做/清空） ---------- */
  function pushHistory() {
    state.history.push(JSON.stringify(state.strokes));
    if (state.history.length > HISTORY_LIMIT) state.history.shift();
    state.future = [];
    toolsEl._updateTools();
  }
  function undo() {
    if (!state.history.length) return;
    state.future.push(JSON.stringify(state.strokes));
    state.strokes = JSON.parse(state.history.pop());
    redraw();
    toolsEl._updateTools();
    scheduleSave();
  }
  function redo() {
    if (!state.future.length) return;
    state.history.push(JSON.stringify(state.strokes));
    state.strokes = JSON.parse(state.future.pop());
    redraw();
    toolsEl._updateTools();
    scheduleSave();
  }
  function clearCanvas() {
    if (!state.strokes.length) return;
    pushHistory();
    state.strokes = [];
    redraw();
    scheduleSave();
    showToast('已清空，可撤销');
  }
  function clearDraft(silent) {
    state.strokes = [];
    state.history = [];
    state.future = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    if (ctx && canvas) redraw();
    if (toolsEl && toolsEl._updateTools) toolsEl._updateTools();
    if (!silent) showToast('草稿已清除');
  }

  /* ---------- 绘制核心：中点二次贝塞尔平滑 + 压感线宽 ---------- */
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  // pen 使用 e.pressure 控制粗细；无压感（pressure=0.5 或缺失）时回退固定粗细
  function strokeWidth(st, pressure) {
    if (st.tool === 'eraser') return ERASER_SIZE;
    const p = (typeof pressure === 'number' && pressure > 0 && pressure <= 1) ? pressure : 0.5;
    return st.size * (0.35 + 1.3 * p);
  }
  function setupCtx(st, c) {
    const g = c || ctx;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.globalCompositeOperation = st.tool === 'eraser' ? 'destination-out' : 'source-over';
    g.strokeStyle = st.tool === 'eraser' ? '#000' : st.color;
    g.fillStyle = g.strokeStyle;
  }
  // 画第 i 段（pts[i-2] 与 pts[i-1] 的中点 -> 控制点 pts[i-1] -> pts[i-1] 与 pts[i] 的中点）
  // c 为可选目标画布上下文（OCR 导出时绘制到离屏画布）
  function drawSegment(st, i, sx, sy, c) {
    const g = c || ctx;
    const pts = st.points, p0 = pts[i - 1], p1 = pts[i];
    const m0 = i >= 2 ? mid(pts[i - 2], p0) : p0;
    const m1 = mid(p0, p1);
    g.beginPath();
    g.moveTo(m0.x * sx, m0.y * sy);
    g.quadraticCurveTo(p0.x * sx, p0.y * sy, m1.x * sx, m1.y * sy);
    g.lineWidth = strokeWidth(st, p0.p) * (sx + sy) / 2;
    g.stroke();
  }
  function drawDot(st, pt, sx, sy, c) {
    const g = c || ctx;
    g.beginPath();
    g.arc(pt.x * sx, pt.y * sy, strokeWidth(st, pt.p) * (sx + sy) / 4, 0, Math.PI * 2);
    g.fill();
  }
  function drawStroke(st, w, h, c) {
    const g = c || ctx;
    const pts = st.points;
    if (!pts.length) return;
    const sx = w / (st.baseW || w), sy = h / (st.baseH || h); // 尺寸变化时等比缩放笔迹
    setupCtx(st, g);
    if (pts.length === 1) { drawDot(st, pts[0], sx, sy, g); return; }
    for (let i = 1; i < pts.length; i++) drawSegment(st, i, sx, sy, g);
    // 收尾：最后中点到最后一点
    const last = pts[pts.length - 1], m = mid(pts[pts.length - 2], last);
    g.beginPath();
    g.moveTo(m.x * sx, m.y * sy);
    g.lineTo(last.x * sx, last.y * sy);
    g.lineWidth = strokeWidth(st, last.p) * (sx + sy) / 2;
    g.stroke();
  }
  function redraw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    state.strokes.forEach(st => drawStroke(st, w, h));
  }
  // 适配高分屏：内部像素 = CSS 尺寸 × devicePixelRatio
  function resizeCanvas() {
    const w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    if (w < 1 || h < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  /* ---------- Pointer Events：区分 pen / touch / mouse，防手掌误触 ---------- */
  function shouldAccept(e) {
    const now = performance.now();
    if (e.pointerType === 'pen') {
      penDetected = true;
      penWriting = true;
      lastPenTime = now;
      toolsEl._updateTools();
      return true;
    }
    // 手写笔书写中或刚离开不久：忽略 touch / mouse，防止手掌误触
    if (penWriting || (lastPenTime > 0 && now - lastPenTime < PALM_GUARD_MS)) return false;
    if (e.pointerType === 'touch') {
      // 手写笔优先级高于手指：本设备一旦用过 pen，手指只用于滚动/点按钮
      if (penDetected) return false;
      return true; // 无笔纯触屏设备允许手指书写
    }
    return true; // mouse
  }
  function pointFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      p: e.pointerType === 'pen' ? (e.pressure > 0 ? e.pressure : 0.5) : 0.5
    };
  }
  function onPointerDown(e) {
    if (activePointerId !== null || !shouldAccept(e)) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    activePointerId = e.pointerId;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    currentStroke = {
      tool: state.tool,
      color: state.color,
      size: state.size,
      baseW: w,
      baseH: h,
      points: [pointFromEvent(e)]
    };
    pushHistory();
    state.strokes.push(currentStroke);
    setupCtx(currentStroke);
    drawDot(currentStroke, currentStroke.points[0], 1, 1);
  }
  function onPointerMove(e) {
    if (e.pointerId !== activePointerId || !currentStroke) return;
    if (e.pointerType === 'pen') { lastPenTime = performance.now(); }
    e.preventDefault();
    const pt = pointFromEvent(e);
    const pts = currentStroke.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.5) return; // 过滤抖动点
    pts.push(pt);
    // 增量绘制最后一段，避免整条重绘带来的延迟
    const sx = canvas.clientWidth / (currentStroke.baseW || canvas.clientWidth);
    const sy = canvas.clientHeight / (currentStroke.baseH || canvas.clientHeight);
    setupCtx(currentStroke);
    drawSegment(currentStroke, pts.length - 1, sx, sy);
  }
  function finishStroke(e) {
    if (e && e.pointerId !== activePointerId) return;
    if (currentStroke && currentStroke.points.length >= 2) {
      const pts = currentStroke.points;
      const sx = canvas.clientWidth / (currentStroke.baseW || canvas.clientWidth);
      const sy = canvas.clientHeight / (currentStroke.baseH || canvas.clientHeight);
      const last = pts[pts.length - 1], m = mid(pts[pts.length - 2], last);
      setupCtx(currentStroke);
      ctx.beginPath();
      ctx.moveTo(m.x * sx, m.y * sy);
      ctx.lineTo(last.x * sx, last.y * sy);
      ctx.lineWidth = strokeWidth(currentStroke, last.p) * (sx + sy) / 2;
      ctx.stroke();
    }
    currentStroke = null;
    activePointerId = null;
    if (e && e.pointerType === 'pen') penWriting = false;
    scheduleSave();
  }

  /* ---------- 面板拖动与缩放 ---------- */
  function bindHandle(handle, mode) {
    on(handle, 'pointerdown', e => {
      if (window.matchMedia('(max-width: 768px)').matches) return; // 移动端全屏不拖动/缩放
      if (e.target.closest('button')) return; // 头部按钮不触发拖动，保留点击
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const s = {
        x: e.clientX, y: e.clientY,
        left: panel.offsetLeft, top: panel.offsetTop,
        w: panel.offsetWidth, h: panel.offsetHeight
      };
      const move = ev => {
        if (ev.pointerId !== e.pointerId) return;
        if (mode === 'move') {
          const x = Math.max(0, Math.min(s.left + ev.clientX - s.x, window.innerWidth - panel.offsetWidth));
          const y = Math.max(0, Math.min(s.top + ev.clientY - s.y, window.innerHeight - panel.offsetHeight));
          panel.style.left = x + 'px';
          panel.style.top = y + 'px';
          panel.style.right = 'auto';
          panel.style.bottom = 'auto';
          state.panel.x = x;
          state.panel.y = y;
        } else {
          const w = Math.max(MIN_W, Math.min(s.w + ev.clientX - s.x, window.innerWidth - panel.offsetLeft - 8, window.innerWidth * .9));
          const h = Math.max(MIN_H, Math.min(s.h + ev.clientY - s.y, window.innerHeight - panel.offsetTop - 8, window.innerHeight * .9));
          panel.style.width = w + 'px';
          panel.style.height = h + 'px';
          state.panel.w = w;
          state.panel.h = h;
        }
        scheduleSave();
      };
      const up = ev => {
        if (ev.pointerId !== e.pointerId) return;
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        saveNow();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }
  function applyPanel() {
    const p = state.panel;
    panel.style.width = Math.max(MIN_W, p.w) + 'px';
    panel.style.height = Math.max(MIN_H, p.h) + 'px';
    if (typeof p.x === 'number' && typeof p.y === 'number') {
      const x = Math.max(0, Math.min(p.x, Math.max(0, window.innerWidth - MIN_W)));
      const y = Math.max(0, Math.min(p.y, Math.max(0, window.innerHeight - MIN_H)));
      panel.style.left = x + 'px';
      panel.style.top = y + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }
  }

  /* ---------- 展开/收起、导出、提示 ---------- */
  function toggle(open, silent) {
    state.open = typeof open === 'boolean' ? open : !state.open;
    panel.hidden = !state.open;
    fab.setAttribute('aria-expanded', String(state.open));
    fab.setAttribute('title', state.open ? '收起草稿纸' : '打开草稿纸');
    if (state.open) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => { rafId = null; resizeCanvas(); });
    }
    if (!silent) saveNow();
  }
  function exportPNG() {
    resizeCanvas();
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const octx = out.getContext('2d');
    octx.fillStyle = '#ffffff'; // 白底，避免透明背景
    octx.fillRect(0, 0, out.width, out.height);
    octx.drawImage(canvas, 0, 0);
    const a = document.createElement('a');
    a.download = '高数草稿_' + new Date().toISOString().slice(0, 10) + '.png';
    a.href = out.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('已导出 PNG');
  }
  function showToast(msg, duration) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastTimer = null; toastEl.classList.remove('show'); }, duration || 1800);
  }

  /* ---------- 公式 OCR：裁剪笔迹包围盒 → 白底黑字 → 调用适配器 → 填入输入框 ---------- */
  // 将当前画布渲染为白底黑字并裁剪到非空笔迹包围盒，返回 { blob, width, height } 或 null（无笔迹）
  function buildOcrImage() {
    const hasInk = state.strokes.some(st => st.tool !== 'eraser' && st.points && st.points.length);
    if (!hasInk) return null;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return null;
    const w = canvas.width, h = canvas.height;
    if (!w || !h) return null;
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const octx = off.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, w, h);
    octx.setTransform(w / cw, 0, 0, h / ch, 0, 0); // 对齐主画布的 DPR 缩放
    // 所有笔迹统一用黑色重绘（橡皮擦用白色覆盖），提高 OCR 识别率
    state.strokes.forEach(st => {
      if (!st.points || !st.points.length) return;
      const clone = Object.assign({}, st, {
        tool: 'pen',
        color: st.tool === 'eraser' ? '#ffffff' : '#000000',
        size: st.tool === 'eraser' ? ERASER_SIZE : st.size
      });
      drawStroke(clone, cw, ch, octx);
    });
    // 二值化 + 计算笔迹包围盒
    const img = octx.getImageData(0, 0, w, h), d = img.data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum < 200) {
          d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        } else {
          d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255;
        }
      }
    }
    if (maxX < 0 || maxY < 0) return null;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.putImageData(img, 0, 0);
    const pad = Math.max(12, Math.round(Math.min(w, h) * 0.03));
    const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);
    const out = document.createElement('canvas');
    out.width = sw; out.height = sh;
    const octx2 = out.getContext('2d');
    octx2.fillStyle = '#ffffff';
    octx2.fillRect(0, 0, sw, sh);
    octx2.drawImage(off, sx, sy, sw, sh, 0, 0, sw, sh);
    return new Promise(resolve => {
      try {
        out.toBlob(blob => resolve(blob ? { blob, width: sw, height: sh } : null), 'image/png');
      } catch (e) { resolve(null); }
    });
  }
  function setOcrBusy(busy) {
    ocrBusy = busy;
    if (ocrBtn) {
      ocrBtn.disabled = busy;
      ocrBtn.textContent = busy ? '识别中…' : '∑ 识别公式';
    }
  }
  async function recognizeFormula() {
    if (ocrBusy) return;
    if (!window.FormulaOCR || !window.FormulaOCR.isConfigured()) {
      showToast('未配置公式识别 API，请在「设置 → 公式识别 OCR」中配置后重试', 3200);
      if (window.MathInput) window.MathInput.openActive(); // 回退到公式工具栏
      return;
    }
    setOcrBusy(true);
    showToast('正在识别手写公式…', 4000);
    try {
      const img = await buildOcrImage();
      if (!img) { showToast('未检测到有效笔迹，请先手写公式'); return; }
      const dataUrl = await window.FormulaOCR.blobToDataUrl(img.blob).catch(() => '');
      const result = await window.FormulaOCR.recognize(img.blob, { dataUrl });
      if (window.MathInput && window.MathInput.fill(result.latex, { mode: 'latex' })) {
        showToast('识别成功，已填入输入框，可继续编辑后提交', 2600);
      } else {
        showToast('识别成功，但当前没有可编辑的填空输入框', 2600);
      }
    } catch (err) {
      const msg = err && err.message ? err.message : '请检查接口配置后重试';
      showToast('识别失败：' + msg, 3200);
      if (window.MathInput) window.MathInput.openActive(); // 失败时回退到公式工具栏
    } finally {
      setOcrBusy(false);
    }
  }

  /* ---------- 初始化 ---------- */
  function init() {
    load();
    buildDOM();
    applyPanel();
    on(canvas, 'pointerdown', onPointerDown);
    on(canvas, 'pointermove', onPointerMove);
    on(canvas, 'pointerup', finishStroke);
    on(canvas, 'pointercancel', finishStroke);
    on(canvas, 'contextmenu', e => e.preventDefault());
    bindHandle(head, 'move');
    bindHandle(resizeHandle, 'resize');
    on(window, 'resize', () => {
      // 窗口缩放时把面板限制在视口内，画布由 ResizeObserver 重绘
      if (typeof state.panel.x === 'number') {
        const x = Math.max(0, Math.min(state.panel.x, Math.max(0, window.innerWidth - MIN_W)));
        const y = Math.max(0, Math.min(state.panel.y, Math.max(0, window.innerHeight - MIN_H)));
        panel.style.left = x + 'px';
        panel.style.top = y + 'px';
      }
    });
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => resizeCanvas());
      resizeObserver.observe(canvasWrap);
    } else {
      on(window, 'resize', resizeCanvas);
    }
    toggle(state.open, true);
  }

  // 草稿快照：供试卷作答草稿关联保存/恢复（仅操作内存中的笔迹与现有持久化）
  function getSnapshot() {
    try { return JSON.parse(JSON.stringify(state.strokes || [])); } catch (e) { return []; }
  }
  function restoreSnapshot(strokes) {
    if (!Array.isArray(strokes)) return false;
    state.strokes = strokes.filter(st => st && Array.isArray(st.points) && st.points.length);
    state.history = [];
    state.future = [];
    if (ctx && canvas) redraw();
    if (toolsEl && toolsEl._updateTools) toolsEl._updateTools();
    saveNow();
    return true;
  }
  // 全量备份用：导出/恢复草稿纸完整状态（含笔迹、工具、面板）
  function getState() {
    let strokes = [];
    try { strokes = JSON.parse(JSON.stringify(state.strokes || [])); } catch (e) { strokes = []; }
    return {
      open: state.open,
      tool: state.tool,
      color: state.color,
      size: state.size,
      strokes,
      panel: { x: state.panel.x, y: state.panel.y, w: state.panel.w, h: state.panel.h }
    };
  }
  function restoreState(s) {
    if (!s || typeof s !== 'object') return false;
    if (typeof s.open === 'boolean') state.open = s.open;
    if (s.tool === 'pen' || s.tool === 'eraser') state.tool = s.tool;
    if (COLORS.some(c => c.value === s.color)) state.color = s.color;
    if (SIZES.some(x => x.v === s.size)) state.size = s.size;
    state.strokes = Array.isArray(s.strokes)
      ? s.strokes.filter(st => st && Array.isArray(st.points) && st.points.length)
      : [];
    if (s.panel && typeof s.panel === 'object') {
      state.panel.w = Math.max(MIN_W, Number(s.panel.w) || 400);
      state.panel.h = Math.max(MIN_H, Number(s.panel.h) || 320);
      state.panel.x = typeof s.panel.x === 'number' ? s.panel.x : null;
      state.panel.y = typeof s.panel.y === 'number' ? s.panel.y : null;
    }
    state.history = [];
    state.future = [];
    if (panel && fab) {
      panel.hidden = !state.open;
      fab.setAttribute('aria-expanded', String(state.open));
      fab.setAttribute('title', state.open ? '收起草稿纸' : '打开草稿纸');
      applyPanel();
    }
    if (toolsEl && toolsEl._updateTools) toolsEl._updateTools();
    saveNow();
    if (rafId) cancelAnimationFrame(rafId);
    if (state.open && canvas) rafId = requestAnimationFrame(() => { rafId = null; resizeCanvas(); });
    return true;
  }

  // 暴露最小接口，便于需要时主动清理
  window.Scratchpad = { destroy, toggle, clearDraft, exportPNG, getSnapshot, restoreSnapshot, getState, restoreState };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
