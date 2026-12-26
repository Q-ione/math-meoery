/* ============================================================
 * 评分与作答记录模型
 * - 统一解答题 0~满分整数自评；满分来源按场景区分
 * - 扩展作答记录 earned / maxScore / selfEvaluated，并兼容旧记录
 * - 汇总总得分、完全正确题数、部分得分题数
 * 零依赖，可在浏览器与 Node 测试中共用。
 * ============================================================ */
(function (root) {
  'use strict';

  function positive(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function toScoreNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    if (typeof v === 'string' && /^[+-]?\d+$/.test(v.trim())) return Number(v.trim());
    return NaN;
  }
  function isPlain(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  /**
   * 满分取值：
   * - 考试 / 历史试卷作答：优先题目在试卷里的 examScore
   * - 普通刷题、章节、错题重练、AI/自建题：使用 fullScore
   * - 错题复习来自试卷快照：preferExamScore=true 时优先 examScore，否则 fullScore
   */
  function resolveMaxScore(q, opts) {
    const o = opts || {};
    const qq = isPlain(q) ? q : {};
    const examScore = positive(qq.examScore);
    const fullScore = positive(qq.fullScore);
    const preferExam = o.mode === 'exam' || o.preferExamScore === true;
    if (preferExam && examScore !== null) return examScore;
    if (fullScore !== null) return fullScore;
    if (examScore !== null) return examScore;
    return 1;
  }

  function isValidSelfScore(value, maxScore) {
    const m = positive(maxScore);
    if (m === null) return false;
    const n = toScoreNumber(value);
    return Number.isFinite(n) && Number.isInteger(n) && n >= 0 && n <= m;
  }

  // 兼容旧版布尔自评（true=满分/false=0分）与新版整数分值
  function normalizeSelfEval(value, maxScore) {
    const m = positive(maxScore);
    if (m === null) return { valid: false, score: null, legacy: false };
    if (value === true) return { valid: true, score: m, legacy: true };
    if (value === false) return { valid: true, score: 0, legacy: true };
    if (isValidSelfScore(value, m)) return { valid: true, score: toScoreNumber(value), legacy: false };
    return { valid: false, score: null, legacy: false };
  }

  function isFullCorrect(earned, maxScore) {
    const m = positive(maxScore);
    if (m === null) return false;
    const n = Number(earned);
    return Number.isFinite(n) && n === m;
  }

  // 填空判分详情：标准答案 + acceptedAnswers，返回命中项；选择/解答题不受 acceptedAnswers 影响
  function checkFillDetail(q, ans, opts) {
    const o = opts || {};
    const accepted = Array.isArray(q && q.acceptedAnswers) ? q.acceptedAnswers : [];
    if (typeof o.checkFill === 'function') {
      try {
        const r = o.checkFill(ans, q.answer, accepted);
        if (r && typeof r === 'object') return { correct: !!r.correct, matchedAnswer: r.matchedAnswer || null };
        return { correct: !!r, matchedAnswer: null };
      } catch (e) { /* 回退 */ }
    }
    if (root && root.AnswerCheck) {
      if (typeof root.AnswerCheck.checkAccepted === 'function') {
        try {
          const r = root.AnswerCheck.checkAccepted(ans, q.answer, accepted);
          return { correct: !!r.correct, matchedAnswer: r.matchedAnswer || null };
        } catch (e) { /* 回退 */ }
      }
      if (typeof root.AnswerCheck.check === 'function') {
        try {
          const r = root.AnswerCheck.check(ans, q.answer, accepted);
          return { correct: !!r.correct, matchedAnswer: r.matchedAnswer || null };
        } catch (e) { /* 回退 */ }
      }
    }
    const norm = s => String(s === undefined || s === null ? '' : s).replace(/\s+/g, '').toLowerCase();
    const u = norm(ans);
    if (!u) return { correct: false, matchedAnswer: null };
    const candidates = [q && q.answer].concat(accepted);
    for (const c of candidates) {
      if (c !== undefined && c !== null && norm(c) === u) return { correct: true, matchedAnswer: String(c) };
    }
    return { correct: false, matchedAnswer: null };
  }

  function checkObjective(q, ans, opts) {
    const o = opts || {};
    if (q && q.type === 'fill') return checkFillDetail(q, ans, o).correct;
    return String(ans === undefined || ans === null ? '' : ans).trim() ===
      String(q && q.answer !== undefined && q.answer !== null ? q.answer : '').trim();
  }

  /**
   * 计算单题结果：{ correct, earned, maxScore, selfEvaluated, selfScore }
   * 填空题额外返回 matchedAnswer（命中的标准答案或可接受写法）；
   * 只有 earned === maxScore（且 maxScore>0）才算 correct。
   */
  function buildResult(q, ans, selfEval, opts) {
    const o = opts || {};
    const maxScore = resolveMaxScore(q, { mode: o.mode, preferExamScore: o.preferExamScore });
    const subjective = !!(q && q.type === 'solve' && q.autoJudge !== true);
    if (!subjective) {
      if (q && q.type === 'fill') {
        const fr = checkFillDetail(q, ans, o);
        return {
          correct: !!fr.correct,
          earned: fr.correct ? maxScore : 0,
          maxScore,
          selfEvaluated: false,
          selfScore: null,
          matchedAnswer: fr.matchedAnswer || null
        };
      }
      const right = checkObjective(q, ans, o);
      return {
        correct: !!right,
        earned: right ? maxScore : 0,
        maxScore,
        selfEvaluated: false,
        selfScore: null
      };
    }
    const norm = normalizeSelfEval(selfEval, maxScore);
    const earned = norm.valid ? norm.score : 0;
    return {
      correct: norm.valid && isFullCorrect(earned, maxScore),
      earned,
      maxScore,
      selfEvaluated: norm.valid,
      selfScore: norm.valid ? earned : null
    };
  }

  /**
   * 读取/统计时规范化记录，兼容旧 records（无 earned/maxScore/selfEvaluated）：
   * - 旧记录 correct=true 按满分处理，correct=false 按 0 分处理
   * - 新记录按 earned 与 maxScore 判断是否完全正确
   */
  function normalizeRecord(rec, question, opts) {
    const r = isPlain(rec) ? rec : {};
    const o = opts || {};
    const explicitMax = positive(r.maxScore);
    let maxScore = explicitMax;
    if (maxScore === null) {
      if (isPlain(question)) {
        maxScore = resolveMaxScore(question, {
          mode: r.mode,
          preferExamScore: o.preferExamScore !== undefined ? o.preferExamScore : (r.mode === 'exam' || r.mode === 'wrongbook')
        });
      } else {
        maxScore = 1;
      }
    }
    const hasEarned = r.earned !== undefined && r.earned !== null && r.earned !== '' && Number.isFinite(Number(r.earned));
    const rawEarned = hasEarned ? Number(r.earned) : (r.correct === true ? maxScore : 0);
    const earned = Math.max(0, Math.min(maxScore, rawEarned));
    const hasScoreFields = hasEarned || explicitMax !== null;
    const correct = hasScoreFields
      ? (rawEarned === maxScore && maxScore > 0)
      : (r.correct === true);
    const selfEvaluated = r.selfEvaluated === true;
    return Object.assign({}, r, { earned, maxScore, correct, selfEvaluated });
  }

  function isRecordFullCorrect(rec) {
    if (!isPlain(rec)) return false;
    if (rec.earned !== undefined || rec.maxScore !== undefined) {
      return normalizeRecord(rec).correct;
    }
    return rec.correct === true;
  }

  function summarizeResults(items) {
    const list = Array.isArray(items) ? items.filter(Boolean) : [];
    let score = 0, totalMax = 0, fullCount = 0, partialCount = 0, zeroCount = 0;
    list.forEach(it => {
      const max = positive(it.maxScore) || positive(it.fullScore) || 0;
      let earned = Number(it.earned);
      if (!Number.isFinite(earned)) earned = it.correct === true ? max : 0;
      earned = Math.max(0, Math.min(max, earned));
      const full = max > 0 && earned === max;
      score += earned;
      totalMax += max;
      if (full) fullCount++;
      else if (earned > 0) partialCount++;
      else zeroCount++;
    });
    const total = list.length;
    const rate = totalMax > 0 ? Math.min(100, Math.max(0, Math.round(score / totalMax * 100))) : 0;
    return {
      score, totalScore: score, maxScore: totalMax, totalMax, full: totalMax,
      fullCount, partialCount, zeroCount, total, rate, scoreRate: rate
    };
  }

  function newRecordId(ts) {
    const t = ts !== undefined ? ts : Date.now();
    const rand = Math.random().toString(36).slice(2, 10);
    return 'r_' + t + '_' + rand;
  }

  function createRecord(q, result, mode, ts) {
    const r = isPlain(result) ? result : {};
    const maxScore = positive(r.maxScore) || resolveMaxScore(q, { mode });
    let earned = Number(r.earned);
    if (!Number.isFinite(earned)) earned = r.correct === true ? maxScore : 0;
    earned = Math.max(0, Math.min(maxScore, earned));
    const correct = isFullCorrect(earned, maxScore);
    const stamp = ts !== undefined ? ts : Date.now();
    const rec = {
      rid: (typeof r.recordId === 'string' && r.recordId) ? r.recordId : newRecordId(stamp),
      qid: q.id,
      correct,
      earned,
      maxScore,
      selfEvaluated: r.selfEvaluated === true,
      ts: stamp,
      mode: mode || 'practice'
    };
    if (r.corrected === true) rec.corrected = true;
    return rec;
  }

  // 生成“这题判错了”更正补丁：只更正当前作答记录为满分，不改标准答案
  function buildCorrectionPatch(rec, ts) {
    const r = isPlain(rec) ? rec : {};
    const maxScore = positive(r.maxScore) || 1;
    return {
      earned: maxScore,
      maxScore,
      correct: true,
      selfEvaluated: true,
      corrected: true,
      correctedAt: ts !== undefined ? ts : Date.now()
    };
  }

  // 更正当前错误记录后的错题本修复：只扣减本次错误贡献；仍有历史错误时保留并尽量恢复最近一次错误得分
  function correctWrongMap(latest, q, correctedRec, ctx) {
    const w = isPlain(latest) ? Object.assign({}, latest) : {};
    const cur = isPlain(w[q.id]) ? w[q.id] : null;
    if (!cur) return w;
    const count = Math.max(0, (Number(cur.count) || 0) - 1);
    if (count <= 0) {
      delete w[q.id];
      return w;
    }
    const next = Object.assign({}, cur, { count, lastCorrect: false });
    const records = ctx && Array.isArray(ctx.records) ? ctx.records : null;
    if (records) {
      let latestWrong = null;
      records.forEach(r => {
        if (!r || String(r.qid) !== String(q.id)) return;
        const nr = normalizeRecord(r, q, { preferExamScore: false });
        if (nr.correct) return;
        if (!latestWrong || (Number(r.ts) || 0) >= (Number(latestWrong.ts) || 0)) latestWrong = nr;
      });
      if (latestWrong) {
        next.lastTs = latestWrong.ts;
        next.lastEarned = latestWrong.earned;
        next.lastMaxScore = latestWrong.maxScore;
        next.lastSelfEvaluated = latestWrong.selfEvaluated === true;
      }
    }
    w[q.id] = next;
    return w;
  }

  // 更正当前错误记录后的掌握度修复：该次由“计入 total 但不计 right”改为“计入 right”，total 不变
  function correctMasteryMap(latest, q, correctedRec, previousRecord) {
    const m = isPlain(latest) ? Object.assign({}, latest) : {};
    const cur = isPlain(m[q.kp]) ? m[q.kp] : { right: 0, total: 0 };
    const total = Number(cur.total) || 0;
    const right = Number(cur.right) || 0;
    if (previousRecord && normalizeRecord(previousRecord, q, { preferExamScore: false }).correct) return m;
    const nextTotal = total > 0 ? total : right + 1;
    m[q.kp] = {
      right: Math.min(nextTotal, right + 1),
      total: nextTotal
    };
    return m;
  }

  // 错题本更新：部分得分/0 分保留在错题本并记录上次得分；只有满分才移出
  function updateWrongMap(latest, q, rec) {
    const w = isPlain(latest) ? Object.assign({}, latest) : {};
    if (!rec.correct) {
      const cur = isPlain(w[q.id]) ? w[q.id] : { count: 0, lastTs: 0, chapter: q.chapter, kp: q.kp };
      w[q.id] = Object.assign({}, cur, {
        count: (Number(cur.count) || 0) + 1,
        lastTs: rec.ts,
        chapter: q.chapter,
        kp: q.kp,
        lastEarned: rec.earned,
        lastMaxScore: rec.maxScore,
        lastSelfEvaluated: rec.selfEvaluated === true,
        lastCorrect: false
      });
    } else if (w[q.id]) {
      delete w[q.id];
    }
    return w;
  }

  // 知识点掌握度：只有满分计为 right；部分得分计入 total 但不计 right
  function updateMasteryMap(latest, q, rec) {
    const m = isPlain(latest) ? Object.assign({}, latest) : {};
    const cur = isPlain(m[q.kp]) ? m[q.kp] : { right: 0, total: 0 };
    m[q.kp] = {
      right: (Number(cur.right) || 0) + (rec.correct ? 1 : 0),
      total: (Number(cur.total) || 0) + 1
    };
    return m;
  }

  // 读取历史 Attempt 单题结果；兼容旧 Attempt 无 results，仅有 selfEval/answers
  function resolveAttemptResult(attempt, q) {
    if (attempt && isPlain(attempt.results) && isPlain(attempt.results[q.id])) {
      return normalizeRecord(attempt.results[q.id], q, { preferExamScore: true });
    }
    const ans = attempt && isPlain(attempt.answers) ? attempt.answers[q.id] : undefined;
    const se = attempt && isPlain(attempt.selfEval) ? attempt.selfEval[q.id] : undefined;
    return buildResult(q, ans, se, { mode: 'exam', preferExamScore: true });
  }

  function resultStatusText(q, res) {
    const max = positive(res && res.maxScore) || 0;
    const earned = Number(res && res.earned) || 0;
    const correct = !!(res && res.correct);
    if (q && (q.autoJudge === true || ((q.type === 'choice' || q.type === 'fill') && q.autoJudge !== false))) {
      return correct ? `完全正确（${earned}/${max}）` : `错误（0/${max}）`;
    }
    if (correct) return `完全正确 · 自评 ${earned}/${max}`;
    if (earned > 0) return `部分得分 ${earned}/${max}（自评）`;
    return `0/${max} 分（未得分）`;
  }

  // 单题作答门闸：同步占位防止双击/重复提交；失败保留待保存，重试成功后才标记完成
  function createAnswerGate() {
    const busy = new Set();
    const done = new Map();
    const pending = new Map();
    return {
      isBusy(id) { return busy.has(String(id)); },
      isDone(id) { return done.has(String(id)); },
      getResult(id) { return done.get(String(id)); },
      getPending(id) { return pending.get(String(id)); },
      async record(id, payload, writer) {
        const key = String(id);
        if (busy.has(key) || done.has(key)) return { status: 'skipped' };
        if (pending.has(key)) return { status: 'failed', payload: pending.get(key) };
        busy.add(key);
        try {
          const ok = await writer();
          if (ok) {
            done.set(key, payload);
            pending.delete(key);
            return { status: 'recorded', payload };
          }
          pending.set(key, payload);
          return { status: 'failed', payload };
        } finally {
          busy.delete(key);
        }
      },
      async retry(id, retryer) {
        const key = String(id);
        if (busy.has(key) || !pending.has(key)) return { status: 'skipped' };
        busy.add(key);
        try {
          const ok = await retryer();
          if (ok) {
            const payload = pending.get(key);
            pending.delete(key);
            done.set(key, payload);
            return { status: 'recorded', payload };
          }
          return { status: 'failed', payload: pending.get(key) };
        } finally {
          busy.delete(key);
        }
      }
    };
  }

  const api = {
    resolveMaxScore,
    isValidSelfScore,
    normalizeSelfEval,
    isFullCorrect,
    buildResult,
    normalizeRecord,
    isRecordFullCorrect,
    summarizeResults,
    newRecordId,
    createRecord,
    buildCorrectionPatch,
    correctWrongMap,
    correctMasteryMap,
    updateWrongMap,
    updateMasteryMap,
    resolveAttemptResult,
    resultStatusText,
    createAnswerGate
  };
  if (root) root.ScoreModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
