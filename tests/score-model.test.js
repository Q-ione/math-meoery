'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/answer-normalize.js');
const SM = require('../js/score-model.js');
const BankMigrate = require('../js/bank-migrate.js');

const SOLVE = { id: 'q1', type: 'solve', chapter: 2, kp: 'k7', difficulty: 2, fullScore: 12, examScore: 7, autoJudge: false, answer: '参考答案', analysis: '解析' };
const CHOICE = { id: 'q2', type: 'choice', chapter: 1, kp: 'k1', difficulty: 1, fullScore: 4, examScore: 3, autoJudge: true, options: ['甲', '乙', '丙', '丁'], answer: 'C', analysis: '解析' };
const FILL = { id: 'q3', type: 'fill', chapter: 1, kp: 'k1', difficulty: 1, fullScore: 4, examScore: 3, autoJudge: true, answer: '2x', analysis: '解析' };

test('满分取值：普通练习/错题重练用 fullScore，考试/历史/试卷错题用 examScore，不固定为 10', () => {
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'practice' }), 12);
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'chapter' }), 12);
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'wrong' }), 12);
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'ai' }), 12);
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'exam', preferExamScore: true }), 7);
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'wrongbook', preferExamScore: true }), 7);
  // 试卷快照没有 examScore 时回退 fullScore
  assert.equal(SM.resolveMaxScore({ id: 'u1', type: 'solve', fullScore: 15 }, { mode: 'wrongbook', preferExamScore: true }), 15);
  // 练习不因题目残留 examScore 而误用考试满分
  assert.equal(SM.resolveMaxScore(SOLVE, { mode: 'practice', preferExamScore: false }), 12);
});

test('自评分校验：0 分、部分分、满分合法；超出满分、负数、非整数、空值非法', () => {
  assert.equal(SM.isValidSelfScore(0, 12), true);
  assert.equal(SM.isValidSelfScore(7, 12), true);
  assert.equal(SM.isValidSelfScore(12, 12), true);
  assert.equal(SM.isValidSelfScore(13, 12), false);
  assert.equal(SM.isValidSelfScore(-1, 12), false);
  assert.equal(SM.isValidSelfScore(7.5, 12), false);
  assert.equal(SM.isValidSelfScore(NaN, 12), false);
  assert.equal(SM.isValidSelfScore(null, 12), false);
  assert.equal(SM.isValidSelfScore('', 12), false);
  assert.equal(SM.isValidSelfScore('abc', 12), false);
  assert.equal(SM.isValidSelfScore(true, 12), false);
  assert.equal(SM.isValidSelfScore(7, 0), false);
});

test('解答题评分：部分分 correct=false 且 earned 正确；满分才完全正确；0 分合法', () => {
  const partial = SM.buildResult(SOLVE, '我的过程', 7, { mode: 'practice' });
  assert.equal(partial.correct, false);
  assert.equal(partial.earned, 7);
  assert.equal(partial.maxScore, 12);
  assert.equal(partial.selfEvaluated, true);

  const full = SM.buildResult(SOLVE, '我的过程', 12, { mode: 'practice' });
  assert.equal(full.correct, true);
  assert.equal(full.earned, 12);
  assert.equal(full.maxScore, 12);

  const zero = SM.buildResult(SOLVE, '我的过程', 0, { mode: 'practice' });
  assert.equal(zero.correct, false);
  assert.equal(zero.earned, 0);
  assert.equal(zero.maxScore, 12);
  assert.equal(zero.selfEvaluated, true);

  const invalid = SM.buildResult(SOLVE, '我的过程', 13, { mode: 'practice' });
  assert.equal(invalid.correct, false);
  assert.equal(invalid.earned, 0);
  assert.equal(invalid.selfEvaluated, false);
});

test('考试模式使用 examScore，普通练习使用 fullScore，二者不混用', () => {
  const examFull = SM.buildResult(SOLVE, '过程', 7, { mode: 'exam', preferExamScore: true });
  assert.equal(examFull.maxScore, 7);
  assert.equal(examFull.earned, 7);
  assert.equal(examFull.correct, true);
  const examOver = SM.buildResult(SOLVE, '过程', 12, { mode: 'exam', preferExamScore: true });
  assert.equal(examOver.maxScore, 7);
  assert.equal(examOver.correct, false);
  assert.equal(examOver.selfEvaluated, false);

  const practice7 = SM.buildResult(SOLVE, '过程', 7, { mode: 'practice' });
  assert.equal(practice7.maxScore, 12);
  assert.equal(practice7.correct, false);
  const practice12 = SM.buildResult(SOLVE, '过程', 12, { mode: 'practice' });
  assert.equal(practice12.maxScore, 12);
  assert.equal(practice12.correct, true);
});

