/* ============================================================
 * 数学文本渲染（零依赖、纯前端）
 * - 将 LaTeX（\(...\)、\[...\]、$...$）排版为试卷风格的数学公式
 *   支持分式、根号、上下标、极限/积分/求和上下限、希腊字母、常用函数等
 * - 普通题干中的数学片段（如 y=√(3x+2)、x≥−2/3）自动套用数学字体，
 *   变量使用斜体（试卷印刷风格），函数名与数字保持正体
 * ============================================================ */
(function (root) {
  'use strict';

  const GREEK = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
    sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ',
    psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
    Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };
  const SYMBOLS = {
    to: '→', rightarrow: '→', longrightarrow: '→', leftarrow: '←', longleftarrow: '←',
    leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
    iff: '⇔', implies: '⇒', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
    approx: '≈', equiv: '≡', sim: '∼', propto: '∝', cdot: '·', times: '×', div: '÷',
    pm: '±', mp: '∓', infty: '∞', partial: '∂', nabla: '∇', in: '∈', notin: '∉',
    subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', emptyset: '∅',
    forall: '∀', exists: '∃', angle: '∠', perp: '⊥', parallel: '∥', triangle: '△',
    cdots: '⋯', ldots: '…', dots: '…', prime: '′', circ: '°', degree: '°',
    quad: '\u2003', qquad: '\u2003\u2003', ',': '\u2009', ';': ' ', ':': ' ',
    '!': '', ' ': ' ', '%': '%', '$': '$', '_': '_', '&': '&', '#': '#',
    '{': '{', '}': '}'
  };
  const FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
    'sinh', 'cosh', 'tanh', 'ln', 'lg', 'log', 'lim', 'max', 'min', 'sup', 'inf', 'det', 'gcd', 'exp']);
  const BIGOPS = { int: '∫', iint: '∬', oint: '∮', sum: '∑', prod: '∏' };
  const LIMFUNCS = new Set(['lim', 'max', 'min', 'sup', 'inf']);
  const TEXT_CMDS = new Set(['text', 'mathrm', 'mathbf', 'mathit', 'operatorname', 'textbf', 'mbox']);
  const SIZE_CMDS = new Set(['left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'displaystyle', 'limits', 'nolimits']);

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- LaTeX 解析 ---------- */
  function Parser(src) {
    this.s = String(src || '');
    this.i = 0;
  }
  Parser.prototype.charHtml = function (ch) {
    if (ch === "'" || ch === '′') return '′';
    if (/[A-Za-z]/.test(ch)) return '<i class="m-v">' + ch + '</i>';
    if (/[α-ωΑ-Ω]/.test(ch)) return '<i class="m-v">' + ch + '</i>';
    return escHtml(ch);
  };
  Parser.prototype.parseArg = function () {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
    if (this.i >= this.s.length) return '';
    const ch = this.s[this.i];
    if (ch === '{') { this.i++; return this.parseSeq(true); }
    if (ch === '\\') { const a = this.parseCommand(); return a ? a.html : ''; }
    this.i++;
    if (ch === '&') return '';
    return this.charHtml(ch);
  };
  Parser.prototype.parseCommand = function () {
    this.i++; // 跳过反斜杠
    if (this.i >= this.s.length) return null;
    const ch = this.s[this.i];
    if (!/[A-Za-z]/.test(ch)) {
      this.i++;
      const sym = SYMBOLS[ch];
      return { html: sym !== undefined ? escHtml(sym) : escHtml(ch), kind: 'ord' };
    }
    let name = '';
    while (this.i < this.s.length && /[A-Za-z]/.test(this.s[this.i])) name += this.s[this.i++];
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
      const a = this.parseArg(), b = this.parseArg();
      return { html: '<span class="m-frac"><span class="m-num">' + a + '</span><span class="m-den">' + b + '</span></span>', kind: 'ord' };
    }
    if (name === 'sqrt') {
      let idx = '';
      if (this.s[this.i] === '[') {
        const end = this.s.indexOf(']', this.i);
        if (end > 0) { idx = this.s.slice(this.i + 1, end); this.i = end + 1; }
      }
      const body = this.parseArg();
      return {
        html: '<span class="m-sqrt">' + (idx ? '<span class="m-root-idx">' + escHtml(idx) + '</span>' : '') +
          '<span class="m-radical">√</span><span class="m-radicand">' + body + '</span></span>',
        kind: 'ord'
      };
    }
    if (BIGOPS[name] || LIMFUNCS.has(name)) {
      const glyph = BIGOPS[name] || name;
      const main = LIMFUNCS.has(name) ? '<span class="m-fn">' + glyph + '</span>' : '<span class="m-op-glyph">' + glyph + '</span>';
      return { html: main, kind: 'bigop', bigop: true, main: main, subHtml: '', supHtml: '' };
    }
    if (FUNCS.has(name)) return { html: '<span class="m-fn">' + name + '</span>', kind: 'fn' };
    if (GREEK[name]) return { html: '<i class="m-v">' + GREEK[name] + '</i>', kind: 'var' };
    if (TEXT_CMDS.has(name)) {
      while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
      let raw = '';
      if (this.s[this.i] === '{') {
        let depth = 0; this.i++;
        while (this.i < this.s.length) {
          const c = this.s[this.i++];
          if (c === '{') depth++;
          else if (c === '}') { if (depth === 0) break; depth--; }
          raw += c;
        }
      }
      return { html: '<span class="m-text">' + escHtml(raw) + '</span>', kind: 'ord' };
    }
    if (SIZE_CMDS.has(name)) return { html: '', kind: 'space' };
    if (SYMBOLS[name] !== undefined) return { html: escHtml(SYMBOLS[name]), kind: 'ord' };
    return { html: '<span class="m-fn">' + escHtml(name) + '</span>', kind: 'fn' };
  };
  Parser.prototype.parseSeq = function (stopBrace) {
    const atoms = [];
    while (this.i < this.s.length) {
      const ch = this.s[this.i];
      if (ch === '}') { this.i++; if (stopBrace) break; continue; }
      if (/\s/.test(ch)) { this.i++; atoms.push({ html: ' ', kind: 'space' }); continue; }
      if (ch === '^' || ch === '_') {
        this.i++;
        const arg = this.parseArg();
        // 找到前一个非空白原子
        let k = atoms.length - 1;
        while (k >= 0 && atoms[k].kind === 'space') k--;
        if (k < 0) { atoms.push({ html: arg, kind: 'ord' }); continue; }
        const atom = atoms[k];
        const cleanArg = arg.replace(/\s+/g, ' ').trim();
        if (atom.bigop) {
          if (ch === '_') atom.subHtml = cleanArg; else atom.supHtml = cleanArg;
          atom.html = '<span class="m-stack">' +
            (atom.supHtml ? '<span class="m-ss-row m-ss-sup">' + atom.supHtml + '</span>' : '') +
            '<span class="m-ss-row m-ss-main">' + atom.main + '</span>' +
            (atom.subHtml ? '<span class="m-ss-row m-ss-sub">' + atom.subHtml + '</span>' : '') +
            '</span>';
          continue;
        }
        atom.html += ch === '_' ? '<sub>' + cleanArg + '</sub>' : '<sup>' + cleanArg + '</sup>';
        atom.kind = 'ord';
        continue;
      }
      let atom = null;
      if (ch === '\\') atom = this.parseCommand();
      else if (ch === '{') { this.i++; atom = { html: this.parseSeq(true), kind: 'ord' }; }
      else if (ch === '&') { this.i++; continue; }
      else { this.i++; atom = { html: this.charHtml(ch), kind: 'ord' }; }
      if (atom) atoms.push(atom);
    }
    return atoms.map(a => a.html).join('');
  };

  function renderLatex(src) {
    const p = new Parser(src);
    return p.parseSeq(false);
  }

  /* ---------- 普通文本中的数学片段自动排版 ---------- */
  function isMathChar(ch) {
    return /[A-Za-z0-9Α-Ωα-ω∞∫∑∏√∛π∂∇±×÷·≤≥≠≈≡→←↔⇒⇔∈∉⊂⊆∪∩∘′'^_=+\-−*/<>()\[\]{}|.,;:\s⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻₀₁₂₃₄₅₆₇₈₉]/.test(ch);
  }
  function hasMathSignal(chunk) {
    // 必须包含字母、数字或上下标，避免把纯下划线（填空横线）等当作数学式
    if (!/[A-Za-z0-9Α-Ωα-ω⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ₀₁₂₃₄₅₆₇₈₉]/.test(chunk)) return false;
    if (/[=+\-−*/<>^_√∫∑∏≤≥≠≈≡±×÷·∞π∂∇∈⊆⊂∪∩⇒⇔→←↔⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ₀₁₂₃₄₅₆₇₈₉′]/.test(chunk)) return true;
    if (/[()\[\]{}|]/.test(chunk)) return true;
    if (/[A-Za-zΑ-Ωα-ω][0-9]/.test(chunk) || /[0-9][A-Za-zΑ-Ωα-ω]/.test(chunk)) return true;
    return false;
  }
  /* ---------- 纯文本数学式排版：分式、lim 条件下置、根号、上下标 ---------- */
  const FN_WORDS = ['arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'ln', 'lg', 'log', 'lim', 'max', 'min'];
  const SUP_MAP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−', '⁺': '+', 'ⁿ': 'n' };
  function isSupChar(ch) { return Object.prototype.hasOwnProperty.call(SUP_MAP, ch); }
  function supText(v) { return v.split('').map(c => SUP_MAP[c] || c).join(''); }

  function tokenizeMath(s) {
    const toks = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) { let j = i; while (j < s.length && /\s/.test(s[j])) j++; toks.push({ t: 'space', v: s.slice(i, j) }); i = j; continue; }
      if (ch === '/') { toks.push({ t: 'slash' }); i++; continue; }
      if (ch === '^') { toks.push({ t: 'sup' }); i++; continue; }
      if (ch === '_') { toks.push({ t: 'sub' }); i++; continue; }
      if (ch === '(') {
        let depth = 0, j = i, ok = false;
        for (; j < s.length; j++) {
          if (s[j] === '(') depth++;
          else if (s[j] === ')') { depth--; if (depth === 0) { ok = true; j++; break; } }
          else if (depth === 1 && (s[j] === ']' || s[j] === '，')) break; // 区间记号 (−∞, a] 不视为括号组
        }
        if (ok) { toks.push({ t: 'paren', inner: s.slice(i + 1, j - 1) }); i = j; continue; }
        toks.push({ t: 'op', v: '(' }); i++; continue;
      }
      if (ch === '{') {
        let depth = 0, j = i, ok = false;
        for (; j < s.length; j++) {
          if (s[j] === '{') depth++;
          else if (s[j] === '}') { depth--; if (depth === 0) { ok = true; j++; break; } }
        }
        if (ok) { toks.push({ t: 'brace', inner: s.slice(i + 1, j - 1) }); i = j; continue; }
        toks.push({ t: 'op', v: '{' }); i++; continue;
      }
      if (ch === '√') { toks.push({ t: 'sqrt' }); i++; continue; }
      if (isSupChar(ch)) { let j = i; while (j < s.length && isSupChar(s[j])) j++; toks.push({ t: 'usup', v: s.slice(i, j) }); i = j; continue; }
      if (/[0-9]/.test(ch)) {
        let j = i; while (j < s.length && /[0-9]/.test(s[j])) j++;
        if (s[j] === '.' && /[0-9]/.test(s[j + 1] || '')) { j++; while (j < s.length && /[0-9]/.test(s[j])) j++; }
        toks.push({ t: 'num', v: s.slice(i, j) }); i = j; continue;
      }
      if (/[A-Za-z]/.test(ch)) { let j = i; while (j < s.length && /[A-Za-z]/.test(s[j])) j++; toks.push({ t: 'ident', v: s.slice(i, j) }); i = j; continue; }
      if (/[Α-Ωα-ω]/.test(ch)) { let j = i; while (j < s.length && /[Α-Ωα-ω]/.test(s[j])) j++; toks.push({ t: 'greek', v: s.slice(i, j) }); i = j; continue; }
      toks.push({ t: 'op', v: ch }); i++;
    }
    return toks;
  }

  function styleWord(v) {
    for (const fn of FN_WORDS) {
      if (v.length > fn.length && v.startsWith(fn)) {
        return '<span class="m-fn">' + fn + '</span><i class="m-v">' + escHtml(v.slice(fn.length)) + '</i>';
      }
    }
    return '<i class="m-v">' + escHtml(v) + '</i>';
  }

  function typesetToken(tk) {
    if (tk.t === 'num') return escHtml(tk.v);
    if (tk.t === 'ident') return (FN_WORDS.includes(tk.v) || tk.v === 'lim') ? '<span class="m-fn">' + escHtml(tk.v) + '</span>' : styleWord(tk.v);
    if (tk.t === 'greek') return '<i class="m-v">' + escHtml(tk.v) + '</i>';
    if (tk.t === 'usup') return escHtml(supText(tk.v));
    if (tk.t === 'op') return escHtml(tk.v);
    return '';
  }

  /* 将连续的「分子 / 分母」折叠为上下叠排的分式 */
  function foldFractions(list) {
    const res = list.slice();
    let guard = 0;
    while (guard++ < 300) {
      const si = res.findIndex(a => a.t === 'slash');
      if (si < 0) break;
      let pi = si - 1; while (pi >= 0 && res[pi].t === 'space') pi--;
      let ni = si + 1; while (ni < res.length && res[ni].t === 'space') ni++;
      const prev = pi >= 0 ? res[pi] : null;
      const next = ni < res.length ? res[ni] : null;
      const operandTypes = ['num', 'var', 'paren', 'sqrt', 'call', 'frac'];
      if (!prev || !next || !operandTypes.includes(prev.t) || !operandTypes.includes(next.t)) {
        res[si] = { t: 'op', html: '/' };
        continue;
      }
      const shortWord = a => !(a.t === 'var' && a.plain && a.plain.length > 2 && !/^(dx|dy|dt|du|dv|dz)$/i.test(a.plain));
      if (!shortWord(prev) || !shortWord(next)) { res[si] = { t: 'op', html: '/' }; continue; }
      // 系数并入分子：2π/3、2π/3 等
      let numHtml = prev.t === 'paren' ? prev.inner : prev.html;
      let numStart = pi;
      if ((prev.t === 'var') && pi - 1 >= 0 && res[pi - 1].t === 'num' && /^[Α-Ωα-ω]$/.test(prev.plain || '')) {
        numHtml = res[pi - 1].html + numHtml;
        numStart = pi - 1;
      }
      const denHtml = next.t === 'paren' ? next.inner : next.html;
      const frac = { t: 'frac', html: '<span class="m-frac"><span class="m-num">' + numHtml + '</span><span class="m-den">' + denHtml + '</span></span>' };
      res.splice(numStart, ni - numStart + 1, frac);
    }
    return res;
  }

  function typesetMath(str) {
    const toks = tokenizeMath(String(str || '').replace(/->/g, '→'));
    const out = [];
    let i = 0;
    const lastNonSpace = () => {
      for (let k = out.length - 1; k >= 0; k--) if (out[k].t !== 'space') return out[k];
      return null;
    };
    const isTail = a => a && out.length && out[out.length - 1] === a;
    const limStack = cond => '<span class="m-stack m-lim"><span class="m-ss-row m-ss-main"><span class="m-fn">lim</span></span><span class="m-ss-row m-ss-sub">' + cond + '</span></span>';
    while (i < toks.length) {
      const tk = toks[i];
      if (tk.t === 'space') { out.push({ t: 'space', html: tk.v }); i++; continue; }
      if (tk.t === 'slash') { out.push({ t: 'slash', html: '/' }); i++; continue; }
      if (tk.t === 'op') { out.push({ t: 'op', html: escHtml(tk.v) }); i++; continue; }
      if (tk.t === 'num') { out.push({ t: 'num', html: escHtml(tk.v), plain: tk.v }); i++; continue; }
      if (tk.t === 'greek') { out.push({ t: 'var', html: '<i class="m-v">' + escHtml(tk.v) + '</i>', plain: tk.v }); i++; continue; }
      if (tk.t === 'ident') {
        if (tk.v === 'lim') {
          let k = i + 1; while (k < toks.length && toks[k].t === 'space') k++;
          if (k < toks.length && toks[k].t === 'sub') {
            let m = k + 1; while (m < toks.length && toks[m].t === 'space') m++;
            let cond = '';
            if (m < toks.length) {
              if (toks[m].t === 'brace') { cond = typesetMath(toks[m].inner); m++; }
              else { cond = typesetToken(toks[m]); m++; }
            }
            out.push({ t: 'bigop', html: limStack(cond) });
            i = m; continue;
          }
          if (k < toks.length && toks[k].t === 'paren' && /→/.test(toks[k].inner)) {
            out.push({ t: 'bigop', html: limStack(typesetMath(toks[k].inner)) });
            i = k + 1; continue;
          }
        }
        if (FN_WORDS.includes(tk.v)) out.push({ t: 'fn', html: '<span class="m-fn">' + escHtml(tk.v) + '</span>' });
        else out.push({ t: 'var', html: styleWord(tk.v), plain: tk.v });
        i++; continue;
      }
      if (tk.t === 'paren') {
        const inner = typesetMath(tk.inner);
        const prevAtom = lastNonSpace();
        if (prevAtom && (prevAtom.t === 'var' || prevAtom.t === 'fn') && isTail(prevAtom)) {
          prevAtom.html += '(' + inner + ')';
          prevAtom.t = 'call';
        } else {
          out.push({ t: 'paren', html: '(' + inner + ')', inner: inner });
        }
        i++; continue;
      }
      if (tk.t === 'brace') {
        const inner = typesetMath(tk.inner);
        out.push({ t: 'paren', html: '{' + inner + '}', inner: inner });
        i++; continue;
      }
      if (tk.t === 'sqrt') {
        let idxHtml = '';
        const prevAtom = lastNonSpace();
        let k = i + 1; while (k < toks.length && toks[k].t === 'space') k++;
        // 根指数（如 ⁴√）：跳过空格时不能把根指数算进来
        if (prevAtom && prevAtom.t === 'usup' && isTail(prevAtom) && k === i + 1) {
          idxHtml = prevAtom.html; out.pop();
        }
        let rad = '';
        i = k;
        if (k < toks.length) {
          if (toks[k].t === 'paren') { rad = typesetMath(toks[k].inner); i = k + 1; }
          else { rad = typesetToken(toks[k]); i = k + 1; }
        }
        out.push({ t: 'sqrt', html: '<span class="m-sqrt">' + (idxHtml ? '<span class="m-root-idx">' + idxHtml + '</span>' : '') + '<span class="m-radical">√</span><span class="m-radicand">' + rad + '</span></span>' });
        continue;
      }
      if (tk.t === 'usup') {
        let k = i + 1; while (k < toks.length && toks[k].t === 'space') k++;
        if (k === i + 1 && k < toks.length && toks[k].t === 'sqrt') { out.push({ t: 'usup', html: escHtml(supText(tk.v)) }); i++; continue; }
        const supHtml = escHtml(supText(tk.v));
        const prevAtom = lastNonSpace();
        if (prevAtom) prevAtom.html += '<sup>' + supHtml + '</sup>';
        else out.push({ t: 'op', html: supHtml });
        i++; continue;
      }
      if (tk.t === 'sup' || tk.t === 'sub') {
        let k = i + 1; while (k < toks.length && toks[k].t === 'space') k++;
        let arg = '';
        if (k < toks.length) {
          if (toks[k].t === 'brace' || toks[k].t === 'paren') { arg = typesetMath(toks[k].inner); k++; }
          else { arg = typesetToken(toks[k]); k++; }
        }
        const tag = tk.t === 'sup' ? 'sup' : 'sub';
        const prevAtom = lastNonSpace();
        if (prevAtom) prevAtom.html += '<' + tag + '>' + arg + '</' + tag + '>';
        else out.push({ t: 'op', html: '<' + tag + '>' + arg + '</' + tag + '>' });
        i = k; continue;
      }
      i++;
    }
    return foldFractions(out).map(a => a.html).join('');
  }

  function renderPlain(seg) {
    let out = '';
    let i = 0;
    while (i < seg.length) {
      if (!isMathChar(seg[i])) { out += escHtml(seg[i]); i++; continue; }
      let j = i;
      while (j < seg.length && isMathChar(seg[j])) j++;
      const raw = seg.slice(i, j);
      if (hasMathSignal(raw)) {
        const lead = raw.match(/^\s*/)[0];
        const trail = raw.match(/\s*$/)[0];
        const core = raw.trim();
        out += escHtml(lead) + (core ? '<span class="math-text">' + typesetMath(core) + '</span>' : '') + escHtml(trail);
      } else {
        out += escHtml(raw);
      }
      i = j;
    }
    return out;
  }

  /* ---------- 对外入口 ---------- */
  function render(text) {
    const s = text == null ? '' : String(text);
    if (!s) return '';
    let out = '';
    let i = 0;
    while (i < s.length) {
      let open = '', close = '', display = false;
      if (s.startsWith('\\(', i)) { open = '\\('; close = '\\)'; }
      else if (s.startsWith('\\[', i)) { open = '\\['; close = '\\]'; display = true; }
      else if (s.startsWith('$$', i)) { open = '$$'; close = '$$'; display = true; }
      else if (s[i] === '$' && s[i + 1] !== undefined && s[i + 1] !== '$' && s[i + 1] !== ' ') { open = '$'; close = '$'; }
      if (open) {
        const start = i + open.length;
        const end = s.indexOf(close, start);
        if (end > start && s.slice(start, end).trim()) {
          const body = s.slice(start, end);
          let ok = true;
          // 单个 $ 需要像数学内容，避免误伤价格等普通文本
          if (open === '$' && !/[A-Za-z\\^_=+\-*/<>()√∫]/.test(body)) ok = false;
          if (ok) {
            out += '<span class="m-math' + (display ? ' m-display' : '') + '">' + renderLatex(body) + '</span>';
            i = end + close.length;
            continue;
          }
        }
      }
      let j = i + 1;
      while (j < s.length) {
        if (s.startsWith('\\(', j) || s.startsWith('\\[', j) || s.startsWith('$$', j)) break;
        if (s[j] === '$' && s[j + 1] !== ' ') break;
        j++;
      }
      out += renderPlain(s.slice(i, j));
      i = j;
    }
    return out;
  }

  root.MathText = { render: render, renderLatex: renderLatex, escHtml: escHtml };
})(typeof window !== 'undefined' ? window : globalThis);
