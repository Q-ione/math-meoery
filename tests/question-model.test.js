'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const QM = require('../js/question-model.js');
const { QUESTION_BANK } = require('../js/data-questions.js');
const { KNOWLEDGE_POINTS } = require('../js/data-knowledge.js');

test('内置题库 503 题全部标记 builtin，解答题默认满分 10、评分要点为空', () => {
  assert.equal(QUESTION_BANK.length, 503);
  assert.ok(QUESTION_BANK.every(q => q.source === 'builtin'));
  const norm = QM.normalizeQuestions(QUESTION_BANK, { builtinQuestions: QUESTION_BANK });
  assert.equal(norm.length, 503);
  const solves = norm.filter(q => q.type === 'solve');
  assert.ok(solves.length > 0);
  solves.forEach(q => {
    assert.equal(q.fullScore, 10);
    assert.equal(q.rubric, '');
    assert.equal(q.source, 'builtin');
  });
  norm.filter(q => q.type === 'choice').forEach(q => {
    assert.ok(Array.isArray(q.options));
    assert.ok(q.options.length >= 2 && q.options.length <= 4);
  });
});

test('旧题缺少 source/fullScore/rubric 时补默认值，旧选择题少于四个选项保持兼容', () => {
  const oldBuiltin = { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '旧内置', answer: '1', analysis: '析' };
  const oldCustomSolve = { id: 'u1', chapter: 2, kp: 'k7', type: 'solve', difficulty: 2, stem: '旧自建', answer: '答案', analysis: '第一行\n第二行' };
  const oldCustomChoice = { id: 'old-choice', chapter: 1, type: 'choice', options: ['甲', '乙'], answer: 'b', difficulty: 2, stem: '旧选择', analysis: '析' };
  const out = QM.normalizeQuestions([oldBuiltin, oldCustomSolve, oldCustomChoice], { builtinQuestions: [oldBuiltin] });
  assert.equal(out.length, 3);
  assert.equal(out[0].source, 'builtin');
  assert.equal(out[0].fullScore, 4);
  assert.equal(out[0].rubric, '');
  assert.equal(out[1].source, 'custom');
  assert.equal(out[1].fullScore, 10);
  assert.equal(out[1].rubric, '');
  assert.equal(out[1].analysis, '第一行\n第二行');
  assert.equal(out[2].source, 'custom');
  assert.deepEqual(out[2].options, ['甲', '乙']);
  assert.equal(out[2].answer, 'B');
  assert.equal(out[2].fullScore, 4);
});

test('字段校验：选择题至少两个非空选项且答案有效', () => {
  const base = { chapter: 1, kp: 'k1', difficulty: 2, type: 'choice', stem: '题干', analysis: '详细解析' };
  const opts = { checkKpChapter: true, requireAnalysis: true, kps: KNOWLEDGE_POINTS };
  assert.equal(QM.validateQuestion({ ...base, options: ['甲', '乙', '丙', '丁'], answer: 'C' }, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...base, options: ['甲', '乙'], answer: 'B' }, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...base, options: ['甲'], answer: 'A' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...base, options: ['甲', ''], answer: 'A' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...base, options: ['甲', '乙'], answer: 'C' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...base, options: ['甲', '乙', '丙', '丁'], answer: 'E' }, opts).ok, false);
});

test('字段校验：填空/解答参考答案、详细解析、满分与知识点章节匹配', () => {
  const opts = { checkKpChapter: true, requireAnalysis: true, requireFullScore: true, kps: KNOWLEDGE_POINTS };
  const fillBase = { chapter: 1, kp: 'k1', difficulty: 1, type: 'fill', stem: '填空题干', answer: '1', analysis: '详细解析' };
  assert.equal(QM.validateQuestion(fillBase, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...fillBase, answer: '  ' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...fillBase, analysis: '' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...fillBase, analysis: '暂无解析' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...fillBase, analysis: '第一行\n第二行 x≥0' }, opts).ok, true);

  const solveBase = { chapter: 2, kp: 'k7', difficulty: 2, type: 'solve', stem: '解答题干', answer: '参考答案', analysis: '详细解析', fullScore: 10 };
  assert.equal(QM.validateQuestion(solveBase, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...solveBase, fullScore: 0 }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, fullScore: -5 }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, fullScore: '' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, fullScore: undefined }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, fullScore: 12.5 }, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...solveBase, answer: '' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, kp: 'k1' }, opts).ok, false);
  assert.equal(QM.validateQuestion({ ...solveBase, chapter: 1, kp: 'k7' }, opts).ok, false);
});

test('填空题 acceptedAnswers：默认空数组、规范化去空行去重，旧题自动补 []', () => {
  const oldFill = { id: 'q1', no: 1, chapter: 1, kp: 'k1', type: 'fill', difficulty: 1, stem: '旧填空', answer: '1/2', analysis: '解析' };
  const normOld = QM.normalizeQuestion(oldFill, { builtinQuestions: [oldFill] });
  assert.deepEqual(normOld.acceptedAnswers, []);

  const norm = QM.normalizeQuestion({
    ...oldFill, acceptedAnswers: [' 0.5 ', '', '  ', '0.5', '\t1/2\t', null, '二分之一']
  }, { builtinQuestions: [oldFill] });
  assert.deepEqual(norm.acceptedAnswers, ['0.5', '1/2', '二分之一']);
  assert.deepEqual(QM.normalizeAcceptedAnswers(' 0.5 \n\n0.5\n 1/2 '), ['0.5', '1/2']);
  assert.deepEqual(QM.normalizeAcceptedAnswers('not-array-string\nline2'), ['not-array-string', 'line2']);
  assert.deepEqual(QM.normalizeAcceptedAnswers(undefined), []);

  const opts = { checkKpChapter: true, requireAnalysis: true, kps: KNOWLEDGE_POINTS };
  assert.equal(QM.validateQuestion({ ...oldFill, acceptedAnswers: ['0.5'] }, opts).ok, true);
  assert.equal(QM.validateQuestion({ ...oldFill, acceptedAnswers: '0.5' }, opts).ok, false);
});

test('去重键与稳定唯一 ID 生成', () => {
  const a = { stem: ' 求 极限 ', options: ['甲', '乙'], answer: 'A' };
  const b = { stem: '求极限', options: ['甲', '乙'], answer: 'A' };
  assert.equal(QM.contentKey(a), QM.contentKey(b));
  const ids = new Set(['u1']);
  const id1 = QM.createId(ids, 'u');
  ids.add(id1);
  const id2 = QM.createId(ids, 'u');
  assert.notEqual(id1, id2);
  assert.ok(id1.startsWith('u'));
  assert.ok(id2.startsWith('u'));
});