test('客观题按答案判分并使用对应满分；旧布尔自评兼容', () => {
  const choiceRight = SM.buildResult(CHOICE, 'C', null, { mode: 'practice' });
  assert.deepEqual(choiceRight, { correct: true, earned: 4, maxScore: 4, selfEvaluated: false, selfScore: null });
  const choiceWrongExam = SM.buildResult(CHOICE, 'B', null, { mode: 'exam', preferExamScore: true });
  assert.equal(choiceWrongExam.correct, false);
  assert.equal(choiceWrongExam.earned, 0);
  assert.equal(choiceWrongExam.maxScore, 3);

  const fillRight = SM.buildResult(FILL, '2x', null, { mode: 'practice' });
  assert.equal(fillRight.correct, true);
  assert.equal(fillRight.earned, 4);

  assert.deepEqual(SM.normalizeSelfEval(true, 12), { valid: true, score: 12, legacy: true });
  assert.deepEqual(SM.normalizeSelfEval(false, 12), { valid: true, score: 0, legacy: true });
  assert.equal(SM.normalizeSelfEval(7, 12).score, 7);
  assert.equal(SM.normalizeSelfEval(13, 12).valid, false);
});

test('旧 records 缺少 earned/maxScore/selfEvaluated 时兼容：对按满分、错按 0 分', () => {
  const oldRight = SM.normalizeRecord({ qid: 'q1', correct: true, mode: 'practice' }, SOLVE);
  assert.equal(oldRight.earned, 12);
  assert.equal(oldRight.maxScore, 12);
  assert.equal(oldRight.correct, true);
  assert.equal(oldRight.selfEvaluated, false);

  const oldWrong = SM.normalizeRecord({ qid: 'q1', correct: false, mode: 'practice' }, SOLVE);
  assert.equal(oldWrong.earned, 0);
  assert.equal(oldWrong.maxScore, 12);
  assert.equal(oldWrong.correct, false);

  const oldExam = SM.normalizeRecord({ qid: 'q1', correct: true, mode: 'exam' }, SOLVE);
  assert.equal(oldExam.maxScore, 7);
  assert.equal(oldExam.earned, 7);

  const newPartial = SM.normalizeRecord({ qid: 'q1', correct: false, earned: 7, maxScore: 12, selfEvaluated: true }, SOLVE);
  assert.equal(newPartial.earned, 7);
  assert.equal(newPartial.maxScore, 12);
  assert.equal(newPartial.correct, false);
  assert.equal(newPartial.selfEvaluated, true);
  assert.equal(SM.isRecordFullCorrect(newPartial), false);
  assert.equal(SM.isRecordFullCorrect({ qid: 'q1', correct: true }), true);
  assert.equal(SM.isRecordFullCorrect({ qid: 'q1', correct: false, earned: 12, maxScore: 12 }), true);
});

test('旧 records 统计兼容：部分分不计入完全正确，正确率不超过 100%', () => {
  const data = {
    questions: [SOLVE, CHOICE, FILL],
    records: [
      { qid: 'q1', correct: true, ts: 1, mode: 'practice' }, // 旧满分记录
      { qid: 'q1', correct: false, ts: 2, mode: 'practice' }, // 旧错误记录
      { qid: 'q1', correct: false, earned: 7, maxScore: 12, selfEvaluated: true, ts: 3, mode: 'practice' }, // 部分分
      { qid: 'q2', correct: true, earned: 4, maxScore: 4, selfEvaluated: false, ts: 4, mode: 'practice' }
    ],
    wrong: { q1: { count: 2, lastTs: 3, chapter: 2, kp: 'k7' } },
    mastery: {}, recite: {}, examHistory: [], aiGenerated: []
  };
  const s = BankMigrate.computeStats(data);
  assert.equal(s.attempts, 4);
  assert.equal(s.right, 2); // 旧正确 + 客观满分；旧错误/部分分不算完全正确
  assert.equal(s.acc, 50);
  assert.ok(s.acc <= 100 && s.progress <= 100);
  assert.equal(s.done, 2); // 已做 2 道不同题
});

