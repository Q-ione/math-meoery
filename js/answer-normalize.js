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

  /* ---------- 简单表达式数值等价判断 ---------- */
  const FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: x => 1 / Math.tan(x),
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    ln: Math.log, lg: Math.log10, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp
  };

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
    if (!a || !b || a.length > 160 || b.length > 160) return false;
    const samples = /x/.test(a) || /x/.test(b) ? [0.37, 1.23, 2.11, 0.83, -0.61] : [0];
    let valid = 0;
    for (const xv of samples) {
      let va, vb;
      try { va = evalAt(a, xv); } catch (e) { continue; }
      try { vb = evalAt(b, xv); } catch (e) { continue; }
      if (!isFinite(va) || !isFinite(vb)) continue;
      const tol = 1e-6 * Math.max(1, Math.abs(va), Math.abs(vb));
      if (Math.abs(va - vb) > tol) return false;
      valid++;
    }
    return valid >= (samples.length > 1 ? 2 : 1);
  }

  /* 判分入口：返回 { correct, formatDiff } */
  function check(user, expected) {
    if (user == null || expected == null) return { correct: false, formatDiff: false };
    const u = String(user).trim(), e = String(expected).trim();
    if (!u) return { correct: false, formatDiff: false };
    if (u === e) return { correct: true, formatDiff: false };
    const nu = normalize(u), ne = normalize(e);
    if (nu && nu === ne) return { correct: true, formatDiff: true };
    if (nu && ne && exprEquivalent(nu, ne)) return { correct: true, formatDiff: true };
    return { correct: false, formatDiff: false };
  }

  root.AnswerCheck = { normalize, check, exprEquivalent };
})(typeof window !== 'undefined' ? window : globalThis);
