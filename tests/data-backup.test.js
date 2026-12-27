'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const DataBackup = require('../js/data-backup.js');
const QM = require('../js/question-model.js');
const BankMigrate = require('../js/bank-migrate.js');

const KEYS = DataBackup.KEYS;

function clone(v) { return JSON.parse(JSON.stringify(v)); }

const BUILTIN = [
  { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '内置题1', answer: '1', analysis: '解析1' },
  { id: 'q2', no: 2, chapter: 1, kp: 'k1', type: 'choice', difficulty: 2, stem: '内置题2', options: ['甲', '乙'], answer: 'A', analysis: '解析2' }
];
const CUSTOM = { id: 'u1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 2, stem: '自建题1', answer: 'x', analysis: '自建解析' };
const DEFAULT_SETTINGS = {
  theme: 'light', practiceCount: 10, autoNext: false,
  apiBaseUrl: 'https://api.openai.com/v1', apiKey: '', apiModel: 'gpt-4o-mini',
  reminderEnabled: false, reminderTime: '20:00'
};

function defaultsWith(questions) {
  return {
    questions: clone(questions),
    records: [],
    wrong: {},
    mastery: {},
    recite: {},
    examHistory: [],
    aiGenerated: [],
    settings: clone(DEFAULT_SETTINGS)
  };
}

function mainFull() {
  return {
    questions: clone(BUILTIN).concat([clone(CUSTOM)]),
    records: [
      { qid: 'q1', correct: true, ts: 1, mode: 'practice' },
      { qid: 'u1', correct: false, ts: 2, mode: 'exam' }
    ],
    wrong: { u1: { count: 1, lastTs: 2, chapter: 1, kp: 'k1' } },
    mastery: { k1: { right: 1, total: 2 } },
    recite: { k1: 'known' },
    examHistory: [
      { score: 100, full: 150, right: 20, total: 26, ts: 10 },
      { score: 120, full: 150, right: 22, total: 26, ts: 20 }
    ],
    aiGenerated: [{ id: 'ai1', stem: 'AI 缓存题' }],
    settings: Object.assign({}, clone(DEFAULT_SETTINGS), {
      theme: 'dark',
      practiceCount: 20,
      apiKey: 'secret-api-key',
      ocr: { provider: 'custom', baseUrl: 'https://ocr.example', apiKey: 'secret-ocr-key', timeoutMs: 9000 }
    })
  };
}

function historyFull() {
  return {
    version: 1,
    papers: [
      { id: 'p1', title: '真题标准卷', createdAt: 1, questions: clone(BUILTIN), full: 150 },
      { id: 'p2', title: '自由组卷', createdAt: 2, questions: clone(BUILTIN), full: 100 }
    ],
    attempts: [
      { id: 'a1', paperId: 'p1', score: 80, full: 150, right: 18, total: 26, submittedAt: 11, wrongQuestionIds: ['q2'] },
      { id: 'a2', paperId: 'p1', score: 100, full: 150, right: 22, total: 26, submittedAt: 12, wrongQuestionIds: [] },
      { id: 'a3', paperId: 'p2', score: 60, full: 100, right: 15, total: 20, submittedAt: 13, wrongQuestionIds: ['q1'] }
    ],
    meta: {
      mastered: { 'p1::q1': true, 'p1::q2': false },
      extraWrong: { 'p1::q2': 2 },
      extraWrongAt: { 'p1::q2': 30 }
    }
  };
}

function draftFull() {
  return {
    version: 1,
    drafts: {
      p1: {
        version: 1, key: 'p1', paperId: 'p1', title: '未交卷试卷', mode: 'real', full: 150,
        questions: clone(BUILTIN), answers: { q1: 'A' }, selfEval: { q2: 3 }, revealed: {},
        currentIndex: 1, startedAt: 1, updatedAt: 2, status: 'in_progress', scratchpad: []
      }
    }
  };
}

function scratchpadFull() {
  return {
    open: true, tool: 'pen', color: '#2563eb', size: 4,
    strokes: [{ tool: 'pen', color: '#2563eb', size: 4, baseW: 400, baseH: 320, points: [{ x: 1, y: 2, p: 0.5 }, { x: 3, y: 4, p: 0.6 }] }],
    panel: { x: 10, y: 20, w: 400, h: 320 }
  };
}

function createStorage(initial) {
  const map = new Map();
  Object.keys(initial || {}).forEach(k => {
    if (initial[k] !== null && initial[k] !== undefined) map.set(k, String(initial[k]));
  });
  const failOnceKeys = new Set();
  const failAlwaysKeys = new Set();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) {
      if (failAlwaysKeys.has(k)) throw new Error('storage failed: ' + k);
      if (failOnceKeys.has(k)) { failOnceKeys.delete(k); throw new Error('storage failed once: ' + k); }
      map.set(k, String(v));
    },
    removeItem(k) {
      if (failAlwaysKeys.has(k)) throw new Error('remove failed: ' + k);
      if (failOnceKeys.has(k)) { failOnceKeys.delete(k); throw new Error('remove failed once: ' + k); }
      map.delete(k);
    },
    failOnce(k) { failOnceKeys.add(k); },
    failAlways(k) { failAlwaysKeys.add(k); },
    raw() { return Object.fromEntries(map.entries()); }
  };
}