test('记录更新：部分分保留错题并带得分，满分才移出错题本；掌握度只认满分', () => {
  const partialRec = SM.createRecord(SOLVE, { earned: 7, maxScore: 12, selfEvaluated: true }, 'practice', 100);
  assert.equal(partialRec.correct, false);
  assert.equal(partialRec.earned, 7);
  assert.equal(partialRec.maxScore, 12);
  assert.equal(partialRec.selfEvaluated, true);

  let wrong = SM.updateWrongMap({}, SOLVE, partialRec);
  assert.ok(wrong.q1);
  assert.equal(wrong.q1.lastEarned, 7);
  assert.equal(wrong.q1.lastMaxScore, 12);
  assert.equal(wrong.q1.lastCorrect, false);

  let mastery = SM.updateMasteryMap({}, SOLVE, partialRec);
  assert.deepEqual(mastery.k7, { right: 0, total: 1 });

  const zeroRec = SM.createRecord(SOLVE, { earned: 0, maxScore: 12, selfEvaluated: true }, 'practice', 101);
  wrong = SM.updateWrongMap(wrong, SOLVE, zeroRec);
  assert.equal(wrong.q1.count, 2);
  assert.equal(wrong.q1.lastEarned, 0);
  assert.equal(wrong.q1.lastMaxScore, 12);

  const fullRec = SM.createRecord(SOLVE, { earned: 12, maxScore: 12, selfEvaluated: true }, 'practice', 102);
  wrong = SM.updateWrongMap(wrong, SOLVE, fullRec);
  assert.equal(wrong.q1, undefined);
  mastery = SM.updateMasteryMap(mastery, SOLVE, fullRec);
  assert.deepEqual(mastery.k7, { right: 1, total: 2 });
});

test('汇总：总得分/总分、完全正确题数、部分得分题数正确', () => {
  const sum = SM.summarizeResults([
    { earned: 12, maxScore: 12, correct: true },
    { earned: 7, maxScore: 10, correct: false },
    { earned: 0, maxScore: 4, correct: false }
  ]);
  assert.equal(sum.score, 19);
  assert.equal(sum.maxScore, 26);
  assert.equal(sum.fullCount, 1);
  assert.equal(sum.partialCount, 1);
  assert.equal(sum.zeroCount, 1);
  assert.equal(sum.total, 3);
  assert.ok(sum.rate <= 100 && sum.rate >= 0);
  assert.equal(sum.scoreRate, sum.rate);

  const perfect = SM.summarizeResults([{ earned: 12, maxScore: 12, correct: true }]);
  assert.equal(perfect.rate, 100);
  assert.equal(perfect.fullCount, 1);
  assert.equal(perfect.partialCount, 0);
});

test('旧 Attempt 历史详情可推导部分得分；新 Attempt results 优先', () => {
  const oldPartialAttempt = { answers: { q1: '过程' }, selfEval: { q1: 7 }, wrongQuestionIds: ['q1'] };
  const res = SM.resolveAttemptResult(oldPartialAttempt, SOLVE);
  assert.equal(res.earned, 7);
  assert.equal(res.maxScore, 7); // 试卷 examScore
  assert.equal(res.correct, true); // 7/7 在旧考试里是满分
  assert.equal(res.selfEvaluated, true);

  const oldSolveExam10 = { answers: {}, selfEval: { q1: 7 }, wrongQuestionIds: ['q1'] };
  const res10 = SM.resolveAttemptResult(oldSolveExam10, Object.assign({}, SOLVE, { examScore: 10 }));
  assert.equal(res10.earned, 7);
  assert.equal(res10.maxScore, 10);
  assert.equal(res10.correct, false);
  assert.match(SM.resultStatusText(Object.assign({}, SOLVE, { examScore: 10 }), res10), /部分得分 7\/10/);

  const oldZero = SM.resolveAttemptResult({ answers: {}, selfEval: { q1: 0 }, wrongQuestionIds: ['q1'] }, Object.assign({}, SOLVE, { examScore: 10 }));
  assert.equal(oldZero.correct, false);
  assert.match(SM.resultStatusText(Object.assign({}, SOLVE, { examScore: 10 }), oldZero), /0\/10.*未得分/);

  const oldBoolRight = SM.resolveAttemptResult({ answers: {}, selfEval: { q1: true } }, Object.assign({}, SOLVE, { examScore: 10 }));
  assert.equal(oldBoolRight.correct, true);
  assert.equal(oldBoolRight.earned, 10);

  const newAttempt = {
    answers: { q1: '过程' }, selfEval: { q1: 7 },
    results: { q1: { earned: 7, maxScore: 10, correct: false, selfEvaluated: true } },
    wrongQuestionIds: ['q1']
  };
  const newRes = SM.resolveAttemptResult(newAttempt, Object.assign({}, SOLVE, { examScore: 10 }));
  assert.equal(newRes.correct, false);
  assert.equal(newRes.earned, 7);
  assert.equal(newRes.maxScore, 10);
});

