'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const BM = require('../js/bank-migrate.js');
const { QUESTION_BANK, BANK_VERSION } = require('../js/data-questions.js');

const DATA_KEY = 'zsbk_math_v1';
const VER_KEY = 'zsbk_math_bank_ver';

function defaultsWith(questions) {
  return {
    questions: (questions || []).map(q => ({ ...q })),
    records: [],
    wrong: {},
    mastery: {},
    recite: {},
    examHistory: [],
    aiGenerated: [],
    settings: { theme: 'light', practiceCount: 10, apiKey: '' }
  };
}

function createStorage(initial) {
  const map = new Map();
  Object.keys(initial || {}).forEach(k => map.set(k, String(initial[k])));
  const failOnceKeys = new Set();
  const failAlwaysKeys = new Set();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) {
      if (failAlwaysKeys.has(k)) throw new Error('storage failed: ' + k);
      if (failOnceKeys.has(k)) {
        failOnceKeys.delete(k);
        throw new Error('storage failed once: ' + k);
      }
      map.set(k, String(v));
    },
    removeItem(k) { map.delete(k); },
    failOnce(k) { failOnceKeys.add(k); },
    failAlways(k) { failAlwaysKeys.add(k); },
    snapshot() { return Object.fromEntries(map.entries()); }
  };
}

function q(id, no, overrides) {
  return Object.assign({
    id, no, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1,
    stem: '题干' + id, answer: '1', analysis: '解析' + id
  }, overrides || {});
}

test('旧版本升级：保留做题记录、错题、掌握度、背诵、成绩、设置、自建题与历史试卷库', () => {
  const oldBank = [q('q1', 1), q('q2', 2)];
  const newBank = [q('q1', 1, { stem: '题干q1（新版）' }), q('q2', 2), q('q3', 3, { chapter: 2, kp: 'k7' })];
  const oldData = {
    questions: [...oldBank, { id: 'u1', chapter: 1, kp: 'k1', type: 'fill', difficulty: 2, stem: '自建题', answer: 'x', analysis: '自建解析' }],
    records: [
      { qid: 'q1', correct: true, ts: 1, mode: 'practice' },
      { qid: 'q2', correct: false, ts: 2, mode: 'practice' },
      { qid: 'u1', correct: true, ts: 3, mode: 'practice' }
    ],
    wrong: { q2: { count: 2, lastTs: 20, chapter: 1, kp: 'k1' } },
    mastery: { k1: { right: 2, total: 3 }, k2: { right: 0, total: 1 } },
    recite: { k1: 'known', k2: 'unknown' },
    examHistory: [{ score: 100, full: 150, right: 20, total: 26, ts: 30 }],
    aiGenerated: [{ id: 'ai1', stem: 'AI 缓存题' }],
    settings: { theme: 'dark', apiKey: 'secret-key', practiceCount: 20, ocr: { provider: 'custom', apiKey: 'ocr-key', timeoutMs: 9000 } },
    futureField: { keep: true }
  };
  const oldRaw = JSON.stringify(oldData);
  const historyRaw = '{"version":1,"papers":[{"id":"p1"}],"attempts":[],"meta":{}}';
  const draftRaw = '{"version":1,"drafts":{"p1":{"status":"in_progress"}}}';
  const storage = createStorage({
    [DATA_KEY]: oldRaw,
    [VER_KEY]: '2',
    'zsbk_history_fallback_v1': historyRaw,
    'zsbk_exam_drafts_v1': draftRaw
  });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 3,
    now: () => 1000
  });

  assert.equal(res.migrated, true);
  assert.equal(res.failed, false);
  assert.equal(res.backup, true);
  assert.equal(res.data.questions.length, 4);
  assert.deepEqual(res.data.questions.map(item => item.id), ['q1', 'q2', 'q3', 'u1']);
  assert.equal(res.data.questions[0].stem, '题干q1（新版）');
  assert.equal(res.data.questions[3].stem, '自建题');
  assert.equal(res.data.records.length, 3);
  assert.deepEqual(res.data.wrong.q2, { count: 2, lastTs: 20, chapter: 1, kp: 'k1' });
  assert.deepEqual(res.data.mastery, oldData.mastery);
  assert.deepEqual(res.data.recite, oldData.recite);
  assert.deepEqual(res.data.examHistory, oldData.examHistory);
  assert.deepEqual(res.data.aiGenerated, oldData.aiGenerated);
  assert.equal(res.data.settings.apiKey, 'secret-key');
  assert.equal(res.data.settings.theme, 'dark');
  assert.equal(res.data.settings.practiceCount, 20);
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.settings, 'ocr'), false);
  assert.ok(!JSON.stringify(res.data.settings).includes('ocr-key'));
  assert.deepEqual(res.data.futureField, { keep: true });

  assert.equal(storage.getItem(VER_KEY), '3');
  const backup = JSON.parse(storage.getItem(BM.BACKUP_KEY));
  assert.equal(backup.fromVersion, 2);
  assert.equal(backup.toVersion, 3);
  assert.equal(backup.raw, oldRaw);
  assert.equal(storage.getItem('zsbk_history_fallback_v1'), historyRaw);
  assert.equal(storage.getItem('zsbk_exam_drafts_v1'), draftRaw);

  assert.deepEqual(BM.computeStats(res.data), {
    total: 4, done: 3, right: 2, attempts: 3, acc: 67, wrongCount: 1, progress: 75
  });
});

