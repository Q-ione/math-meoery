'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const MathStorage = require('../js/storage-layer.js');
const BankMigrate = require('../js/bank-migrate.js');
const DataBackup = require('../js/data-backup.js');
const QM = require('../js/question-model.js');
const SM = require('../js/score-model.js');

const KEYS = MathStorage.KEYS;
const DBK = DataBackup.KEYS;
function clone(v) { return JSON.parse(JSON.stringify(v)); }

const BUILTIN = [
  { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '题1', answer: '1', analysis: '析1' },
  { id: 'q2', no: 2, chapter: 1, kp: 'k1', type: 'choice', difficulty: 2, stem: '题2', options: ['甲', '乙'], answer: 'A', analysis: '析2' }
];
const DEFAULTS = {
  questions: clone(BUILTIN),
  records: [],
  wrong: {},
  mastery: {},
  recite: {},
  examHistory: [],
  aiGenerated: [],
  settings: {
    theme: 'light', practiceCount: 10, autoNext: false,
    apiBaseUrl: 'https://api.openai.com/v1', apiKey: '', apiModel: 'gpt-4o-mini'
  }
};
function legacyData() {
  return {
    questions: [
      { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '旧题1', answer: '1', analysis: '析1' },
      { id: 'q2', no: 2, chapter: 1, kp: 'k1', type: 'choice', difficulty: 2, stem: '旧题2', options: ['甲', '乙'], answer: 'A', analysis: '析2' },
      { id: 'u1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 2, stem: '自建题', answer: 'x', analysis: '自建' }
    ],
    records: [
      { qid: 'q1', correct: true, ts: 1, mode: 'practice' },
      { qid: 'q2', correct: false, ts: 2, mode: 'practice' }
    ],
    wrong: { q2: { count: 1, lastTs: 2, chapter: 1, kp: 'k1' } },
    mastery: { k1: { right: 1, total: 2 } },
    recite: { k1: 'known' },
    examHistory: [{ score: 100, full: 150, right: 20, total: 26, ts: 3 }],
    aiGenerated: [{ id: 'ai1', stem: 'AI 缓存' }],
    settings: {
      theme: 'dark', practiceCount: 20, autoNext: true,
      apiBaseUrl: 'https://api.openai.com/v1', apiKey: 'secret-api', apiModel: 'gpt-4o-mini',
      ocr: { provider: 'custom', baseUrl: 'https://ocr', apiKey: 'secret-ocr', timeoutMs: 9000 }
    }
  };
}

function createStorage(initial) {
  const map = new Map();
  Object.keys(initial || {}).forEach(k => {
    if (initial[k] !== null && initial[k] !== undefined) map.set(k, String(initial[k]));
  });
  const failOnceKeys = new Set();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) {
      if (failOnceKeys.has(k)) { failOnceKeys.delete(k); throw new Error('storage failed once: ' + k); }
      map.set(k, String(v));
    },
    removeItem(k) { map.delete(k); },
    failOnce(k) { failOnceKeys.add(k); },
    raw() { return Object.fromEntries(map.entries()); }
  };
}

function createMemoryBackend(opts) {
  const o = opts || {};
  let state = {
    found: false, questions: [], records: [], wrong: {}, mastery: {}, recite: {},
    examHistory: [], aiGenerated: [], revision: 0
  };
  if (o.initial) state = Object.assign({ found: true, revision: 0 }, clone(o.initial));
  const calls = {
    writeAll: 0, recordAnswer: 0, appendRecord: 0, saveBank: 0, correctRecord: 0,
    savePartition: 0, updatePartition: 0, clearAll: 0, loadAll: 0
  };
  let failWriteAll = 0, failRecordAnswer = 0, failSavePartition = 0, failSaveBank = 0, failCorrectRecord = 0, corruptRead = false;
  function conflict(partition, expectedRev, cur, value) {
    const e = new Error('conflict');
    e.code = 'STORAGE_CONFLICT';
    e.partition = partition;
    e.expectedRev = expectedRev;
    e.currentRev = cur;
    e.currentValue = clone(value);
    return e;
  }
  const api = {
    kind: o.kind || 'indexeddb',
    calls,
    async init() {},
    async loadAll() {
      calls.loadAll++;
      if (corruptRead) {
        corruptRead = false;
        return { found: true, questions: [], records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: [], revision: state.revision };
      }
      return clone(state);
    },
    async writeAll(data) {
      calls.writeAll++;
      if (failWriteAll > 0) { failWriteAll--; throw new Error('mock writeAll failed'); }
      state = {
        found: true,
        questions: clone(data.questions || []),
        records: clone(data.records || []),
        wrong: clone(data.wrong || {}),
        mastery: clone(data.mastery || {}),
        recite: clone(data.recite || {}),
        examHistory: clone(data.examHistory || []),
        aiGenerated: clone(data.aiGenerated || []),
        revision: state.revision + 1
      };
      return { revision: state.revision };
    },
    async recordAnswer(record, updaters) {
      calls.recordAnswer++;
      if (failRecordAnswer > 0) { failRecordAnswer--; throw new Error('mock recordAnswer failed'); }
      state.records.push(clone(record));
      const values = {};
      Object.keys(updaters || {}).forEach(k => {
        const next = updaters[k](clone(state[k]));
        state[k] = clone(next);
        values[k] = clone(next);
      });
      state.revision++;
      return { revision: state.revision, values: clone(values) };
    },
    async appendRecord(record) {
      calls.appendRecord++;
      return api.recordAnswer(record, {});
    },
    async correctRecord(rid, patch, updaters) {
      calls.correctRecord++;
      if (failCorrectRecord > 0) { failCorrectRecord--; throw new Error('mock correctRecord failed'); }
      const idx = state.records.findIndex(r => r && String(r.rid) === String(rid));
      if (idx < 0) {
        const e = new Error('record not found');
        e.code = 'RECORD_NOT_FOUND';
        throw e;
      }
      const previous = clone(state.records[idx]);
      const prevMax = Number(previous.maxScore) > 0 ? Number(previous.maxScore) : 1;
      const patchMax = patch && Number(patch.maxScore) > 0 ? Number(patch.maxScore) : prevMax;
      if (previous.corrected === true || (previous.correct === true && Number(previous.earned) === patchMax)) {
        return { revision: state.revision, values: {}, record: previous, alreadyCorrected: true };
      }
      const updated = Object.assign({}, previous, patch || {});
      if (!patch || patch.maxScore === undefined) updated.maxScore = prevMax;
      if (updated.correct === undefined) updated.correct = Number(updated.earned) === Number(updated.maxScore);
      if (updated.corrected === undefined) updated.corrected = true;
      if (updated.selfEvaluated === undefined) updated.selfEvaluated = true;
      state.records[idx] = clone(updated);
      const ctx = { record: clone(updated), previousRecord: clone(previous), records: clone(state.records) };
      const values = {};
      Object.keys(updaters || {}).forEach(k => {
        const next = updaters[k](clone(state[k]), clone(ctx));
        state[k] = clone(next);
        values[k] = clone(next);
      });
      state.revision++;
      return { revision: state.revision, values: clone(values), record: clone(updated), alreadyCorrected: false };
    },
    async saveBank(questions, expectedRev) {
      calls.saveBank++;
      if (failSaveBank > 0) { failSaveBank--; throw new Error('mock saveBank failed'); }
      if (expectedRev !== undefined && Number(expectedRev) !== state.revision) {
        throw conflict('bank', expectedRev, state.revision, state.questions);
      }
      state.questions = clone(questions || []);
      state.revision++;
      return { revision: state.revision };
    },
    async savePartition(key, value, expectedRev) {
      calls.savePartition++;
      if (failSavePartition > 0) { failSavePartition--; throw new Error('mock savePartition failed'); }
      if (expectedRev !== undefined && Number(expectedRev) !== state.revision) {
        throw conflict(key, expectedRev, state.revision, state[key]);
      }
      state[key] = clone(value);
      state.revision++;
      return { revision: state.revision };
    },
    async updatePartition(key, updater) {
      calls.updatePartition++;
      const next = updater(clone(state[key]));
      state[key] = clone(next);
      state.revision++;
      return { value: clone(next), revision: state.revision };
    },
    async clearAll() {
      calls.clearAll++;
      state = {
        found: false, questions: [], records: [], wrong: {}, mastery: {}, recite: {},
        examHistory: [], aiGenerated: [], revision: state.revision + 1
      };
    },
    failNextWriteAll(n) { failWriteAll = n || 1; },
    failNextRecordAnswer(n) { failRecordAnswer = n || 1; },
    failNextCorrectRecord(n) { failCorrectRecord = n || 1; },
    failNextSavePartition(n) { failSavePartition = n || 1; },
    failNextSaveBank(n) { failSaveBank = n || 1; },
    corruptNextRead() { corruptRead = true; },
    snapshot() { return clone(state); }
  };
  return api;
}