test('填空题 acceptedAnswers：标准答案、多个可接受写法、规范化写法与命中项', () => {
  const F = { ...FILL, id: 'qf', answer: '1/2', acceptedAnswers: ['0.5', '二分之一'] };
  const std = SM.buildResult(F, '1/2', null, { mode: 'practice' });
  assert.equal(std.correct, true);
  assert.equal(std.earned, 4);
  assert.equal(std.matchedAnswer, '1/2');

  const alt = SM.buildResult(F, '0.5', null, { mode: 'practice' });
  assert.equal(alt.correct, true);
  assert.equal(alt.matchedAnswer, '0.5');

  const altText = SM.buildResult(F, ' 二分之一 ', null, { mode: 'practice' });
  assert.equal(altText.correct, true);
  assert.equal(altText.matchedAnswer, '二分之一');

  const latex = SM.buildResult(F, '\\frac{1}{2}', null, { mode: 'practice' });
  assert.equal(latex.correct, true);
  assert.equal(latex.matchedAnswer, '1/2');

  const wrong = SM.buildResult(F, '0.6', null, { mode: 'practice' });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.earned, 0);
  assert.equal(wrong.matchedAnswer, null);

  // 考试使用同一可接受答案集合，但满分取 examScore
  const examF = { ...F, examScore: 3 };
  const examAlt = SM.buildResult(examF, '0.5', null, { mode: 'exam', preferExamScore: true });
  assert.equal(examAlt.correct, true);
  assert.equal(examAlt.earned, 3);
  assert.equal(examAlt.maxScore, 3);
  assert.equal(examAlt.matchedAnswer, '0.5');
  const examWrong = SM.buildResult(examF, '0.6', null, { mode: 'exam', preferExamScore: true });
  assert.equal(examWrong.correct, false);
  assert.equal(examWrong.earned, 0);
  assert.equal(examWrong.maxScore, 3);

  // 选择题/解答题不受 acceptedAnswers 影响
  const choice = { ...CHOICE, acceptedAnswers: ['B'] };
  assert.equal(SM.buildResult(choice, 'B', null, { mode: 'practice' }).correct, false);
  const solve = { ...SOLVE, acceptedAnswers: ['7'] };
  const solveRes = SM.buildResult(solve, '过程', 7, { mode: 'practice' });
  assert.equal(solveRes.correct, false);
  assert.equal(solveRes.earned, 7);
});

test('保守判分：区间/集合/多变量/不等式/方程/单位/定义域/向量矩阵不做数值采样误判', () => {
  const AC = globalThis.AnswerCheck;
  assert.equal(AC.exprEquivalent('x+1', '1+x'), true);
  assert.equal(AC.exprEquivalent('x(x+1)', 'x^2+x'), true);
  assert.equal(AC.exprEquivalent('sin(x)^2+cos(x)^2', '1'), true);
  assert.equal(AC.exprEquivalent('sqrt(x^2)', 'x'), false);
  assert.equal(AC.exprEquivalent('x>1', '1<x'), false);
  assert.equal(AC.exprEquivalent('x+y', 'y+x'), false);
  assert.equal(AC.exprEquivalent('(1,2)', '(2,1)'), false);
  assert.equal(AC.exprEquivalent('[1,2]', '(1,2)'), false);
  assert.equal(AC.exprEquivalent('{1,2}', '{2,1}'), false);
  assert.equal(AC.exprEquivalent('x=1', 'x-1=0'), false);
  assert.equal(AC.exprEquivalent('2cm', '2'), false);
  assert.equal(AC.exprEquivalent('x>=0', '0<=x'), false);
  assert.equal(AC.exprEquivalent('1,2', '2,1'), false);
  assert.equal(AC.exprEquivalent('x+', 'x'), false);
  assert.equal(AC.exprEquivalent('ln(x^2)', '2ln(x)'), false);
  assert.equal(AC.checkAccepted('x>1', '1<x').correct, false);
  assert.equal(AC.checkAccepted('(1,2)', '(1,2)').correct, true);
});