test('删题：旧记录保留在存档里，统计忽略且进度不超过 100%', () => {
  const oldBank = [q('q1', 1), q('q2', 2), q('q3', 3)];
  const newBank = [q('q1', 1), q('q2', 2)];
  const oldData = {
    questions: oldBank,
    records: [
      { qid: 'q1', correct: true, ts: 1 },
      { qid: 'q2', correct: true, ts: 2 },
      { qid: 'q3', correct: true, ts: 3 },
      { qid: 'q3', correct: false, ts: 4 },
      { qid: 'gone', correct: true, ts: 5 }
    ],
    wrong: {
      q1: { count: 1, lastTs: 10, chapter: 1, kp: 'k1' },
      q3: { count: 2, lastTs: 30, chapter: 1, kp: 'k1' },
      gone: { count: 1, lastTs: 40, chapter: 1, kp: 'k1' }
    },
    mastery: { k1: { right: 2, total: 3 } },
    recite: { k1: 'known' },
    examHistory: [{ score: 90, full: 150, right: 18, total: 26, ts: 50 }],
    settings: { theme: 'light' }
  };
  const storage = createStorage({ [DATA_KEY]: JSON.stringify(oldData), [VER_KEY]: '1' });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 2
  });

  assert.equal(res.migrated, true);
  assert.equal(res.data.records.length, 5);
  assert.deepEqual(res.data.records.filter(r => r.qid === 'q3').length, 2);
  assert.ok(res.data.records.some(r => r.qid === 'gone'));
  assert.ok(res.data.wrong.q3);
  assert.ok(res.data.wrong.gone);
  assert.deepEqual(res.data.mastery, oldData.mastery);
  assert.deepEqual(res.data.examHistory, oldData.examHistory);

  const stats = BM.computeStats(res.data);
  assert.deepEqual(stats, { total: 2, done: 2, right: 2, attempts: 2, acc: 100, wrongCount: 1, progress: 100 });

  // 只剩被删题记录时，统计归零但记录仍在存档
  const onlyStale = {
    questions: [q('q1', 1)],
    records: [{ qid: 'q2', correct: true, ts: 1 }, { qid: 'q2', correct: false, ts: 2 }],
    wrong: { q2: { count: 1, lastTs: 2, chapter: 1, kp: 'k1' } }
  };
  const staleRes = BM.migrateData(onlyStale, { defaults: defaultsWith([q('q1', 1)]), newQuestions: [q('q1', 1)] });
  assert.equal(staleRes.data.records.length, 2);
  assert.ok(staleRes.data.wrong.q2);
  assert.deepEqual(BM.computeStats(staleRes.data), {
    total: 1, done: 0, right: 0, attempts: 0, acc: 0, wrongCount: 0, progress: 0
  });
});

