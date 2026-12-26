/* ============================================================
 * 试卷作答草稿存储（同步 localStorage，独立版本号）
 * - 每次作答保存一份 in_progress 草稿：paperId / answers / currentIndex /
 *   startedAt / updatedAt / status 等（按 paperId 分桶，不覆盖已提交 Attempt）
 * - 写入使用同步 localStorage 并捕获容量/序列化异常，保证页面关闭前可落盘
 * - 兼容数据损坏（解析失败 / 版本不符时自动清理）
 * - 草稿纸内容：优先复用 Scratchpad 的 localStorage 持久化，同时在草稿里保存
 *   一份快照并在恢复时回灌，实现与当前试卷草稿关联
 * ============================================================ */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'zsbk_exam_draft_v1';
  const VERSION = 1;
  const MAX_DRAFTS = 30;
  let warnedQuota = false;

  function nowTs() { return Date.now(); }
  function blank() { return { version: VERSION, drafts: {} }; }

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return blank();
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object' || o.version !== VERSION || !o.drafts || typeof o.drafts !== 'object') throw new Error('bad draft store');
      return o;
    } catch (e) {
      // 草稿数据损坏：清理后按空草稿处理，避免影响答题流程
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* 忽略 */ }
      return blank();
    }
  }

  function write(obj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      return { ok: true };
    } catch (e) {
      // 存储满或不可写：节流提示一次
      if (!warnedQuota) {
        warnedQuota = true;
        try { if (typeof root.toast === 'function') root.toast('本地存储空间不足，作答草稿保存失败，请清理浏览器存储', 'error'); } catch (_) { /* 忽略 */ }
      }
      return { ok: false, error: (e && e.message) || 'storage error' };
    }
  }

  function prune(store) {
    const keys = Object.keys(store.drafts);
    if (keys.length <= MAX_DRAFTS) return;
    keys.sort((a, b) => (store.drafts[b].updatedAt || 0) - (store.drafts[a].updatedAt || 0));
    keys.slice(MAX_DRAFTS).forEach(k => { delete store.drafts[k]; });
  }

  function keyOf(exam) {
    return exam.paperId ? String(exam.paperId) : ('pending_' + (exam.startedAt || nowTs()));
  }

  function buildDraft(exam, extra) {
    const scratch = (root.Scratchpad && typeof root.Scratchpad.getSnapshot === 'function')
      ? root.Scratchpad.getSnapshot() : null;
    const answers = {};
    Object.keys(exam.answers || {}).forEach(k => {
      const v = exam.answers[k];
      if (v !== undefined && v !== null) answers[k] = v;
    });
    const startedAt = exam.startedAt || nowTs();
    return {
      version: VERSION,
      key: keyOf(exam),
      paperId: exam.paperId || null,
      title: (extra && extra.title) || exam._paperTitle || exam.title ||
        ((exam.mode === 'real' ? '真题标准卷' : '自由组卷') + ' · ' + (typeof fmtTime === 'function' ? fmtTime(startedAt) : new Date(startedAt).toLocaleString('zh-CN'))),
      mode: exam.mode || 'real',
      full: exam.full || 0,
      questions: exam.questions || [],
      answers,
      selfEval: exam.selfEval || {},
      revealed: exam.revealed || {},
      currentIndex: exam.currentIndex || 0,
      startedAt,
      updatedAt: nowTs(),
      status: 'in_progress',
      scratchpad: scratch && scratch.length ? scratch : null
    };
  }

  /* 同步保存当前作答草稿；返回 { ok, skipped?, error? } */
  function saveSync(exam, extra) {
    if (!exam || !Array.isArray(exam.questions) || !exam.questions.length) return { ok: false, error: 'empty' };
    if (exam.submitted) return { ok: true, skipped: true };
    const draft = buildDraft(exam, extra);
    const store = read();
    // paperId 就绪后，把之前以 pending_ 保存的草稿迁移到正式 paperId 下
    const prevKey = exam._draftKey;
    if (prevKey && prevKey !== draft.key && store.drafts[prevKey]) delete store.drafts[prevKey];
    store.drafts[draft.key] = draft;
    prune(store);
    let res = write(store);
    // 存储满时先尝试丢弃草稿纸快照这一非关键字段后重试一次
    if (!res.ok && draft.scratchpad) {
      draft.scratchpad = null;
      res = write(store);
    }
    if (res.ok) exam._draftKey = draft.key;
    return res;
  }

  function list() {
    return Object.values(read().drafts)
      .filter(d => d && d.status === 'in_progress')
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function get(key) {
    const store = read();
    if (store.drafts[key]) return store.drafts[key];
    return Object.values(store.drafts).find(d => d.paperId && d.paperId === key) || null;
  }

  function remove(key) {
    if (!key) return;
    const store = read();
    let changed = false;
    Object.keys(store.drafts).forEach(k => {
      if (k === key || store.drafts[k].paperId === key) { delete store.drafts[k]; changed = true; }
    });
    if (changed) write(store);
  }

  function clearAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 忽略 */ }
  }

  root.ExamDraft = {
    STORAGE_KEY,
    VERSION,
    saveSync,
    list,
    get,
    remove,
    clearAll,
    keyOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
