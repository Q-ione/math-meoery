/* ============================================================
 * 轻量异步存储层（零依赖）
 * - 大对象（题库、做题记录、AI 缓存、各学习分区）写入 IndexedDB
 * - localStorage 仅保留小设置、迁移标记与旧版回滚备份
 * - 首次使用自动迁移旧 zsbk_math_v1，写后校验再标记完成
 * - 支持修订号冲突检测、追加记录、失败待保存与重试
 * - IndexedDB 不可用时降级 localStorage 并给出提示
 * ============================================================ */
(function (root) {
  'use strict';

  const STORAGE_VERSION = 2;
  const QM = root.QuestionModel || (typeof require === 'function' ? require('./question-model.js') : null);
  const DB_NAME = 'zsbk_math_db_v2';
  const DB_VERSION = 1;
  const PARTITIONS = ['wrong', 'mastery', 'recite', 'examHistory', 'aiGenerated'];
  const KEYS = {
    LEGACY: 'zsbk_math_v1',
    SETTINGS: 'zsbk_math_settings_v1',
    META: 'zsbk_math_storage_meta_v1',
    BANK_VER: 'zsbk_math_bank_ver',
    STEM_VER: 'zsbk_math_stem_ver',
    BACKUP: 'zsbk_math_backup',
    CORRUPT_BACKUP: 'zsbk_math_corrupt_backup'
  };

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }
  function clone(v) {
    if (v === undefined) return undefined;
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }
  function parseJSON(raw, fallback) {
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  function deepEqual(a, b) {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a === null || b === null || typeof a !== 'object') return false;
    const aArr = Array.isArray(a), bArr = Array.isArray(b);
    if (aArr !== bArr) return false;
    if (aArr) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
      return true;
    }
    const ak = Object.keys(a), bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    for (let i = 0; i < ak.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(b, ak[i])) return false;
      if (!deepEqual(a[ak[i]], b[ak[i]])) return false;
    }
    return true;
  }
  function emptyPartition(key) {
    if (key === 'wrong' || key === 'mastery' || key === 'recite') return {};
    return [];
  }
  function mergeSettings(settings, defaults) {
    const base = isPlainObject(defaults) ? defaults : {};
    const src = isPlainObject(settings) ? settings : {};
    const out = Object.assign({}, clone(base), clone(src));
    delete out.ocr; // OCR 已下线：设置中不保留 OCR 配置与 Key
    return out;
  }
  function normalizeMain(data, defaults) {
    const def = isPlainObject(defaults) ? defaults : {};
    const src = isPlainObject(data) ? data : {};
    const builtinQuestions = Array.isArray(def.questions) ? def.questions : [];
    const rawQuestions = Array.isArray(src.questions) ? src.questions : builtinQuestions;
    const questions = QM
      ? QM.normalizeQuestions(rawQuestions, { builtinQuestions })
      : clone(rawQuestions);
    const out = {
      questions,
      records: Array.isArray(src.records) ? clone(src.records) : [],
      wrong: isPlainObject(src.wrong) ? clone(src.wrong) : {},
      mastery: isPlainObject(src.mastery) ? clone(src.mastery) : {},
      recite: isPlainObject(src.recite) ? clone(src.recite) : {},
      examHistory: Array.isArray(src.examHistory) ? clone(src.examHistory) : [],
      aiGenerated: Array.isArray(src.aiGenerated) ? clone(src.aiGenerated) : [],
      settings: mergeSettings(src.settings, def.settings)
    };
    return out;
  }
  function conflictError(partition, expectedRev, currentRev, currentValue) {
    const err = new Error('检测到其他标签页已更新数据，已取消本次旧数据写入');
    err.code = 'STORAGE_CONFLICT';
    err.partition = partition;
    err.expectedRev = expectedRev;
    err.currentRev = currentRev;
    err.currentValue = currentValue;
    return err;
  }

  /* ============================================================
   * IndexedDB 后端
   * ============================================================ */
  function createIndexedDBBackend(options) {
    const o = options || {};
    const idb = o.indexedDB;
    const dbName = o.dbName || DB_NAME;
    const dbVersion = o.dbVersion || DB_VERSION;
    let db = null;

    function openDB() {
      return new Promise((resolve, reject) => {
        if (!idb || typeof idb.open !== 'function') { reject(new Error('IndexedDB 不可用')); return; }
        let req;
        try { req = idb.open(dbName, dbVersion); } catch (e) { reject(e); return; }
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('bank')) d.createObjectStore('bank');
          if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { autoIncrement: true });
          if (!d.objectStoreNames.contains('partitions')) d.createObjectStore('partitions');
          if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'));
        req.onblocked = () => reject(new Error('IndexedDB 被其他标签页阻塞'));
      });
    }

    async function loadAll() {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['bank', 'records', 'partitions', 'meta'], 'readonly'); }
        catch (e) { reject(e); return; }
        let settled = false;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const bankReq = t.objectStore('bank').get('questions');
        const recReq = t.objectStore('records').getAll();
        const revReq = t.objectStore('meta').get('revision');
        const partStore = t.objectStore('partitions');
        const partReqs = {};
        PARTITIONS.forEach(k => { partReqs[k] = partStore.get(k); });
        t.oncomplete = () => {
          if (settled) return;
          settled = true;
          const out = {
            found: bankReq.result !== undefined,
            questions: bankReq.result !== undefined ? bankReq.result : [],
            records: Array.isArray(recReq.result) ? recReq.result : [],
            revision: Number(revReq.result) || 0
          };
          PARTITIONS.forEach(k => {
            const v = partReqs[k].result;
            out[k] = v === undefined ? emptyPartition(k) : v;
          });
          resolve(out);
        };
        t.onerror = () => fail(t.error || new Error('读取失败'));
        t.onabort = () => fail(t.error || new Error('读取被中断'));
      });
    }

    async function writeAll(data) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['bank', 'records', 'partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const bankStore = t.objectStore('bank');
        const recStore = t.objectStore('records');
        const partStore = t.objectStore('partitions');
        const metaStore = t.objectStore('meta');
        const revReq = metaStore.get('revision');
        let rev = 0;
        revReq.onsuccess = () => {
          rev = Number(revReq.result) || 0;
          try {
            bankStore.clear();
            bankStore.put(Array.isArray(data.questions) ? data.questions : [], 'questions');
            recStore.clear();
            (Array.isArray(data.records) ? data.records : []).forEach(r => {
              if (isPlainObject(r)) recStore.add(r);
            });
            PARTITIONS.forEach(k => {
              partStore.put(data[k] !== undefined ? data[k] : emptyPartition(k), k);
            });
            metaStore.put(rev + 1, 'revision');
            result = { revision: rev + 1 };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('写入失败'));
        t.onabort = () => fail(t.error || new Error('写入被中断'));
      });
    }

    async function appendRecord(record) {
      return recordAnswer(record, {});
    }

    async function recordAnswer(record, updaters) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['records', 'partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const recStore = t.objectStore('records');
        const partStore = t.objectStore('partitions');
        const metaStore = t.objectStore('meta');
        const revReq = metaStore.get('revision');
        const keys = Object.keys(updaters || {});
        const partReqs = {};
        keys.forEach(k => { partReqs[k] = partStore.get(k); });
        let rev = 0;
        let pending = 1 + keys.length;
        const vals = {};
        const ready = () => {
          pending--;
          if (pending > 0) return;
          try {
            recStore.add(clone(record));
            const newVals = {};
            keys.forEach(k => {
              const current = vals[k] !== undefined ? vals[k] : emptyPartition(k);
              const next = updaters[k](clone(current));
              newVals[k] = next;
              partStore.put(next, k);
            });
            metaStore.put(rev + 1, 'revision');
            result = { revision: rev + 1, values: newVals };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        revReq.onsuccess = () => { rev = Number(revReq.result) || 0; ready(); };
        keys.forEach(k => { partReqs[k].onsuccess = () => { vals[k] = partReqs[k].result; ready(); }; });
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('写入失败'));
        t.onabort = () => fail(t.error || new Error('写入被中断'));
      });
    }

    async function correctRecord(rid, patch, updaters) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['records', 'partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const recStore = t.objectStore('records');
        const partStore = t.objectStore('partitions');
        const metaStore = t.objectStore('meta');
        const keys = Object.keys(updaters || {});
        const allRecReq = recStore.getAll();
        const allKeyReq = recStore.getAllKeys();
        const revReq = metaStore.get('revision');
        const partReqs = {};
        keys.forEach(k => { partReqs[k] = partStore.get(k); });
        let pending = 3 + keys.length;
        let allRecords = [], allKeys = [], rev = 0;
        const vals = {};
        const ready = () => {
          pending--;
          if (pending > 0) return;
          const idx = allRecords.findIndex(r => r && String(r.rid) === String(rid));
          if (idx < 0) {
            const err = new Error('未找到要更正的作答记录');
            err.code = 'RECORD_NOT_FOUND';
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(err);
            return;
          }
          try {
            const previous = allRecords[idx];
            const prevMax = Number(previous.maxScore) > 0 ? Number(previous.maxScore) : 1;
            const patchMax = patch && Number(patch.maxScore) > 0 ? Number(patch.maxScore) : prevMax;
            const already = previous.corrected === true ||
              (previous.correct === true && Number(previous.earned) === patchMax);
            if (already) {
              result = { revision: rev, values: {}, record: clone(previous), alreadyCorrected: true };
              return;
            }
            const updated = Object.assign({}, previous, patch || {});
            if (!patch || patch.maxScore === undefined) updated.maxScore = prevMax;
            if (updated.correct === undefined) updated.correct = Number(updated.earned) === Number(updated.maxScore);
            if (updated.corrected === undefined) updated.corrected = true;
            if (updated.selfEvaluated === undefined) updated.selfEvaluated = true;
            allRecords[idx] = updated;
            recStore.put(updated, allKeys[idx]);
            const newVals = {};
            const ctx = { record: clone(updated), previousRecord: clone(previous), records: clone(allRecords) };
            keys.forEach(k => {
              const current = vals[k] !== undefined ? vals[k] : emptyPartition(k);
              const next = updaters[k](clone(current), clone(ctx));
              newVals[k] = next;
              partStore.put(next, k);
            });
            metaStore.put(rev + 1, 'revision');
            result = { revision: rev + 1, values: newVals, record: clone(updated), alreadyCorrected: false };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        allRecReq.onsuccess = () => { allRecords = Array.isArray(allRecReq.result) ? allRecReq.result : []; ready(); };
        allKeyReq.onsuccess = () => { allKeys = Array.isArray(allKeyReq.result) ? allKeyReq.result : []; ready(); };
        revReq.onsuccess = () => { rev = Number(revReq.result) || 0; ready(); };
        keys.forEach(k => { partReqs[k].onsuccess = () => { vals[k] = partReqs[k].result; ready(); }; });
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('更正失败'));
        t.onabort = () => fail(t.error || new Error('更正被中断'));
      });
    }

    async function saveBank(questions, expectedRev) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['bank', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const bank = t.objectStore('bank');
        const meta = t.objectStore('meta');
        const revReq = meta.get('revision');
        revReq.onsuccess = () => {
          const cur = Number(revReq.result) || 0;
          if (expectedRev !== undefined && Number(expectedRev) !== cur) {
            const curReq = bank.get('questions');
            curReq.onsuccess = () => fail(conflictError('bank', expectedRev, cur, curReq.result));
            curReq.onerror = () => fail(curReq.error || new Error('读取失败'));
            return;
          }
          try {
            bank.put(Array.isArray(questions) ? questions : [], 'questions');
            meta.put(cur + 1, 'revision');
            result = { revision: cur + 1 };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('写入失败'));
        t.onabort = () => fail(t.error || new Error('写入被中断'));
      });
    }

    async function savePartition(key, value, expectedRev) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const part = t.objectStore('partitions');
        const meta = t.objectStore('meta');
        const revReq = meta.get('revision');
        revReq.onsuccess = () => {
          const cur = Number(revReq.result) || 0;
          if (expectedRev !== undefined && Number(expectedRev) !== cur) {
            const curReq = part.get(key);
            curReq.onsuccess = () => fail(conflictError(key, expectedRev, cur, curReq.result));
            curReq.onerror = () => fail(curReq.error || new Error('读取失败'));
            return;
          }
          try {
            part.put(value, key);
            meta.put(cur + 1, 'revision');
            result = { revision: cur + 1 };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('写入失败'));
        t.onabort = () => fail(t.error || new Error('写入被中断'));
      });
    }

    async function updatePartition(key, updater) {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        let result = null;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        const part = t.objectStore('partitions');
        const meta = t.objectStore('meta');
        const revReq = meta.get('revision');
        const valReq = part.get(key);
        let rev = 0, current;
        let pending = 2;
        const ready = () => {
          pending--;
          if (pending > 0) return;
          try {
            const base = current !== undefined ? current : emptyPartition(key);
            const next = updater(clone(base));
            part.put(next, key);
            meta.put(rev + 1, 'revision');
            result = { value: next, revision: rev + 1 };
          } catch (e) {
            try { t.abort(); } catch (_) { /* 忽略 */ }
            fail(e);
          }
        };
        revReq.onsuccess = () => { rev = Number(revReq.result) || 0; ready(); };
        valReq.onsuccess = () => { current = valReq.result; ready(); };
        t.oncomplete = () => { if (!settled) { settled = true; resolve(result); } };
        t.onerror = () => fail(t.error || new Error('写入失败'));
        t.onabort = () => fail(t.error || new Error('写入被中断'));
      });
    }

    async function clearAll() {
      return new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['bank', 'records', 'partitions', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        let settled = false;
        const fail = e => { if (!settled) { settled = true; reject(e); } };
        try {
          t.objectStore('bank').clear();
          t.objectStore('records').clear();
          t.objectStore('partitions').clear();
          t.objectStore('meta').clear();
        } catch (e) {
          try { t.abort(); } catch (_) { /* 忽略 */ }
          fail(e);
          return;
        }
        t.oncomplete = () => { if (!settled) { settled = true; resolve(); } };
        t.onerror = () => fail(t.error || new Error('清空失败'));
        t.onabort = () => fail(t.error || new Error('清空被中断'));
      });
    }

    return {
      kind: 'indexeddb',
      init: async () => { db = await openDB(); },
      loadAll, writeAll, appendRecord, recordAnswer, correctRecord,
      saveBank, savePartition, updatePartition, clearAll
    };
  }

  /* ============================================================
   * localStorage 降级后端（仅在 IndexedDB 不可用时使用）
   * ============================================================ */
  function createLocalStorageBackend(storage, prefix) {
    const p = prefix || 'zsbk_math_fb_';
    const K = {
      bank: p + 'bank_v1',
      records: p + 'records_v1',
      rev: p + 'revision_v1',
      part: k => p + 'part_' + k + '_v1'
    };
    function readRev() {
      const n = parseInt(storage.getItem(K.rev) || '0', 10);
      return Number.isFinite(n) ? n : 0;
    }
    function readArr(key) {
      const v = parseJSON(storage.getItem(key), []);
      return Array.isArray(v) ? v : [];
    }
    function readPart(key) {
      const v = parseJSON(storage.getItem(K.part(key)), undefined);
      return v === undefined ? emptyPartition(key) : v;
    }
    function snapshotKeys(keys) {
      const snap = {};
      keys.forEach(k => { snap[k] = storage.getItem(k); });
      return snap;
    }
    function restoreKeys(snap) {
      Object.keys(snap).forEach(k => {
        try {
          if (snap[k] === null || snap[k] === undefined) storage.removeItem(k);
          else storage.setItem(k, snap[k]);
        } catch (e) { /* 忽略 */ }
      });
    }
    async function loadAll() {
      const bankRaw = storage.getItem(K.bank);
      const out = {
        found: bankRaw !== null,
        questions: parseJSON(bankRaw, []),
        records: readArr(K.records),
        revision: readRev()
      };
      PARTITIONS.forEach(k => { out[k] = readPart(k); });
      return out;
    }
    async function writeAll(data) {
      const keys = [K.bank, K.records, K.rev].concat(PARTITIONS.map(K.part));
      const snap = snapshotKeys(keys);
      const rev = readRev() + 1;
      try {
        storage.setItem(K.bank, JSON.stringify(Array.isArray(data.questions) ? data.questions : []));
        storage.setItem(K.records, JSON.stringify((Array.isArray(data.records) ? data.records : []).filter(isPlainObject)));
        PARTITIONS.forEach(k => storage.setItem(K.part(k), JSON.stringify(data[k] !== undefined ? data[k] : emptyPartition(k))));
        storage.setItem(K.rev, String(rev));
        return { revision: rev };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function appendRecord(record) {
      return recordAnswer(record, {});
    }
    async function recordAnswer(record, updaters) {
      const keys = [K.records, K.rev].concat(Object.keys(updaters || {}).map(K.part));
      const snap = snapshotKeys(keys);
      try {
        const records = readArr(K.records);
        records.push(clone(record));
        const newVals = {};
        Object.keys(updaters || {}).forEach(k => {
          const next = updaters[k](clone(readPart(k)));
          newVals[k] = next;
          storage.setItem(K.part(k), JSON.stringify(next));
        });
        storage.setItem(K.records, JSON.stringify(records));
        const rev = readRev() + 1;
        storage.setItem(K.rev, String(rev));
        return { revision: rev, values: newVals };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function correctRecord(rid, patch, updaters) {
      const keys = [K.records, K.rev].concat(Object.keys(updaters || {}).map(K.part));
      const snap = snapshotKeys(keys);
      try {
        const records = readArr(K.records);
        const idx = records.findIndex(r => r && String(r.rid) === String(rid));
        if (idx < 0) {
          const err = new Error('未找到要更正的作答记录');
          err.code = 'RECORD_NOT_FOUND';
          throw err;
        }
        const previous = clone(records[idx]);
        const prevMax = Number(previous.maxScore) > 0 ? Number(previous.maxScore) : 1;
        const patchMax = patch && Number(patch.maxScore) > 0 ? Number(patch.maxScore) : prevMax;
        const already = previous.corrected === true ||
          (previous.correct === true && Number(previous.earned) === patchMax);
        if (already) {
          return { revision: readRev(), values: {}, record: previous, alreadyCorrected: true };
        }
        const updated = Object.assign({}, previous, patch || {});
        if (!patch || patch.maxScore === undefined) updated.maxScore = prevMax;
        if (updated.correct === undefined) updated.correct = Number(updated.earned) === Number(updated.maxScore);
        if (updated.corrected === undefined) updated.corrected = true;
        if (updated.selfEvaluated === undefined) updated.selfEvaluated = true;
        records[idx] = updated;
        const newVals = {};
        const ctx = { record: clone(updated), previousRecord: clone(previous), records: clone(records) };
        Object.keys(updaters || {}).forEach(k => {
          const next = updaters[k](clone(readPart(k)), clone(ctx));
          newVals[k] = next;
          storage.setItem(K.part(k), JSON.stringify(next));
        });
        storage.setItem(K.records, JSON.stringify(records));
        const rev = readRev() + 1;
        storage.setItem(K.rev, String(rev));
        return { revision: rev, values: newVals, record: clone(updated), alreadyCorrected: false };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function saveBank(questions, expectedRev) {
      const keys = [K.bank, K.rev];
      const snap = snapshotKeys(keys);
      const cur = readRev();
      if (expectedRev !== undefined && Number(expectedRev) !== cur) {
        throw conflictError('bank', expectedRev, cur, parseJSON(storage.getItem(K.bank), undefined));
      }
      try {
        storage.setItem(K.bank, JSON.stringify(Array.isArray(questions) ? questions : []));
        storage.setItem(K.rev, String(cur + 1));
        return { revision: cur + 1 };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function savePartition(key, value, expectedRev) {
      const keys = [K.part(key), K.rev];
      const snap = snapshotKeys(keys);
      const cur = readRev();
      if (expectedRev !== undefined && Number(expectedRev) !== cur) {
        throw conflictError(key, expectedRev, cur, parseJSON(storage.getItem(K.part(key)), undefined));
      }
      try {
        storage.setItem(K.part(key), JSON.stringify(value));
        storage.setItem(K.rev, String(cur + 1));
        return { revision: cur + 1 };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function updatePartition(key, updater) {
      const keys = [K.part(key), K.rev];
      const snap = snapshotKeys(keys);
      try {
        const next = updater(clone(readPart(key)));
        const rev = readRev() + 1;
        storage.setItem(K.part(key), JSON.stringify(next));
        storage.setItem(K.rev, String(rev));
        return { value: next, revision: rev };
      } catch (e) {
        restoreKeys(snap);
        throw e;
      }
    }
    async function clearAll() {
      const keys = [K.bank, K.records, K.rev].concat(PARTITIONS.map(K.part));
      keys.forEach(k => { try { storage.removeItem(k); } catch (e) { /* 忽略 */ } });
    }
    return {
      kind: 'localstorage',
      init: async () => {},
      loadAll, writeAll, appendRecord, recordAnswer, correctRecord,
      saveBank, savePartition, updatePartition, clearAll
    };
  }

  /* ============================================================
   * 存储门面
   * ============================================================ */
  function createStorage(options) {
    const opts = options || {};
    const storage = opts.storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!storage) throw new Error('本地存储不可用');
    const legacyKey = opts.legacyKey || KEYS.LEGACY;
    const settingsKey = opts.settingsKey || KEYS.SETTINGS;
    const metaKey = opts.metaKey || KEYS.META;
    const bankVerKey = opts.bankVersionKey || KEYS.BANK_VER;
    const backupKey = opts.backupKey || KEYS.BACKUP;
    const corruptKey = opts.corruptBackupKey || KEYS.CORRUPT_BACKUP;
    const defaults = isPlainObject(opts.defaults) ? clone(opts.defaults) : {};
    const builtinQuestions = Array.isArray(opts.builtinQuestions)
      ? opts.builtinQuestions
      : (Array.isArray(defaults.questions) ? defaults.questions : []);
    const curBankVersion = Number.isFinite(Number(opts.bankVersion)) ? Number(opts.bankVersion) : 1;
    const bankMigrator = opts.bankMigrator || (root && root.BankMigrate) || null;
    const instanceId = 'st_' + Math.random().toString(36).slice(2) + '_' + Date.now();
    let backend = null;
    let revision = 0;
    let initialized = false;
    let pending = [];
    let channel = null;
    const listeners = [];

    function readSettings() {
      const raw = storage.getItem(settingsKey);
      const parsed = parseJSON(raw, null);
      return mergeSettings(parsed, defaults.settings);
    }
    function scrubSettingsField(obj) {
      if (!isPlainObject(obj)) return false;
      let changed = false;
      if (isPlainObject(obj.settings) && Object.prototype.hasOwnProperty.call(obj.settings, 'ocr')) {
        delete obj.settings.ocr;
        changed = true;
      }
      if (Object.prototype.hasOwnProperty.call(obj, 'ocr')) {
        delete obj.ocr;
        changed = true;
      }
      return changed;
    }
    // 清理 localStorage 中历史保存的 OCR 配置与 Key（当前设置、旧版备份、迁移备份），不影响其他设置与学习数据
    function scrubStoredOcr() {
      [settingsKey, legacyKey, backupKey, corruptKey].forEach(k => {
        try {
          const raw = storage.getItem(k);
          if (!raw) return;
          const parsed = parseJSON(raw, null);
          if (!isPlainObject(parsed)) return;
          let changed = false;
          if (k === settingsKey) {
            if (Object.prototype.hasOwnProperty.call(parsed, 'ocr')) {
              delete parsed.ocr;
              changed = true;
            }
          } else {
            if (scrubSettingsField(parsed)) changed = true;
            if (parsed.data && scrubSettingsField(parsed.data)) changed = true;
            if (typeof parsed.raw === 'string') {
              const inner = parseJSON(parsed.raw, null);
              if (isPlainObject(inner) && scrubSettingsField(inner)) {
                parsed.raw = JSON.stringify(inner);
                changed = true;
              }
            }
          }
          if (changed) storage.setItem(k, JSON.stringify(parsed));
        } catch (e) { /* 单个键清理失败不影响启动 */ }
      });
    }
    function writeSettingsAndVerify(settings) {
      const merged = mergeSettings(settings, defaults.settings);
      storage.setItem(settingsKey, JSON.stringify(merged));
      const back = parseJSON(storage.getItem(settingsKey), null);
      if (!deepEqual(merged, back)) throw new Error('设置写入校验失败');
      return merged;
    }
    function assembleLoaded(loaded, settings) {
      return normalizeMain({
        questions: loaded.questions,
        records: loaded.records,
        wrong: loaded.wrong,
        mastery: loaded.mastery,
        recite: loaded.recite,
        examHistory: loaded.examHistory,
        aiGenerated: loaded.aiGenerated,
        settings
      }, defaults);
    }
    function dataCore(data) {
      return {
        questions: Array.isArray(data.questions) ? data.questions : [],
        records: Array.isArray(data.records) ? data.records : [],
        wrong: isPlainObject(data.wrong) ? data.wrong : {},
        mastery: isPlainObject(data.mastery) ? data.mastery : {},
        recite: isPlainObject(data.recite) ? data.recite : {},
        examHistory: Array.isArray(data.examHistory) ? data.examHistory : [],
        aiGenerated: Array.isArray(data.aiGenerated) ? data.aiGenerated : []
      };
    }
    async function writeAllAndVerify(data) {
      const core = dataCore(data);
      const res = await backend.writeAll(core);
      const back = await backend.loadAll();
      if (!deepEqual(core, dataCore(back))) throw new Error('写入校验失败，数据未完整写入');
      return res;
    }
    function broadcast(scope) {
      if (!channel) return;
      try { channel.postMessage({ type: 'changed', scope, source: instanceId, revision }); }
      catch (e) { /* 忽略 */ }
    }
    function initChannel() {
      const BC = opts.BroadcastChannel !== undefined
        ? opts.BroadcastChannel
        : (typeof BroadcastChannel !== 'undefined' ? BroadcastChannel : null);
      if (!BC) return;
      try {
        channel = new BC('zsbk_math_storage_v1');
        channel.onmessage = ev => {
          const msg = ev && ev.data;
          if (!msg || msg.type !== 'changed' || msg.source === instanceId) return;
          listeners.slice().forEach(fn => { try { fn(msg); } catch (e) { /* 忽略 */ } });
        };
      } catch (e) { channel = null; }
    }

    function migrateBankIfNeeded(data) {
      const savedVerRaw = storage.getItem(bankVerKey);
      let savedVer = parseInt(savedVerRaw || '1', 10);
      if (!Number.isFinite(savedVer)) savedVer = 1;
      if (savedVer >= curBankVersion) return { data, upgraded: false };
      if (!bankMigrator || typeof bankMigrator.migrateData !== 'function') return { data, upgraded: false };
      const res = bankMigrator.migrateData(data, { defaults, newQuestions: builtinQuestions });
      return { data: normalizeMain(res.data, defaults), upgraded: true };
    }

    async function rollbackNewStorage(prevSettingsRaw, prevBankVerRaw, prevStemRaw) {
      try { if (backend && typeof backend.clearAll === 'function') await backend.clearAll(); } catch (e) { /* 忽略 */ }
      try {
        if (prevSettingsRaw === null || prevSettingsRaw === undefined) storage.removeItem(settingsKey);
        else storage.setItem(settingsKey, prevSettingsRaw);
      } catch (e) { /* 忽略 */ }
      try {
        if (prevBankVerRaw === null || prevBankVerRaw === undefined) storage.removeItem(bankVerKey);
        else storage.setItem(bankVerKey, prevBankVerRaw);
      } catch (e) { /* 忽略 */ }
      try {
        if (prevStemRaw !== undefined) {
          if (prevStemRaw === null) storage.removeItem(KEYS.STEM_VER);
          else storage.setItem(KEYS.STEM_VER, prevStemRaw);
        }
      } catch (e) { /* 忽略 */ }
    }

    async function migrateOrInit() {
      const prevSettingsRaw = storage.getItem(settingsKey);
      const prevBankVerRaw = storage.getItem(bankVerKey);
      const prevStemRaw = storage.getItem(KEYS.STEM_VER);
      const legacyRaw = storage.getItem(legacyKey);
      let data, notice = '', migrated = false, legacyCorrupt = false, latestRev = 0;
      try {
        if (legacyRaw !== null && legacyRaw !== undefined) {
          let parsed = null;
          try { parsed = JSON.parse(legacyRaw); } catch (e) { parsed = null; }
          if (!isPlainObject(parsed)) {
            legacyCorrupt = true;
            try {
              storage.setItem(corruptKey, JSON.stringify({
                savedAt: Date.now(), reason: 'migration-parse-error', raw: legacyRaw
              }));
            } catch (e) { /* 忽略 */ }
            data = normalizeMain(defaults, defaults);
            notice = '旧版本地学习数据损坏，已保留原数据备份并使用默认数据启动。';
          } else {
            let normalized;
            if (bankMigrator && typeof bankMigrator.normalizeData === 'function') {
              normalized = bankMigrator.normalizeData(parsed, defaults);
            } else {
              normalized = normalizeMain(parsed, defaults);
            }
            const up = migrateBankIfNeeded(normalized);
            data = normalizeMain(up.data, defaults);
            migrated = true;
          }
        } else {
          data = normalizeMain(defaults, defaults);
        }
        const firstWrite = await writeAllAndVerify(data);
        latestRev = firstWrite.revision;
        writeSettingsAndVerify(data.settings);
        storage.setItem(bankVerKey, String(curBankVersion));
        // 旧版题库措辞补丁：仅首次迁移时同步，不改题号与记录
        if (legacyRaw !== null && legacyRaw !== undefined && !legacyCorrupt) {
          const savedStem = parseInt(storage.getItem(KEYS.STEM_VER) || '0', 10);
          if (savedStem < 1) {
            const patches = { q279: '下列广义积分发散的是（ ）【第1组】', q281: '下列广义积分发散的是（ ）【第2组】' };
            let patched = false;
            (data.questions || []).forEach(q => { if (patches[q.id]) { q.stem = patches[q.id]; patched = true; } });
            if (patched) {
              const patchedRes = await writeAllAndVerify(data);
              latestRev = patchedRes.revision;
              storage.setItem(KEYS.STEM_VER, '1');
            }
          }
        }
        const meta = {
          schemaVersion: STORAGE_VERSION,
          migrationDone: true,
          migratedAt: Date.now(),
          backend: backend.kind,
          legacyBackupKey: legacyKey,
          legacyCorrupt: legacyCorrupt || undefined
        };
        storage.setItem(metaKey, JSON.stringify(meta));
        return { data, revision: latestRev, migrated, notice, legacyCorrupt };
      } catch (err) {
        await rollbackNewStorage(prevSettingsRaw, prevBankVerRaw, prevStemRaw);
        const msg = (err && err.message) ? err.message : '未知错误';
        throw new Error('迁移本地学习数据失败：' + msg + '。原 localStorage 数据未改动，请重试或先导出备份。');
      }
    }

    const store = {
      get backendKind() { return backend ? backend.kind : null; },
      get revision() { return revision; },
      get initialized() { return initialized; },
      hasPending() { return pending.length > 0; },
      getPendingCount() { return pending.length; },

      async init() {
        scrubStoredOcr();
        const meta = parseJSON(storage.getItem(metaKey), null);
        const metaObj = isPlainObject(meta) ? meta : {};
        const needFallback = opts.forceBackend === 'localstorage' ||
          (metaObj.migrationDone && metaObj.backend === 'localstorage');
        let fallbackNotice = '';
        if (opts.backend) {
          backend = opts.backend;
          await backend.init();
        } else {
          if (!needFallback) {
            const idb = opts.indexedDB !== undefined ? opts.indexedDB
              : (typeof indexedDB !== 'undefined' ? indexedDB : null);
            if (idb) {
              try {
                const cand = createIndexedDBBackend({ indexedDB: idb, dbName: opts.dbName, dbVersion: opts.dbVersion });
                await cand.init();
                backend = cand;
              } catch (e) {
                backend = null;
              }
            }
          }
          if (!backend) {
            if (metaObj.migrationDone && metaObj.backend === 'indexeddb') {
              throw new Error('IndexedDB 不可用，无法读取已迁移的学习数据。请检查浏览器隐私设置后重试，或导入备份文件恢复。');
            }
            backend = createLocalStorageBackend(storage, opts.fallbackPrefix);
            await backend.init();
            fallbackNotice = '当前环境无法使用 IndexedDB，已降级为 localStorage 保存，容量有限，请及时导出备份。';
          }
        }
        initChannel();

        const sameBackend = metaObj.migrationDone && metaObj.backend === backend.kind;
        if (!sameBackend) {
          const res = await migrateOrInit();
          revision = res.revision;
          initialized = true;
          const mergedSettings = readSettings();
          const data = normalizeMain(res.data, defaults);
          data.settings = mergedSettings;
          return {
            data, revision, migrated: res.migrated, fresh: !res.migrated,
            backend: backend.kind, fallback: backend.kind === 'localstorage',
            notice: res.notice || fallbackNotice
          };
        }

        const loaded = await backend.loadAll();
        if (!loaded.found) {
          throw new Error('本地学习数据缺失或损坏，请导入备份文件或恢复默认后重试。');
        }
        revision = Number(loaded.revision) || 0;
        let data = assembleLoaded(loaded, readSettings());
        const up = migrateBankIfNeeded(data);
        if (up.upgraded) {
          // 题库版本升级前保留备份，失败时恢复原数据
          try {
            storage.setItem(backupKey, JSON.stringify({
              savedAt: Date.now(), fromVersion: parseInt(storage.getItem(bankVerKey) || '1', 10) || 1,
              toVersion: curBankVersion, source: 'new-storage', data: data
            }));
          } catch (e) {
            throw new Error('题库升级备份失败，已取消升级');
          }
          try {
            const res = await writeAllAndVerify(up.data);
            writeSettingsAndVerify(up.data.settings);
            storage.setItem(bankVerKey, String(curBankVersion));
            revision = res.revision;
            data = up.data;
          } catch (e) {
            try { await writeAllAndVerify(data); } catch (_) { /* 忽略 */ }
            throw new Error('题库升级写入失败，已保留原数据：' + ((e && e.message) || '未知错误'));
          }
        }
        initialized = true;
        return {
          data, revision, migrated: up.upgraded, fresh: false,
          backend: backend.kind, fallback: backend.kind === 'localstorage',
          notice: fallbackNotice
        };
      },

      async loadMainData() {
        if (!backend) throw new Error('存储尚未初始化');
        const loaded = await backend.loadAll();
        if (!loaded.found) throw new Error('本地学习数据缺失或损坏');
        revision = Number(loaded.revision) || 0;
        return assembleLoaded(loaded, readSettings());
      },

      async getMainData() {
        const flushRes = await this.flushPending();
        if (!flushRes.ok) {
          const emsg = (flushRes.error && flushRes.error.message) ? flushRes.error.message : '存在未保存数据';
          throw new Error('仍有未保存的数据，无法读取完整备份：' + emsg);
        }
        return this.loadMainData();
      },

      async replaceMainData(data) {
        if (!backend) throw new Error('存储尚未初始化');
        const normalized = normalizeMain(data, defaults);
        const res = await writeAllAndVerify(normalized);
        writeSettingsAndVerify(normalized.settings);
        revision = res.revision;
        pending = [];
        broadcast('all');
        return normalized;
      },

      async saveSettings(settings) {
        try {
          const merged = writeSettingsAndVerify(settings);
          // 去重待保存设置
          pending = pending.filter(p => p.type !== 'settings');
          broadcast('settings');
          return merged;
        } catch (e) {
          const existing = pending.find(p => p.type === 'settings');
          if (existing) existing.settings = clone(settings);
          else pending.push({ type: 'settings', settings: clone(settings) });
          throw e;
        }
      },

      async appendRecord(record) {
        try {
          const res = await backend.appendRecord(record);
          revision = res.revision;
          broadcast('records');
          return res;
        } catch (e) {
          pending.push({ type: 'append', record: clone(record) });
          throw e;
        }
      },

      async recordAnswer(record, updaters) {
        try {
          const res = await backend.recordAnswer(record, updaters);
          revision = res.revision;
          broadcast('records');
          return res;
        } catch (e) {
          pending.push({ type: 'answer', record: clone(record), updaters });
          throw e;
        }
      },

      // 更正已写入的单条记录（不追加新记录）；失败保留待保存操作，重试幂等
      async correctRecord(rid, patch, updaters) {
        try {
          const res = await backend.correctRecord(rid, patch, updaters);
          revision = res.revision;
          pending = pending.filter(p => !(p.type === 'correct' && String(p.rid) === String(rid)));
          broadcast('records');
          return res;
        } catch (e) {
          const existing = pending.find(p => p.type === 'correct' && String(p.rid) === String(rid));
          if (existing) {
            existing.patch = clone(patch);
            existing.updaters = updaters;
          } else {
            pending.push({ type: 'correct', rid, patch: clone(patch), updaters });
          }
          throw e;
        }
      },

      async saveBank(questions) {
        const normalizedQuestions = QM
          ? QM.normalizeQuestions(questions, { builtinQuestions })
          : clone(questions);
        const expectedRev = revision;
        try {
          const res = await backend.saveBank(normalizedQuestions, expectedRev);
          revision = res.revision;
          pending = pending.filter(p => !(p.type === 'bank' && p.expectedRev === expectedRev));
          broadcast('bank');
          return res;
        } catch (e) {
          if (e && e.code === 'STORAGE_CONFLICT') throw e;
          const existing = pending.find(p => p.type === 'bank');
          if (existing) existing.value = clone(normalizedQuestions);
          else pending.push({ type: 'bank', value: clone(normalizedQuestions), expectedRev });
          throw e;
        }
      },

      async savePartition(key, value) {
        const expectedRev = revision;
        try {
          const res = await backend.savePartition(key, value, expectedRev);
          revision = res.revision;
          pending = pending.filter(p => !(p.type === 'partition' && p.key === key));
          broadcast(key);
          return res;
        } catch (e) {
          if (e && e.code === 'STORAGE_CONFLICT') throw e;
          const existing = pending.find(p => p.type === 'partition' && p.key === key);
          if (existing) existing.value = clone(value);
          else pending.push({ type: 'partition', key, value: clone(value), expectedRev });
          throw e;
        }
      },

      async updatePartition(key, updater) {
        try {
          const res = await backend.updatePartition(key, updater);
          revision = res.revision;
          pending = pending.filter(p => !(p.type === 'updatePartition' && p.key === key && p.updater === updater));
          broadcast(key);
          return res;
        } catch (e) {
          pending.push({ type: 'updatePartition', key, updater });
          throw e;
        }
      },

      async flushPending() {
        if (!pending.length) return { ok: true, remaining: 0 };
        const remaining = [];
        let firstError = null;
        const list = pending.slice();
        pending = [];
        let externalDetected = false;
        for (const op of list) {
          try {
            let res;
            if (op.type === 'settings') {
              writeSettingsAndVerify(op.settings);
              continue;
            } else if (op.type === 'append') {
              res = await backend.appendRecord(op.record);
            } else if (op.type === 'answer') {
              res = await backend.recordAnswer(op.record, op.updaters);
            } else if (op.type === 'correct') {
              res = await backend.correctRecord(op.rid, op.patch, op.updaters);
            } else if (op.type === 'bank') {
              // 若未检测到外部写入，使用本次重试中已推进的修订号，避免被本实例前序待保存操作误判为冲突
              res = await backend.saveBank(op.value, externalDetected ? op.expectedRev : revision);
            } else if (op.type === 'partition') {
              res = await backend.savePartition(op.key, op.value, externalDetected ? op.expectedRev : revision);
            } else if (op.type === 'updatePartition') {
              res = await backend.updatePartition(op.key, op.updater);
            }
            if (res && typeof res.revision === 'number') {
              if (!res.alreadyCorrected && !externalDetected && res.revision !== revision + 1) externalDetected = true;
              revision = res.revision;
            }
          } catch (e) {
            if (e && e.code === 'STORAGE_CONFLICT') externalDetected = true;
            if (!firstError) firstError = e;
            remaining.push(op);
          }
        }
        pending = remaining;
        if (remaining.length) return { ok: false, remaining: remaining.length, error: firstError };
        broadcast('retry');
        return { ok: true, remaining: 0 };
      },

      onExternalChange(fn) {
        if (typeof fn === 'function') listeners.push(fn);
      },

      closeChannel() {
        if (channel) { try { channel.close(); } catch (e) { /* 忽略 */ } channel = null; }
      }
    };
    return store;
  }

  const api = {
    STORAGE_VERSION,
    DB_NAME,
    KEYS,
    createStorage,
    createIndexedDBBackend,
    createLocalStorageBackend,
    deepEqual
  };
  if (root) root.MathStorage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