test('题目 ID/题号变化：按题号与内容映射旧记录，映射不了的保留', () => {
  const oldBank = [
    q('q1', 10, { stem: '旧题A', answer: '1' }),
    q('q2', 20, { stem: '同题干', answer: '2' }),
    q('q3', 30, { stem: '已删除题', answer: '3' })
  ];
  const newBank = [
    q('n1', 10, { stem: '新题A（题号相同）', answer: '1', chapter: 1, kp: 'k1' }),
    q('n2', 200, { stem: ' 同 题 干 ', answer: '2', chapter: 2, kp: 'k7' })
  ];
  const oldData = {
    questions: oldBank,
    records: [
      { qid: 'q1', correct: true, ts: 1 },
      { qid: 'q2', correct: false, ts: 2 },
      { qid: 'q3', correct: true, ts: 3 }
    ],
    wrong: {
      q2: { count: 1, lastTs: 20, chapter: 1, kp: 'k1' },
      q3: { count: 1, lastTs: 30, chapter: 1, kp: 'k1' }
    },
    mastery: { k1: { right: 1, total: 2 } },
    recite: {},
    examHistory: [],
    settings: {}
  };
  const storage = createStorage({ [DATA_KEY]: JSON.stringify(oldData), [VER_KEY]: '4' });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 5
  });

  assert.equal(res.migrated, true);
  assert.deepEqual(res.data.questions.map(item => item.id), ['n1', 'n2']);
  assert.deepEqual(res.data.records.map(r => r.qid), ['n1', 'n2', 'q3']);
  assert.deepEqual(Object.keys(res.data.wrong).sort(), ['n2', 'q3']);
  assert.equal(res.data.wrong.n2.chapter, 2);
  assert.equal(res.data.wrong.n2.kp, 'k7');
  assert.equal(res.report.mapped.q1, 'n1');
  assert.equal(res.report.mapped.q2, 'n2');
  assert.deepEqual(res.report.unmappedQuestionIds, ['q3']);
  assert.deepEqual(res.report.unmappedRecords, ['q3']);
  assert.deepEqual(res.report.unmappedWrong, ['q3']);
  assert.deepEqual(BM.computeStats(res.data), {
    total: 2, done: 2, right: 1, attempts: 2, acc: 50, wrongCount: 1, progress: 100
  });
});

test('坏数据：损坏 JSON 不崩溃、不覆盖原文，并保留损坏备份', () => {
  const bank = [q('q1', 1), q('q2', 2)];
  const raw = '{not-valid-json';
  const storage = createStorage({ [DATA_KEY]: raw, [VER_KEY]: '2' });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(bank),
    newQuestions: bank,
    curVersion: 3,
    now: () => 777
  });

  assert.equal(res.corrupt, true);
  assert.equal(res.failed, false);
  assert.equal(res.migrated, false);
  assert.deepEqual(res.data.questions.map(item => item.id), ['q1', 'q2']);
  assert.deepEqual(res.data.records, []);
  assert.equal(storage.getItem(DATA_KEY), raw);
  const corruptBackup = JSON.parse(storage.getItem(BM.CORRUPT_BACKUP_KEY));
  assert.equal(corruptBackup.raw, raw);
  assert.equal(corruptBackup.reason, 'parse-error');
  assert.equal(corruptBackup.savedAt, 777);
});