function createHistory(initial) {
  let data = clone(initial || { version: 1, papers: [], attempts: [], meta: {} });
  let failReplaceOnce = false;
  let failClearOnce = false;
  return {
    async exportData() { return clone(data); },
    async replaceAll(next) {
      if (failReplaceOnce) { failReplaceOnce = false; throw new Error('history replace failed'); }
      data = clone(next);
    },
    async clearAll() {
      if (failClearOnce) { failClearOnce = false; throw new Error('history clear failed'); }
      data = { version: 1, papers: [], attempts: [], meta: {} };
    },
    failOnceReplace() { failReplaceOnce = true; },
    failOnceClear() { failClearOnce = true; },
    snapshot() { return clone(data); }
  };
}

function createScratchpad(initial) {
  let state = initial ? clone(initial) : null;
  let failRestoreOnce = false;
  return {
    getState() { return state ? clone(state) : null; },
    restoreState(next) {
      if (failRestoreOnce) { failRestoreOnce = false; throw new Error('scratchpad restore failed'); }
      state = clone(next);
    },
    clearDraft() { state = null; },
    failOnceRestore() { failRestoreOnce = true; },
    snapshot() { return state ? clone(state) : null; }
  };
}

function setupFull() {
  const main = mainFull();
  const hist = historyFull();
  const draft = draftFull();
  const scratch = scratchpadFull();
  const storage = createStorage({
    [KEYS.MAIN]: JSON.stringify(main),
    [KEYS.DRAFT]: JSON.stringify(draft),
    [KEYS.SCRATCHPAD]: JSON.stringify(scratch),
    [KEYS.HISTORY_FALLBACK]: JSON.stringify(hist),
    [KEYS.BANK_VERSION]: '503',
    'zsbk_math_backup': '{"fromVersion":1,"raw":"old"}',
    'zsbk_math_corrupt_backup': '{"reason":"parse-error","raw":"broken"}'
  });
  const history = createHistory(hist);
  const scratchpad = createScratchpad(scratch);
  const adapters = {
    storage,
    history,
    scratchpad,
    defaults: () => defaultsWith(BUILTIN),
    builtinQuestions: BUILTIN,
    bankVersion: 503,
    now: () => '2026-12-27T00:00:00.000Z'
  };
  return { main, hist, draft, scratch, storage, history, scratchpad, adapters };
}