function makeStore(storage, extra) {
  return MathStorage.createStorage(Object.assign({
    storage,
    defaults: DEFAULTS,
    builtinQuestions: BUILTIN,
    bankVersion: 3,
    bankMigrator: BankMigrate,
    BroadcastChannel: null
  }, extra || {}));
}

test('旧 localStorage 数据迁移到 IndexedDB，写后校验、保留旧数据并清除 OCR，刷新不重复迁移', async () => {
  const old = legacyData();
  const oldRaw = JSON.stringify(old);
  const oldScrubbed = clone(old);
  delete oldScrubbed.settings.ocr;
  const oldScrubbedRaw = JSON.stringify(oldScrubbed);
  const oldSettingsRaw = JSON.stringify(old.settings);
  const backupRaw = JSON.stringify({ fromVersion: 2, toVersion: 3, raw: oldRaw });
  const storage = createStorage({
    [KEYS.LEGACY]: oldRaw,
    [KEYS.SETTINGS]: oldSettingsRaw,
    [KEYS.BACKUP]: backupRaw,
    [KEYS.BANK_VER]: '2'
  });
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  const res = await store.init();

  assert.equal(res.migrated, true);
  assert.equal(res.backend, 'indexeddb');
  assert.equal(res.fallback, false);
  assert.equal(backend.calls.writeAll, 1);
  assert.deepEqual(res.data.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.deepEqual(res.data.records, old.records);
  assert.deepEqual(res.data.wrong, old.wrong);
  assert.deepEqual(res.data.mastery, old.mastery);
  assert.deepEqual(res.data.recite, old.recite);
  assert.deepEqual(res.data.examHistory, old.examHistory);
  assert.deepEqual(res.data.aiGenerated, old.aiGenerated);
  assert.equal(res.data.settings.theme, 'dark');
  assert.equal(res.data.settings.apiKey, 'secret-api');
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(res.data.settings).includes('secret-ocr'));

  // 旧备份保留其余内容，但已清除 OCR 配置与 Key
  assert.equal(storage.getItem(KEYS.LEGACY), oldScrubbedRaw);
  const persistedSettings = JSON.parse(storage.getItem(KEYS.SETTINGS));
  assert.equal(persistedSettings.theme, 'dark');
  assert.equal(persistedSettings.apiKey, 'secret-api');
  assert.equal(Object.prototype.hasOwnProperty.call(persistedSettings, 'ocr'), false);
  const backupAfter = JSON.parse(storage.getItem(KEYS.BACKUP));
  assert.ok(!JSON.stringify(backupAfter).includes('secret-ocr'));
  assert.ok(!('ocr' in JSON.parse(backupAfter.raw).settings));
  assert.ok(!JSON.stringify(storage.raw()).includes('secret-ocr'));

  assert.equal(storage.getItem(KEYS.BANK_VER), '3');
  const meta = JSON.parse(storage.getItem(KEYS.META));
  assert.equal(meta.migrationDone, true);
  assert.equal(meta.backend, 'indexeddb');

  // 刷新：新实例读取同一 IndexedDB 后端，不应重复迁移
  const writeCalls = backend.calls.writeAll;
  const store2 = makeStore(storage, { backend });
  const res2 = await store2.init();
  assert.equal(res2.migrated, false);
  assert.equal(res2.fresh, false);
  assert.equal(backend.calls.writeAll, writeCalls);
  assert.deepEqual(res2.data.records, old.records);
  assert.deepEqual(res2.data.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.equal(Object.prototype.hasOwnProperty.call(res2.data.settings, 'ocr'), false);
  assert.equal(storage.getItem(KEYS.LEGACY), oldScrubbedRaw);
});

test('已迁移设备启动时清除设置中历史 OCR 配置与 Key，保留主题、偏好、API Key 与学习数据', async () => {
  const settingsRaw = JSON.stringify({
    theme: 'dark', practiceCount: 30, autoNext: true,
    apiBaseUrl: 'https://api.openai.com/v1', apiKey: 'secret-api', apiModel: 'gpt-4o-mini',
    ocr: { provider: 'custom', baseUrl: 'https://ocr', apiKey: 'secret-ocr', timeoutMs: 9000 }
  });
  const storage = createStorage({
    [KEYS.META]: JSON.stringify({ schemaVersion: 2, migrationDone: true, backend: 'indexeddb' }),
    [KEYS.SETTINGS]: settingsRaw,
    [KEYS.BANK_VER]: '3'
  });
  const backend = createMemoryBackend({
    initial: {
      questions: clone(BUILTIN),
      records: [{ qid: 'q1', correct: true, ts: 1, mode: 'practice' }],
      wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: []
    }
  });
  const store = makeStore(storage, { backend });
  const res = await store.init();

  assert.equal(res.migrated, false);
  assert.equal(res.backend, 'indexeddb');
  assert.equal(res.data.records.length, 1);
  assert.deepEqual(res.data.questions, QM.normalizeQuestions(BUILTIN, { builtinQuestions: BUILTIN }));
  assert.equal(res.data.settings.theme, 'dark');
  assert.equal(res.data.settings.practiceCount, 30);
  assert.equal(res.data.settings.autoNext, true);
  assert.equal(res.data.settings.apiKey, 'secret-api');
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(res.data.settings).includes('secret-ocr'));

  const persisted = JSON.parse(storage.getItem(KEYS.SETTINGS));
  assert.equal(persisted.theme, 'dark');
  assert.equal(persisted.apiKey, 'secret-api');
  assert.equal(Object.prototype.hasOwnProperty.call(persisted, 'ocr'), false);
  assert.ok(!JSON.stringify(storage.raw()).includes('secret-ocr'));
});

