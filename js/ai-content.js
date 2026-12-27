/* ============================================================
 * AI 出题内容安全：内置模板与严格结果校验（零依赖，可单测）
 * - 所有 AI 题目统一标记 source:'ai'，与内置题库区分
 * - 标准 AI 卷必须 26 题 / 150 分 / 四个题型数量符合真题结构
 * ============================================================ */
(function (root) {
  'use strict';

  const AI_TEMPLATES = [
    { name: '导数定义极限', chapter: 2, kp: 'k7', make() {
        const a = [1, 2, 3, 4][Math.floor(Math.random() * 4)];
        const b = [1, 2, 3][Math.floor(Math.random() * 3)];
        const coeff = a + b;
        const opts = [coeff - 1, coeff, coeff + 1, coeff + 2].map(n => `${n}f′(x₀)`);
        const ansIdx = 1;
        return {
          type: 'choice',
          stem: `设 f(x) 在 x₀ 处可导，则极限 lim(h→0) [f(x₀+${a}h)−f(x₀−${b}h)]/h = （  ）`,
          options: opts,
          answer: 'ABCD'[ansIdx],
          analysis: `原式 = lim(h→0) [f(x₀+${a}h)−f(x₀)]/h + lim(h→0) [f(x₀)−f(x₀−${b}h)]/h = ${a}f′(x₀) + ${b}f′(x₀) = (${a}+${b})f′(x₀) = ${coeff}f′(x₀)，故选 B。`,
          chapter: 2, kp: 'k7', difficulty: 2
        };
      } },
    { name: '第一重要极限', chapter: 1, kp: 'k4', make() {
        const k = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
        return { type: 'fill', stem: `求极限 lim(x→0) sin(${k}x)/x = ______`, answer: String(k), analysis: `sin(${k}x)/x = ${k}·sin(${k}x)/(${k}x) → ${k}。`, chapter: 1, kp: 'k4', difficulty: 1 };
      } },
    { name: '第二重要极限', chapter: 1, kp: 'k4', make() {
        const k = [2, 3, 1 / 2][Math.floor(Math.random() * 3)];
        const ans = k === 2 ? 'e²' : k === 3 ? 'e³' : '√e';
        return { type: 'fill', stem: `求极限 lim(x→∞) (1 + ${k}/x)^x = ______`, answer: ans, analysis: `由第二重要极限，lim(1+${k}/x)^x = e^(${k}) = ${ans}。`, chapter: 1, kp: 'k4', difficulty: 2 };
      } },
    { name: '多项式求切线斜率', chapter: 2, kp: 'k8', make() {
        const a = [1, 2, 3][Math.floor(Math.random() * 3)], b = [1, 2, 3, 4][Math.floor(Math.random() * 4)];
        const slope = b;
        const opts = [b - 1, b, b + 1, b + 2].map(String);
        return { type: 'choice', stem: `函数 f(x)=(${a}/3)x³ + ${b}x 在 x=0 处的切线斜率为（  ）`, options: opts, answer: 'B', analysis: `f'(x)=${a}x² + ${b}，f'(0)=${b}，故选 B。`, chapter: 2, kp: 'k8', difficulty: 1 };
      } },
    { name: '原函数与积分', chapter: 3, kp: 'k11', make() {
        const c = [2, 3, 4][Math.floor(Math.random() * 3)];
        const opts = [`${c}F(${c}x)+C`, `F(${c}x)+C`, `(1/${c})F(${c}x)+C`, `F(x)+C`];
        return { type: 'choice', stem: `若 ∫f(x)dx = F(x)+C，则 ∫f(${c}x)dx = （  ）`, options: opts, answer: 'C', analysis: `凑微分：∫f(${c}x)dx = (1/${c})∫f(${c}x)d(${c}x) = (1/${c})F(${c}x)+C，故选 C。`, chapter: 3, kp: 'k11', difficulty: 2 };
      } },
    { name: '幂函数积分', chapter: 3, kp: 'k11', make() {
        const n = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
        return { type: 'fill', stem: `∫ x^${n} dx = ______`, answer: `x^${n + 1}/${n + 1} + C`, analysis: `幂函数积分公式：∫x^n dx = x^(n+1)/(n+1)+C，故为 x^${n + 1}/${n + 1}+C。`, chapter: 3, kp: 'k11', difficulty: 1 };
      } },
    { name: '可分离变量微分方程', chapter: 4, kp: 'k17', make() {
        const k = [1, 2, 3][Math.floor(Math.random() * 3)];
        return { type: 'fill', stem: `微分方程 y' = ${k}y 的通解是 ______`, answer: `y = Ce^(${k}x)`, analysis: `分离变量 dy/y=${k}dx，ln|y|=${k}x+C，得 y=Ce^(${k}x)。`, chapter: 4, kp: 'k17', difficulty: 1 };
      } },
    { name: '微分方程阶数', chapter: 4, kp: 'k16', make() {
        const n = [3, 4, 5][Math.floor(Math.random() * 3)];
        const pow = [2, 3][Math.floor(Math.random() * 2)];
        const opts = [n, n + 1, n + 2, n * pow].map(String);
        return { type: 'choice', stem: `微分方程 [y⁽${n}⁾]${pow === 2 ? '²' : '³'} + y' = 0 的阶数是（  ）`, options: opts, answer: 'A', analysis: `阶数是最高阶导数的阶数 ${n}，与幂次 ${pow} 无关，故选 A。`, chapter: 4, kp: 'k16', difficulty: 1 };
      } },
    { name: 'p级数敛散性', chapter: 5, kp: 'k20', make() {
        const p = [2, 3, 1 / 2, 1][Math.floor(Math.random() * 4)];
        const ps = p === 0.5 ? '1/2' : String(p);
        const conv = p > 1;
        const opts = ['发散', '收敛', '条件收敛', '无法判断'];
        return { type: 'choice', stem: `级数 Σ 1/n^(${ps}) 的敛散性为（  ）`, options: opts, answer: conv ? 'B' : 'A', analysis: `p 级数 Σ1/n^p 当 p>1 收敛，p≤1 发散。此处 p=${ps}${conv ? '>1，收敛' : '≤1，发散'}，故选 ${conv ? 'B' : 'A'}。`, chapter: 5, kp: 'k20', difficulty: 1 };
      } },
    { name: '向量数量积', chapter: 6, kp: 'k23', make() {
        const a = [Math.floor(Math.random() * 5) - 2, Math.floor(Math.random() * 5) - 2, Math.floor(Math.random() * 5) - 2];
        const b = [Math.floor(Math.random() * 5) - 2, Math.floor(Math.random() * 5) - 2, Math.floor(Math.random() * 5) - 2];
        const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const opts = [dot - 1, dot, dot + 1, dot + 2].map(String);
        return { type: 'choice', stem: `设 a=(${a.join(',')}), b=(${b.join(',')})，则 a·b = （  ）`, options: opts, answer: 'B', analysis: `a·b = ${a[0]}×${b[0]}+${a[1]}×${b[1]}+${a[2]}×${b[2]} = ${dot}，故选 B。`, chapter: 6, kp: 'k23', difficulty: 1 };
      } },
    { name: '平面垂直求参数', chapter: 6, kp: 'k24', make() {
        const bb = [1, 2, 4][Math.floor(Math.random() * 3)];
        const kk = 4 / bb;
        return { type: 'fill', stem: `若平面 x+ky−2z=9 与平面 2x+${bb}y+3z=3 垂直，则 k = ______`, answer: String(kk), analysis: `法向量 n₁=(1,k,−2), n₂=(2,${bb},3)，垂直则 n₁·n₂=2+${bb}k−6=0，解得 k=4/${bb}=${kk}。`, chapter: 6, kp: 'k24', difficulty: 2 };
      } }
  ];

  const EXAM_SECTION_RULES = [
    { key: 'choice', name: '单选题', type: 'choice', count: 5 },
    { key: 'fill', name: '填空题', type: 'fill', count: 10 },
    { key: 'calc', name: '计算题', type: 'solve', count: 8 },
    { key: 'comp', name: '综合题', type: 'solve', count: 3 }
  ];
  const EXAM_TOTAL_COUNT = 26;
  const EXAM_TOTAL_SCORE = 150;
  const LETTERS = 'ABCD';

  function cleanText(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function stripOptionPrefix(s) { return cleanText(s).replace(/^[A-Da-d][.．、:：]\s*/, '').trim(); }
  function hasRealAnalysis(v) {
    const t = cleanText(v);
    return !!t && t !== '暂无解析';
  }

  /* 单题严格校验并规范化；失败返回 { ok:false, error } */
  function normalizeAIQuestion(raw, opts) {
    const o = opts || {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: '题目不是有效对象' };
    const stem = cleanText(raw.stem);
    if (!stem) return { ok: false, error: '缺少题干' };

    let type = cleanText(raw.type);
    if (!['choice', 'fill', 'solve'].includes(type)) {
      if (o.strictType) return { ok: false, error: '题型必须是 choice/fill/solve' };
      type = o.defaultType && ['choice', 'fill', 'solve'].includes(o.defaultType) ? o.defaultType : 'choice';
    }

    const rawChapter = cleanText(raw.chapter);
    const chapter = rawChapter === '' ? NaN : Number(rawChapter);
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 6) {
      if (o.strictFields || o.exam) return { ok: false, error: '章节必须是 1~6 的整数' };
    }
    const finalChapter = (Number.isInteger(chapter) && chapter >= 1 && chapter <= 6) ? chapter : (Number(o.defaultChapter) || 1);

    const rawDiff = cleanText(raw.difficulty);
    const diff = rawDiff === '' ? NaN : Number(rawDiff);
    if (!Number.isInteger(diff) || diff < 1 || diff > 3) {
      if (o.strictFields || o.exam) return { ok: false, error: '难度必须是 1~3 的整数' };
    }
    const finalDiff = (Number.isInteger(diff) && diff >= 1 && diff <= 3) ? diff : 2;

    const answerRaw = cleanText(raw.answer);
    if (!answerRaw) return { ok: false, error: '缺少答案' };
    if (!hasRealAnalysis(raw.analysis)) return { ok: false, error: '缺少有效解析' };

    let options = null;
    let answer = answerRaw;
    if (type === 'choice') {
      if (!Array.isArray(raw.options)) return { ok: false, error: '选择题缺少选项数组' };
      options = raw.options.map(stripOptionPrefix);
      if (options.length !== 4) return { ok: false, error: `选择题必须有 4 个选项（当前 ${options.length} 个）` };
      if (options.some(x => !x)) return { ok: false, error: '选择题存在空选项' };
      if (new Set(options).size !== options.length) return { ok: false, error: '选择题选项重复' };
      answer = answerRaw.toUpperCase();
      if (!/^[A-D]$/.test(answer)) return { ok: false, error: '选择题答案必须是 A–D' };
    } else {
      options = null;
    }

    const fullScore = Number(o.fullScore) > 0 ? Number(o.fullScore) : (type === 'solve' ? 10 : 4);
    const question = {
      id: o.id || '',
      chapter: finalChapter,
      type,
      kp: cleanText(raw.kp) || cleanText(o.defaultKp) || '',
      difficulty: finalDiff,
      stem,
      options,
      answer,
      analysis: cleanText(raw.analysis),
      fullScore,
      rubric: cleanText(raw.rubric || ''),
      source: 'ai'
    };
    if (o.exam) {
      question.examSection = cleanText(o.section || raw.section);
      question.examScore = fullScore;
      question.autoJudge = type !== 'solve';
    }
    return { ok: true, question };
  }

  /* 标准 AI 卷严格校验：26 题 / 150 分 / 单选5 填空10 计算8 综合3 */
  function validateAIExamPaper(arr) {
    if (!Array.isArray(arr)) return { ok: false, errors: ['返回内容不是题目数组'], questions: [] };
    const errors = [];
    if (arr.length !== EXAM_TOTAL_COUNT) errors.push(`题目数量为 ${arr.length} 题，标准卷要求 ${EXAM_TOTAL_COUNT} 题`);
    const buckets = { choice: [], fill: [], calc: [], comp: [] };
    arr.forEach((raw, i) => {
      const label = `第 ${i + 1} 题`;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { errors.push(`${label}不是有效对象`); return; }
      const type = cleanText(raw.type);
      if (!['choice', 'fill', 'solve'].includes(type)) { errors.push(`${label}题型无效`); return; }
      const section = cleanText(raw.section);
      let key = '';
      if (type === 'choice') {
        if (section !== '单选题') { errors.push(`${label}选择题的 section 必须是“单选题”`); return; }
        key = 'choice';
      } else if (type === 'fill') {
        if (section !== '填空题') { errors.push(`${label}填空题的 section 必须是“填空题”`); return; }
        key = 'fill';
      } else {
        if (section === '计算题') key = 'calc';
        else if (section === '综合题') key = 'comp';
        else { errors.push(`${label}解答题的 section 必须是“计算题”或“综合题”`); return; }
      }
      const built = normalizeAIQuestion(raw, {
        exam: true,
        strictType: true,
        strictFields: true,
        section,
        id: 'aiex' + Date.now() + '_' + i,
        fullScore: key === 'calc' ? (buckets.calc.length < 4 ? 7 : 8) : key === 'comp' ? 10 : 4
      });
      if (!built.ok) { errors.push(`${label}：${built.error}`); return; }
      const q = built.question;
      if (!q.kp) {
        const chapterDefault = {
          1: 'k1', 2: 'k7', 3: 'k11', 4: 'k16', 5: 'k19', 6: 'k23'
        };
        q.kp = chapterDefault[q.chapter] || 'k1';
      }
      q.examScore = q.fullScore;
      buckets[key].push(q);
    });
    EXAM_SECTION_RULES.forEach(rule => {
      if (buckets[rule.key].length !== rule.count) {
        errors.push(`${rule.name}数量为 ${buckets[rule.key].length} 题，标准卷要求 ${rule.count} 题`);
      }
    });
    const questions = [].concat(buckets.choice, buckets.fill, buckets.calc, buckets.comp);
    const totalScore = questions.reduce((s, q) => s + (Number(q.examScore) || 0), 0);
    if (totalScore !== EXAM_TOTAL_SCORE) errors.push(`总分为 ${totalScore} 分，标准卷要求 ${EXAM_TOTAL_SCORE} 分`);
    if (errors.length) return { ok: false, errors, questions: [] };
    return { ok: true, errors: [], questions };
  }

  const api = {
    AI_TEMPLATES,
    EXAM_SECTION_RULES,
    EXAM_TOTAL_COUNT,
    EXAM_TOTAL_SCORE,
    LETTERS,
    stripOptionPrefix,
    normalizeAIQuestion,
    validateAIExamPaper
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AIQuestions = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