test('全量导出/导入保留过程分记录字段，旧备份缺少新字段不报错', async () => {
  const env = setupFull();
  env.main.records = [
    { qid: 'q1', correct: false, earned: 7, maxScore: 10, selfEvaluated: true, ts: 101, mode: 'practice' },
    { qid: 'q2', correct: true, ts: 102, mode: 'practice' } // 旧记录：无分数字段
  ];
  env.storage.setItem(KEYS.MAIN, JSON.stringify(env.main));
  env.hist.attempts[0].results = { q2: { earned: 7, maxScore: 10, correct: false, selfEvaluated: true } };
  env.hist.attempts[0].partial = 1;
  await env.history.replaceAll(env.hist);

  const payload = await DataBackup.createExport(env.adapters);
  assert.equal(payload.data.records[0].earned, 7);
  assert.equal(payload.data.records[0].maxScore, 10);
  assert.equal(payload.data.records[0].selfEvaluated, true);
  assert.equal(payload.history.attempts[0].partial, 1);
  assert.equal(payload.history.attempts[0].results.q2.earned, 7);

  await DataBackup.clearLearningData(env.adapters);
  await DataBackup.importPayload(env.adapters, payload);
  const restored = JSON.parse(env.storage.getItem(KEYS.MAIN));
  assert.equal(restored.records[0].earned, 7);
  assert.equal(restored.records[0].maxScore, 10);
  assert.equal(restored.records[0].selfEvaluated, true);
  assert.equal(restored.records[1].correct, true);
  const histAfter = env.history.snapshot();
  assert.equal(histAfter.attempts[0].results.q2.earned, 7);

  // 旧备份没有新字段：导入不报错且保留旧记录
  const oldPayload = clone(payload);
  oldPayload.data.records = [{ qid: 'q1', correct: true, ts: 1, mode: 'practice' }];
  oldPayload.history.attempts = [{ id: 'aOld', paperId: 'p1', score: 60, full: 150, right: 10, total: 26, submittedAt: 1, wrongQuestionIds: ['q1'] }];
  await DataBackup.importPayload(env.adapters, oldPayload);
  const afterOld = JSON.parse(env.storage.getItem(KEYS.MAIN));
  assert.equal(afterOld.records.length, 1);
  assert.equal(afterOld.records[0].correct, true);
  assert.equal(afterOld.records[0].earned, undefined);
  assert.equal(env.history.snapshot().attempts[0].id, 'aOld');
});

test('全量导出/导入保留填空题 acceptedAnswers，旧备份缺字段自动补 []', async () => {
  const env = setupFull();
  const fill = {
    id: 'uFill', chapter: 1, kp: 'k1', type: 'fill', difficulty: 1,
    stem: '自建填空：计算 1/2', answer: '1/2', analysis: '解析',
    acceptedAnswers: [' 0.5 ', '', '二分之一', '0.5'], source: 'custom'
  };
  env.main.questions.push(fill);
  env.storage.setItem(KEYS.MAIN, JSON.stringify(env.main));

  const payload = await DataBackup.createExport(env.adapters);
  const exported = payload.data.customQuestions.find(q => q.id === 'uFill');
  assert.ok(exported);
  assert.deepEqual(exported.acceptedAnswers, ['0.5', '二分之一']);

  await DataBackup.clearLearningData(env.adapters);
  await DataBackup.importPayload(env.adapters, payload);
  const restored = JSON.parse(env.storage.getItem(KEYS.MAIN));
  const restoredFill = restored.questions.find(q => q.id === 'uFill');
  assert.ok(restoredFill);
  assert.deepEqual(restoredFill.acceptedAnswers, ['0.5', '二分之一']);

  // 旧备份缺少 acceptedAnswers：不报错，导入后补空数组
  const oldPayload = clone(payload);
  oldPayload.data.customQuestions = [{
    id: 'uOldFill', chapter: 1, kp: 'k1', type: 'fill', difficulty: 1,
    stem: '旧自建填空', answer: '1', analysis: '解析', source: 'custom'
  }];
  await DataBackup.importPayload(env.adapters, oldPayload);
  const afterOld = JSON.parse(env.storage.getItem(KEYS.MAIN));
  const oldFill = afterOld.questions.find(q => q.id === 'uOldFill');
  assert.ok(oldFill);
  assert.deepEqual(oldFill.acceptedAnswers, []);
});

