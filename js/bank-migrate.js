/* ============================================================
 * 题库版本迁移与学习数据保护（零依赖，可独立测试）
 * - 题库升级时刷新内置题目，保留做题记录、错题、掌握度、背诵、成绩摘要、设置与自建题
 * - 题目 ID/题号变化时按 id → 题号 → 内容指纹映射；映射不了的旧记录保留但统计忽略
 * - 迁移前自动备份；备份或写入失败时回滚，不静默清空用户数据
 * ============================================================ */
(function (root) {
  'use strict';

  const BACKUP_KEY = 'zsbk_math_backup';
  const CORRUPT_BACKUP_KEY = 'zsbk_math_corrupt_backup';
  const QM = root.QuestionModel || (typeof require === 'function' ? require('./question-model.js') : null);
  const SM = root.ScoreModel || (typeof require === 'function' ? require('./score-model.js') : null);

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }
  function safeClone(v) {
    if (v === undefined) return undefined;
    try { return JSON.parse(JSON.stringify(v)); }
    catch (e) { return v; }
  }
  function idKey(id) { return String(id); }
  function hasUsableId(q) {
    return isPlainObject(q) && q.id !== undefined && q.id !== null && String(q.id) !== '';
  }
  function normText(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function normCompact(s) {
    return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
  }
  function noKey(q) {
    if (!isPlainObject(q) || q.no === undefined || q.no === null || String(q.no).trim() === '') return null;
    const n = Number(q.no);
    return Number.isFinite(n) ? String(n) : null;
  }
  function stemKey(q) {
    return normCompact(q && q.stem);
  }
  function contentKey(q) {
    const sk = stemKey(q);
    if (!sk) return '';
    return [sk, normText(q && q.type), normCompact(q && q.answer)].join('|');
  }
  function clampPercent(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.min(100, Math.max(0, Math.round(v)));
  }

  /* ---------- 字段清洗：坏数据不崩溃，也不丢弃可识别的学习记录 ---------- */
  function normalizeMastery(v) {
    if (!isPlainObject(v)) return {};
    const out = {};
    Object.keys(v).forEach(k => {
      const m = v[k];
      if (!isPlainObject(m)) return;
      const right = Number(m.right);
      const total = Number(m.total);
      if (!Number.isFinite(right) || !Number.isFinite(total)) return;
      const copy = safeClone(m);
      copy.right = Math.max(0, right);
      copy.total = Math.max(0, total);
      out[k] = copy;
    });
    return out;
  }
  function normalizeWrongEntry(v) {
    if (!isPlainObject(v)) return null;
    const out = safeClone(v);
    const count = Number(out.count);
    const ts = Number(out.lastTs);
    out.count = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    out.lastTs = Number.isFinite(ts) && ts > 0 ? ts : 0;
    return out;
  }
  function normalizeWrongMap(v) {
    if (!isPlainObject(v)) return {};
    const out = {};
    Object.keys(v).forEach(k => {
      const entry = normalizeWrongEntry(v[k]);
      if (entry) out[k] = entry;
    });
    return out;
  }
  function sanitizeSettings(settings) {
    if (!isPlainObject(settings)) return {};
    const out = safeClone(settings);
    delete out.ocr; // OCR 已下线：迁移时不保留 OCR 配置与 Key
    return out;
  }
  function normalizeData(raw, defaults) {
    const src = isPlainObject(raw) ? raw : {};
    const def = isPlainObject(defaults) ? defaults : {};
    const out = {};
    Object.keys(def).forEach(k => { out[k] = safeClone(def[k]); });
    Object.keys(src).forEach(k => { if (src[k] !== undefined) out[k] = safeClone(src[k]); });

    const builtinQuestions = Array.isArray(def.questions) ? def.questions : [];
    if (Array.isArray(src.questions)) {
      out.questions = QM ? QM.normalizeQuestions(src.questions.filter(hasUsableId), { builtinQuestions }) : src.questions.filter(hasUsableId).map(safeClone);
    } else {
      out.questions = QM ? QM.normalizeQuestions(builtinQuestions, { builtinQuestions }) : safeClone(builtinQuestions);
    }

    out.records = Array.isArray(src.records)
      ? src.records.filter(isPlainObject).map(safeClone)
      : (Array.isArray(def.records) ? safeClone(def.records) : []);
    out.wrong = normalizeWrongMap(src.wrong);
    out.mastery = normalizeMastery(src.mastery);
    out.recite = isPlainObject(src.recite) ? safeClone(src.recite) : {};
    out.examHistory = Array.isArray(src.examHistory)
      ? src.examHistory.filter(isPlainObject).map(safeClone)
      : (Array.isArray(def.examHistory) ? safeClone(def.examHistory) : []);
    out.aiGenerated = Array.isArray(src.aiGenerated)
      ? src.aiGenerated.filter(isPlainObject).map(safeClone)
      : (Array.isArray(def.aiGenerated) ? safeClone(def.aiGenerated) : []);
    out.settings = sanitizeSettings(isPlainObject(src.settings) ? src.settings : def.settings);
    return out;
  }

  /* ---------- 题目映射：id → 题号 → 内容指纹（题干/题型/答案）→ 题干 ---------- */
  function buildNewIndex(newQuestions) {
    const byId = new Map();
    const byNo = new Map(), byNoDup = new Set();
    const byContent = new Map(), byContentDup = new Set();
    const byStem = new Map(), byStemDup = new Set();
    const put = (map, dup, key, q) => {
      if (!key) return;
      if (map.has(key)) { dup.add(key); return; }
      map.set(key, q);
    };
    newQuestions.forEach(q => {
      if (!hasUsableId(q)) return;
      const id = idKey(q.id);
      if (!byId.has(id)) byId.set(id, q);
      put(byNo, byNoDup, noKey(q), q);
      put(byContent, byContentDup, contentKey(q), q);
      put(byStem, byStemDup, stemKey(q), q);
    });
    return { byId, byNo, byNoDup, byContent, byContentDup, byStem, byStemDup };
  }
  function pickUnique(map, dup, key) {
    if (!key || dup.has(key)) return null;
    return map.get(key) || null;
  }
  function isCustomQuestion(q, newById) {
    if (!hasUsableId(q)) return false;
    if (q.source === 'custom' || q.source === 'ai') return true;
    if (q.source === 'builtin') return false;
    const id = idKey(q.id);
    if (/^[ui]|^ai/i.test(id)) return true; // 兼容旧版自建/导入/AI 题 ID 约定
    if (newById.has(id)) return false;
    if (noKey(q) !== null) return false;
    if (/^q\d+$/i.test(id)) return false;
    return true;
  }
  function resolveOldQuestion(oldQ, idx) {
    const oldId = idKey(oldQ.id);
    if (idx.byId.has(oldId)) return oldId;
    const qByNo = pickUnique(idx.byNo, idx.byNoDup, noKey(oldQ));
    if (qByNo) return idKey(qByNo.id);
    const qByContent = pickUnique(idx.byContent, idx.byContentDup, contentKey(oldQ));
    if (qByContent) return idKey(qByContent.id);
    const qByStem = pickUnique(idx.byStem, idx.byStemDup, stemKey(oldQ));
    if (qByStem) return idKey(qByStem.id);
    return null;
  }
  function mergeQuestions(oldQuestions, newQuestions) {
    const rawNew = (Array.isArray(newQuestions) ? newQuestions : []).filter(hasUsableId);
    const newQs = QM ? QM.normalizeQuestions(rawNew, { builtinQuestions: rawNew }) : rawNew.map(safeClone);
    const rawOld = (Array.isArray(oldQuestions) ? oldQuestions : []).filter(hasUsableId);
    const oldQs = QM ? rawOld.map(q => QM.normalizeQuestion(q, { builtinQuestions: rawNew })).filter(Boolean) : rawOld;
    const idx = buildNewIndex(newQs);
    const mapping = new Map();
    const unmappedOldIds = [];
    const customQuestions = [];
    const seenCustom = new Set();
    oldQs.forEach(oldQ => {
      const oldId = idKey(oldQ.id);
      if (isCustomQuestion(oldQ, idx.byId)) {
        if (!idx.byId.has(oldId) && !seenCustom.has(oldId)) {
          seenCustom.add(oldId);
          customQuestions.push(safeClone(oldQ));
        }
        return;
      }
      const target = resolveOldQuestion(oldQ, idx);
      if (target) mapping.set(oldId, target);
      else unmappedOldIds.push(oldId);
    });
    const questions = QM
      ? QM.normalizeQuestions(newQs.concat(customQuestions), { builtinQuestions: rawNew })
      : newQs.concat(customQuestions);
    // 当前题库中的 ID 至少保持自身映射（含保留的自建题）
    questions.forEach(q => {
      const id = idKey(q.id);
      if (!mapping.has(id)) mapping.set(id, id);
    });
    return { questions, mapping, unmappedOldIds, customCount: customQuestions.length };
  }

  function mapRecords(records, mapping) {
    if (!Array.isArray(records)) return [];
    const out = [];
    records.forEach(r => {
      if (!isPlainObject(r)) return;
      const nr = safeClone(r);
      if (nr.qid !== undefined && nr.qid !== null) {
        const oldId = idKey(nr.qid);
        if (mapping.has(oldId)) nr.qid = mapping.get(oldId);
      }
      out.push(nr);
    });
    return out;
  }
  function mapWrong(wrong, mapping, resultById) {
    const src = normalizeWrongMap(wrong);
    const out = {};
    Object.keys(src).forEach(oldId => {
      const entry = src[oldId];
      const target = mapping.has(oldId) ? mapping.get(oldId) : oldId;
      const q = resultById.get(target);
      if (q) { entry.chapter = q.chapter; entry.kp = q.kp; }
      if (!out[target]) out[target] = entry;
      else {
        const cur = out[target];
        cur.count += entry.count;
        cur.lastTs = Math.max(cur.lastTs, entry.lastTs);
        if (q) { cur.chapter = q.chapter; cur.kp = q.kp; }
      }
    });
    return out;
  }

  /* ---------- 纯数据迁移：不触碰 IndexedDB 试卷库/草稿等其他存储 ---------- */
  function migrateData(data, opts) {
    const options = opts || {};
    const defaults = isPlainObject(options.defaults) ? options.defaults : {};
    const newQuestions = Array.isArray(options.newQuestions)
      ? options.newQuestions
      : (Array.isArray(defaults.questions) ? defaults.questions : []);
    const src = normalizeData(data, defaults);
    const oldQuestions = Array.isArray(src.questions) ? src.questions : [];
    const merged = mergeQuestions(oldQuestions, newQuestions);
    const resultById = new Map();
    merged.questions.forEach(q => {
      const id = idKey(q.id);
      if (!resultById.has(id)) resultById.set(id, q);
    });

    const out = Object.assign({}, src);
    out.questions = merged.questions;
    out.records = mapRecords(src.records, merged.mapping);
    out.wrong = mapWrong(src.wrong, merged.mapping, resultById);
    out.mastery = normalizeMastery(src.mastery);
    out.recite = isPlainObject(src.recite) ? safeClone(src.recite) : {};
    out.examHistory = Array.isArray(src.examHistory) ? src.examHistory.filter(isPlainObject).map(safeClone) : [];
    out.aiGenerated = Array.isArray(src.aiGenerated) ? src.aiGenerated.filter(isPlainObject).map(safeClone) : [];
    out.settings = sanitizeSettings(src.settings);

    const currentIds = new Set(merged.questions.map(q => idKey(q.id)));
    const unmappedRecords = [];
    out.records.forEach(r => {
      if (r.qid === undefined || r.qid === null || !currentIds.has(idKey(r.qid))) {
        if (r.qid !== undefined && r.qid !== null) unmappedRecords.push(idKey(r.qid));
      }
    });
    const unmappedWrong = Object.keys(out.wrong).filter(k => !currentIds.has(idKey(k)));
    return {
      data: out,
      report: {
        mapped: Object.fromEntries(merged.mapping),
        unmappedQuestionIds: merged.unmappedOldIds,
        customCount: merged.customCount,
        unmappedRecords,
        unmappedWrong,
        totalQuestions: merged.questions.length
      }
    };
  }

  /* ---------- 统计：只计算当前题库，进度限制 0~100% ---------- */
  function computeStats(data) {
    const d = isPlainObject(data) ? data : {};
    const questions = (Array.isArray(d.questions) ? d.questions : []).filter(hasUsableId);
    const ids = new Set(questions.map(q => idKey(q.id)));
    const total = questions.length;
    const records = Array.isArray(d.records) ? d.records.filter(isPlainObject) : [];
    const valid = records.filter(r => r.qid !== undefined && r.qid !== null && ids.has(idKey(r.qid)));
    const doneIds = new Set(valid.map(r => idKey(r.qid)));
    const done = Math.min(doneIds.size, total);
    const right = valid.filter(r => SM ? SM.isRecordFullCorrect(r) : r.correct === true).length;
    const attempts = valid.length;
    const acc = attempts ? clampPercent(right / attempts * 100) : 0;
    const wrong = isPlainObject(d.wrong) ? d.wrong : {};
    const wrongCount = Object.keys(wrong).filter(k => ids.has(idKey(k)) && isPlainObject(wrong[k])).length;
    return {
      total,
      done,
      right,
      attempts,
      acc,
      wrongCount,
      progress: total ? clampPercent(done / total * 100) : 0
    };
  }

  /* ---------- 加载：读取 → 清洗 → 备份 → 迁移 → 写回；任一步失败回滚 ---------- */
  function load(opts) {
    const o = opts || {};
    const storage = o.storage;
    const dataKey = o.dataKey || 'zsbk_math_v1';
    const versionKey = o.versionKey || 'zsbk_math_bank_ver';
    const backupKey = o.backupKey || BACKUP_KEY;
    const corruptBackupKey = o.corruptBackupKey || CORRUPT_BACKUP_KEY;
    const defaults = isPlainObject(o.defaults) ? o.defaults : {};
    const curVersion = Number.isFinite(Number(o.curVersion)) ? Number(o.curVersion) : 1;
    const newQuestions = Array.isArray(o.newQuestions)
      ? o.newQuestions
      : (Array.isArray(defaults.questions) ? defaults.questions : []);
    const now = typeof o.now === 'function' ? o.now() : Date.now();

    let raw = null;
    try { raw = storage.getItem(dataKey); } catch (e) { raw = null; }
    let savedVerRaw = null;
    try { savedVerRaw = storage.getItem(versionKey); } catch (e) { savedVerRaw = null; }
    let savedVer = parseInt(savedVerRaw || '1', 10);
    if (!Number.isFinite(savedVer)) savedVer = 1;

    // 首次使用：直接使用默认数据并记录当前题库版本
    if (raw === null || raw === undefined) {
      const data = normalizeData(defaults, defaults);
      try { storage.setItem(versionKey, String(curVersion)); } catch (e) { /* 忽略 */ }
      return { data, migrated: false, failed: false, backup: false, fresh: true, report: null };
    }

    let parsed = null, parseOk = true;
    try { parsed = JSON.parse(raw); } catch (e) { parseOk = false; }
    if (!parseOk || !isPlainObject(parsed)) {
      // 原始数据损坏：保留损坏原文备份，不覆盖主存档
      let corruptBackup = false;
      try {
        storage.setItem(corruptBackupKey, JSON.stringify({
          savedAt: now,
          reason: parseOk ? 'invalid-type' : 'parse-error',
          raw
        }));
        corruptBackup = true;
      } catch (e) { /* 忽略 */ }
      const data = normalizeData(defaults, defaults);
      return { data, migrated: false, failed: false, backup: corruptBackup, corrupt: true, report: null };
    }

    let data = normalizeData(parsed, defaults);
    let migrated = false, failed = false, backupWritten = false, report = null;

    if (savedVer < curVersion) {
      // 迁移前自动保留原始备份
      try {
        storage.setItem(backupKey, JSON.stringify({
          savedAt: now,
          fromVersion: savedVer,
          toVersion: curVersion,
          dataKey,
          raw
        }));
        backupWritten = true;
      } catch (e) {
        backupWritten = false;
      }
      if (!backupWritten) {
        // 备份失败：放弃迁移，原数据与版本号保持不动
        return { data, migrated: false, failed: true, backup: false, reason: 'backup-failed', report: null };
      }
      try {
        const res = migrateData(data, { newQuestions, defaults });
        const next = res.data;
        storage.setItem(dataKey, JSON.stringify(next));
        storage.setItem(versionKey, String(curVersion));
        data = next;
        report = res.report;
        migrated = true;
      } catch (e) {
        failed = true;
        // 回滚主存档与版本号，保留迁移前数据
        try { storage.setItem(dataKey, raw); } catch (_) { /* 忽略 */ }
        try { storage.setItem(versionKey, String(savedVer)); } catch (_) { /* 忽略 */ }
        data = normalizeData(parsed, defaults);
      }
    }
    return { data, migrated, failed, backup: backupWritten, report };
  }

  const api = {
    BACKUP_KEY,
    CORRUPT_BACKUP_KEY,
    load,
    migrateData,
    mergeQuestions,
    computeStats,
    clampPercent,
    normalizeData
  };
  if (root) root.BankMigrate = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
