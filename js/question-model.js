/* ============================================================
 * 题目数据模型：统一字段、来源推断、兼容补默认值与校验
 * 字段：id, chapter, kp, type(choice/fill/solve), difficulty, stem,
 *       options, answer, acceptedAnswers, analysis, fullScore, rubric,
 *       source(builtin/custom/ai)
 * 零依赖，可在浏览器与 Node 测试中共用。
 * ============================================================ */
(function (root) {
  'use strict';

  const TYPES = ['choice', 'fill', 'solve'];
  const SOURCES = ['builtin', 'custom', 'ai'];
  const DIFFICULTIES = [1, 2, 3];
  const CHOICE_LETTERS = 'ABCD';

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }
  function clone(v) {
    if (v === undefined) return undefined;
    try { return JSON.parse(JSON.stringify(v)); }
    catch (e) { return v; }
  }
  function toPositiveNumber(v, fallback) {
    if (v === undefined || v === null || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }
  function normalizeOptions(options) {
    if (!Array.isArray(options)) return [];
    return options.map(o => (o === undefined || o === null ? '' : String(o)).trim());
  }
  // 填空题其他可接受写法：字符串数组，去空行/首尾空格/重复项，保留首次出现顺序
  function normalizeAcceptedAnswers(list) {
    const arr = Array.isArray(list)
      ? list
      : (typeof list === 'string' ? list.split(/\r?\n/) : []);
    const seen = new Set();
    const out = [];
    arr.forEach(item => {
      if (item === undefined || item === null) return;
      const s = String(item).trim();
      if (!s || seen.has(s)) return;
      seen.add(s);
      out.push(s);
    });
    return out;
  }
  function inferSource(q, builtinIds) {
    if (isPlainObject(q) && SOURCES.includes(q.source)) return q.source;
    const id = q && q.id !== undefined && q.id !== null ? String(q.id) : '';
    if (builtinIds && builtinIds.has(id)) return 'builtin';
    if (/^ai/i.test(id)) return 'ai';
    if (/^[ui]/i.test(id)) return 'custom';
    if (/^q\d+$/i.test(id)) return 'builtin';
    if (q && q.no !== undefined && q.no !== null && String(q.no).trim() !== '') return 'builtin';
    return 'custom';
  }
  function getKps(opts) {
    if (opts && Array.isArray(opts.kps)) return opts.kps;
    return Array.isArray(root.KNOWLEDGE_POINTS) ? root.KNOWLEDGE_POINTS : [];
  }
  function defaultKpForChapter(chapter, kps) {
    const list = Array.isArray(kps) ? kps : getKps();
    const hit = list.find(k => Number(k.chapter) === Number(chapter)) || list[0];
    return hit ? hit.id : 'k1';
  }
  function buildBuiltinIdSet(opts) {
    if (opts && opts.builtinIds instanceof Set) return opts.builtinIds;
    const list = opts && Array.isArray(opts.builtinQuestions) ? opts.builtinQuestions : [];
    return new Set(list.filter(isPlainObject).map(q => String(q.id)));
  }

  function normalizeQuestion(q, opts) {
    if (!isPlainObject(q)) return null;
    const o = opts || {};
    const out = clone(q);
    const builtinIds = buildBuiltinIdSet(o);
    const kps = getKps(o);

    let ch = Number(out.chapter);
    if (!Number.isFinite(ch) || ch < 1 || ch > 6) ch = 1;
    out.chapter = Math.trunc(ch);

    let type = TYPES.includes(out.type) ? out.type : '';
    if (!type) {
      const optsArr = Array.isArray(out.options) ? normalizeOptions(out.options) : [];
      type = (optsArr.length >= 2 && /^[A-Da-d]$/.test(String(out.answer || '').trim())) ? 'choice' : 'fill';
    }
    out.type = type;

    let kp = typeof out.kp === 'string' ? out.kp.trim() : (out.kp === undefined || out.kp === null ? '' : String(out.kp).trim());
    if (!kp) kp = defaultKpForChapter(out.chapter, kps);
    out.kp = kp;

    const diff = Number(out.difficulty);
    out.difficulty = DIFFICULTIES.includes(diff) ? diff : 2;

    out.stem = typeof out.stem === 'string' ? out.stem.trim() : (out.stem === undefined || out.stem === null ? '' : String(out.stem).trim());

    if (out.type === 'choice') {
      out.options = normalizeOptions(out.options);
      out.answer = String(out.answer === undefined || out.answer === null ? '' : out.answer).trim().toUpperCase();
    } else {
      out.options = null;
      out.answer = String(out.answer === undefined || out.answer === null ? '' : out.answer).trim();
    }
    out.acceptedAnswers = normalizeAcceptedAnswers(out.acceptedAnswers);

    out.analysis = typeof out.analysis === 'string'
      ? out.analysis.trim()
      : (out.analysis === undefined || out.analysis === null ? '' : String(out.analysis).trim());
    if (!out.analysis) out.analysis = '暂无解析';

    out.source = inferSource(out, builtinIds);
    out.fullScore = toPositiveNumber(out.fullScore, out.type === 'solve' ? 10 : 4);
    out.rubric = typeof out.rubric === 'string'
      ? out.rubric.trim()
      : (out.rubric === undefined || out.rubric === null ? '' : String(out.rubric).trim());
    return out;
  }

  function normalizeQuestions(list, opts) {
    return (Array.isArray(list) ? list : [])
      .filter(isPlainObject)
      .map(q => normalizeQuestion(q, opts))
      .filter(Boolean);
  }

  function validateQuestion(q, opts) {
    const o = opts || {};
    if (!isPlainObject(q)) return { ok: false, error: '题目格式不正确' };
    const type = q.type;
    if (!TYPES.includes(type)) return { ok: false, error: '题型不正确' };
    const ch = Number(q.chapter);
    if (!Number.isInteger(ch) || ch < 1 || ch > 6) return { ok: false, error: '章节不正确' };
    const kp = String(q.kp === undefined || q.kp === null ? '' : q.kp).trim();
    if (!kp) return { ok: false, error: '知识点不能为空' };
    const kps = getKps(o);
    if (o.checkKpChapter && kps.length) {
      const hit = kps.find(k => k.id === kp);
      if (!hit) return { ok: false, error: '知识点不存在' };
      if (Number(hit.chapter) !== ch) return { ok: false, error: '知识点不属于所选章节' };
    }
    const diff = Number(q.difficulty);
    if (!DIFFICULTIES.includes(diff)) return { ok: false, error: '难度不正确' };
    const stem = String(q.stem === undefined || q.stem === null ? '' : q.stem).trim();
    if (!stem) return { ok: false, error: '题干不能为空' };
    const ans = String(q.answer === undefined || q.answer === null ? '' : q.answer).trim();
    if (!ans) return { ok: false, error: type === 'choice' ? '请选择正确答案' : '参考答案不能为空' };
    if (q.acceptedAnswers !== undefined && q.acceptedAnswers !== null && !Array.isArray(q.acceptedAnswers)) {
      return { ok: false, error: '其他可接受写法必须是字符串数组' };
    }

    if (type === 'choice') {
      const optsArr = Array.isArray(q.options) ? q.options.map(x => (x === undefined || x === null ? '' : String(x)).trim()) : [];
      if (optsArr.length < 2) return { ok: false, error: '选择题至少需要 2 个选项' };
      if (optsArr.length > 4) return { ok: false, error: '选择题最多支持 4 个选项' };
      if (optsArr.some(x => !x)) return { ok: false, error: '选择题选项不能为空' };
      const letter = ans.toUpperCase();
      if (!/^[A-D]$/.test(letter)) return { ok: false, error: '选择题答案必须是 A/B/C/D' };
      const idx = CHOICE_LETTERS.indexOf(letter);
      if (idx >= optsArr.length) return { ok: false, error: '选择题答案不是有效选项' };
    }

    if (type === 'solve') {
      if (q.fullScore === undefined || q.fullScore === null || q.fullScore === '') {
        if (o.requireFullScore) return { ok: false, error: '解答题满分必须是正数' };
      } else {
        const fs = Number(q.fullScore);
        if (!Number.isFinite(fs) || fs <= 0) return { ok: false, error: '解答题满分必须是正数' };
      }
    }

    if (o.requireAnalysis) {
      const a = String(q.analysis === undefined || q.analysis === null ? '' : q.analysis).trim();
      if (!a || a === '暂无解析') return { ok: false, error: '请填写详细解析（不能只填“暂无解析”）' };
    }
    return { ok: true };
  }

  function contentKey(q) {
    if (!isPlainObject(q)) return '';
    const norm = s => String(s === undefined || s === null ? '' : s).replace(/\s+/g, '').trim();
    const options = Array.isArray(q.options) ? q.options.map(norm) : [];
    return JSON.stringify([norm(q.stem), options, norm(q.answer)]);
  }

  function createId(existingIds, prefix) {
    const used = existingIds instanceof Set
      ? existingIds
      : new Set((Array.isArray(existingIds) ? existingIds : []).map(String));
    const p = prefix || 'u';
    let id;
    do {
      const rand = (root.crypto && typeof root.crypto.randomUUID === 'function')
        ? root.crypto.randomUUID().replace(/-/g, '').slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
      id = p + Date.now().toString(36) + '_' + rand;
    } while (used.has(id));
    return id;
  }

  const api = {
    TYPES,
    SOURCES,
    CHOICE_LETTERS,
    isPlainObject,
    clone,
    normalizeOptions,
    normalizeAcceptedAnswers,
    inferSource,
    defaultKpForChapter,
    normalizeQuestion,
    normalizeQuestions,
    validateQuestion,
    contentKey,
    createId
  };
  if (root) root.QuestionModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