test('坏数据：字段类型异常时清洗数据且不丢失有效记录', () => {
  const bank = [q('q1', 1), q('q2', 2)];
  const oldData = {
    questions: [null, 'bad', q('q1', 1)],
    records: [
      null,
      'bad',
      { qid: 'q1', correct: true, ts: 1 },
      { qid: 'q1', correct: 'yes', ts: 2 },
      { qid: 'unknown', correct: true, ts: 3 }
    ],
    wrong: {
      q1: { count: '2', lastTs: '30', chapter: 1, kp: 'k1' },
      bad: null
    },
    mastery: { k1: { right: '1', total: '2' }, bad: { right: 'x', total: 1 } },
    recite: null,
    examHistory: 'oops',
    aiGenerated: null,
    settings: null
  };
  const storage = createStorage({ [DATA_KEY]: JSON.stringify(oldData), [VER_KEY]: '1' });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(bank),
    newQuestions: bank,
    curVersion: 2
  });

  assert.equal(res.migrated, true);
  assert.equal(res.failed, false);
  assert.deepEqual(res.data.questions.map(item => item.id), ['q1', 'q2']);
  assert.equal(res.data.records.length, 3);
  assert.ok(res.data.records.some(r => r.qid === 'unknown'));
  assert.deepEqual(res.data.wrong, { q1: { count: 2, lastTs: 30, chapter: 1, kp: 'k1' } });
  assert.deepEqual(res.data.mastery, { k1: { right: 1, total: 2 } });
  assert.deepEqual(res.data.recite, {});
  assert.deepEqual(res.data.examHistory, []);
  assert.deepEqual(res.data.aiGenerated, []);
  assert.equal(res.data.settings.theme, 'light');
  assert.deepEqual(BM.computeStats(res.data), {
    total: 2, done: 1, right: 1, attempts: 2, acc: 50, wrongCount: 1, progress: 50
  });
});

test('迁移失败回滚：备份失败时放弃迁移，原数据与版本号不变', () => {
  const oldBank = [q('q1', 1)];
  const newBank = [q('q1', 1), q('q2', 2)];
  const oldData = {
    questions: oldBank,
    records: [{ qid: 'q1', correct: true, ts: 1 }],
    wrong: {},
    mastery: { k1: { right: 1, total: 1 } },
    recite: {},
    examHistory: [],
    settings: { theme: 'dark' }
  };
  const oldRaw = JSON.stringify(oldData);
  const storage = createStorage({ [DATA_KEY]: oldRaw, [VER_KEY]: '2' });
  storage.failAlways(BM.BACKUP_KEY);

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 3
  });

  assert.equal(res.failed, true);
  assert.equal(res.migrated, false);
  assert.equal(res.reason, 'backup-failed');
  assert.equal(storage.getItem(DATA_KEY), oldRaw);
  assert.equal(storage.getItem(VER_KEY), '2');
  assert.equal(res.data.records.length, 1);
  assert.deepEqual(res.data.mastery, oldData.mastery);
});

test('迁移失败回滚：主存档或版本号写入失败时恢复原始数据', () => {
  const oldBank = [q('q1', 1)];
  const newBank = [q('q1', 1), q('q2', 2)];
  const oldData = {
    questions: oldBank,
    records: [{ qid: 'q1', correct: true, ts: 1 }],
    wrong: { q1: { count: 1, lastTs: 1, chapter: 1, kp: 'k1' } },
    mastery: { k1: { right: 1, total: 1 } },
    recite: { k1: 'known' },
    examHistory: [],
    settings: { theme: 'dark' }
  };
  const oldRaw = JSON.stringify(oldData);

  // 主存档写入失败
  const storage1 = createStorage({ [DATA_KEY]: oldRaw, [VER_KEY]: '2' });
  storage1.failOnce(DATA_KEY);
  const res1 = BM.load({
    storage: storage1,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 3
  });
  assert.equal(res1.failed, true);
  assert.equal(res1.migrated, false);
  assert.equal(storage1.getItem(DATA_KEY), oldRaw);
  assert.equal(storage1.getItem(VER_KEY), '2');
  assert.equal(res1.data.records.length, 1);

  // 版本号写入失败（此时新数据已写入，需要回滚主存档）
  const storage2 = createStorage({ [DATA_KEY]: oldRaw, [VER_KEY]: '2' });
  storage2.failOnce(VER_KEY);
  const res2 = BM.load({
    storage: storage2,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(newBank),
    newQuestions: newBank,
    curVersion: 3
  });
  assert.equal(res2.failed, true);
  assert.equal(res2.migrated, false);
  assert.equal(storage2.getItem(DATA_KEY), oldRaw);
  assert.equal(storage2.getItem(VER_KEY), '2');
  assert.equal(res2.data.records.length, 1);
  assert.deepEqual(res2.data.recite, oldData.recite);
});

