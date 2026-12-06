/*
 * convert.js — ตัวแปลงสมการของ ThaiMath
 *
 *   ThaiMathConvert.latexToOmml(latex)  -> สตริง <m:oMath>...</m:oMath>
 *   ThaiMathConvert.ommlToLatex(xml)    -> สตริง LaTeX (ใช้เป็นทางสำรองเมื่อหา LaTeX เดิมไม่เจอ)
 *
 * แปลง LaTeX -> OMML ตรงๆ โดยไม่ผ่าน MathML เพราะการแปลงผ่าน MathML ของ MathLive 0.111.4
 * ทำโครงสร้างบางอย่างหาย (\overline, \overrightarrow, \underbrace, \lVert) และ mathml2omml
 * สร้าง OMML ที่ Word อ่านไม่ได้ในบางกรณี (ดูรายละเอียดในตอนที่ 1)
 *
 * ไฟล์นี้ไม่ต้องใช้ไลบรารีอื่น ทำงานได้ทั้งในเบราว์เซอร์และ Node.js
 */
(function (global) {
  'use strict';

  var THAI_FONT = 'Thonburi';      // ฟอนต์ที่มีอักษรไทย มากับ macOS ทุกเครื่อง
  var MATH_FONT = 'Cambria Math';
  var THAI_RE = /[฀-๿]/;

  // ---------------------------------------------------------------------------
  // ตารางสัญลักษณ์
  // ---------------------------------------------------------------------------

  var GREEK = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', varkappa: 'ϰ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
    omicron: 'ο', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ',
    upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ',
    Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };

  // สัญลักษณ์ที่เป็นตัวแปร/ค่าคงที่ (แสดงเป็นตัวเอียงหรือตามฟอนต์)
  var ORD = {
    infty: '∞', emptyset: '∅', varnothing: '∅', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', wp: '℘',
    Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', angle: '∠', measuredangle: '∡', triangle: '△', degree: '°', prime: '′',
    ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', forall: '∀', exists: '∃', nexists: '∄',
    neg: '¬', lnot: '¬', top: '⊤', bot: '⊥', square: '□', blacksquare: '■', circ: '∘', bullet: '∙',
    surd: '√', clubsuit: '♣', diamondsuit: '♢', heartsuit: '♡', spadesuit: '♠', checkmark: '✓',
    imaginaryI: 'i', exponentialE: 'e', differentialD: 'd', capitalDifferentialD: 'D',
    lbrace: '{', rbrace: '}', backslash: '\\', '{': '{', '}': '}', '%': '%', '$': '$', '#': '#', '&': '&', '_': '_',
    vert: '|', Vert: '‖', '|': '‖', mid: '∣', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖',
    langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', lbrack: '[', rbrack: ']'
  };

  // ตัวดำเนินการและความสัมพันธ์ (แสดงเป็นตัวตรง)
  var OPS = {
    pm: '±', mp: '∓', times: '×', div: '÷', cdot: '⋅', ast: '∗', star: '⋆', setminus: '∖', smallsetminus: '∖',
    cup: '∪', cap: '∩', uplus: '⊎', sqcup: '⊔', sqcap: '⊓', vee: '∨', lor: '∨', wedge: '∧', land: '∧',
    oplus: '⊕', ominus: '⊖', otimes: '⊗', oslash: '⊘', odot: '⊙', dagger: '†', ddagger: '‡', amalg: '⨿',
    le: '≤', leq: '≤', ge: '≥', geq: '≥', leqslant: '⩽', geqslant: '⩾', ne: '≠', neq: '≠', approx: '≈',
    equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝', ll: '≪', gg: '≫', prec: '≺', succ: '≻',
    preceq: '⪯', succeq: '⪰', doteq: '≐', asymp: '≍', models: '⊨', vdash: '⊢', dashv: '⊣',
    in: '∈', notin: '∉', ni: '∋', owns: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
    subsetneq: '⊊', supsetneq: '⊋', nsubseteq: '⊈', perp: '⊥', parallel: '∥', nparallel: '∦',
    to: '→', rightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐',
    Leftrightarrow: '⇔', implies: '⟹', impliedby: '⟸', iff: '⟺', mapsto: '↦', longrightarrow: '⟶',
    longleftarrow: '⟵', longleftrightarrow: '⟷', Longrightarrow: '⟹', Longleftarrow: '⟸',
    Longleftrightarrow: '⟺', uparrow: '↑', downarrow: '↓', updownarrow: '↕', Uparrow: '⇑', Downarrow: '⇓',
    nearrow: '↗', searrow: '↘', swarrow: '↙', nwarrow: '↖', rightleftharpoons: '⇌', hookrightarrow: '↪',
    therefore: '∴', because: '∵', colon: ':', vdotswithin: '⋮', centerdot: '⋅', cdotp: '⋅',
    lt: '<', gt: '>', nless: '≮', ngtr: '≯', nleq: '≰', ngeq: '≱', nsim: '≁', ncong: '≇'
  };

  // ตัวดำเนินการใหญ่ (สร้างเป็น m:nary)
  var NARY = {
    sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮', oiint: '∯', oiiint: '∰',
    bigcup: '⋃', bigcap: '⋂', bigvee: '⋁', bigwedge: '⋀', bigoplus: '⨁', bigotimes: '⨂', bigodot: '⨀',
    biguplus: '⨄', bigsqcup: '⨆'
  };
  var INTEGRALS = '∫∬∭∮∯∰';

  // ชื่อฟังก์ชัน (สร้างเป็น m:func ตัวตรง)
  var FUNCS = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'arccot', 'arcsec',
    'arccsc', 'sinh', 'cosh', 'tanh', 'coth', 'sech', 'csch', 'log', 'ln', 'lg', 'exp', 'det', 'dim', 'ker',
    'deg', 'arg', 'gcd', 'lcm', 'hom', 'Pr', 'max', 'min', 'sup', 'inf', 'lim', 'liminf', 'limsup',
    'arsinh', 'arcosh', 'artanh', 'sgn', 'mod', 'Tr', 'tr', 'rank', 'cis'];
  // ฟังก์ชันที่ตัวห้อยวางไว้ข้างใต้ (ลิมิต)
  var LIMFUNCS = ['lim', 'liminf', 'limsup', 'max', 'min', 'sup', 'inf', 'det', 'gcd', 'Pr'];

  var ACCENTS = {
    vec: '⃗', overrightarrow: '⃗', overleftarrow: '⃖', overleftrightarrow: '⃡',
    hat: '̂', widehat: '̂', bar: '̅', dot: '̇', ddot: '̈', dddot: '⃛',
    tilde: '̃', widetilde: '̃', check: '̌', breve: '̆', acute: '́', grave: '̀',
    mathring: '̊'
  };

  var SPACES = { ',': ' ', ':': ' ', '>': ' ', ';': ' ', ' ': ' ', quad: ' ', qquad: '  ', '!': '', enspace: ' ', thinspace: ' ' };

  var DELIMS = {
    '(': '(', ')': ')', '[': '[', ']': ']', '\\{': '{', '\\}': '}', '\\lbrace': '{', '\\rbrace': '}',
    '|': '|', '\\|': '‖', '\\vert': '|', '\\Vert': '‖', '\\lvert': '|', '\\rvert': '|', '\\lVert': '‖',
    '\\rVert': '‖', '\\langle': '⟨', '\\rangle': '⟩', '\\lfloor': '⌊', '\\rfloor': '⌋', '\\lceil': '⌈',
    '\\rceil': '⌉', '\\lbrack': '[', '\\rbrack': ']', '.': '', '/': '/', '\\backslash': '\\',
    '\\uparrow': '↑', '\\downarrow': '↓', '<': '⟨', '>': '⟩'
  };

  var STYLE_CMDS = {
    mathrm: { sty: 'p' }, mathup: { sty: 'p' }, operatorname: { sty: 'p', func: true }, mathbf: { sty: 'b' },
    mathit: { sty: 'i' }, boldsymbol: { sty: 'bi' }, bm: { sty: 'bi' }, mathbb: { scr: 'double-struck', sty: 'p' },
    mathcal: { scr: 'script', sty: 'p' }, mathscr: { scr: 'script', sty: 'p' }, mathfrak: { scr: 'fraktur', sty: 'p' },
    mathsf: { scr: 'sans-serif', sty: 'p' }, mathtt: { scr: 'monospace', sty: 'p' }
  };
  var TEXT_CMDS = ['text', 'textrm', 'textnormal', 'mbox', 'textup', 'textit', 'textbf', 'textsf', 'texttt', 'hbox'];
  var IGNORE_CMDS = ['displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle', 'limits', 'nolimits',
    'left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl',
    'Biggr', 'mathstrut', 'strut', 'nonumber', 'notag', 'relax', 'allowbreak', 'nobreak'];

  var MATRIX_ENVS = {
    matrix: ['', ''], pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'],
    Vmatrix: ['‖', '‖'], smallmatrix: ['', ''], array: ['', ''], cases: ['{', ''], dcases: ['{', ''],
    rcases: ['', '}'], aligned: ['', ''], align: ['', ''], 'align*': ['', ''], gathered: ['', ''],
    gather: ['', ''], 'gather*': ['', ''], split: ['', '']
  };

  var RELATIONS = '=<>≤≥≠≈≡∼≃≅∝≪≫≺≻⪯⪰≐≍∈∉∋⊂⊆⊃⊇⊊⊋⊈→←↔⇒⇐⇔⟹⟸⟺↦⟶⟵⟷⇌↪∴∵⩽⩾⊥∥:';
  var OPEN_FENCES = '([{⟨⌊⌈';
  var CLOSE_FOR = { '(': ')', '[': ']', '{': '}', '⟨': '⟩', '⌊': '⌋', '⌈': '⌉' };

  // ---------------------------------------------------------------------------
  // ตัวช่วย
  // ---------------------------------------------------------------------------

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function node(type, props) {
    var n = props || {};
    n.type = type;
    return n;
  }

  // ---------------------------------------------------------------------------
  // ส่วนที่ 1: อ่าน LaTeX เป็นโครงสร้างต้นไม้ (parser)
  // ---------------------------------------------------------------------------

  function tokenize(src) {
    var tokens = [];
    var i = 0;
    var n = src.length;
    while (i < n) {
      var c = src[i];
      if (c === '\\') {
        var j = i + 1;
        if (j < n && /[a-zA-Z]/.test(src[j])) {
          while (j < n && /[a-zA-Z]/.test(src[j])) j++;
          // รองรับ align* และ gather*
          tokens.push({ t: 'cmd', v: src.slice(i + 1, j) });
          i = j;
        } else if (j < n) {
          tokens.push({ t: 'cmd', v: src[j] });
          i = j + 1;
        } else {
          i = j;
        }
      } else if (c === '%') {
        while (i < n && src[i] !== '\n') i++;
      } else if (/\s/.test(c)) {
        tokens.push({ t: 'ws' });
        while (i < n && /\s/.test(src[i])) i++;
      } else {
        var cp = src.codePointAt(i);
        var ch = String.fromCodePoint(cp);
        tokens.push({ t: 'char', v: ch });
        i += ch.length;
      }
    }
    return tokens;
  }

  function Parser(src) {
    this.toks = tokenize(src);
    this.pos = 0;
  }

  Parser.prototype.peek = function () { return this.toks[this.pos]; };
  Parser.prototype.next = function () { return this.toks[this.pos++]; };
  Parser.prototype.skipWs = function () {
    while (this.pos < this.toks.length && this.toks[this.pos].t === 'ws') this.pos++;
  };
  Parser.prototype.isCmd = function (tok, name) { return tok && tok.t === 'cmd' && tok.v === name; };
  Parser.prototype.isChar = function (tok, ch) { return tok && tok.t === 'char' && tok.v === ch; };

  // อ่านอาร์กิวเมนต์ {...} หรือโทเค็นเดียว
  Parser.prototype.parseArg = function () {
    this.skipWs();
    var tok = this.peek();
    if (!tok) return node('row', { items: [] });
    if (this.isChar(tok, '{')) {
      this.next();
      var row = this.parseRow(['}']);
      if (this.isChar(this.peek(), '}')) this.next();
      return row;
    }
    // ไม่มีวงเล็บปีกกา: อาร์กิวเมนต์คือ 1 ตัวอักษร เช่น \frac12 = \frac{1}{2}, x^23 = x^{2}3
    if (tok.t === 'char' && /[0-9a-zA-Z]/.test(tok.v)) {
      this.next();
      return node('row', { items: [/[0-9]/.test(tok.v) ? node('num', { text: tok.v }) : node('ident', { text: tok.v })] });
    }
    var atom = this.parseBase();
    return node('row', { items: atom ? [atom] : [] });
  };

  // อ่านข้อความดิบภายใน {...} (สำหรับ \text และชื่อ environment)
  Parser.prototype.parseRawGroup = function () {
    this.skipWs();
    var tok = this.peek();
    if (!this.isChar(tok, '{')) {
      if (!tok) return '';
      this.next();
      return tok.t === 'char' ? tok.v : '';
    }
    this.next();
    var depth = 1;
    var out = '';
    while (this.pos < this.toks.length) {
      tok = this.next();
      if (this.isChar(tok, '{')) { depth++; out += '{'; continue; }
      if (this.isChar(tok, '}')) {
        depth--;
        if (depth === 0) break;
        out += '}';
        continue;
      }
      if (tok.t === 'ws') out += ' ';
      else if (tok.t === 'char') out += tok.v;
      else if (tok.t === 'cmd') {
        if (tok.v === ' ' || tok.v === ',' || tok.v === ';' || tok.v === ':') out += ' ';
        else if (tok.v === 'textbackslash') out += '\\';
        else if (ORD.hasOwnProperty(tok.v) && tok.v.length === 1) out += ORD[tok.v];
        else if (tok.v === 'char') out += this.parseCharCode();
        else if (GREEK[tok.v]) out += GREEK[tok.v];
        else if (OPS[tok.v]) out += OPS[tok.v];
        else if (ORD[tok.v]) out += ORD[tok.v];
        else out += '\\' + tok.v;
      }
    }
    return out;
  };

  // อ่านอาร์กิวเมนต์ทางเลือก [...]
  Parser.prototype.parseOptional = function () {
    this.skipWs();
    if (!this.isChar(this.peek(), '[')) return null;
    this.next();
    var row = this.parseRow([']']);
    if (this.isChar(this.peek(), ']')) this.next();
    return row;
  };

  // \char"20AC หรือ \char123
  Parser.prototype.parseCharCode = function () {
    var s = '';
    var tok = this.peek();
    var hex = false;
    if (this.isChar(tok, '"')) { hex = true; this.next(); }
    while (this.peek() && this.peek().t === 'char' && (hex ? /[0-9a-fA-F]/ : /[0-9]/).test(this.peek().v)) {
      s += this.next().v;
    }
    var code = parseInt(s, hex ? 16 : 10);
    return isNaN(code) ? '' : String.fromCodePoint(code);
  };

  // อ่านตัวคั่น (delimiter) หลัง \left หรือ \right
  Parser.prototype.parseDelim = function () {
    this.skipWs();
    var tok = this.next();
    if (!tok) return '';
    var key = tok.t === 'cmd' ? '\\' + tok.v : tok.v;
    if (DELIMS.hasOwnProperty(key)) return DELIMS[key];
    return tok.t === 'char' ? tok.v : '';
  };

  // อ่านลำดับของอะตอมจนเจอตัวปิด
  Parser.prototype.parseRow = function (stops) {
    var items = [];
    while (this.pos < this.toks.length) {
      var tok = this.peek();
      if (tok.t === 'ws') { this.next(); continue; }
      if (tok.t === 'char' && stops.indexOf(tok.v) >= 0) break;
      if (tok.t === 'cmd' && stops.indexOf('\\' + tok.v) >= 0) break;
      if (tok.t === 'cmd' && (tok.v === 'right' || tok.v === 'mright' || tok.v === 'end')) break;
      if (this.isChar(tok, '}')) break;
      var atom = this.parseAtom();
      if (atom) items.push(atom);
    }
    return node('row', { items: items });
  };

  // อ่านอะตอม 1 ตัวพร้อมตัวยก/ตัวห้อย
  Parser.prototype.parseAtom = function () {
    var base = this.parseBase();
    if (base === undefined) return null;
    var sub = null;
    var sup = null;
    for (;;) {
      this.skipWs();
      var tok = this.peek();
      if (this.isChar(tok, '^')) { this.next(); sup = this.parseArg(); continue; }
      if (this.isChar(tok, '_')) { this.next(); sub = this.parseArg(); continue; }
      if (this.isChar(tok, '\'') || this.isChar(tok, '′')) {
        var primes = '';
        while (this.isChar(this.peek(), '\'') || this.isChar(this.peek(), '′')) { this.next(); primes += '′'; }
        var p = node('op', { text: primes });
        if (sup) sup.items.push(p);
        else sup = node('row', { items: [p] });
        continue;
      }
      if (this.isCmd(tok, 'limits')) { this.next(); if (base) base.limits = true; continue; }
      if (this.isCmd(tok, 'nolimits')) { this.next(); if (base) base.limits = false; continue; }
      break;
    }
    if (base === null) base = node('row', { items: [] });
    if (!sub && !sup) return base;
    if (base.type === 'nary') {
      base.sub = sub;
      base.sup = sup;
      return base;
    }
    if (base.type === 'funcname') {
      base.sub = sub;
      base.sup = sup;
      return base;
    }
    if (base.type === 'groupchr') {
      return node(base.pos === 'bot' ? 'limlow' : 'limupp', { base: base, lim: base.pos === 'bot' ? (sub || sup) : (sup || sub) });
    }
    return node('scripts', { base: base, sub: sub, sup: sup });
  };

  // อ่านฐานของอะตอม คืน null ถ้าเป็นคำสั่งที่ไม่ต้องแสดงผล, undefined ถ้าหมดข้อมูล
  Parser.prototype.parseBase = function () {
    this.skipWs();
    var tok = this.next();
    if (!tok) return undefined;

    if (tok.t === 'char') {
      var ch = tok.v;
      if (ch === '{') {
        var g = this.parseRow(['}']);
        if (this.isChar(this.peek(), '}')) this.next();
        return g;
      }
      if (ch === '^' || ch === '_') {
        // ตัวยกที่ไม่มีฐาน
        this.pos--;
        return null;
      }
      if (/[0-9.]/.test(ch)) {
        var num = ch;
        while (this.peek() && this.peek().t === 'char' && /[0-9.]/.test(this.peek().v)) num += this.next().v;
        return node('num', { text: num });
      }
      if (/[a-zA-Z]/.test(ch)) return node('ident', { text: ch });
      if (ch === '~') return node('space', { text: ' ' });
      if (ch === '&') return node('align');
      if (ch === '*') return node('op', { text: '∗' });
      if (ch === '-') return node('op', { text: '−' });
      if (ch === '\'') return node('op', { text: '′' });
      if (THAI_RE.test(ch)) {
        // อักษรไทยที่พิมพ์ในโหมดคณิตศาสตร์: รวมเป็นข้อความเดียวเพื่อไม่ให้สระลอย
        var th = ch;
        while (this.peek() && this.peek().t === 'char' && THAI_RE.test(this.peek().v)) th += this.next().v;
        return node('text', { text: th });
      }
      if (/[Ͱ-Ͽ]/.test(ch)) return node('ident', { text: ch });
      if (NARY_CHARS.indexOf(ch) >= 0) return node('nary', { chr: ch, sub: null, sup: null, body: null });
      return node('op', { text: ch });
    }

    if (tok.t !== 'cmd') return null;
    var c = tok.v;

    if (c === '\\') return node('newline');
    if (SPACES.hasOwnProperty(c)) return SPACES[c] ? node('space', { text: SPACES[c] }) : null;
    if (c === 'frac' || c === 'dfrac' || c === 'tfrac' || c === 'cfrac') {
      return node('frac', { num: this.parseArg(), den: this.parseArg(), noBar: false });
    }
    if (c === 'binom' || c === 'dbinom' || c === 'tbinom') {
      var top = this.parseArg();
      var bot = this.parseArg();
      return node('delim', { open: '(', close: ')', body: node('row', { items: [node('frac', { num: top, den: bot, noBar: true })] }) });
    }
    if (c === 'sqrt') {
      var deg = this.parseOptional();
      return node('rad', { deg: deg, body: this.parseArg() });
    }
    if (c === 'left' || c === 'mleft') {
      var open = this.parseDelim();
      var parts = [];
      var cur = this.parseRow(['\\middle']);
      parts.push(cur);
      while (this.isCmd(this.peek(), 'middle')) {
        this.next();
        this.parseDelim();
        parts.push(this.parseRow(['\\middle']));
      }
      var close = '';
      if (this.isCmd(this.peek(), 'right') || this.isCmd(this.peek(), 'mright')) {
        this.next();
        close = this.parseDelim();
      }
      return node('delim', { open: open, close: close, parts: parts, body: parts[0] });
    }
    if (c === 'right' || c === 'mright' || c === 'middle') { this.parseDelim(); return null; }
    if (/^[bB]ig+[lrm]?$/.test(c)) {
      var d = this.parseDelim();
      return d ? node('op', { text: d }) : null;
    }
    if (ACCENTS.hasOwnProperty(c)) return node('acc', { chr: ACCENTS[c], body: this.parseArg() });
    if (c === 'overline') return node('bar', { pos: 'top', body: this.parseArg() });
    if (c === 'underline') return node('bar', { pos: 'bot', body: this.parseArg() });
    if (c === 'underbrace') return node('groupchr', { chr: '⏟', pos: 'bot', body: this.parseArg() });
    if (c === 'overbrace') return node('groupchr', { chr: '⏞', pos: 'top', body: this.parseArg() });
    if (c === 'overset' || c === 'stackrel') {
      var over = this.parseArg();
      return node('limupp', { base: this.parseArg(), lim: over });
    }
    if (c === 'underset') {
      var under = this.parseArg();
      return node('limlow', { base: this.parseArg(), lim: under });
    }
    if (c === 'boxed' || c === 'fbox') return node('box', { body: this.parseArg() });
    if (c === 'phantom') return node('phant', { body: this.parseArg() });
    if (c === 'placeholder') { this.parseOptional(); this.parseArg(); return null; }
    if (c === 'color' || c === 'textcolor' || c === 'colorbox') {
      this.parseRawGroup();
      return c === 'color' ? null : this.parseArg();
    }
    if (c === 'char') return node('op', { text: this.parseCharCode() });
    if (c === 'not') {
      var nx = this.parseBase();
      if (nx && nx.text) {
        var negs = { '=': '≠', '<': '≮', '>': '≯', '≤': '≰', '≥': '≱', '∈': '∉', '⊂': '⊄', '⊆': '⊈', '∼': '≁', '≅': '≇', '≡': '≢' };
        return node('op', { text: negs[nx.text] || nx.text + '̸' });
      }
      return nx;
    }
    if (TEXT_CMDS.indexOf(c) >= 0) return node('text', { text: this.parseRawGroup() });
    if (STYLE_CMDS.hasOwnProperty(c)) {
      var st = STYLE_CMDS[c];
      var arg = c === 'operatorname' ? this.parseRawGroup() : null;
      if (c === 'operatorname') return node('funcname', { name: arg.replace(/\\/g, ''), sub: null, sup: null });
      return node('styled', { sty: st.sty, scr: st.scr || null, body: this.parseArg() });
    }
    if (c === 'begin') return this.parseEnv();
    if (c === 'end') { this.parseRawGroup(); return null; }
    if (NARY.hasOwnProperty(c)) return node('nary', { chr: NARY[c], sub: null, sup: null, body: null });
    if (FUNCS.indexOf(c) >= 0) return node('funcname', { name: c, sub: null, sup: null });
    if (c === 'bmod') return node('op', { text: 'mod' , upright: true });
    if (c === 'pmod') {
      var pm = this.parseArg();
      return node('delim', { open: '(', close: ')', body: node('row', { items: [node('ident', { text: 'mod', sty: 'p' }), node('space', { text: ' ' })].concat(pm.items) }) });
    }
    if (DELIM_CMDS.indexOf(c) >= 0) return node('op', { text: ORD[c] });
    if (GREEK.hasOwnProperty(c)) return node('ident', { text: GREEK[c], sty: /^[A-Z]/.test(c) ? 'p' : null });
    if (OPS.hasOwnProperty(c)) return node('op', { text: OPS[c] });
    if (ORD.hasOwnProperty(c)) return node('ident', { text: ORD[c], sty: 'p' });
    if (IGNORE_CMDS.indexOf(c) >= 0) return null;
    if (c === 'mathop' || c === 'mathrel' || c === 'mathbin' || c === 'mathord') return this.parseArg();
    // คำสั่งที่ไม่รู้จัก: แสดงชื่อคำสั่งเป็นตัวตรง ไม่ทิ้งเนื้อหา
    return node('ident', { text: c, sty: 'p' });
  };

  var NARY_CHARS = '∑∏∐∫∬∭∮∯∰⋃⋂⋁⋀⨁⨂⨀⨄⨆';
  var DELIM_CMDS = ['{', '}', 'lbrace', 'rbrace', 'langle', 'rangle', 'lfloor', 'rfloor', 'lceil', 'rceil', 'vert',
    'Vert', '|', 'lvert', 'rvert', 'lVert', 'rVert', 'lbrack', 'rbrack', 'mid'];

  Parser.prototype.parseEnv = function () {
    var name = this.parseRawGroup().trim();
    if (name === 'array') this.parseRawGroup(); // ข้ามรูปแบบคอลัมน์
    var rows = [];
    var cells = [];
    var cellItems = [];
    for (;;) {
      var row = this.parseRow(['&', '\\\\']);
      cellItems = cellItems.concat(row.items);
      var tok = this.peek();
      if (!tok) break;
      if (this.isChar(tok, '&')) {
        this.next();
        cells.push(node('row', { items: cellItems }));
        cellItems = [];
        continue;
      }
      if (this.isCmd(tok, '\\')) {
        this.next();
        this.parseOptional();
        cells.push(node('row', { items: cellItems }));
        rows.push(cells);
        cells = [];
        cellItems = [];
        continue;
      }
      if (this.isCmd(tok, 'end')) {
        this.next();
        this.parseRawGroup();
        break;
      }
      if (this.isCmd(tok, 'right') || this.isCmd(tok, 'mright') || this.isChar(tok, '}')) {
        // \end หายไป: หยุดเพื่อไม่ให้วนไม่จบ
        break;
      }
      this.next();
    }
    if (cellItems.length || cells.length) {
      cells.push(node('row', { items: cellItems }));
      rows.push(cells);
    }
    // ตัดแถวว่างท้ายสุดที่เกิดจาก \\ ก่อน \end
    while (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0].items.length === 0) rows.pop();
    var kind = MATRIX_ENVS.hasOwnProperty(name) ? name : 'matrix';
    var align = /cases/.test(kind) ? 'left' : 'center';
    var isAligned = /^(aligned|align\*?|split)$/.test(kind);
    var isGather = /^gather/.test(kind);
    var m;
    if (isAligned || isGather) {
      m = node('eqarr', { rows: rows });
    } else {
      m = node('matrix', { rows: rows, align: align });
    }
    var fence = MATRIX_ENVS[kind];
    if (fence[0] || fence[1]) {
      return node('delim', { open: fence[0], close: fence[1], body: node('row', { items: [m] }) });
    }
    return m;
  };

  // ---------------------------------------------------------------------------
  // ส่วนที่ 2: จัดกลุ่มหลังอ่านเสร็จ (วงเล็บ, ฟังก์ชัน, ตัวดำเนินการใหญ่)
  // ---------------------------------------------------------------------------

  function isRelation(n) {
    return n && n.type === 'op' && n.text.length === 1 && RELATIONS.indexOf(n.text) >= 0;
  }
  function isPlusMinus(n) {
    return n && n.type === 'op' && /^[+−±∓]$/.test(n.text);
  }
  function isDifferential(n) {
    return n && ((n.type === 'styled' && n.sty === 'p' && n.body.items.length === 1 && n.body.items[0].text === 'd') ||
      (n.type === 'ident' && n.text === 'd' && n.sty === 'p'));
  }

  // จับคู่วงเล็บธรรมดา ( ) [ ] { } ให้เป็นวงเล็บที่ขยายตามเนื้อหา (m:d)
  function groupFences(items) {
    var out = [];
    var i = 0;
    while (i < items.length) {
      var it = items[i];
      if (it.type === 'op' && OPEN_FENCES.indexOf(it.text) >= 0) {
        var close = CLOSE_FOR[it.text];
        var depth = 0;
        var j = i + 1;
        var found = -1;
        for (; j < items.length; j++) {
          var x = items[j];
          if (x.type !== 'op') continue;
          if (x.text === it.text) depth++;
          else if (x.text === close) {
            if (depth === 0) { found = j; break; }
            depth--;
          }
        }
        if (found > 0) {
          out.push(node('delim', { open: it.text, close: close, body: node('row', { items: items.slice(i + 1, found) }) }));
          i = found + 1;
          continue;
        }
      }
      out.push(it);
      i++;
    }
    return out;
  }

  function postProcessRow(row) {
    if (!row || row.type !== 'row') return row;
    var items = row.items.map(postProcessNode).filter(function (x) { return x; });
    items = groupFences(items);
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.type === 'funcname') {
        // ฟังก์ชันรับอาร์กิวเมนต์ 1 อะตอมถัดไป (ข้ามช่องว่าง)
        var k = i + 1;
        while (k < items.length && items[k].type === 'space') k++;
        var arg = null;
        if (k < items.length && !isRelation(items[k]) && !isPlusMinus(items[k]) && items[k].type !== 'align' && items[k].type !== 'newline') {
          arg = items[k];
          i = k; // อะตอมถัดไปถูกใช้เป็นอาร์กิวเมนต์แล้ว
        }
        it.arg = arg ? node('row', { items: [arg] }) : node('row', { items: [] });
        out.push(it);
        continue;
      }
      if (it.type === 'nary' && !it.body) {
        var isInt = INTEGRALS.indexOf(it.chr) >= 0;
        var body = [];
        var m = i + 1;
        for (; m < items.length; m++) {
          var y = items[m];
          if (isRelation(y) || y.type === 'align' || y.type === 'newline') break;
          if (y.type === 'op' && y.text === ',') break;
          if (!isInt && isPlusMinus(y) && body.length) break;
          if (isInt && isPlusMinus(y) && body.length && containsDifferential(body)) break;
          body.push(y);
          if (isInt && body.length >= 2 && isDifferential(body[body.length - 2])) break;
        }
        it.body = node('row', { items: body });
        i += body.length; // ข้ามอะตอมที่ถูกรวมเข้าไปในตัวดำเนินการแล้ว
        out.push(it);
        continue;
      }
      out.push(it);
    }
    row.items = out;
    return row;
  }

  function containsDifferential(list) {
    for (var i = 0; i < list.length; i++) if (isDifferential(list[i])) return true;
    return false;
  }

  function postProcessNode(n) {
    if (!n) return n;
    var keys = ['num', 'den', 'body', 'deg', 'sub', 'sup', 'base', 'lim', 'arg'];
    for (var i = 0; i < keys.length; i++) {
      var v = n[keys[i]];
      if (v && v.type === 'row') n[keys[i]] = postProcessRow(v);
      else if (v && v.type) n[keys[i]] = postProcessNode(v);
    }
    if (n.parts) n.parts = n.parts.map(postProcessRow);
    if (n.rows) n.rows = n.rows.map(function (r) { return r.map(postProcessRow); });
    if (n.type === 'row') return postProcessRow(n);
    return n;
  }

  function parseLatex(latex) {
    var p = new Parser(String(latex || ''));
    var rows = [];
    var row = p.parseRow([]);
    // ถ้ามีวงเล็บปิดเกิน ข้ามแล้วอ่านต่อ
    while (p.pos < p.toks.length) {
      p.next();
      row.items = row.items.concat(p.parseRow([]).items);
    }
    rows.push(row);
    return postProcessRow(row);
  }

  // ---------------------------------------------------------------------------
  // ส่วนที่ 3: สร้าง OMML จากโครงสร้างต้นไม้
  // ---------------------------------------------------------------------------

  function wFonts(font) {
    return '<w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:cs="' + font + '"/>';
  }

  function run(text, opt) {
    opt = opt || {};
    if (text === '' || text == null) return '';
    var mr = '';
    if (opt.nor) mr = '<m:nor/>';
    else {
      if (opt.scr) mr += '<m:scr m:val="' + opt.scr + '"/>';
      if (opt.sty) mr += '<m:sty m:val="' + opt.sty + '"/>';
    }
    var wr;
    if (opt.thai) {
      wr = '<w:rPr>' + wFonts(THAI_FONT) + '<w:lang w:val="th-TH" w:bidi="th-TH"/></w:rPr>';
    } else if (opt.nor) {
      wr = '';
    } else {
      wr = '<w:rPr><w:rFonts w:ascii="' + MATH_FONT + '" w:hAnsi="' + MATH_FONT + '"/></w:rPr>';
    }
    return '<m:r>' + (mr ? '<m:rPr>' + mr + '</m:rPr>' : '') + wr + '<m:t xml:space="preserve">' + esc(text) + '</m:t></m:r>';
  }

  function onOff(v) { return '<m:' + v + ' m:val="1"/>'; }

  function emitRow(row, ctx) {
    if (!row) return '';
    if (row.type !== 'row') return emit(row, ctx);
    var s = '';
    for (var i = 0; i < row.items.length; i++) s += emit(row.items[i], ctx);
    return s;
  }

  function wrap(tag, inner) {
    return inner ? '<m:' + tag + '>' + inner + '</m:' + tag + '>' : '<m:' + tag + '/>';
  }

  function emit(n, ctx) {
    ctx = ctx || {};
    if (!n) return '';
    switch (n.type) {
      case 'row':
        return emitRow(n, ctx);
      case 'ident':
        return run(n.text, { sty: ctx.sty || n.sty || null, scr: ctx.scr || null });
      case 'num':
        return run(n.text, { sty: ctx.sty === 'b' || ctx.sty === 'bi' ? 'b' : 'p', scr: ctx.scr || null });
      case 'op':
        return run(n.text, { sty: ctx.sty === 'b' || ctx.sty === 'bi' ? 'b' : 'p' });
      case 'space':
        return run(n.text, { sty: 'p' });
      case 'text':
        return run(n.text, { nor: true, thai: THAI_RE.test(n.text) });
      case 'align':
        return '';
      case 'newline':
        return '';
      case 'styled':
        if (n.scr === 'double-struck') return emitRow(doubleStruck(n.body), {});
        return emitRow(n.body, { sty: n.sty, scr: n.scr });
      case 'frac':
        return '<m:f>' + (n.noBar ? '<m:fPr><m:type m:val="noBar"/></m:fPr>' : '') +
          wrap('num', emitRow(n.num, ctx)) + wrap('den', emitRow(n.den, ctx)) + '</m:f>';
      case 'rad':
        if (n.deg && n.deg.items.length) {
          return '<m:rad>' + wrap('deg', emitRow(n.deg, ctx)) + wrap('e', emitRow(n.body, ctx)) + '</m:rad>';
        }
        return '<m:rad><m:radPr>' + onOff('degHide') + '</m:radPr><m:deg/>' + wrap('e', emitRow(n.body, ctx)) + '</m:rad>';
      case 'scripts': {
        var b = wrap('e', emit(n.base, ctx));
        if (n.sub && n.sup) return '<m:sSubSup>' + b + wrap('sub', emitRow(n.sub, ctx)) + wrap('sup', emitRow(n.sup, ctx)) + '</m:sSubSup>';
        if (n.sup) return '<m:sSup>' + b + wrap('sup', emitRow(n.sup, ctx)) + '</m:sSup>';
        return '<m:sSub>' + b + wrap('sub', emitRow(n.sub, ctx)) + '</m:sSub>';
      }
      case 'nary': {
        var isInt = INTEGRALS.indexOf(n.chr) >= 0;
        var loc = n.limits === true ? 'undOvr' : n.limits === false ? 'subSup' : (isInt ? 'subSup' : 'undOvr');
        var pr = '<m:chr m:val="' + esc(n.chr) + '"/><m:limLoc m:val="' + loc + '"/>';
        if (!n.sub) pr += onOff('subHide');
        if (!n.sup) pr += onOff('supHide');
        return '<m:nary><m:naryPr>' + pr + '</m:naryPr>' + wrap('sub', emitRow(n.sub, ctx)) + wrap('sup', emitRow(n.sup, ctx)) +
          wrap('e', emitRow(n.body, ctx)) + '</m:nary>';
      }
      case 'funcname': {
        var nameRun = run(n.name, { sty: 'p' });
        var fname;
        if (LIMFUNCS.indexOf(n.name) >= 0 && n.sub && !n.sup) {
          fname = '<m:limLow>' + wrap('e', nameRun) + wrap('lim', emitRow(n.sub, ctx)) + '</m:limLow>';
        } else if (n.sub && n.sup) {
          fname = '<m:sSubSup>' + wrap('e', nameRun) + wrap('sub', emitRow(n.sub, ctx)) + wrap('sup', emitRow(n.sup, ctx)) + '</m:sSubSup>';
        } else if (n.sup) {
          fname = '<m:sSup>' + wrap('e', nameRun) + wrap('sup', emitRow(n.sup, ctx)) + '</m:sSup>';
        } else if (n.sub) {
          fname = '<m:sSub>' + wrap('e', nameRun) + wrap('sub', emitRow(n.sub, ctx)) + '</m:sSub>';
        } else {
          fname = nameRun;
        }
        return '<m:func>' + wrap('fName', fname) + wrap('e', emitRow(n.arg, ctx)) + '</m:func>';
      }
      case 'delim': {
        var dpr = '';
        if (n.open !== '(') dpr += '<m:begChr m:val="' + esc(n.open) + '"/>';
        if (n.parts && n.parts.length > 1) dpr += '<m:sepChr m:val="|"/>';
        if (n.close !== ')') dpr += '<m:endChr m:val="' + esc(n.close) + '"/>';
        var es = '';
        var parts = n.parts && n.parts.length > 1 ? n.parts : [n.body];
        for (var i = 0; i < parts.length; i++) es += wrap('e', emitRow(parts[i], ctx));
        return '<m:d>' + (dpr ? '<m:dPr>' + dpr + '</m:dPr>' : '') + es + '</m:d>';
      }
      case 'matrix': {
        var cols = 1;
        n.rows.forEach(function (r) { if (r.length > cols) cols = r.length; });
        var mpr = '<m:mPr><m:mcs><m:mc><m:mcPr><m:count m:val="' + cols + '"/><m:mcJc m:val="' + n.align + '"/></m:mcPr></m:mc></m:mcs></m:mPr>';
        var body = '';
        n.rows.forEach(function (r) {
          body += '<m:mr>';
          for (var c = 0; c < cols; c++) body += wrap('e', r[c] ? emitRow(r[c], ctx) : '');
          body += '</m:mr>';
        });
        return '<m:m>' + mpr + body + '</m:m>';
      }
      case 'eqarr': {
        var eb = '';
        n.rows.forEach(function (r) {
          var parts = [];
          r.forEach(function (cell) { parts.push(emitRow(cell, ctx)); });
          eb += wrap('e', parts.join(''));
        });
        return '<m:eqArr>' + eb + '</m:eqArr>';
      }
      case 'acc':
        return '<m:acc><m:accPr><m:chr m:val="' + esc(n.chr) + '"/></m:accPr>' + wrap('e', emitRow(n.body, ctx)) + '</m:acc>';
      case 'bar':
        return '<m:bar><m:barPr><m:pos m:val="' + n.pos + '"/></m:barPr>' + wrap('e', emitRow(n.body, ctx)) + '</m:bar>';
      case 'groupchr':
        return '<m:groupChr><m:groupChrPr><m:chr m:val="' + esc(n.chr) + '"/><m:pos m:val="' + n.pos + '"/><m:vertJc m:val="' +
          (n.pos === 'bot' ? 'top' : 'bot') + '"/></m:groupChrPr>' + wrap('e', emitRow(n.body, ctx)) + '</m:groupChr>';
      case 'limlow':
        return '<m:limLow>' + wrap('e', emit(n.base, ctx)) + wrap('lim', emitRow(n.lim, ctx)) + '</m:limLow>';
      case 'limupp':
        return '<m:limUpp>' + wrap('e', emit(n.base, ctx)) + wrap('lim', emitRow(n.lim, ctx)) + '</m:limUpp>';
      case 'box':
        return '<m:borderBox>' + wrap('e', emitRow(n.body, ctx)) + '</m:borderBox>';
      case 'phant':
        return '<m:phant>' + wrap('e', emitRow(n.body, ctx)) + '</m:phant>';
      default:
        return '';
    }
  }

  // \mathbb{R} -> อักขระ ℝ โดยตรง (เปิดในโปรแกรมอื่นได้ถูกต้องกว่าการใช้ m:scr)
  var DS_BMP = { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' };
  function dsChar(ch) {
    if (DS_BMP[ch]) return DS_BMP[ch];
    if (/[A-Z]/.test(ch)) return String.fromCodePoint(0x1D538 + ch.charCodeAt(0) - 65);
    if (/[a-z]/.test(ch)) return String.fromCodePoint(0x1D552 + ch.charCodeAt(0) - 97);
    if (/[0-9]/.test(ch)) return String.fromCodePoint(0x1D7D8 + ch.charCodeAt(0) - 48);
    return ch;
  }
  function doubleStruck(row) {
    return node('row', { items: row.items.map(function (it) {
      if ((it.type === 'ident' || it.type === 'num') && it.text) {
        return node('ident', { text: Array.from(it.text).map(dsChar).join(''), sty: 'p' });
      }
      return it;
    }) });
  }

  var M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  var W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  /**
   * แปลง LaTeX เป็น <m:oMath> (ไม่มีการประกาศ namespace เพราะจะถูกใส่ในเอกสารที่ประกาศไว้แล้ว)
   */
  function latexToOmml(latex) {
    var tree = parseLatex(latex);
    return '<m:oMath>' + emitRow(tree, {}) + '</m:oMath>';
  }

  // ---------------------------------------------------------------------------
  // ส่วนที่ 4: OMML -> LaTeX (ทางสำรอง)
  // ---------------------------------------------------------------------------

  var REV = null;
  function reverseTable() {
    if (REV) return REV;
    REV = {};
    var add = function (tbl, spaceAfter) {
      Object.keys(tbl).forEach(function (k) {
        var ch = tbl[k];
        if (ch.length !== 1 && ch.length !== 2) return;
        if (!/^[a-zA-Z]+$/.test(k)) return;
        if (/^[\x00-\x7F]+$/.test(ch)) return;
        if (REV[ch] === undefined) REV[ch] = '\\' + k + (spaceAfter ? ' ' : '');
      });
    };
    // ลำดับมีผล: ชื่อที่มาก่อนจะถูกใช้
    REV['≤'] = '\\le '; REV['≥'] = '\\ge '; REV['≠'] = '\\ne '; REV['→'] = '\\to '; REV['∧'] = '\\land ';
    REV['∨'] = '\\lor '; REV['¬'] = '\\neg '; REV['⋅'] = '\\cdot '; REV['∅'] = '\\emptyset '; REV['…'] = '\\ldots ';
    REV['∣'] = '\\mid '; REV['∘'] = '\\circ '; REV['⊥'] = '\\perp '; REV['′'] = '\\prime ';
    add(GREEK, true);
    add(OPS, true);
    add(ORD, true);
    add(NARY, true);
    REV['−'] = '-'; REV['∗'] = '*'; REV['{'] = '\\{'; REV['}'] = '\\}'; REV['#'] = '\\#'; REV['%'] = '\\%';
    REV['&'] = '\\&'; REV['_'] = '\\_'; REV['$'] = '\\$'; REV['\\'] = '\\backslash '; REV[' '] = '~';
    REV[' '] = '\\,'; REV[' '] = '\\:'; REV[' '] = '\\;'; REV[' '] = '\\quad '; REV[' '] = '\\enspace ';
    REV['ℝ'] = '\\mathbb{R}'; REV['ℕ'] = '\\mathbb{N}'; REV['ℤ'] = '\\mathbb{Z}'; REV['ℚ'] = '\\mathbb{Q}'; REV['ℂ'] = '\\mathbb{C}';
    REV['‖'] = '\\Vert '; REV['⟨'] = '\\langle '; REV['⟩'] = '\\rangle ';
    return REV;
  }

  var REV_ACC = {
    '⃗': '\\vec', '⃖': '\\overleftarrow', '⃡': '\\overleftrightarrow', '̂': '\\hat', '^': '\\hat',
    '̅': '\\bar', '¯': '\\bar', '̇': '\\dot', '˙': '\\dot', '̈': '\\ddot', '⃛': '\\dddot',
    '̃': '\\tilde', '~': '\\tilde', '̌': '\\check', '̆': '\\breve', '́': '\\acute', '̀': '\\grave',
    '̊': '\\mathring', '→': '\\overrightarrow'
  };
  var REV_DELIM = {
    '(': '(', ')': ')', '[': '[', ']': ']', '{': '\\{', '}': '\\}', '|': '|', '‖': '\\Vert', '⟨': '\\langle',
    '⟩': '\\rangle', '⌊': '\\lfloor', '⌋': '\\rfloor', '⌈': '\\lceil', '⌉': '\\rceil', '': '.', '〈': '\\langle', '〉': '\\rangle'
  };
  var MATRIX_BY_FENCE = { '()': 'pmatrix', '[]': 'bmatrix', '{}': 'Bmatrix', '||': 'vmatrix', '‖‖': 'Vmatrix', '{': 'cases' };

  function local(el) { return el.localName || (el.nodeName || '').replace(/^.*:/, ''); }
  function mChildren(el, name) {
    var out = [];
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && c.namespaceURI === M_NS && (!name || local(c) === name)) out.push(c);
    }
    return out;
  }
  function mChild(el, name) { return mChildren(el, name)[0] || null; }
  function prop(el, prName, name, dflt) {
    var pr = el && mChild(el, prName);
    var p = pr && mChild(pr, name);
    if (!p) return dflt;
    var v = p.getAttributeNS(M_NS, 'val');
    if (v === null || v === undefined) v = p.getAttribute('m:val');
    return v === null || v === undefined ? (dflt === undefined ? '1' : dflt) : v;
  }
  function isOn(v) { return v === '1' || v === 'on' || v === 'true'; }

  function convChildren(el) {
    var s = '';
    for (var c = el ? el.firstChild : null; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      if (c.namespaceURI === M_NS) s += convEl(c);
      else if (local(c) === 'sdtContent' || local(c) === 'sdt' || local(c) === 'smartTag' || local(c) === 'ins' || local(c) === 'hyperlink') s += convChildren(c);
    }
    return s;
  }
  function arg(el) { return '{' + convChildren(el).trim() + '}'; }

  function runText(el) {
    var t = '';
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 1 && (local(c) === 't')) t += c.textContent;
    }
    return t;
  }

  function convRun(el) {
    var text = runText(el);
    if (!text) return '';
    var rpr = mChild(el, 'rPr');
    var nor = rpr && mChild(rpr, 'nor');
    // ช่องว่างในข้อความต้องคงไว้ จึงแทนด้วยอักขระพิเศษชั่วคราว (คืนค่าใน ommlToLatex)
    if (nor) return '\\text{' + text.replace(/[{}]/g, '\\$&').replace(/ /g, '\u0001') + '}';
    var sty = prop(el, 'rPr', 'sty', null);
    var scr = prop(el, 'rPr', 'scr', null);
    var rev = reverseTable();
    var out = '';
    var chars = Array.from(text);
    // ชื่อฟังก์ชันที่ไม่ได้อยู่ใน m:func เช่น "sin" ตัวตรง
    if (sty === 'p' && /^[a-zA-Z]{2,}$/.test(text)) {
      return FUNCS.indexOf(text) >= 0 ? '\\' + text + ' ' : '\\mathrm{' + text + '}';
    }
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var cpv = ch.codePointAt(0);
      if (/[a-zA-Z0-9]/.test(ch)) out += ch;
      else if (cpv >= 0x1D538 && cpv <= 0x1D56B) out += '\\mathbb{' + String.fromCharCode(cpv < 0x1D552 ? 65 + cpv - 0x1D538 : 97 + cpv - 0x1D552) + '}';
      else if (cpv >= 0x1D7D8 && cpv <= 0x1D7E1) out += '\\mathbb{' + (cpv - 0x1D7D8) + '}';
      else if (rev[ch] !== undefined) out += rev[ch];
      else if (ch === ' ') out += ' ';
      else out += ch;
    }
    if (scr === 'double-struck') return '\\mathbb{' + out + '}';
    if (scr === 'script') return '\\mathcal{' + out + '}';
    if (scr === 'fraktur') return '\\mathfrak{' + out + '}';
    if (sty === 'b') return '\\mathbf{' + out + '}';
    if (sty === 'bi') return '\\boldsymbol{' + out + '}';
    if (sty === 'p' && /^[a-zA-Z]+$/.test(out)) return '\\mathrm{' + out + '}';
    return out;
  }

  function convEl(el) {
    var name = local(el);
    var rev = reverseTable();
    switch (name) {
      case 'oMathPara':
      case 'oMath':
        return mChildren(el, 'oMath').length ? mChildren(el, 'oMath').map(convEl).join('\\\\ ') : convChildren(el);
      case 'r':
        return convRun(el);
      case 'f': {
        var type = prop(el, 'fPr', 'type', 'bar');
        var num = arg(mChild(el, 'num'));
        var den = arg(mChild(el, 'den'));
        if (type === 'noBar') return '\\genfrac{}{}{0pt}{}' + num + den;
        return '\\frac' + num + den;
      }
      case 'rad': {
        var hide = isOn(prop(el, 'radPr', 'degHide', '0'));
        var deg = mChild(el, 'deg');
        var degTex = deg ? convChildren(deg).trim() : '';
        return '\\sqrt' + (!hide && degTex ? '[' + degTex + ']' : '') + arg(mChild(el, 'e'));
      }
      case 'sSup':
        return wrapBase(convChildren(mChild(el, 'e'))) + '^' + arg(mChild(el, 'sup'));
      case 'sSub':
        return wrapBase(convChildren(mChild(el, 'e'))) + '_' + arg(mChild(el, 'sub'));
      case 'sSubSup':
        return wrapBase(convChildren(mChild(el, 'e'))) + '_' + arg(mChild(el, 'sub')) + '^' + arg(mChild(el, 'sup'));
      case 'sPre':
        return '{}_' + arg(mChild(el, 'sub')) + '^' + arg(mChild(el, 'sup')) + wrapBase(convChildren(mChild(el, 'e')));
      case 'nary': {
        var chr = prop(el, 'naryPr', 'chr', '∫');
        var cmd = rev[chr] ? rev[chr].trim() : chr;
        var s = cmd;
        if (!isOn(prop(el, 'naryPr', 'subHide', '0'))) {
          var sub = convChildren(mChild(el, 'sub')).trim();
          if (sub) s += '_{' + sub + '}';
        }
        if (!isOn(prop(el, 'naryPr', 'supHide', '0'))) {
          var sup = convChildren(mChild(el, 'sup')).trim();
          if (sup) s += '^{' + sup + '}';
        }
        return s + ' ' + convChildren(mChild(el, 'e'));
      }
      case 'func': {
        var fn = convChildren(mChild(el, 'fName')).trim();
        return fn + ' ' + convChildren(mChild(el, 'e'));
      }
      case 'limLow': {
        var base = convChildren(mChild(el, 'e')).trim();
        var lim = arg(mChild(el, 'lim'));
        if (/^\\(lim|max|min|sup|inf|liminf|limsup|det|gcd|Pr)$/.test(base)) return base + '_' + lim;
        if (/^\\underbrace/.test(base)) return base + '_' + lim;
        return '\\underset' + lim + '{' + base + '}';
      }
      case 'limUpp': {
        var b2 = convChildren(mChild(el, 'e')).trim();
        var l2 = arg(mChild(el, 'lim'));
        if (/^\\overbrace/.test(b2)) return b2 + '^' + l2;
        return '\\overset' + l2 + '{' + b2 + '}';
      }
      case 'groupChr': {
        var gc = prop(el, 'groupChrPr', 'chr', '⏟');
        var pos = prop(el, 'groupChrPr', 'pos', 'bot');
        return (gc === '⏞' || pos === 'top' ? '\\overbrace' : '\\underbrace') + arg(mChild(el, 'e'));
      }
      case 'acc': {
        var ac = prop(el, 'accPr', 'chr', '̂');
        return (REV_ACC[ac] || '\\hat') + arg(mChild(el, 'e'));
      }
      case 'bar': {
        var bp = prop(el, 'barPr', 'pos', 'bot');
        return (bp === 'top' ? '\\overline' : '\\underline') + arg(mChild(el, 'e'));
      }
      case 'd': {
        var beg = prop(el, 'dPr', 'begChr', '(');
        var end = prop(el, 'dPr', 'endChr', ')');
        var sep = prop(el, 'dPr', 'sepChr', '|');
        var es = mChildren(el, 'e');
        // เมทริกซ์ในวงเล็บ -> pmatrix/bmatrix/vmatrix/cases
        if (es.length === 1) {
          var inner = mChildren(es[0]);
          if (inner.length === 1 && local(inner[0]) === 'm') {
            var envName = MATRIX_BY_FENCE[beg + end];
            if (envName) return convMatrix(inner[0], envName);
          }
          if (inner.length === 1 && local(inner[0]) === 'eqArr' && beg === '{' && end === '') {
            return convEqArr(inner[0], 'cases');
          }
          if (inner.length === 1 && local(inner[0]) === 'f' && prop(inner[0], 'fPr', 'type', 'bar') === 'noBar' && beg === '(' && end === ')') {
            return '\\binom' + arg(mChild(inner[0], 'num')) + arg(mChild(inner[0], 'den'));
          }
        }
        var body = es.map(function (e) { return convChildren(e); }).join(' \\middle' + (REV_DELIM[sep] || '|') + ' ');
        return '\\left' + (REV_DELIM[beg] !== undefined ? REV_DELIM[beg] : beg) + ' ' + body +
          '\\right' + (REV_DELIM[end] !== undefined ? REV_DELIM[end] : end) + ' ';
      }
      case 'm':
        return convMatrix(el, 'matrix');
      case 'eqArr':
        return convEqArr(el, 'aligned');
      case 'box':
      case 'borderBox':
        return (name === 'borderBox' ? '\\boxed' : '') + arg(mChild(el, 'e'));
      case 'phant':
        return '\\phantom' + arg(mChild(el, 'e'));
      case 'e':
        return convChildren(el);
      default:
        return convChildren(el);
    }
  }

  function wrapBase(s) {
    s = s.trim();
    if (!s) return '{}';
    if (/^[a-zA-Z0-9]$/.test(s) || /^\\[a-zA-Z]+\s*$/.test(s) || /^\\[a-zA-Z]+\{[^{}]*\}$/.test(s)) return s;
    if (/^\\left/.test(s) && /\\right.?$/.test(s)) return s;
    return '{' + s + '}';
  }

  function convMatrix(el, env) {
    var rows = mChildren(el, 'mr').map(function (mr) {
      return mChildren(mr, 'e').map(function (e) { return convChildren(e).trim(); }).join(' & ');
    });
    return '\\begin{' + env + '}' + rows.join(' \\\\ ') + '\\end{' + env + '}';
  }

  function convEqArr(el, env) {
    var rows = mChildren(el, 'e').map(function (e) { return convChildren(e).trim(); });
    return '\\begin{' + env + '}' + rows.join(' \\\\ ') + '\\end{' + env + '}';
  }

  /**
   * แปลง OMML (หรือ OOXML ที่มี OMML อยู่ข้างใน) กลับเป็น LaTeX
   * ต้องมี DOMParser (มีในเบราว์เซอร์และใน Word)
   */
  function ommlToLatex(xml) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('OMML is not valid XML');
    var maths = doc.getElementsByTagNameNS(M_NS, 'oMath');
    if (!maths.length) return '';
    var parts = [];
    for (var i = 0; i < maths.length; i++) {
      // ข้าม oMath ที่ซ้อนอยู่ใน oMath อื่น
      var p = maths[i].parentNode;
      var nested = false;
      while (p) { if (p.namespaceURI === M_NS && local(p) === 'oMath') { nested = true; break; } p = p.parentNode; }
      if (!nested) parts.push(convEl(maths[i]));
    }
    return parts.join(' ').replace(/\s+/g, ' ').replace(/\s+([}^_])/g, '$1').replace(/\u0001/g, ' ').trim();
  }

  global.ThaiMathConvert = {
    latexToOmml: latexToOmml,
    ommlToLatex: ommlToLatex,
    parseLatex: parseLatex,
    THAI_FONT: THAI_FONT,
    M_NS: M_NS,
    W_NS: W_NS
  };
})(typeof window !== 'undefined' ? window : globalThis);