test('迁移失败回滚：写入失败或校验失败时旧 localStorage 数据不被覆盖，可重试', async () => {
  const old = legacyData();
  const oldRaw = JSON.stringify(old);
  const oldScrubbed = clone(old);
  delete oldScrubbed.settings.ocr;
  const oldScrubbedRaw = JSON.stringify(oldScrubbed);

  // 写入失败
  const storage1 = createStorage({ [KEYS.LEGACY]: oldRaw, [KEYS.BANK_VER]: '2' });
  const backend1 = createMemoryBackend();
  backend1.failNextWriteAll(1);
  const store1 = makeStore(storage1, { backend: backend1 });
  await assert.rejects(() => store1.init(), /迁移本地学习数据失败/);
  assert.equal(storage1.getItem(KEYS.LEGACY), oldScrubbedRaw);
  assert.equal(storage1.getItem(KEYS.META), null);
  assert.equal(storage1.getItem(KEYS.SETTINGS), null);
  assert.equal(storage1.getItem(KEYS.BANK_VER), '2');
  assert.ok(backend1.calls.clearAll >= 1);
  assert.equal(backend1.snapshot().found, false);

  // 重试成功
  const store1b = makeStore(storage1, { backend: backend1 });
  const res1b = await store1b.init();
  assert.equal(res1b.migrated, true);
  assert.deepEqual(res1b.data.records, old.records);
  assert.equal(storage1.getItem(KEYS.LEGACY), oldScrubbedRaw);

  // 写入后读回校验失败
  const storage2 = createStorage({ [KEYS.LEGACY]: oldRaw, [KEYS.BANK_VER]: '2' });
  const backend2 = createMemoryBackend();
  backend2.corruptNextRead();
  const store2 = makeStore(storage2, { backend: backend2 });
  await assert.rejects(() => store2.init(), /写入校验失败|迁移本地学习数据失败/);
  assert.equal(storage2.getItem(KEYS.LEGACY), oldScrubbedRaw);
  assert.equal(storage2.getItem(KEYS.META), null);
  assert.equal(storage2.getItem(KEYS.SETTINGS), null);
  assert.equal(storage2.getItem(KEYS.BANK_VER), '2');
  assert.ok(backend2.calls.clearAll >= 1);
});

test('IndexedDB 不可用时降级 localStorage 并明确提示，旧数据不被覆盖', async () => {
  const old = legacyData();
  const oldRaw = JSON.stringify(old);
  const oldScrubbed = clone(old);
  delete oldScrubbed.settings.ocr;
  const oldScrubbedRaw = JSON.stringify(oldScrubbed);
  const storage = createStorage({ [KEYS.LEGACY]: oldRaw, [KEYS.BANK_VER]: '2' });
  const store = makeStore(storage, { indexedDB: null });
  const res = await store.init();

  assert.equal(res.backend, 'localstorage');
  assert.equal(res.fallback, true);
  assert.ok(res.notice && res.notice.includes('IndexedDB'));
  assert.deepEqual(res.data.records, old.records);
  assert.equal(res.data.questions.length, 3);
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.settings, 'ocr'), false);
  assert.equal(storage.getItem(KEYS.LEGACY), oldScrubbedRaw);
  assert.ok(storage.getItem('zsbk_math_fb_bank_v1'));
  assert.ok(!JSON.stringify(storage.raw()).includes('secret-ocr'));
  assert.equal(JSON.parse(storage.getItem(KEYS.META)).backend, 'localstorage');

  // 再次打开仍走降级后端，不重复迁移
  const store2 = makeStore(storage, { indexedDB: null });
  const res2 = await store2.init();
  assert.equal(res2.migrated, false);
  assert.equal(res2.backend, 'localstorage');
  assert.deepEqual(res2.data.records, old.records);
  assert.equal(Object.prototype.hasOwnProperty.call(res2.data.settings, 'ocr'), false);
  assert.equal(storage.getItem(KEYS.LEGACY), oldScrubbedRaw);

  // 已迁移到 IndexedDB 后 IDB 突然不可用：明确报错，不覆盖数据
  const storage3 = createStorage({
    [KEYS.META]: JSON.stringify({ schemaVersion: 2, migrationDone: true, backend: 'indexeddb' }),
    [KEYS.LEGACY]: oldRaw
  });
  const store3 = makeStore(storage3, { indexedDB: null });
  await assert.rejects(() => store3.init(), /IndexedDB 不可用/);
  assert.equal(storage3.getItem(KEYS.LEGACY), oldScrubbedRaw);
});

test('旧数据损坏：保留原文与损坏备份，不覆盖原 localStorage', async () => {
  const raw = '{broken-json';
  const storage = createStorage({ [KEYS.LEGACY]: raw, [KEYS.BANK_VER]: '2' });
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  const res = await store.init();

  assert.equal(res.backend, 'indexeddb');
  assert.ok(res.notice.includes('损坏'));
  assert.equal(storage.getItem(KEYS.LEGACY), raw);
  assert.equal(JSON.parse(storage.getItem(KEYS.CORRUPT_BACKUP)).raw, raw);
  assert.equal(res.data.records.length, 0);
  assert.equal(res.data.questions.length, 2);
  const meta = JSON.parse(storage.getItem(KEYS.META));
  assert.equal(meta.legacyCorrupt, true);
});