test('“这题判错了”更正：只修正本次记录，错题本与掌握度正确修复并保留历史错误', () => {
  const q = { ...FILL, id: 'qfill', chapter: 1, kp: 'k1', fullScore: 4 };
  const rec1 = { rid: 'r1', qid: 'qfill', earned: 0, maxScore: 4, correct: false, selfEvaluated: false, ts: 1 };
  const rec2 = { rid: 'r2', qid: 'qfill', earned: 0, maxScore: 4, correct: false, selfEvaluated: false, ts: 2 };
  let wrong = SM.updateWrongMap({}, q, rec1);
  wrong = SM.updateWrongMap(wrong, q, rec2);
  let mastery = SM.updateMasteryMap({}, q, rec1);
  mastery = SM.updateMasteryMap(mastery, q, rec2);
  assert.equal(wrong.qfill.count, 2);
  assert.deepEqual(mastery.k1, { right: 0, total: 2 });

  const patch = SM.buildCorrectionPatch({ maxScore: 4 }, 100);
  assert.deepEqual(patch, { earned: 4, maxScore: 4, correct: true, selfEvaluated: true, corrected: true, correctedAt: 100 });
  const corrected2 = Object.assign({}, rec2, patch);
  wrong = SM.correctWrongMap(wrong, q, corrected2, { previousRecord: rec2, record: corrected2, records: [rec1, corrected2] });
  assert.equal(wrong.qfill.count, 1); // 只扣本次，历史错误仍保留
  assert.equal(wrong.qfill.lastEarned, 0);
  assert.equal(wrong.qfill.lastMaxScore, 4);
  mastery = SM.correctMasteryMap(mastery, q, corrected2, rec2);
  assert.deepEqual(mastery.k1, { right: 1, total: 2 });

  const corrected1 = Object.assign({}, rec1, SM.buildCorrectionPatch(rec1, 101));
  wrong = SM.correctWrongMap(wrong, q, corrected1, { previousRecord: rec1, record: corrected1, records: [corrected1, corrected2] });
  assert.equal(wrong.qfill, undefined);
  mastery = SM.correctMasteryMap(mastery, q, corrected1, rec1);
  assert.deepEqual(mastery.k1, { right: 2, total: 2 });

  const created = SM.createRecord(q, { earned: 0, maxScore: 4, selfEvaluated: false, recordId: 'rid-test' }, 'practice', 50);
  assert.equal(created.rid, 'rid-test');
  assert.equal(SM.isRecordFullCorrect(Object.assign({}, created, patch)), true);
});

test('单题作答门闸：双击/重复提交只写一次；失败不标记完成，重试成功后只写一次', async () => {
  const gate = SM.createAnswerGate();
  let writes = 0;
  let resolveWrite;
  const writer = () => { writes++; return new Promise(res => { resolveWrite = res; }); };
  const p1 = gate.record('q1', { earned: 7, maxScore: 12 }, writer);
  const p2 = gate.record('q1', { earned: 7, maxScore: 12 }, writer);
  assert.equal(gate.isBusy('q1'), true);
  const r2 = await p2;
  assert.equal(r2.status, 'skipped');
  resolveWrite(true);
  const r1 = await p1;
  assert.equal(r1.status, 'recorded');
  assert.equal(writes, 1);
  assert.equal(gate.isDone('q1'), true);
  const r3 = await gate.record('q1', { earned: 7, maxScore: 12 }, writer);
  assert.equal(r3.status, 'skipped');
  assert.equal(writes, 1);

  // 失败：保留待保存，不标记完成，不前进；再次 record 不会重复写
  const gate2 = SM.createAnswerGate();
  let failWrites = 0, retries = 0;
  const failRes = await gate2.record('q2', { earned: 5, maxScore: 10 }, async () => { failWrites++; return false; });
  assert.equal(failRes.status, 'failed');
  assert.equal(gate2.isBusy('q2'), false);
  assert.equal(gate2.isDone('q2'), false);
  assert.ok(gate2.getPending('q2'));
  const again = await gate2.record('q2', { earned: 5, maxScore: 10 }, async () => { failWrites++; return true; });
  assert.equal(again.status, 'failed');
  assert.equal(failWrites, 1);
  const retryFail = await gate2.retry('q2', async () => { retries++; return false; });
  assert.equal(retryFail.status, 'failed');
  assert.equal(gate2.isDone('q2'), false);
  const retryOk = await gate2.retry('q2', async () => { retries++; return true; });
  assert.equal(retryOk.status, 'recorded');
  assert.equal(retryOk.payload.earned, 5);
  assert.equal(gate2.isDone('q2'), true);
  assert.equal(retries, 2);
  assert.equal(failWrites, 1);
});
