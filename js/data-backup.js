/* ============================================================
 * 学习数据全量备份 / 恢复 / 清空（零依赖，可独立测试）
 * - 统一导出文件带 schemaVersion，覆盖主数据、试卷历史、草稿、草稿纸与错题复习状态
 * - 导出排除 API Key 与已下线的 OCR 配置；迁移备份只用于回滚，不作为正式学习数据导入
 * - 导入前校验格式与版本，先自动保留当前数据；任一步失败回滚，避免半套数据
 * ============================================================ */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 2;
  const QM = root.QuestionModel || (typeof require === 'function' ? require('./question-model.js') : null);
  const KEYS = {
    MAIN: 'zsbk_math_v1',
    DRAFT: 'zsbk_exam_draft_v1',
    SCRATCHPAD: 'zsbk_scratchpad_v1',
    HISTORY_FALLBACK: 'zsbk_history_fallback_v1',
    BANK_VERSION: 'zsbk_math_bank_ver',
    MIGRATION_BACKUPS: ['zsbk_math_backup', 'zsbk_math_corrupt_backup']
  };

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }
  function safeClone(v) {
    if (v === undefined) return undefined;
    try { return JSON.parse(JSON.stringify(v)); }
    catch (e) { return v; }
  }
  function readRaw(storage, key) {
    try { return storage.getItem(key); } catch (e) { return null; }
  }
  function parseJSON(raw, fallback) {
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  function getDefaults(adapters) {
    const d = typeof adapters.defaults === 'function' ? adapters.defaults() : adapters.defaults;
    return isPlainObject(d) ? safeClone(d) : {};
  }
  function getCurrentMainData(adapters) {
    if (typeof adapters.getMainData === 'function') {
      try {
        const d = adapters.getMainData();
        if (isPlainObject(d)) return safeClone(d);
      } catch (e) { /* 回退读取存储 */ }
    }
    const parsed = parseJSON(readRaw(adapters.storage, KEYS.MAIN), null);
    return isPlainObject(parsed) ? parsed : {};
  }
  async function getCurrentMainDataAsync(adapters) {
    if (adapters.mainStore && typeof adapters.mainStore.getMainData === 'function') {
      const d = await adapters.mainStore.getMainData();
      return isPlainObject(d) ? safeClone(d) : {};
    }
    return getCurrentMainData(adapters);
  }
  async function writeMainData(adapters, data) {
    if (adapters.mainStore && typeof adapters.mainStore.replaceMainData === 'function') {
      await adapters.mainStore.replaceMainData(data);
      return;
    }
    adapters.storage.setItem(KEYS.MAIN, JSON.stringify(data));
  }

  function normalizeReminderTime(raw) {
    if (raw == null) return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(raw).trim());
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (!isFinite(h) || !isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
    return (h < 10 ? '0' + h : String(h)) + ':' + (min < 10 ? '0' + min : String(min));
  }

  function normalizeReminderFields(settings) {
    if (!isPlainObject(settings)) return settings;
    settings.reminderEnabled = settings.reminderEnabled === true;
    settings.reminderTime = normalizeReminderTime(settings.reminderTime) || '20:00';
    return settings;
  }

  function sanitizeSettings(settings) {
    const out = isPlainObject(settings) ? safeClone(settings) : {};
    delete out.apiKey;
    delete out.ocr;
    return normalizeReminderFields(out);
  }

  function extractCustomQuestions(questions, builtinQuestions) {
    const builtinList = Array.isArray(builtinQuestions) ? builtinQuestions : [];
    const builtinIds = new Set(builtinList.map(q => String(q.id)));
    const out = [];
    const seen = new Set();
    (Array.isArray(questions) ? questions : []).forEach(q => {
      if (!isPlainObject(q) || q.id === undefined || q.id === null || String(q.id) === '') return;
      const id = String(q.id);
      if (seen.has(id)) return;
      const norm = QM
        ? QM.normalizeQuestion(q, { builtinIds, builtinQuestions: builtinList })
        : safeClone(q);
      if (!norm) return;
      const hasNo = q.no !== undefined && q.no !== null && String(q.no).trim() !== '';
      const isCustom = norm.source === 'custom' || norm.source === 'ai' ||
        (!builtinIds.has(id) && !hasNo && !/^q\d+$/i.test(id));
      if (!isCustom) return;
      seen.add(id);
      out.push(norm);
    });
    return out;
  }

  function normalizeDraftStore(raw) {
    if (isPlainObject(raw) && isPlainObject(raw.drafts)) {
      return { version: raw.version || 1, drafts: safeClone(raw.drafts) };
    }
    return { version: 1, drafts: {} };
  }

  function readScratchpadState(adapters) {
    if (adapters.scratchpad && typeof adapters.scratchpad.getState === 'function') {
      try {
        const s = adapters.scratchpad.getState();
        if (isPlainObject(s)) return safeClone(s);
      } catch (e) { /* 回退读取存储 */ }
    }
    const parsed = parseJSON(readRaw(adapters.storage, KEYS.SCRATCHPAD), null);
    return isPlainObject(parsed) ? parsed : null;
  }

  /* ---------- 导出 ---------- */
  function buildExportPayload(parts, opts) {
    const p = parts || {};
    const o = opts || {};
    const main = isPlainObject(p.mainData) ? p.mainData : {};
    const history = isPlainObject(p.history) ? p.history : {};
    const drafts = normalizeDraftStore(p.drafts);
    return {
      app: 'zsbk-math-quiz',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: o.exportedAt || new Date().toISOString(),
      data: {
        records: Array.isArray(main.records) ? safeClone(main.records) : [],
        wrong: isPlainObject(main.wrong) ? safeClone(main.wrong) : {},
        mastery: isPlainObject(main.mastery) ? safeClone(main.mastery) : {},
        recite: isPlainObject(main.recite) ? safeClone(main.recite) : {},
        examHistory: Array.isArray(main.examHistory) ? safeClone(main.examHistory) : [],
        aiGenerated: Array.isArray(main.aiGenerated) ? safeClone(main.aiGenerated) : [],
        settings: sanitizeSettings(main.settings),
        customQuestions: extractCustomQuestions(main.questions, o.builtinQuestions)
      },
      history: {
        version: history.version || 1,
        papers: Array.isArray(history.papers) ? safeClone(history.papers) : [],
        attempts: Array.isArray(history.attempts) ? safeClone(history.attempts) : [],
        meta: isPlainObject(history.meta) ? safeClone(history.meta) : {}
      },
      drafts,
      scratchpad: isPlainObject(p.scratchpad) ? safeClone(p.scratchpad) : null
    };
  }

  async function createExport(adapters) {
    const a = adapters || {};
    if (!a.storage) throw new Error('本地存储不可用');
    const mainData = await getCurrentMainDataAsync(a);
    let history = { version: 1, papers: [], attempts: [], meta: {} };
    if (a.history && typeof a.history.exportData === 'function') {
      history = await a.history.exportData();
    }
    const drafts = normalizeDraftStore(parseJSON(readRaw(a.storage, KEYS.DRAFT), null));
    const scratchpad = readScratchpadState(a);
    return buildExportPayload({ mainData, history, drafts, scratchpad }, {
      builtinQuestions: a.builtinQuestions,
      exportedAt: typeof a.now === 'function' ? a.now() : undefined
    });
  }

  /* ---------- 导入校验 ---------- */
  function validateMainFields(data, required) {
    ['records', 'examHistory', 'aiGenerated'].forEach(k => {
      if (data[k] === undefined) {
        if (required) throw new Error('缺少 ' + k + ' 数据');
        return;
      }
      if (!Array.isArray(data[k])) throw new Error(k + ' 数据格式不正确');
    });
    ['wrong', 'mastery', 'recite'].forEach(k => {
      if (data[k] === undefined) {
        if (required) throw new Error('缺少 ' + k + ' 数据');
        return;
      }
      if (!isPlainObject(data[k])) throw new Error(k + ' 数据格式不正确');
    });
    if (data.settings !== undefined && !isPlainObject(data.settings)) {
      throw new Error('设置数据格式不正确');
    }
  }

  function validateImportPayload(obj) {
    if (!isPlainObject(obj)) throw new Error('导入文件格式不正确');
    // 兼容第 1 步之前的旧导出格式（无 schemaVersion，data.questions 为完整题库）
    if (obj.schemaVersion === undefined) {
      if (obj.version !== undefined && Number(obj.version) !== 1) {
        throw new Error('不支持的导出版本');
      }
      const data = isPlainObject(obj.data) ? obj.data : obj;
      if (!isPlainObject(data) || !Array.isArray(data.questions) || !data.questions.length) {
        throw new Error('缺少题库数据');
      }
      validateMainFields(data, false);
      return { legacy: true, schemaVersion: 1, payload: { data: safeClone(data) } };
    }
    if (Number(obj.schemaVersion) !== SCHEMA_VERSION) {
      throw new Error('不支持的备份版本：' + obj.schemaVersion);
    }
    const data = obj.data;
    if (!isPlainObject(data)) throw new Error('缺少学习数据');
    validateMainFields(data, true);
    if (!Array.isArray(data.customQuestions)) throw new Error('缺少自建题数据');
    if (!isPlainObject(data.settings)) throw new Error('设置数据格式不正确');

    const history = obj.history;
    if (!isPlainObject(history) || !Array.isArray(history.papers) ||
        !Array.isArray(history.attempts) || !isPlainObject(history.meta)) {
      throw new Error('试卷历史数据格式不正确');
    }
    const drafts = obj.drafts;
    if (!isPlainObject(drafts) || !isPlainObject(drafts.drafts)) {
      throw new Error('考试草稿数据格式不正确');
    }
    if (drafts.version !== undefined && Number(drafts.version) !== 1) {
      throw new Error('不支持的草稿版本');
    }
    if (obj.scratchpad !== undefined && obj.scratchpad !== null) {
      if (!isPlainObject(obj.scratchpad)) throw new Error('草稿纸数据格式不正确');
      if (obj.scratchpad.strokes !== undefined && !Array.isArray(obj.scratchpad.strokes)) {
        throw new Error('草稿纸笔迹格式不正确');
      }
    }
    return { legacy: false, schemaVersion: SCHEMA_VERSION, payload: safeClone(obj) };
  }

  /* ---------- 导入写回 ---------- */
  function preserveSecretKeys(currentSettings, importedSettings, baseSettings) {
    const cur = isPlainObject(currentSettings) ? currentSettings : {};
    const imp = isPlainObject(importedSettings) ? importedSettings : {};
    const base = isPlainObject(baseSettings) ? baseSettings : {};
    const apiKey = typeof cur.apiKey === 'string' ? cur.apiKey : '';
    const settings = Object.assign({}, base, imp, { apiKey });
    delete settings.ocr; // OCR 已下线：旧备份中的 OCR 配置与 Key 一律忽略
    return normalizeReminderFields(settings);
  }

  function getBuiltinList(adapters, defaults) {
    if (Array.isArray(adapters.builtinQuestions)) return adapters.builtinQuestions;
    const d = isPlainObject(defaults) ? defaults : getDefaults(adapters);
    return Array.isArray(d.questions) ? d.questions : [];
  }

  function mergeCustomQuestions(currentQuestions, importedCustom, builtinIds, builtinQuestions) {
    const builtinList = Array.isArray(builtinQuestions) ? builtinQuestions : [];
    const normOpts = { builtinIds, builtinQuestions: builtinList };
    const out = (Array.isArray(currentQuestions) ? currentQuestions : [])
      .filter(isPlainObject)
      .map(q => (QM ? QM.normalizeQuestion(q, normOpts) : safeClone(q)))
      .filter(Boolean);
    const index = new Map();
    out.forEach((q, i) => {
      if (q.id !== undefined && q.id !== null) index.set(String(q.id), i);
    });
    let skipped = 0;
    (Array.isArray(importedCustom) ? importedCustom : []).forEach(raw => {
      if (!isPlainObject(raw) || raw.id === undefined || raw.id === null || String(raw.id) === '') {
        skipped++;
        return;
      }
      const id = String(raw.id);
      if (builtinIds.has(id)) { skipped++; return; } // 不覆盖当前内置题
      let norm = QM ? QM.normalizeQuestion(raw, normOpts) : safeClone(raw);
      if (!norm || norm.source === 'builtin') { skipped++; return; }
      if (QM) {
        const v = QM.validateQuestion(norm, { checkKpChapter: false });
        if (!v.ok) { skipped++; return; }
      }
      if (index.has(id)) {
        // 旧版备份缺少新字段时，不覆盖当前已有自建题（避免旧备份删除或降级现有自建题）
        const cur = out[index.get(id)];
        if (cur && (cur.source === 'custom' || cur.source === 'ai')) {
          const hasFull = Object.prototype.hasOwnProperty.call(raw, 'fullScore');
          const hasRubric = Object.prototype.hasOwnProperty.call(raw, 'rubric');
          const hasSource = Object.prototype.hasOwnProperty.call(raw, 'source');
          if (!hasFull || !hasRubric || !hasSource) return;
        }
        out[index.get(id)] = norm;
      } else {
        index.set(id, out.length);
        out.push(norm);
      }
    });
    return { questions: out, skipped };
  }

  async function buildLegacyMain(adapters, data) {
    const current = await getCurrentMainDataAsync(adapters);
    const next = getDefaults(adapters);
    const builtinList = getBuiltinList(adapters, next);
    const builtinIds = new Set(builtinList.map(q => String(q.id)));
    const normOpts = { builtinIds, builtinQuestions: builtinList };
    ['records', 'wrong', 'mastery', 'recite', 'examHistory', 'aiGenerated'].forEach(k => {
      if (data[k] !== undefined) next[k] = safeClone(data[k]);
    });
    const importedRaw = Array.isArray(data.questions)
      ? data.questions.filter(q => isPlainObject(q) && q.id !== undefined && q.id !== null && String(q.id) !== '')
      : [];
    const base = QM ? QM.normalizeQuestions(importedRaw, normOpts) : importedRaw.map(safeClone);
    const baseIndex = new Map();
    base.forEach((q, i) => baseIndex.set(String(q.id), i));
    let skipped = 0;
    // 旧备份以完整题库形式导出：保留当前所有自建题，不因旧备份缺失/字段较旧而删除或降级
    const currentQuestions = Array.isArray(current.questions) ? current.questions : [];
    currentQuestions.forEach(q => {
      if (!isPlainObject(q) || q.id === undefined || q.id === null || String(q.id) === '') return;
      const norm = QM ? QM.normalizeQuestion(q, normOpts) : safeClone(q);
      if (!norm || (norm.source !== 'custom' && norm.source !== 'ai')) return;
      const id = String(norm.id);
      if (baseIndex.has(id)) base[baseIndex.get(id)] = norm;
      else {
        baseIndex.set(id, base.length);
        base.push(norm);
      }
    });
    if (!base.length && importedRaw.length) skipped = importedRaw.length;
    next.questions = base;
    if (isPlainObject(data.settings)) {
      next.settings = preserveSecretKeys(current.settings, data.settings, next.settings);
    } else if (isPlainObject(current.settings)) {
      next.settings = preserveSecretKeys(current.settings, current.settings, next.settings);
    }
    return { main: next, skippedCustom: skipped };
  }

  async function buildNewMain(adapters, payload) {
    const current = await getCurrentMainDataAsync(adapters);
    const next = getDefaults(adapters);
    const builtinList = getBuiltinList(adapters, next);
    const builtinIds = new Set(builtinList.map(q => String(q.id)));
    const currentQuestions = Array.isArray(current.questions) && current.questions.length
      ? safeClone(current.questions)
      : (Array.isArray(next.questions) ? safeClone(next.questions) : []);
    const merged = mergeCustomQuestions(currentQuestions, payload.data.customQuestions, builtinIds, builtinList);
    next.questions = merged.questions;
    next.records = safeClone(payload.data.records);
    next.wrong = safeClone(payload.data.wrong);
    next.mastery = safeClone(payload.data.mastery);
    next.recite = safeClone(payload.data.recite);
    next.examHistory = safeClone(payload.data.examHistory);
    next.aiGenerated = safeClone(payload.data.aiGenerated);
    next.settings = preserveSecretKeys(current.settings, payload.data.settings, next.settings);
    return { main: next, skippedCustom: merged.skipped };
  }

  /* ---------- 快照与回滚 ---------- */
  async function snapshotState(adapters) {
    const storage = adapters.storage;
    const backups = {};
    KEYS.MIGRATION_BACKUPS.forEach(k => { backups[k] = readRaw(storage, k); });
    let history = null;
    if (adapters.history && typeof adapters.history.exportData === 'function') {
      history = await adapters.history.exportData();
    }
    let mainData = null;
    if (adapters.mainStore && typeof adapters.mainStore.getMainData === 'function') {
      mainData = await adapters.mainStore.getMainData();
    }
    return {
      raw: {
        main: readRaw(storage, KEYS.MAIN),
        draft: readRaw(storage, KEYS.DRAFT),
        scratchpad: readRaw(storage, KEYS.SCRATCHPAD),
        historyFallback: readRaw(storage, KEYS.HISTORY_FALLBACK),
        bankVersion: readRaw(storage, KEYS.BANK_VERSION),
        backups
      },
      history,
      mainData,
      scratchpadState: readScratchpadState(adapters)
    };
  }

  async function rollbackState(adapters, snapshot) {
    const errors = [];
    const storage = adapters.storage;
    const restore = (key, raw) => {
      try {
        if (raw === null || raw === undefined) storage.removeItem(key);
        else storage.setItem(key, raw);
      } catch (e) { errors.push(e); }
    };
    if (adapters.scratchpad) {
      try {
        if (isPlainObject(snapshot.scratchpadState) && typeof adapters.scratchpad.restoreState === 'function') {
          adapters.scratchpad.restoreState(safeClone(snapshot.scratchpadState));
        } else if (typeof adapters.scratchpad.clearDraft === 'function') {
          adapters.scratchpad.clearDraft(true);
        }
      } catch (e) { errors.push(e); }
    }
    if (snapshot.mainData && adapters.mainStore && typeof adapters.mainStore.replaceMainData === 'function') {
      try { await adapters.mainStore.replaceMainData(snapshot.mainData); }
      catch (e) { errors.push(e); }
    }
    restore(KEYS.MAIN, snapshot.raw.main);
    restore(KEYS.DRAFT, snapshot.raw.draft);
    restore(KEYS.SCRATCHPAD, snapshot.raw.scratchpad);
    Object.keys(snapshot.raw.backups || {}).forEach(k => restore(k, snapshot.raw.backups[k]));
    restore(KEYS.BANK_VERSION, snapshot.raw.bankVersion);
    if (snapshot.history && adapters.history && typeof adapters.history.replaceAll === 'function') {
      try { await adapters.history.replaceAll(snapshot.history); }
      catch (e) { errors.push(e); }
    }
    restore(KEYS.HISTORY_FALLBACK, snapshot.raw.historyFallback);
    if (errors.length) {
      throw new Error('回滚失败：' + errors.map(e => (e && e.message) ? e.message : String(e)).join('；'));
    }
  }

  async function runWithRollback(adapters, fn) {
    const snapshot = await snapshotState(adapters);
    try {
      return await fn();
    } catch (err) {
      try { await rollbackState(adapters, snapshot); }
      catch (rbErr) {
        throw new Error((err && err.message ? err.message : '操作失败') + '；' + rbErr.message);
      }
      throw err;
    }
  }

  /* ---------- 导入 ---------- */
  async function importPayload(adapters, obj) {
    const a = adapters || {};
    if (!a.storage) throw new Error('本地存储不可用');
    const validated = validateImportPayload(obj);
    if (!validated.legacy && (!a.history || typeof a.history.replaceAll !== 'function')) {
      throw new Error('试卷历史模块不可用，无法导入完整备份');
    }
    return runWithRollback(a, async () => {
      if (validated.legacy) {
        const built = await buildLegacyMain(a, validated.payload.data);
        await writeMainData(a, built.main);
        return { legacy: true, schemaVersion: 1, mainData: built.main, skippedCustom: built.skippedCustom, scratchpad: undefined };
      }
      const p = validated.payload;
      const built = await buildNewMain(a, p);
      const nextMain = built.main;
      const draftStore = normalizeDraftStore(p.drafts);
      const scratchpad = isPlainObject(p.scratchpad) ? safeClone(p.scratchpad) : null;
      await writeMainData(a, nextMain);
      a.storage.setItem(KEYS.DRAFT, JSON.stringify(draftStore));
      if (scratchpad) a.storage.setItem(KEYS.SCRATCHPAD, JSON.stringify(scratchpad));
      else a.storage.removeItem(KEYS.SCRATCHPAD);
      await a.history.replaceAll({
        version: p.history.version || 1,
        papers: p.history.papers,
        attempts: p.history.attempts,
        meta: p.history.meta
      });
      if (a.scratchpad) {
        if (scratchpad && typeof a.scratchpad.restoreState === 'function') {
          a.scratchpad.restoreState(safeClone(scratchpad));
        } else if (!scratchpad && typeof a.scratchpad.clearDraft === 'function') {
          a.scratchpad.clearDraft(true);
        }
      }
      return {
        legacy: false,
        schemaVersion: SCHEMA_VERSION,
        mainData: nextMain,
        skippedCustom: built.skippedCustom,
        drafts: draftStore,
        scratchpad
      };
    });
  }

  /* ---------- 清空做题记录：保留题库与设置 ---------- */
  async function clearLearningData(adapters) {
    const a = adapters || {};
    if (!a.storage) throw new Error('本地存储不可用');
    return runWithRollback(a, async () => {
      const current = await getCurrentMainDataAsync(a);
      const next = safeClone(current);
      next.records = [];
      next.wrong = {};
      next.mastery = {};
      next.recite = {};
      next.examHistory = [];
      next.aiGenerated = [];
      if (isPlainObject(next.settings)) delete next.settings.ocr;
      if (a.history && typeof a.history.clearAll === 'function') await a.history.clearAll();
      await writeMainData(a, next);
      if (a.mainStore) a.storage.removeItem(KEYS.MAIN); // 清理旧版正式数据/回滚备份，避免旧记录复活
      a.storage.removeItem(KEYS.DRAFT);
      a.storage.removeItem(KEYS.SCRATCHPAD);
      a.storage.removeItem(KEYS.HISTORY_FALLBACK);
      KEYS.MIGRATION_BACKUPS.forEach(k => a.storage.removeItem(k));
      if (a.scratchpad && typeof a.scratchpad.clearDraft === 'function') a.scratchpad.clearDraft(true);
      return { mainData: next };
    });
  }

  /* ---------- 恢复全部默认：清空全部本地学习数据并重置题库/设置 ---------- */
  async function resetAllDefaults(adapters) {
    const a = adapters || {};
    if (!a.storage) throw new Error('本地存储不可用');
    return runWithRollback(a, async () => {
      const defaults = getDefaults(a);
      if (isPlainObject(defaults.settings)) {
        delete defaults.settings.ocr;
        // 恢复全部默认必须关闭每日提醒并回到默认时间，同时由页面取消已安排的系统通知
        defaults.settings.reminderEnabled = false;
        defaults.settings.reminderTime = '20:00';
      }
      if (a.history && typeof a.history.clearAll === 'function') await a.history.clearAll();
      await writeMainData(a, defaults);
      if (a.mainStore) a.storage.removeItem(KEYS.MAIN); // 恢复默认后清理旧版数据/回滚备份
      a.storage.removeItem(KEYS.DRAFT);
      a.storage.removeItem(KEYS.SCRATCHPAD);
      a.storage.removeItem(KEYS.HISTORY_FALLBACK);
      KEYS.MIGRATION_BACKUPS.forEach(k => a.storage.removeItem(k));
      if (a.bankVersion !== undefined && a.bankVersion !== null) {
        a.storage.setItem(KEYS.BANK_VERSION, String(a.bankVersion));
      }
      if (a.scratchpad && typeof a.scratchpad.clearDraft === 'function') a.scratchpad.clearDraft(true);
      return { mainData: defaults };
    });
  }

  const api = {
    SCHEMA_VERSION,
    KEYS,
    buildExportPayload,
    validateImportPayload,
    createExport,
    importPayload,
    clearLearningData,
    resetAllDefaults,
    sanitizeSettings,
    extractCustomQuestions
  };
  if (root) root.DataBackup = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