test('答题只追加记录并更新小分区：100 次作答不重写题库、不整包重写', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  await store.init();

  const writeAllBefore = backend.calls.writeAll;
  const saveBankBefore = backend.calls.saveBank;
  const recBefore = backend.calls.recordAnswer;
  for (let i = 0; i < 100; i++) {
    const correct = i < 50;
    const ts = i + 1;
    await store.recordAnswer(
      { qid: 'q1', correct, ts, mode: 'practice' },
      {
        wrong: latest => {
          const w = Object.assign({}, latest);
          if (!correct) {
            const cur = w.q1 || { count: 0, lastTs: 0, chapter: 1, kp: 'k1' };
            w.q1 = Object.assign({}, cur, { count: (Number(cur.count) || 0) + 1, lastTs: ts, chapter: 1, kp: 'k1' });
          } else if (w.q1) {
            delete w.q1;
          }
          return w;
        },
        mastery: latest => {
          const m = Object.assign({}, latest);
          const cur = m.k1 || { right: 0, total: 0 };
          m.k1 = { right: (Number(cur.right) || 0) + (correct ? 1 : 0), total: (Number(cur.total) || 0) + 1 };
          return m;
        }
      }
    );
  }
  assert.equal(backend.calls.writeAll, writeAllBefore);
  assert.equal(backend.calls.saveBank, saveBankBefore);
  assert.equal(backend.calls.recordAnswer, recBefore + 100);

  const loaded = await store.loadMainData();
  assert.equal(loaded.questions.length, 2);
  assert.equal(loaded.records.length, 100);
  assert.deepEqual(loaded.mastery.k1, { right: 50, total: 100 });
  assert.equal(loaded.wrong.q1.count, 50);
});

test('保存失败保留待保存数据并可重试，成功前不误报完成', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  await store.init();

  backend.failNextRecordAnswer(1);
  await assert.rejects(() => store.recordAnswer(
    { qid: 'q1', correct: true, ts: 10, mode: 'practice' },
    { mastery: latest => Object.assign({}, latest, { k1: { right: 1, total: 1 } }) }
  ));
  assert.equal(store.hasPending(), true);
  assert.equal(store.getPendingCount(), 1);
  assert.equal((await store.loadMainData()).records.length, 0);

  const retry = await store.flushPending();
  assert.equal(retry.ok, true);
  assert.equal(store.hasPending(), false);
  assert.equal((await store.loadMainData()).records.length, 1);

  backend.failNextSavePartition(1);
  await assert.rejects(() => store.savePartition('recite', { k1: 'known' }));
  assert.equal(store.hasPending(), true);
  const retry2 = await store.flushPending();
  assert.equal(retry2.ok, true);
  assert.deepEqual((await store.loadMainData()).recite, { k1: 'known' });

  // 多个待保存操作连续失败后重试：前序操作推进修订号不应导致后续待保存操作误判冲突
  backend.failNextRecordAnswer(1);
  backend.failNextSavePartition(1);
  await assert.rejects(() => store.recordAnswer(
    { qid: 'q2', correct: false, ts: 20, mode: 'practice' },
    { wrong: latest => Object.assign({}, latest, { q2: { count: 1 } }) }
  ));
  await assert.rejects(() => store.savePartition('recite', { k1: 'unknown' }));
  assert.equal(store.getPendingCount(), 2);
  const retry3 = await store.flushPending();
  assert.equal(retry3.ok, true);
  const afterRetry3 = await store.loadMainData();
  assert.equal(afterRetry3.records.length, 2);
  assert.equal(afterRetry3.wrong.q2.count, 1);
  assert.deepEqual(afterRetry3.recite, { k1: 'unknown' });
});

test('“这题判错了”更正已写入记录：不追加记录、修复错题本与掌握度、重复点击幂等、失败可重试', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  await store.init();
  const q = { id: 'q1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, fullScore: 4, answer: '1/2', acceptedAnswers: ['0.5'] };
  const rec1 = { rid: 'r1', qid: 'q1', correct: false, earned: 0, maxScore: 4, selfEvaluated: false, ts: 1, mode: 'practice' };
  const rec2 = { rid: 'r2', qid: 'q1', correct: false, earned: 0, maxScore: 4, selfEvaluated: false, ts: 2, mode: 'practice' };
  const wrongUpdater = rec => latest => SM.updateWrongMap(latest, q, rec);
  const masteryUpdater = rec => latest => SM.updateMasteryMap(latest, q, rec);
  await store.recordAnswer(rec1, { wrong: wrongUpdater(rec1), mastery: masteryUpdater(rec1) });
  await store.recordAnswer(rec2, { wrong: wrongUpdater(rec2), mastery: masteryUpdater(rec2) });
  let data = await store.loadMainData();
  assert.equal(data.records.length, 2);
  assert.equal(data.wrong.q1.count, 2);
  assert.deepEqual(data.mastery.k1, { right: 0, total: 2 });

  const patch = SM.buildCorrectionPatch({ maxScore: 4 }, 100);
  const corrected2 = Object.assign({}, rec2, patch);
  const updaters2 = {
    wrong: (latest, ctx) => SM.correctWrongMap(latest, q, corrected2, ctx),
    mastery: (latest, ctx) => SM.correctMasteryMap(latest, q, corrected2, ctx && ctx.previousRecord)
  };
  const res = await store.correctRecord('r2', patch, updaters2);
  assert.equal(res.alreadyCorrected, false);
  data = await store.loadMainData();
  assert.equal(data.records.length, 2); // 不追加新记录
  assert.equal(data.records[1].earned, 4);
  assert.equal(data.records[1].maxScore, 4);
  assert.equal(data.records[1].correct, true);
  assert.equal(data.records[1].selfEvaluated, true);
  assert.equal(data.records[1].corrected, true);
  assert.equal(data.wrong.q1.count, 1); // 仅扣本次错误，历史错误仍保留
  assert.deepEqual(data.mastery.k1, { right: 1, total: 2 });

  // 重复点击：幂等，不再改数据/修订号
  const revBefore = store.revision;
  const dup = await store.correctRecord('r2', patch, updaters2);
  assert.equal(dup.alreadyCorrected, true);
  assert.equal(store.revision, revBefore);
  data = await store.loadMainData();
  assert.equal(data.records.length, 2);
  assert.equal(data.wrong.q1.count, 1);
  assert.deepEqual(data.mastery.k1, { right: 1, total: 2 });

  // 更正另一条历史错误：错题移除、掌握度再 +1
  const rec1c = Object.assign({}, rec1, SM.buildCorrectionPatch(rec1, 101));
  await store.correctRecord('r1', SM.buildCorrectionPatch(rec1, 101), {
    wrong: (latest, ctx) => SM.correctWrongMap(latest, q, rec1c, ctx),
    mastery: (latest, ctx) => SM.correctMasteryMap(latest, q, rec1c, ctx && ctx.previousRecord)
  });
  data = await store.loadMainData();
  assert.equal(data.wrong.q1, undefined);
  assert.deepEqual(data.mastery.k1, { right: 2, total: 2 });

  // 存储失败：不改变数据、保留待保存操作，重试后生效
  const rec3 = { rid: 'r3', qid: 'q1', correct: false, earned: 0, maxScore: 4, selfEvaluated: false, ts: 3, mode: 'practice' };
  await store.recordAnswer(rec3, { wrong: wrongUpdater(rec3), mastery: masteryUpdater(rec3) });
  const patch3 = SM.buildCorrectionPatch({ maxScore: 4 }, 102);
  const rec3c = Object.assign({}, rec3, patch3);
  const updaters3 = {
    wrong: (latest, ctx) => SM.correctWrongMap(latest, q, rec3c, ctx),
    mastery: (latest, ctx) => SM.correctMasteryMap(latest, q, rec3c, ctx && ctx.previousRecord)
  };
  backend.failNextCorrectRecord(1);
  await assert.rejects(() => store.correctRecord('r3', patch3, updaters3));
  assert.equal(store.hasPending(), true);
  data = await store.loadMainData();
  assert.equal(data.records[2].correct, false);
  assert.equal(data.records[2].earned, 0);
  assert.equal(data.wrong.q1.count, 1);
  const retry = await store.flushPending();
  assert.equal(retry.ok, true);
  assert.equal(store.hasPending(), false);
  data = await store.loadMainData();
  assert.equal(data.records.length, 3);
  assert.equal(data.records[2].correct, true);
  assert.equal(data.records[2].earned, 4);
  assert.equal(data.wrong.q1, undefined);
  assert.deepEqual(data.mastery.k1, { right: 3, total: 3 });
});

