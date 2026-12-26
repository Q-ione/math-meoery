'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

function createStorage(initial) {
  const map = new Map();
  Object.keys(initial || {}).forEach(k => map.set(k, String(initial[k])));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    raw() { return Object.fromEntries(map.entries()); }
  };
}

test('HistoryModule localStorage 降级路径：导出/替换/清空与全量备份闭环', async () => {
  const initialHistory = {
    version: 1,
    papers: [{ id: 'p1', title: '旧试卷', createdAt: 1, questions: [{ id: 'q1', stem: '题1', answer: '1' }], full: 100 }],
    attempts: [{ id: 'a1', paperId: 'p1', score: 80, full: 100, right: 1, total: 1, submittedAt: 2, wrongQuestionIds: [] }],
    meta: { mastered: { 'p1::q1': true }, extraWrong: {}, extraWrongAt: {} }
  };
  const storage = createStorage({
    zsbk_history_fallback_v1: JSON.stringify(initialHistory),
    zsbk_math_v1: JSON.stringify({
      questions: [{ id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '题1', answer: '1', analysis: '解析' }],
      records: [{ qid: 'q1', correct: true, ts: 1 }],
      wrong: {},
      mastery: { k1: { right: 1, total: 1 } },
      recite: {},
      examHistory: [],
      aiGenerated: [],
      settings: { theme: 'light' }
    })
  });

  global.localStorage = storage;
  global.window = globalThis;
  global.toast = () => {};
  global.esc = s => String(s);
  delete require.cache[require.resolve('../js/history.js')];
  require('../js/history.js');
  const HM = global.window.HistoryModule;
  assert.ok(HM && typeof HM.exportData === 'function');

  const exported = await HM.exportData();
  assert.deepEqual(exported, initialHistory);

  await HM.replaceAll({
    version: 1,
    papers: [{ id: 'p9', title: '新试卷', createdAt: 9, questions: [], full: 10 }],
    attempts: [{ id: 'a9', paperId: 'p9', score: 10, full: 10, right: 1, total: 1, submittedAt: 10, wrongQuestionIds: [] }],
    meta: { mastered: { 'p9::q1': false }, extraWrong: { 'p9::q1': 2 }, extraWrongAt: { 'p9::q1': 10 } }
  });
  const replaced = await HM.exportData();
  assert.equal(replaced.papers[0].id, 'p9');
  assert.equal(replaced.attempts[0].id, 'a9');
  assert.equal(replaced.meta.mastered['p9::q1'], false);
  assert.ok(storage.getItem(HM.FALLBACK_KEY));

  const DataBackup = require('../js/data-backup.js');
  const defaults = {
    questions: [{ id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '题1', answer: '1', analysis: '解析' }],
    records: [], wrong: {}, mastery: {}, recite: {}, examHistory: [], aiGenerated: [], settings: { theme: 'light' }
  };
  const adapters = { storage, history: HM, defaults: () => defaults, builtinQuestions: defaults.questions, bankVersion: 503 };

  const payload = await DataBackup.createExport(adapters);
  assert.equal(payload.history.papers[0].id, 'p9');
  assert.equal(payload.history.attempts[0].id, 'a9');

  await HM.clearAll();
  assert.equal(storage.getItem(HM.FALLBACK_KEY), null);
  const cleared = await HM.exportData();
  assert.deepEqual(cleared, { version: 1, papers: [], attempts: [], meta: {} });

  await DataBackup.importPayload(adapters, payload);
  const restored = await HM.exportData();
  assert.deepEqual(restored.papers, payload.history.papers);
  assert.deepEqual(restored.attempts, payload.history.attempts);
  assert.deepEqual(restored.meta, payload.history.meta);
  assert.ok(storage.getItem(HM.FALLBACK_KEY));
});
