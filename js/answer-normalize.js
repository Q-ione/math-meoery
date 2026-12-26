/* ============================================================
 * 数学答案标准化与等价判断（零依赖）
 * - normalize(str)：把纯文本 / Unicode / LaTeX 写法归一化为同一规范串
 *   兼容：空白、π 与 pi 与 \pi、y= 前缀、a/b 与 \frac{a}{b}、
 *         上标 ² 与 ^{2}、√ 与 \sqrt、常见函数与符号等
 * - check(user, expected)：先比较规范串；不同再尝试简单表达式数值等价
 *   返回 { correct, formatDiff }，formatDiff 表示「写法不同但判定等价」
 * - 原有严格字符串相等判断保持不变，本模块只做兼容扩展
 * ============================================================ */
(function (root) {
  'use strict';

  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+', 'ⁿ': 'n' };
  const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
  const GREEK = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'lambda', 'mu', 'nu', 'xi', 'rho', 'sigma', 'tau', 'phi', 'varphi', 'chi', 'psi', 'omega', 'Gamma', 'Delta', 'Theta', 'Lambda', 'Pi', 'Sigma', 'Phi', 'Psi', 'Omega'];
  const SYM_MAP = [
    [/\\left|\\right|\\displaystyle|\\limits|\\nolimits/g, ''],
    [/\\[,;:!]/g, ''],
    [/\\quad|\\qquad/g, ''],
    [/\\dfrac|\\tfrac|\\cfrac/g, '\\frac'],
    [/\\cdot|\\times/g, '*'],
    [/\\div/g, '/'],
    [/\\leq?|≤/g, '<='],
    [/\\geq?|≥/g, '>='],
    [/\\neq?|\\ne(?![a-z])|≠/g, '!='],
    [/\\approx|≈/g, '~'],
    [/\\infty|∞/g, '∞'],
    [/\\to(?![a-z])|\\rightarrow|→/g, '→'],
    [/\\pm/g, '±'],
    [/\\pi(?![a-z])|π/g, 'pi'],
    [/\\exp(?![a-z])/g, 'exp'],
    [/\\arcsin(?![a-z])/g, 'arcsin'],
    [/\\arccos(?![a-z])/g, 'arccos'],
    [/\\arctan(?![a-z])/g, 'arctan'],
    [/\\sin(?![a-z])/g, 'sin'],
    [/\\cos(?![a-z])/g, 'cos'],
    [/\\tan(?![a-z])/g, 'tan'],
    [/\\cot(?![a-z])/g, 'cot'],
    [/\\ln(?![a-z])/g, 'ln'],
    [/\\lg(?![a-z])/g, 'lg'],
    [/\\log(?![a-z])/g, 'log'],
    [/\\text\s*\{([^{}]*)\}|\\mathrm\s*\{([^{}]*)\}|\\operatorname\s*\{([^{}]*)\}/g, (m, a, b, c) => a || b || c || '']
  ];

  function normalize(raw) {
    let s = raw == null ? '' : String(raw);
    // 去掉代码块、数学定界符
    s = s.replace(/```[a-zA-Z]*\n?|```/g, '').trim();
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, '');
    // LaTeX 符号命令统一（保留一个非命令字符，避免误伤后续字母）
    for (const [re, rep] of SYM_MAP) s = s.replace(re, rep);
    // 其他希腊字母命令 → 统一保留字母名（如 \alpha → alpha）
    for (const g of GREEK) {
      s = s.replace(new RegExp('\\\\' + g + '(?![a-z])', 'g'), g === 'pi' ? 'pi' : g.toLowerCase());
    }
    // 分式：由内向外反复替换 \frac{a}{b} → (a)/(b)
    for (let i = 0; i < 30; i++) {
      const next = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)');
      if (next === s) break;
      s = next;
    }
    // 根号：\sqrt[n]{a} / \sqrt{a}
    s = s.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, '($2)^(1/($1))');
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)');
    // Unicode 根号 √(...) / √原子 → sqrt(...)
    for (let i = 0; i < 10; i++) {
      const next = s.replace(/√\s*\(([^()]*)\)/g, 'sqrt($1)').replace(/√\s*([0-9A-Za-z]+)/g, 'sqrt($1)');
      if (next === s) break;
      s = next;
    }
    // 上标/下标：Unicode 以及 ^{...} / _{...}
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ]+/g, m => '^' + m.split('').map(c => SUP[c] || c).join(''));
    s = s.replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, m => '_' + m.split('').map(c => SUB[c] || c).join(''));
    s = s.replace(/\^\s*\{([^{}]*)\}/g, (m, g) => '^' + (g.length === 1 ? g : '(' + g + ')'));
    s = s.replace(/_\s*\{([^{}]*)\}/g, '$1');
    // 上标内容加括号：x^2x? 保持 token 形式即可（单字符不加括号）
    s = s.replace(/\^\s*(-?\d+)/g, (m, g) => '^' + (g.length === 1 || g[0] === '-' && g.length === 2 ? g : '(' + g + ')'));
    // 统一符号
    s = s.replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[，]/g, ',').replace(/[。．]/g, '.');
    // 去空白 + 小写
    s = s.replace(/\s+/g, '').toLowerCase();
    // 兼容 y= 前缀（两边都去掉，确保 y= 与不带 y= 等价）
    s = s.replace(/^y=/, '').replace(/^f\(x\)=/, '');
    // 去掉残留花括号
    s = s.replace(/\{|\}/g, '');
    // 去掉单原子外的冗余括号，如 (4) → 4、(pi) → pi，使 \frac 与普通写法一致
    for (let i = 0; i < 12; i++) {
      const next = s.replace(/\(([0-9a-zα-ω∞]+)\)/g, '$1');
      if (next === s) break;
      s = next;
    }
    return s;
  }

  /* ---------- 简单单变量表达式数值等价判断（仅作有限辅助，保守判分） ---------- */
  const FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: x => 1 / Math.tan(x),
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    ln: Math.log, lg: Math.log10, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp
  };
  // 区间、集合、不等式、方程、多变量、单位、定义域限制、向量/矩阵等不参与数值采样
  const NON_SIMPLE_CHARS = /[=<>!,;\[\]{}|~±°′″∞→←⇒⇔∈∉⊂⊆∪∩≤≥≠≈:%\\]/;
  // 独立采样点：避开常见奇点，并要求足够多的有效采样点一致
  const SAMPLES = [0.37, 1.23, 2.11, 0.83, -0.61, 3.17, -1.37, 0.19, 2.71, -2.09, 0.53, 1.77, -0.29, 4.13];
  const MIN_VALID_SAMPLES = 6;

  function isSimpleSingleVarExpression(expr) {
    if (typeof expr !== 'string' || !expr || expr.length > 120) return false;
    if (NON_SIMPLE_CHARS.test(expr)) return false;
    let toks;
    try { toks = tokenize(expr); } catch (e) { return false; }
    if (!toks.length) return false;
    for (const t of toks) {
      if (!/^[a-z]+$/.test(t)) continue;
      if (t === 'x' || t === 'pi' || t === 'e' || Object.prototype.hasOwnProperty.call(FUNCS, t)) continue;
      return false; // 多变量、未知变量/单位/函数等一律不做数值采样
    }
    return true;
  }

  function tokenize(expr) {
    const toks = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) { i++; continue; }
      const m = expr.slice(i).match(/^(\d+\.?\d*|\.\d+|[a-z]+|<=|>=|!=|[+\-*/^()])/);
      if (!m) throw new Error('bad token');
      toks.push(m[1]); i += m[1].length;
    }
    return toks;
  }

  function evalAt(expr, xVal) {
    const toks = tokenize(expr);
    let pos = 0;
    const peek = () => toks[pos];
    const isNum = t => t !== undefined && /^(\d+\.?\d*|\.\d+)$/.test(t);
    const isIdent = t => t !== undefined && /^[a-z]+$/.test(t);
    function parseAdd() {
      let v = parseMul();
      while (peek() === '+' || peek() === '-') {
        const op = toks[pos++]; const r = parseMul();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    function parseMul() {
      let v = parseUnary();
      for (;;) {
        const t = peek();
        if (t === '*' || t === '/') {
          pos++; const r = parseUnary();
          if (t === '*') v = v * r; else { if (r === 0) throw new Error('div0'); v = v / r; }
        } else if (isNum(t) || isIdent(t) || t === '(') {
          // 隐式乘法：2x、x(x+1)、2sin(x)
          const r = parseUnary(); v = v * r;
        } else break;
      }
      return v;
    }
    function parseUnary() {
      if (peek() === '-') { pos++; return -parseUnary(); }
      if (peek() === '+') { pos++; return parseUnary(); }
      return parsePower();
    }
    function parsePower() {
      const base = parsePrimary();
      if (peek() === '^') { pos++; const exp = parseUnary(); return Math.pow(base, exp); }
      return base;
    }
    function parsePrimary() {
      const t = peek();
      if (t === undefined) throw new Error('unexpected end');
      if (isNum(t)) { pos++; return parseFloat(t); }
      if (t === '(') {
        pos++; const v = parseAdd();
        if (peek() !== ')') throw new Error('missing )');
        pos++; return v;
      }
      if (isIdent(t)) {
        pos++;
        if (t === 'x') return xVal;
        if (t === 'pi') return Math.PI;
        if (t === 'e') return Math.E;
        if (FUNCS[t]) {
          if (peek() === '(') {
            pos++; const v = parseAdd();
            if (peek() !== ')') throw new Error('missing )');
            pos++; return FUNCS[t](v);
          }
          // sin x 无括号写法
          return FUNCS[t](parseUnary());
        }
        throw new Error('unknown ident');
      }
      throw new Error('bad expr');
    }
    const v = parseAdd();
    if (pos !== toks.length) throw new Error('trailing');
    if (typeof v !== 'number' || Number.isNaN(v)) throw new Error('nan');
    return v;
  }

  function exprEquivalent(a, b) {
    if (!isSimpleSingleVarExpression(a) || !isSimpleSingleVarExpression(b)) return false;
    let valid = 0;
    for (const xv of SAMPLES) {
      let va, vb, aOk = true, bOk = true;
      try {
        va = evalAt(a, xv);
        if (!Number.isFinite(va)) aOk = false;
      } catch (e) { aOk = false; }
      try {
        vb = evalAt(b, xv);
        if (!Number.isFinite(vb)) bOk = false;
      } catch (e) { bOk = false; }
      if (!aOk && !bOk) continue;
      if (aOk !== bOk) return false; // 定义域不一致时宁可判错
      const tol = 1e-6 * Math.max(1, Math.abs(va), Math.abs(vb));
      if (Math.abs(va - vb) > tol) return false;
      valid++;
    }
    return valid >= MIN_VALID_SAMPLES;
  }

  function buildAcceptedCandidates(answer, acceptedAnswers) {
    const list = [];
    const seen = new Set();
    const add = v => {
      if (v === undefined || v === null) return;
      const s = String(v).trim();
      if (!s || seen.has(s)) return;
      seen.add(s);
      list.push(s);
    };
    add(answer);
    if (Array.isArray(acceptedAnswers)) acceptedAnswers.forEach(add);
    return list;
  }

  /* 多答案判分入口：标准答案 + acceptedAnswers，返回命中项供界面/记录使用 */
  function checkAccepted(user, expected, acceptedAnswers) {
    const empty = { correct: false, formatDiff: false, matchedAnswer: null, matchedIndex: -1 };
    if (user == null) return empty;
    const uRaw = String(user).trim();
    if (!uRaw) return empty;
    const candidates = buildAcceptedCandidates(expected, acceptedAnswers);
    if (!candidates.length) return empty;
    // 1) 先做精确匹配（含规范化后的精确匹配），逐个检查标准答案与可接受写法
    for (let i = 0; i < candidates.length; i++) {
      if (uRaw === candidates[i]) {
        return { correct: true, formatDiff: false, matchedAnswer: candidates[i], matchedIndex: i };
      }
    }
    const nu = normalize(uRaw);
    if (!nu) return empty;
    for (let i = 0; i < candidates.length; i++) {
      const nc = normalize(candidates[i]);
      if (nc && nu === nc) {
        return { correct: true, formatDiff: true, matchedAnswer: candidates[i], matchedIndex: i };
      }
    }
    // 2) 仅对形式简单的单变量表达式尝试有限数值采样等价判断
    for (let i = 0; i < candidates.length; i++) {
      const nc = normalize(candidates[i]);
      if (nc && exprEquivalent(nu, nc)) {
        return { correct: true, formatDiff: true, matchedAnswer: candidates[i], matchedIndex: i };
      }
    }
    return empty;
  }

  /* 兼容旧调用：两参数时保持 { correct, formatDiff } 形状；传入 acceptedAnswers 时返回命中信息 */
  function check(user, expected, acceptedAnswers) {
    if (acceptedAnswers !== undefined && acceptedAnswers !== null) {
      return checkAccepted(user, expected, acceptedAnswers);
    }
    const r = checkAccepted(user, expected, []);
    return { correct: r.correct, formatDiff: r.formatDiff };
  }

  const api = { normalize, check, checkAccepted, exprEquivalent, isSimpleSingleVarExpression };
  root.AnswerCheck = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