test('导出：带 schemaVersion，覆盖全部学习数据，排除 API Key 与 OCR 配置/Key 及迁移备份', async () => {
  const { storage, adapters } = setupFull();
  const payload = await DataBackup.createExport(adapters);

  assert.equal(payload.app, 'zsbk-math-quiz');
  assert.equal(payload.schemaVersion, 2);
  assert.equal(payload.exportedAt, '2026-12-27T00:00:00.000Z');
  assert.deepEqual(payload.data.records, mainFull().records);
  assert.deepEqual(payload.data.wrong, mainFull().wrong);
  assert.deepEqual(payload.data.mastery, mainFull().mastery);
  assert.deepEqual(payload.data.recite, mainFull().recite);
  assert.deepEqual(payload.data.examHistory, mainFull().examHistory);
  assert.deepEqual(payload.data.aiGenerated, mainFull().aiGenerated);
  assert.deepEqual(payload.data.customQuestions, [QM.normalizeQuestion(CUSTOM, { builtinQuestions: BUILTIN })]);
  assert.equal(payload.data.questions, undefined);
  assert.equal(payload.data.settings.theme, 'dark');
  assert.equal(payload.data.settings.practiceCount, 20);
  assert.equal(payload.data.settings.apiKey, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(payload.data.settings, 'ocr'), false);

  const json = JSON.stringify(payload);
  assert.ok(!json.includes('secret-api-key'));
  assert.ok(!json.includes('secret-ocr-key'));
  assert.ok(!json.includes('fromVersion'));
  assert.ok(!json.includes('parse-error'));

  assert.deepEqual(payload.history, historyFull());
  assert.deepEqual(payload.drafts, draftFull());
  assert.deepEqual(payload.scratchpad, scratchpadFull());
  // 导出不修改现有存储
  assert.equal(storage.getItem(KEYS.MAIN), JSON.stringify(mainFull()));
});

test('验收闭环：导出 → 清空 → 导入后全部学习数据、历史多次作答、错题复习、草稿与草稿纸恢复', async () => {
  const { storage, history, scratchpad, adapters } = setupFull();
  const payload = await DataBackup.createExport(adapters);
  // 模拟恶意/异常旧备份中夹带 API Key 与 OCR 配置：导入必须保留当前 Key，不采用备份中的 Key 且不恢复 OCR
  payload.data.settings.apiKey = 'evil-api-key';
  payload.data.settings.ocr = { provider: 'mathpix', baseUrl: 'https://api.mathpix.com', apiKey: 'evil-ocr-key', timeoutMs: 12000 };

  const cleared = await DataBackup.clearLearningData(adapters);
  assert.deepEqual(cleared.mainData.records, []);
  assert.deepEqual(cleared.mainData.wrong, {});
  assert.deepEqual(cleared.mainData.mastery, {});
  assert.deepEqual(cleared.mainData.recite, {});
  assert.deepEqual(cleared.mainData.examHistory, []);
  assert.deepEqual(cleared.mainData.aiGenerated, []);
  // 清空保留题库（含自建题）与设置，同时清除旧 OCR 配置
  assert.deepEqual(cleared.mainData.questions, mainFull().questions);
  assert.equal(cleared.mainData.settings.theme, 'dark');
  assert.equal(cleared.mainData.settings.apiKey, 'secret-api-key');
  assert.equal(Object.prototype.hasOwnProperty.call(cleared.mainData.settings, 'ocr'), false);
  assert.equal(storage.getItem(KEYS.DRAFT), null);
  assert.equal(storage.getItem(KEYS.SCRATCHPAD), null);
  assert.equal(storage.getItem(KEYS.HISTORY_FALLBACK), null);
  assert.equal(storage.getItem('zsbk_math_backup'), null);
  assert.equal(storage.getItem('zsbk_math_corrupt_backup'), null);
  assert.equal(storage.getItem(KEYS.BANK_VERSION), '503');
  assert.deepEqual(history.snapshot(), { version: 1, papers: [], attempts: [], meta: {} });
  assert.equal(scratchpad.snapshot(), null);

  const res = await DataBackup.importPayload(adapters, payload);
  assert.equal(res.legacy, false);
  assert.equal(res.schemaVersion, 2);
  assert.deepEqual(res.mainData.records, mainFull().records);
  assert.deepEqual(res.mainData.wrong, mainFull().wrong);
  assert.deepEqual(res.mainData.mastery, mainFull().mastery);
  assert.deepEqual(res.mainData.recite, mainFull().recite);
  assert.deepEqual(res.mainData.examHistory, mainFull().examHistory);
  assert.deepEqual(res.mainData.aiGenerated, mainFull().aiGenerated);
  assert.deepEqual(res.mainData.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.equal(res.mainData.settings.theme, 'dark');
  assert.equal(res.mainData.settings.practiceCount, 20);
  assert.equal(res.mainData.settings.apiKey, 'secret-api-key');
  assert.equal(Object.prototype.hasOwnProperty.call(res.mainData.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(res.mainData.settings).includes('evil-ocr-key'));

  assert.deepEqual(history.snapshot(), historyFull());
  assert.equal(history.snapshot().attempts.length, 3);
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.DRAFT)), draftFull());
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.SCRATCHPAD)), scratchpadFull());
  assert.deepEqual(scratchpad.snapshot(), scratchpadFull());
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.MAIN)), res.mainData);
});