test('真实题库升级：现有题库不重新编号，旧版数据完整保留', () => {
  const oldData = {
    questions: QUESTION_BANK.map(item => ({ ...item })),
    records: [
      { qid: 'q1', correct: true, ts: 1, mode: 'practice' },
      { qid: 'q2', correct: false, ts: 2, mode: 'practice' },
      { qid: 'removed_old', correct: true, ts: 3, mode: 'practice' }
    ],
    wrong: {
      q2: { count: 1, lastTs: 2, chapter: 1, kp: 'k1' },
      removed_old: { count: 2, lastTs: 3, chapter: 1, kp: 'k1' }
    },
    mastery: { k1: { right: 1, total: 2 } },
    recite: { k1: 'known' },
    examHistory: [{ score: 100, full: 150, right: 20, total: 26, ts: 4 }],
    aiGenerated: [{ id: 'ai1' }],
    settings: { theme: 'dark', apiKey: 'k', practiceCount: 15, ocr: { provider: '', baseUrl: '', apiKey: '', timeoutMs: 15000 } }
  };
  const oldRaw = JSON.stringify(oldData);
  const storage = createStorage({
    [DATA_KEY]: oldRaw,
    [VER_KEY]: String(BANK_VERSION - 1)
  });

  const res = BM.load({
    storage,
    dataKey: DATA_KEY,
    versionKey: VER_KEY,
    defaults: defaultsWith(QUESTION_BANK),
    newQuestions: QUESTION_BANK,
    curVersion: BANK_VERSION
  });

  assert.equal(res.migrated, true);
  assert.equal(res.failed, false);
  assert.equal(res.data.questions.length, QUESTION_BANK.length);
  assert.deepEqual(res.data.questions.map(item => item.id), QUESTION_BANK.map(item => item.id));
  assert.equal(res.data.records.length, 3);
  assert.ok(res.data.records.some(r => r.qid === 'removed_old'));
  assert.ok(res.data.wrong.removed_old);
  assert.deepEqual(res.data.mastery, oldData.mastery);
  assert.deepEqual(res.data.recite, oldData.recite);
  assert.deepEqual(res.data.examHistory, oldData.examHistory);
  assert.equal(res.data.settings.apiKey, 'k');
  assert.equal(Object.prototype.hasOwnProperty.call(res.data.settings, 'ocr'), false);
  assert.equal(storage.getItem(VER_KEY), String(BANK_VERSION));

  const stats = BM.computeStats(res.data);
  assert.equal(stats.total, QUESTION_BANK.length);
  assert.equal(stats.done, 2);
  assert.equal(stats.attempts, 2);
  assert.equal(stats.right, 1);
  assert.equal(stats.wrongCount, 1);
  assert.equal(stats.progress, Math.min(100, Math.max(0, Math.round(2 / QUESTION_BANK.length * 100))));
});

test('统计口径：重复记录不使进度超过 100%，空题库进度为 0', () => {
  const records = Array.from({ length: 200 }, () => ({ qid: 'q1', correct: true, ts: 1 }));
  const stats = BM.computeStats({
    questions: [q('q1', 1)],
    records,
    wrong: { q1: { count: 1 }, stale: { count: 1 } }
  });
  assert.equal(stats.total, 1);
  assert.equal(stats.done, 1);
  assert.equal(stats.progress, 100);
  assert.equal(stats.acc, 100);
  assert.equal(stats.wrongCount, 1);

  const empty = BM.computeStats({ questions: [], records: [{ qid: 'q1', correct: true }], wrong: { q1: {} } });
  assert.deepEqual(empty, { total: 0, done: 0, right: 0, attempts: 0, acc: 0, wrongCount: 0, progress: 0 });
});