test('localStorage 降级后端同样支持更正当前记录并修复错题本/掌握度', async () => {
  const storage = createStorage({});
  const backend = MathStorage.createLocalStorageBackend(storage);
  const q = { id: 'q1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, fullScore: 4, answer: '1' };
  await backend.writeAll({
    questions: clone(BUILTIN), records: [], wrong: {}, mastery: {}, recite: {},
    examHistory: [], aiGenerated: [], settings: clone(DEFAULTS.settings)
  });
  const rec = { rid: 'lr1', qid: 'q1', correct: false, earned: 0, maxScore: 4, selfEvaluated: false, ts: 10, mode: 'practice' };
  await backend.recordAnswer(rec, {
    wrong: latest => SM.updateWrongMap(latest, q, rec),
    mastery: latest => SM.updateMasteryMap(latest, q, rec)
  });
  const patch = SM.buildCorrectionPatch({ maxScore: 4 }, 20);
  const corrected = Object.assign({}, rec, patch);
  const res = await backend.correctRecord('lr1', patch, {
    wrong: (latest, ctx) => SM.correctWrongMap(latest, q, corrected, ctx),
    mastery: (latest, ctx) => SM.correctMasteryMap(latest, q, corrected, ctx && ctx.previousRecord)
  });
  assert.equal(res.alreadyCorrected, false);
  const loaded = await backend.loadAll();
  assert.equal(loaded.records.length, 1);
  assert.equal(loaded.records[0].correct, true);
  assert.equal(loaded.records[0].earned, 4);
  assert.equal(loaded.records[0].corrected, true);
  assert.equal(loaded.wrong.q1, undefined);
  assert.deepEqual(loaded.mastery.k1, { right: 1, total: 1 });
  const dup = await backend.correctRecord('lr1', patch, {});
  assert.equal(dup.alreadyCorrected, true);
  const after = await backend.loadAll();
  assert.equal(after.records.length, 1);
  assert.deepEqual(after.mastery.k1, { right: 1, total: 1 });
});

test('双标签页并发：旧快照写入被修订号冲突拒绝，增量更新与追加记录不互相覆盖', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const tabA = makeStore(storage, { backend });
  const tabB = makeStore(storage, { backend });
  await tabA.init();
  await tabB.init();
  assert.equal(tabA.revision, tabB.revision);

  // A 写入错题本后，B 仍持有旧修订号，B 的旧快照写入必须被拒绝
  await tabA.savePartition('wrong', { q1: { count: 1, lastTs: 1, chapter: 1, kp: 'k1' } });
  let conflict = null;
  try {
    await tabB.savePartition('wrong', { q2: { count: 9, lastTs: 2, chapter: 1, kp: 'k1' } });
  } catch (e) { conflict = e; }
  assert.ok(conflict);
  assert.equal(conflict.code, 'STORAGE_CONFLICT');
  assert.equal(conflict.partition, 'wrong');
  assert.ok(conflict.currentValue.q1);
  assert.equal(backend.snapshot().wrong.q2, undefined);
  assert.equal(backend.snapshot().wrong.q1.count, 1);
  assert.equal(tabB.hasPending(), false);

  // 增量更新读取最新值后合并，不静默覆盖另一标签页的数据
  await tabA.updatePartition('wrong', latest => Object.assign({}, latest, { q1: { count: 1 } }));
  await tabB.updatePartition('wrong', latest => Object.assign({}, latest, { q2: { count: 2 } }));
  assert.ok(backend.snapshot().wrong.q1);
  assert.ok(backend.snapshot().wrong.q2);

  // 两个标签页同时追加记录，两条都保留
  await Promise.all([
    tabA.recordAnswer({ qid: 'q1', correct: true, ts: 11, mode: 'practice' }, {}),
    tabB.recordAnswer({ qid: 'q2', correct: false, ts: 12, mode: 'practice' }, {})
  ]);
  const records = (await tabA.loadMainData()).records;
  assert.equal(records.length, 2);
  assert.deepEqual(records.map(r => r.qid).sort(), ['q1', 'q2']);

  // 题库旧快照覆盖也被拒绝
  await tabA.saveBank([BUILTIN[0]]);
  let bankConflict = null;
  try { await tabB.saveBank([BUILTIN[1]]); } catch (e) { bankConflict = e; }
  assert.ok(bankConflict);
  assert.equal(bankConflict.code, 'STORAGE_CONFLICT');
  assert.deepEqual(backend.snapshot().questions.map(q => q.id), ['q1']);
});