test('清空后旧迁移备份已删除，重新加载不会把记录带回来', async () => {
  const { storage, adapters } = setupFull();
  await DataBackup.clearLearningData(adapters);
  assert.equal(storage.getItem('zsbk_math_backup'), null);
  assert.equal(storage.getItem('zsbk_math_corrupt_backup'), null);

  const loaded = BankMigrate.load({
    storage,
    dataKey: KEYS.MAIN,
    versionKey: KEYS.BANK_VERSION,
    defaults: defaultsWith(BUILTIN),
    newQuestions: BUILTIN,
    curVersion: 503
  });
  assert.equal(loaded.migrated, false);
  assert.equal(loaded.failed, false);
  assert.deepEqual(loaded.data.records, []);
  assert.equal(loaded.data.questions.length, 3);
  assert.ok(loaded.data.questions.some(q => q.id === 'u1'));
});

test('恢复全部默认：清空所有数据并重置题库/设置，重新打开不出现旧记录、旧试卷、旧草稿', async () => {
  const { storage, history, scratchpad, adapters } = setupFull();
  const payload = await DataBackup.createExport(adapters);
  const res = await DataBackup.resetAllDefaults(adapters);

  assert.deepEqual(res.mainData, defaultsWith(BUILTIN));
  assert.equal(storage.getItem(KEYS.DRAFT), null);
  assert.equal(storage.getItem(KEYS.SCRATCHPAD), null);
  assert.equal(storage.getItem(KEYS.HISTORY_FALLBACK), null);
  assert.equal(storage.getItem('zsbk_math_backup'), null);
  assert.equal(storage.getItem('zsbk_math_corrupt_backup'), null);
  assert.equal(storage.getItem(KEYS.BANK_VERSION), '503');
  assert.deepEqual(history.snapshot(), { version: 1, papers: [], attempts: [], meta: {} });
  assert.equal(scratchpad.snapshot(), null);

  const rawMain = JSON.parse(storage.getItem(KEYS.MAIN));
  assert.equal(rawMain.records.length, 0);
  assert.equal(rawMain.questions.length, 2);
  assert.equal(rawMain.settings.apiKey, '');
  assert.equal(Object.prototype.hasOwnProperty.call(rawMain.settings, 'ocr'), false);
  assert.equal(rawMain.settings.theme, 'light');

  const loaded = BankMigrate.load({
    storage,
    dataKey: KEYS.MAIN,
    versionKey: KEYS.BANK_VERSION,
    defaults: defaultsWith(BUILTIN),
    newQuestions: BUILTIN,
    curVersion: 503
  });
  assert.equal(loaded.migrated, false);
  assert.deepEqual(loaded.data.records, []);
  assert.equal(loaded.data.examHistory.length, 0);
  assert.equal(loaded.data.questions.length, 2);
  assert.equal(storage.getItem(KEYS.DRAFT), null);
  assert.equal(storage.getItem(KEYS.SCRATCHPAD), null);

  // 恢复默认后导入原备份，仍可恢复学习数据与自建题
  const imported = await DataBackup.importPayload(adapters, payload);
  assert.deepEqual(imported.mainData.records, mainFull().records);
  assert.deepEqual(imported.mainData.questions.map(q => q.id), ['q1', 'q2', 'u1']);
  assert.deepEqual(history.snapshot(), historyFull());
  assert.deepEqual(scratchpad.snapshot(), scratchpadFull());
});

