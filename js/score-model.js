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

  function checkObjective(q, ans, opts) {
    const o = opts || {};
    if (q && q.type === 'fill') {
      if (typeof o.checkFill === 'function') {
        try { return !!o.checkFill(ans, q.answer); } catch (e) { /* 回退 */ }
      }
      if (root && root.AnswerCheck && typeof root.AnswerCheck.check === 'function') {
        try { return !!root.AnswerCheck.check(ans, q.answer).correct; } catch (e) { /* 回退 */ }
      }
      const norm = s => String(s === undefined || s === null ? '' : s).replace(/\s+/g, '').toLowerCase();
      return !!ans && norm(ans) === norm(q.answer);
    }
    return String(ans === undefined || ans === null ? '' : ans).trim() ===
      String(q && q.answer !== undefined && q.answer !== null ? q.answer : '').trim();
  }

  /**
   * 计算单题结果：{ correct, earned, maxScore, selfEvaluated, selfScore }
   * 只有 earned === maxScore（且 maxScore>0）才算 correct。
   */
  function buildResult(q, ans, selfEval, opts) {
    const o = opts || {};
    const maxScore = resolveMaxScore(q, { mode: o.mode, preferExamScore: o.preferExamScore });
    const subjective = !!(q && q.type === 'solve' && q.autoJudge !== true);
    if (!subjective) {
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

  function createRecord(q, result, mode, ts) {
    const r = isPlain(result) ? result : {};
    const maxScore = positive(r.maxScore) || resolveMaxScore(q, { mode });
    let earned = Number(r.earned);
    if (!Number.isFinite(earned)) earned = r.correct === true ? maxScore : 0;
    earned = Math.max(0, Math.min(maxScore, earned));
    const correct = isFullCorrect(earned, maxScore);
    return {
      qid: q.id,
      correct,
      earned,
      maxScore,
      selfEvaluated: r.selfEvaluated === true,
      ts: ts !== undefined ? ts : Date.now(),
      mode: mode || 'practice'
    };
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
    createRecord,
    updateWrongMap,
    updateMasteryMap,
    resolveAttemptResult,
    resultStatusText,
    createAnswerGate
  };
  if (root) root.ScoreModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