test('刷新后记录、错题、掌握度、成绩、自建题一致；导入/清空/恢复默认走新存储层', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  await store.init();

  // 自建题保存（只重写题库分区）
  const bank = clone(BUILTIN).concat([{ id: 'u1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 2, stem: '自建', answer: 'x', analysis: '自建' }]);
  await store.saveBank(bank);
  // 答题：记录/错题/掌握度
  await store.recordAnswer(
    { qid: 'q1', correct: true, ts: 1, mode: 'practice' },
    {
      wrong: latest => Object.assign({}, latest),
      mastery: latest => Object.assign({}, latest, { k1: { right: 1, total: 1 } })
    }
  );
  await store.recordAnswer(
    { qid: 'u1', correct: false, ts: 2, mode: 'practice' },
    {
      wrong: latest => Object.assign({}, latest, { u1: { count: 1, lastTs: 2, chapter: 1, kp: 'k1' } }),
      mastery: latest => Object.assign({}, latest, { k1: { right: 1, total: 2 } })
    }
  );
  await store.savePartition('examHistory', [{ score: 100, full: 150, right: 20, total: 26, ts: 3 }]);
  await store.savePartition('recite', { k1: 'known' });
  await store.savePartition('aiGenerated', [{ id: 'ai1' }]);

  // 刷新后一致
  const store2 = makeStore(storage, { backend });
  const reloaded = await store2.init();
  assert.equal(reloaded.data.records.length, 2);
  assert.deepEqual(reloaded.data.wrong.u1, { count: 1, lastTs: 2, chapter: 1, kp: 'k1' });
  assert.deepEqual(reloaded.data.mastery.k1, { right: 1, total: 2 });
  assert.deepEqual(reloaded.data.examHistory, [{ score: 100, full: 150, right: 20, total: 26, ts: 3 }]);
  assert.deepEqual(reloaded.data.questions.map(q => q.id), ['q1', 'q2', 'u1']);

  // 准备草稿、草稿纸、历史适配器与旧版 localStorage 备份
  const draftRaw = JSON.stringify({ version: 1, drafts: { p1: { version: 1, key: 'p1', paperId: 'p1', status: 'in_progress', answers: { q1: '1' }, questions: BUILTIN } } });
  const scratchRaw = JSON.stringify({ open: true, tool: 'pen', color: '#2563eb', size: 4, strokes: [{ tool: 'pen', color: '#2563eb', size: 4, points: [{ x: 1, y: 2, p: 0.5 }] }], panel: { x: 0, y: 0, w: 400, h: 320 } });
  storage.setItem(DBK.DRAFT, draftRaw);
  storage.setItem(DBK.SCRATCHPAD, scratchRaw);
  storage.setItem(KEYS.LEGACY, '{"old":"legacy-backup"}');
  storage.setItem(KEYS.BACKUP, '{"old":"backup"}');
  storage.setItem(KEYS.CORRUPT_BACKUP, '{"old":"corrupt"}');
  const historyState = { version: 1, papers: [{ id: 'p1' }], attempts: [{ id: 'a1', paperId: 'p1' }, { id: 'a2', paperId: 'p1' }], meta: { mastered: { 'p1::q1': true } } };
  const historyAdapter = {
    async exportData() { return clone(historyState); },
    async replaceAll(next) { Object.assign(historyState, clone(next)); },
    async clearAll() { historyState.version = 1; historyState.papers = []; historyState.attempts = []; historyState.meta = {}; }
  };
  let scratchState = JSON.parse(scratchRaw);
  const scratchAdapter = {
    getState() { return clone(scratchState); },
    restoreState(next) { scratchState = clone(next); },
    clearDraft() { scratchState = null; }
  };
  const adapters = {
    storage,
    mainStore: store2,
    history: historyAdapter,
    scratchpad: scratchAdapter,
    defaults: () => clone(DEFAULTS),
    builtinQuestions: BUILTIN,
    bankVersion: 3
  };

  const payload = await DataBackup.createExport(adapters);
  assert.equal(payload.data.records.length, 2);
  assert.equal(payload.data.customQuestions.length, 1);
  assert.equal(payload.data.examHistory.length, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(payload.data.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(payload).includes('secret'));
  assert.equal(payload.history.attempts.length, 2);
  assert.deepEqual(payload.scratchpad, JSON.parse(scratchRaw));

  // 清空：新存储中的记录/分区、历史、草稿、草稿纸、旧版备份都被清理，题库与设置保留
  await DataBackup.clearLearningData(adapters);
  const afterClear = await store2.loadMainData();
  assert.equal(afterClear.records.length, 0);
  assert.deepEqual(afterClear.wrong, {});
  assert.deepEqual(afterClear.mastery, {});
  assert.equal(afterClear.examHistory.length, 0);
  assert.deepEqual(afterClear.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.equal(storage.getItem(KEYS.LEGACY), null);
  assert.equal(storage.getItem(KEYS.BACKUP), null);
  assert.equal(storage.getItem(KEYS.CORRUPT_BACKUP), null);
  assert.equal(storage.getItem(DBK.DRAFT), null);
  assert.equal(storage.getItem(DBK.SCRATCHPAD), null);
  assert.equal(historyState.attempts.length, 0);
  assert.equal(scratchState, null);

  // 导入：恢复全部数据，自建题不重复
  await DataBackup.importPayload(adapters, payload);
  const afterImport = await store2.loadMainData();
  assert.equal(afterImport.records.length, 2);
  assert.ok(afterImport.wrong.u1);
  assert.deepEqual(afterImport.mastery.k1, { right: 1, total: 2 });
  assert.equal(afterImport.examHistory.length, 1);
  assert.deepEqual(afterImport.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.equal(historyState.attempts.length, 2);
  assert.ok(storage.getItem(DBK.DRAFT));
  assert.ok(storage.getItem(DBK.SCRATCHPAD));
  assert.ok(scratchState && scratchState.strokes.length === 1);

  // 恢复默认：新存储回到默认题库/空数据/默认设置
  await DataBackup.resetAllDefaults(adapters);
  const afterReset = await store2.loadMainData();
  assert.equal(afterReset.records.length, 0);
  assert.deepEqual(afterReset.questions.map(q => q.id), ['q1', 'q2']);
  assert.equal(afterReset.settings.theme, 'light');
  assert.equal(afterReset.settings.apiKey, '');
  assert.equal(Object.prototype.hasOwnProperty.call(afterReset.settings, 'ocr'), false);
  assert.equal(storage.getItem(KEYS.LEGACY), null);
  assert.equal(storage.getItem(DBK.DRAFT), null);
  assert.equal(storage.getItem(DBK.SCRATCHPAD), null);
  assert.equal(historyState.attempts.length, 0);
  // 重新打开页面读取新存储层，仍是恢复默认后的结果
  const store3 = makeStore(storage, { backend });
  const reopened = await store3.init();
  assert.equal(reopened.data.records.length, 0);
  assert.deepEqual(reopened.data.questions.map(q => q.id), ['q1', 'q2']);
});

test('自建题：新增/编辑保留原 ID/删除/来源标记/刷新一致', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  const first = await store.init();
  assert.ok(first.data.questions.every(q => q.source === 'builtin'));
  assert.ok(first.data.questions.every(q => q.fullScore === 4 && q.rubric === ''));

  const custom = QM.normalizeQuestion({
    id: 'u_custom_1', chapter: 2, kp: 'k7', type: 'solve', difficulty: 2,
    stem: '求 f(x)=x² 的导数', answer: "f'(x)=2x",
    analysis: '由幂函数求导公式：\n(xⁿ)′ = n·xⁿ⁻¹，故 f′(x)=2x。',
    fullScore: 12, rubric: '写出求导公式 4 分\n结果正确 8 分', source: 'custom'
  }, { builtinQuestions: BUILTIN });
  const ai = QM.normalizeQuestion({
    id: 'ai_custom_1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 1,
    stem: 'AI 题', answer: '1', analysis: 'AI 解析', source: 'ai'
  }, { builtinQuestions: BUILTIN });
  const qs = clone(first.data.questions).concat([custom, ai]);
  await store.saveBank(qs);

  // 刷新页面：从同一 IndexedDB 后端重新初始化
  const store2 = makeStore(storage, { backend });
  const reloaded = await store2.init();
  const saved = reloaded.data.questions.find(q => q.id === 'u_custom_1');
  assert.ok(saved);
  assert.equal(saved.source, 'custom');
  assert.equal(saved.fullScore, 12);
  assert.equal(saved.rubric, '写出求导公式 4 分\n结果正确 8 分');
  assert.equal(saved.analysis, '由幂函数求导公式：\n(xⁿ)′ = n·xⁿ⁻¹，故 f′(x)=2x。');
  assert.equal(reloaded.data.questions.find(q => q.id === 'ai_custom_1').source, 'ai');
  assert.equal(reloaded.data.questions.filter(q => q.source === 'builtin').length, 2);

  // 编辑：保留原 ID，不生成新题或重复记录
  const editedQs = clone(reloaded.data.questions);
  const idx = editedQs.findIndex(q => q.id === 'u_custom_1');
  editedQs[idx] = QM.normalizeQuestion({
    ...editedQs[idx],
    stem: '求 f(x)=x³ 的导数', answer: "f'(x)=3x²",
    fullScore: 15, rubric: '新评分要点', analysis: '新解析\n第二行', source: 'custom'
  }, { builtinQuestions: BUILTIN });
  await store2.saveBank(editedQs);

  const store3 = makeStore(storage, { backend });
  const reloaded2 = await store3.init();
  const matches = reloaded2.data.questions.filter(q => q.id === 'u_custom_1');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, 'u_custom_1');
  assert.equal(matches[0].stem, '求 f(x)=x³ 的导数');
  assert.equal(matches[0].fullScore, 15);
  assert.equal(matches[0].rubric, '新评分要点');
  assert.equal(matches[0].analysis, '新解析\n第二行');
  assert.equal(matches[0].source, 'custom');

  // 删除后刷新仍不存在
  await store3.saveBank(reloaded2.data.questions.filter(q => q.id !== 'u_custom_1'));
  const store4 = makeStore(storage, { backend });
  const reloaded3 = await store4.init();
  assert.equal(reloaded3.data.questions.some(q => q.id === 'u_custom_1'), false);
  assert.equal(reloaded3.data.questions.some(q => q.id === 'ai_custom_1'), true);
});

test('旧题库加载：缺少 fullScore/rubric/source 时补默认值，不删除旧题', async () => {
  const storage = createStorage({
    [KEYS.META]: JSON.stringify({ schemaVersion: 2, migrationDone: true, backend: 'indexeddb' }),
    [KEYS.BANK_VER]: '3'
  });
  const backend = createMemoryBackend({
    initial: {
      questions: [
        { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '旧题1', answer: '1', analysis: '析1' },
        { id: 'q2', no: 2, chapter: 1, kp: 'k1', type: 'choice', difficulty: 2, stem: '旧题2', options: ['甲', '乙'], answer: 'A', analysis: '析2' },
        { id: 'u_old', chapter: 3, kp: 'k11', type: 'solve', difficulty: 2, stem: '旧自建', answer: 'x', analysis: '旧解析' }
      ],
      records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: []
    }
  });
  const store = makeStore(storage, { backend });
  const res = await store.init();
  assert.equal(res.data.questions.length, 3);
  const q1 = res.data.questions.find(q => q.id === 'q1');
  const q2 = res.data.questions.find(q => q.id === 'q2');
  const oldCustom = res.data.questions.find(q => q.id === 'u_old');
  assert.equal(q1.source, 'builtin');
  assert.equal(q1.fullScore, 4);
  assert.equal(q1.rubric, '');
  assert.equal(q2.source, 'builtin');
  assert.deepEqual(q2.options, ['甲', '乙']);
  assert.equal(oldCustom.source, 'custom');
  assert.equal(oldCustom.fullScore, 10);
  assert.equal(oldCustom.rubric, '');
  assert.equal(oldCustom.analysis, '旧解析');
});

test('自建题全量导出→清空/恢复默认→导入字段完整，旧备份不删除或降级自建题', async () => {
  const storage = createStorage({});
  const backend = createMemoryBackend();
  const store = makeStore(storage, { backend });
  await store.init();

  const custom = QM.normalizeQuestion({
    id: 'u_custom_export', chapter: 2, kp: 'k7', type: 'solve', difficulty: 3,
    stem: '求曲线 y=x² 在 x=1 处的切线方程', answer: 'y=2x−1',
    analysis: '先求导数 y′=2x，再代入 x=1 得斜率 2。\n由点斜式得 y−1=2(x−1)，即 y=2x−1。',
    fullScore: 14, rubric: '求导正确 6 分\n切线方程正确 8 分', source: 'custom'
  }, { builtinQuestions: BUILTIN });
  const customChoice = QM.normalizeQuestion({
    id: 'u_custom_choice', chapter: 1, kp: 'k1', type: 'choice', difficulty: 2,
    stem: '下列函数中定义域为 R 的是（ ）', options: ['y=1/x', 'y=√x', 'y=x²+1', 'y=ln x'],
    answer: 'C', analysis: 'x²+1 对任意实数都有意义，定义域为 R。', source: 'custom'
  }, { builtinQuestions: BUILTIN });
  const qs = clone((await store.loadMainData()).questions).concat([custom, customChoice]);
  await store.saveBank(qs);

  const historyState = { version: 1, papers: [], attempts: [], meta: {} };
  const historyAdapter = {
    async exportData() { return clone(historyState); },
    async replaceAll(next) { Object.assign(historyState, clone(next)); },
    async clearAll() { historyState.version = 1; historyState.papers = []; historyState.attempts = []; historyState.meta = {}; }
  };
  let scratchState = null;
  const scratchAdapter = {
    getState() { return clone(scratchState); },
    restoreState(next) { scratchState = clone(next); },
    clearDraft() { scratchState = null; }
  };
  const adapters = {
    storage,
    mainStore: store,
    history: historyAdapter,
    scratchpad: scratchAdapter,
    defaults: () => clone(DEFAULTS),
    builtinQuestions: BUILTIN,
    bankVersion: 3
  };

  const payload = await DataBackup.createExport(adapters);
  const exported = payload.data.customQuestions.find(q => q.id === 'u_custom_export');
  assert.ok(exported);
  assert.equal(exported.source, 'custom');
  assert.equal(exported.fullScore, 14);
  assert.equal(exported.rubric, '求导正确 6 分\n切线方程正确 8 分');
  assert.equal(exported.analysis, '先求导数 y′=2x，再代入 x=1 得斜率 2。\n由点斜式得 y−1=2(x−1)，即 y=2x−1。');
  assert.equal(exported.answer, 'y=2x−1');
  assert.equal(exported.options, null);
  const exportedChoice = payload.data.customQuestions.find(q => q.id === 'u_custom_choice');
  assert.ok(exportedChoice);
  assert.deepEqual(exportedChoice.options, ['y=1/x', 'y=√x', 'y=x²+1', 'y=ln x']);
  assert.equal(exportedChoice.answer, 'C');
  assert.equal(exportedChoice.analysis, 'x²+1 对任意实数都有意义，定义域为 R。');
  assert.equal(exportedChoice.source, 'custom');
  assert.equal(exportedChoice.fullScore, 4);
  assert.equal(exportedChoice.rubric, '');
  assert.ok(!JSON.stringify(payload).includes('secret-api'));

  // 清空学习数据保留自建题
  await DataBackup.clearLearningData(adapters);
  const afterClear = await store.loadMainData();
  assert.ok(afterClear.questions.some(q => q.id === 'u_custom_export' && q.rubric === '求导正确 6 分\n切线方程正确 8 分'));

  // 恢复默认清除自建题，再导入备份恢复完整字段
  await DataBackup.resetAllDefaults(adapters);
  const afterReset = await store.loadMainData();
  assert.equal(afterReset.questions.some(q => q.id === 'u_custom_export'), false);
  assert.equal(afterReset.questions.filter(q => q.source === 'builtin').length, 2);

  await DataBackup.importPayload(adapters, payload);
  const afterImport = await store.loadMainData();
  const restored = afterImport.questions.find(q => q.id === 'u_custom_export');
  assert.ok(restored);
  assert.equal(restored.source, 'custom');
  assert.equal(restored.fullScore, 14);
  assert.equal(restored.rubric, '求导正确 6 分\n切线方程正确 8 分');
  assert.equal(restored.analysis, '先求导数 y′=2x，再代入 x=1 得斜率 2。\n由点斜式得 y−1=2(x−1)，即 y=2x−1。');
  const restoredChoice = afterImport.questions.find(q => q.id === 'u_custom_choice');
  assert.ok(restoredChoice);
  assert.deepEqual(restoredChoice.options, ['y=1/x', 'y=√x', 'y=x²+1', 'y=ln x']);
  assert.equal(restoredChoice.answer, 'C');
  assert.equal(restoredChoice.source, 'custom');
  assert.equal(afterImport.questions.filter(q => q.source === 'builtin').length, 2);

  // 旧版 schemaVersion 2 备份缺少新字段：不删除、不覆盖当前已有自建题
  const oldPayload = clone(payload);
  oldPayload.data.customQuestions = [{
    id: 'u_custom_export', chapter: 2, kp: 'k7', type: 'solve', difficulty: 3,
    stem: '旧备份题干', answer: '旧备份答案', analysis: '旧备份解析'
  }];
  await DataBackup.importPayload(adapters, oldPayload);
  const afterOld = await store.loadMainData();
  const mergedOld = afterOld.questions.find(q => q.id === 'u_custom_export');
  assert.ok(mergedOld);
  assert.equal(mergedOld.stem, '求曲线 y=x² 在 x=1 处的切线方程');
  assert.equal(mergedOld.fullScore, 14);
  assert.equal(mergedOld.rubric, '求导正确 6 分\n切线方程正确 8 分');
  assert.equal(mergedOld.source, 'custom');

  // 旧版完整题库备份不含自建题或字段较旧：不删除、不覆盖已有自建题
  const legacy = {
    app: 'zsbk-math-quiz', version: 1,
    data: {
      questions: [clone(BUILTIN[0]), {
        id: 'u_custom_export', chapter: 2, kp: 'k7', type: 'solve', difficulty: 3,
        stem: '旧版完整备份题干', answer: '旧版答案', analysis: '旧版解析'
      }],
      records: []
    }
  };
  await DataBackup.importPayload(adapters, legacy);
  const afterLegacy = await store.loadMainData();
  const kept = afterLegacy.questions.find(q => q.id === 'u_custom_export');
  assert.ok(kept);
  assert.equal(kept.fullScore, 14);
  assert.equal(kept.rubric, '求导正确 6 分\n切线方程正确 8 分');
  assert.equal(kept.source, 'custom');
  assert.ok(afterLegacy.questions.some(q => q.id === 'q1' && q.source === 'builtin'));

  const legacyWithoutCustom = {
    app: 'zsbk-math-quiz', version: 1,
    data: { questions: [clone(BUILTIN[0])], records: [] }
  };
  await DataBackup.importPayload(adapters, legacyWithoutCustom);
  const afterLegacy2 = await store.loadMainData();
  assert.ok(afterLegacy2.questions.some(q => q.id === 'u_custom_export' && q.rubric === '求导正确 6 分\n切线方程正确 8 分'));
});