test('导入校验：损坏文件、错误版本、缺字段都拒绝且原数据保持不变', async () => {
  const { storage, history, scratchpad, adapters } = setupFull();
  const beforeRaw = storage.raw();
  const beforeHistory = history.snapshot();
  const beforeScratch = scratchpad.snapshot();

  const invalidCases = [
    null,
    'not-object',
    {},
    { schemaVersion: 99, data: {} },
    { version: 2, data: { questions: [{ id: 'q1' }] } },
    { schemaVersion: 2, data: { records: [] } },
    {
      schemaVersion: 2,
      data: { records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: [], customQuestions: [], settings: {} },
      history: { papers: 'bad', attempts: [], meta: {} },
      drafts: { version: 1, drafts: {} }
    },
    {
      schemaVersion: 2,
      data: { records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: [], customQuestions: [], settings: {} },
      history: { papers: [], attempts: [], meta: {} },
      drafts: { version: 1, drafts: {} },
      scratchpad: 'bad'
    },
    {
      schemaVersion: 2,
      data: { records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: [], customQuestions: [], settings: {} },
      history: { papers: [], attempts: [], meta: {} },
      drafts: { version: 2, drafts: {} }
    }
  ];

  for (const bad of invalidCases) {
    await assert.rejects(() => DataBackup.importPayload(adapters, bad));
    assert.deepEqual(storage.raw(), beforeRaw);
    assert.deepEqual(history.snapshot(), beforeHistory);
    assert.deepEqual(scratchpad.snapshot(), beforeScratch);
  }
});

test('导入中断回滚：写入草稿、历史、草稿纸任一步失败都恢复原数据', async () => {
  for (const mode of ['draft', 'history', 'scratchpad']) {
    const { storage, history, scratchpad, adapters } = setupFull();
    const payload = await DataBackup.createExport(adapters);
    payload.data.records = [];
    payload.data.settings.theme = 'light';
    payload.drafts = { version: 1, drafts: {} };
    payload.scratchpad = { open: false, tool: 'pen', color: '#1f2329', size: 2, strokes: [], panel: { x: 0, y: 0, w: 400, h: 320 } };

    const beforeRaw = storage.raw();
    const beforeHistory = history.snapshot();
    const beforeScratch = scratchpad.snapshot();
    if (mode === 'draft') storage.failOnce(KEYS.DRAFT);
    if (mode === 'history') history.failOnceReplace();
    if (mode === 'scratchpad') scratchpad.failOnceRestore();

    await assert.rejects(() => DataBackup.importPayload(adapters, payload));
    assert.deepEqual(storage.raw(), beforeRaw, mode + ' 失败后本地存储应回滚');
    assert.deepEqual(history.snapshot(), beforeHistory, mode + ' 失败后历史应回滚');
    assert.deepEqual(scratchpad.snapshot(), beforeScratch, mode + ' 失败后草稿纸应回滚');
  }
});

test('清空中断回滚：历史清空失败时恢复原数据', async () => {
  const { storage, history, scratchpad, adapters } = setupFull();
  const beforeRaw = storage.raw();
  const beforeHistory = history.snapshot();
  const beforeScratch = scratchpad.snapshot();
  history.failOnceClear();
  await assert.rejects(() => DataBackup.clearLearningData(adapters));
  assert.deepEqual(storage.raw(), beforeRaw);
  assert.deepEqual(history.snapshot(), beforeHistory);
  assert.deepEqual(scratchpad.snapshot(), beforeScratch);
});

test('兼容旧导出格式：恢复主数据，保留当前 Key，历史/草稿/草稿纸不被误改', async () => {
  const { storage, history, scratchpad, adapters } = setupFull();
  const legacy = {
    app: 'zsbk-math-quiz',
    version: 1,
    exportedAt: '2026-01-01T00:00:00.000Z',
    data: {
      questions: [clone(BUILTIN[0]), clone(CUSTOM)],
      records: [{ qid: 'q1', correct: false, ts: 5 }],
      wrong: { q1: { count: 1, lastTs: 5, chapter: 1, kp: 'k1' } },
      mastery: { k1: { right: 0, total: 1 } },
      recite: { k1: 'unknown' },
      examHistory: [{ score: 60, full: 150, right: 10, total: 26, ts: 5 }],
      aiGenerated: [],
      settings: {
        theme: 'light', practiceCount: 30,
        ocr: { provider: 'mathpix', baseUrl: 'https://api.mathpix.com', apiKey: 'evil-legacy-ocr-key', timeoutMs: 12000 }
      }
    }
  };
  const beforeHistory = history.snapshot();
  const beforeDraft = storage.getItem(KEYS.DRAFT);
  const beforeScratchRaw = storage.getItem(KEYS.SCRATCHPAD);
  const beforeScratchState = scratchpad.snapshot();
  const beforeBackup = storage.getItem('zsbk_math_backup');

  const res = await DataBackup.importPayload(adapters, legacy);
  assert.equal(res.legacy, true);
  assert.equal(res.schemaVersion, 1);
  assert.deepEqual(res.mainData.questions, QM.normalizeQuestions(legacy.data.questions, { builtinQuestions: BUILTIN }));
  assert.deepEqual(res.mainData.records, legacy.data.records);
  assert.deepEqual(res.mainData.wrong, legacy.data.wrong);
  assert.deepEqual(res.mainData.mastery, legacy.data.mastery);
  assert.deepEqual(res.mainData.recite, legacy.data.recite);
  assert.deepEqual(res.mainData.examHistory, legacy.data.examHistory);
  assert.equal(res.mainData.settings.theme, 'light');
  assert.equal(res.mainData.settings.practiceCount, 30);
  assert.equal(res.mainData.settings.apiKey, 'secret-api-key');
  assert.equal(Object.prototype.hasOwnProperty.call(res.mainData.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(res.mainData.settings).includes('evil-legacy-ocr-key'));

  assert.deepEqual(history.snapshot(), beforeHistory);
  assert.equal(storage.getItem(KEYS.DRAFT), beforeDraft);
  assert.equal(storage.getItem(KEYS.SCRATCHPAD), beforeScratchRaw);
  assert.deepEqual(scratchpad.snapshot(), beforeScratchState);
  assert.equal(storage.getItem('zsbk_math_backup'), beforeBackup);

  // 旧版直接粘贴裸 data 对象也兼容，且不删除当前已有自建题
  const rawLegacy = { questions: [clone(BUILTIN[0])], records: [] };
  const res2 = await DataBackup.importPayload(adapters, rawLegacy);
  assert.equal(res2.legacy, true);
  const expectedLegacy2 = QM.normalizeQuestions(rawLegacy.questions, { builtinQuestions: BUILTIN })
    .concat([QM.normalizeQuestion(CUSTOM, { builtinQuestions: BUILTIN })]);
  assert.deepEqual(res2.mainData.questions, expectedLegacy2);
  assert.ok(res2.mainData.questions.some(q => q.id === 'u1' && q.source === 'custom'));
  assert.deepEqual(res2.mainData.records, []);
});

test('每日提醒设置进入全量备份：清空记录保留、恢复默认关闭、导入归一化且不泄露 API Key', async () => {
  const env = setupFull();
  env.main.settings.reminderEnabled = true;
  env.main.settings.reminderTime = '21:30';
  env.storage.setItem(KEYS.MAIN, JSON.stringify(env.main));

  const payload = await DataBackup.createExport(env.adapters);
  assert.equal(payload.data.settings.reminderEnabled, true);
  assert.equal(payload.data.settings.reminderTime, '21:30');
  assert.equal(payload.data.settings.apiKey, undefined, '备份仍排除 API Key');

  const cleared = await DataBackup.clearLearningData(env.adapters);
  assert.equal(cleared.mainData.settings.reminderEnabled, true, '清空做题记录保留提醒设置');
  assert.equal(cleared.mainData.settings.reminderTime, '21:30');

  const reset = await DataBackup.resetAllDefaults(env.adapters);
  assert.equal(reset.mainData.settings.reminderEnabled, false, '恢复默认关闭提醒');
  assert.equal(reset.mainData.settings.reminderTime, '20:00');

  // 恢复默认会清空 API Key；导入前重新写入当前 Key，验证导入不会用备份覆盖当前 Key
  const beforeImport = JSON.parse(env.storage.getItem(KEYS.MAIN));
  beforeImport.settings.apiKey = 'secret-api-key';
  env.storage.setItem(KEYS.MAIN, JSON.stringify(beforeImport));

  await DataBackup.importPayload(env.adapters, payload);
  const restored = JSON.parse(env.storage.getItem(KEYS.MAIN));
  assert.equal(restored.settings.reminderEnabled, true);
  assert.equal(restored.settings.reminderTime, '21:30');
  assert.equal(restored.settings.apiKey, 'secret-api-key', '导入不覆盖当前 API Key');

  const bad = clone(payload);
  bad.data.settings.reminderEnabled = 'yes';
  bad.data.settings.reminderTime = '25:99';
  await DataBackup.importPayload(env.adapters, bad);
  const normalized = JSON.parse(env.storage.getItem(KEYS.MAIN));
  assert.equal(normalized.settings.reminderEnabled, false);
  assert.equal(normalized.settings.reminderTime, '20:00');
});
