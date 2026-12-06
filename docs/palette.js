/*
 * palette.js — รายการปุ่มในแผงสัญลักษณ์ของ ThaiMath
 *
 * แต่ละปุ่มมี
 *   latex : โค้ดที่จะใส่ลงในช่องสมการ
 *           #@ = ตำแหน่งของสิ่งที่เลือกอยู่ (ถ้าไม่ได้เลือกอะไร จะเป็นช่องว่างให้กรอก)
 *           #? = ช่องว่างให้กรอก (placeholder) กด Tab เพื่อไปช่องถัดไป
 *   show  : (ไม่บังคับ) LaTeX ที่ใช้วาดรูปบนปุ่ม ถ้าไม่ใส่จะใช้ latex แทน
 *   tip   : คำอธิบายเมื่อชี้เมาส์ [ไทย, อังกฤษ]
 */
(function (global) {
  'use strict';

  var B = '\\square'; // กล่องว่างที่ใช้วาดบนปุ่ม (□)

  var structures = [
    { latex: '\\frac{#@}{#?}', show: '\\frac{' + B + '}{' + B + '}', tip: ['เศษส่วน', 'Fraction'] },
    { latex: '\\sqrt{#@}', show: '\\sqrt{' + B + '}', tip: ['รากที่สอง', 'Square root'] },
    { latex: '\\sqrt[#?]{#@}', show: '\\sqrt[' + B + ']{' + B + '}', tip: ['รากที่ n', 'n-th root'] },
    { latex: '#@^{#?}', show: B + '^{' + B + '}', tip: ['ยกกำลัง', 'Superscript'] },
    { latex: '#@_{#?}', show: B + '_{' + B + '}', tip: ['ตัวห้อย', 'Subscript'] },
    { latex: '#@_{#?}^{#?}', show: B + '_{' + B + '}^{' + B + '}', tip: ['ตัวห้อยและยกกำลัง', 'Sub- and superscript'] },
    { latex: '\\left(#@\\right)', show: '\\left(' + B + '\\right)', tip: ['วงเล็บ ( ) ปรับขนาด', 'Parentheses'] },
    { latex: '\\left[#@\\right]', show: '\\left[' + B + '\\right]', tip: ['วงเล็บ [ ] ปรับขนาด', 'Brackets'] },
    { latex: '\\left\\{#@\\right\\}', show: '\\left\\{' + B + '\\right\\}', tip: ['วงเล็บปีกกา { } ปรับขนาด', 'Braces'] },
    { latex: '\\left|#@\\right|', show: '\\left|' + B + '\\right|', tip: ['ค่าสัมบูรณ์', 'Absolute value'] },
    { latex: '\\left\\lVert#@\\right\\rVert', show: '\\left\\lVert' + B + '\\right\\rVert', tip: ['นอร์ม', 'Norm'] },
    { latex: '\\left\\langle#@\\right\\rangle', show: '\\left\\langle' + B + '\\right\\rangle', tip: ['วงเล็บมุม', 'Angle brackets'] },
    { latex: '\\left\\lfloor#@\\right\\rfloor', show: '\\left\\lfloor' + B + '\\right\\rfloor', tip: ['ฟังก์ชันพื้น', 'Floor'] },
    { latex: '\\left\\lceil#@\\right\\rceil', show: '\\left\\lceil' + B + '\\right\\rceil', tip: ['ฟังก์ชันเพดาน', 'Ceiling'] },
    { latex: '\\overline{#@}', show: '\\overline{' + B + '}', tip: ['ขีดบน', 'Overline'] },
    { latex: '\\underline{#@}', show: '\\underline{' + B + '}', tip: ['ขีดล่าง', 'Underline'] },
    { latex: '\\vec{#@}', show: '\\vec{' + B + '}', tip: ['เวกเตอร์', 'Vector'] },
    { latex: '\\overrightarrow{#@}', show: '\\overrightarrow{AB}', tip: ['เวกเตอร์ (ลูกศรยาว)', 'Vector (long arrow)'] },
    { latex: '\\hat{#@}', show: '\\hat{' + B + '}', tip: ['หมวก (เวกเตอร์หนึ่งหน่วย)', 'Hat'] },
    { latex: '\\bar{#@}', show: '\\bar{' + B + '}', tip: ['ขีดบนสั้น (ค่าเฉลี่ย)', 'Bar'] },
    { latex: '\\dot{#@}', show: '\\dot{' + B + '}', tip: ['จุดบน', 'Dot'] },
    { latex: '\\tilde{#@}', show: '\\tilde{' + B + '}', tip: ['ตัวหนอน', 'Tilde'] },
    { latex: '\\binom{#?}{#?}', show: '\\binom{' + B + '}{' + B + '}', tip: ['สัมประสิทธิ์ทวินาม', 'Binomial'] },
    { latex: '\\underbrace{#@}_{#?}', show: '\\underbrace{' + B + '}_{' + B + '}', tip: ['ปีกกาล่าง', 'Underbrace'] }
  ];

  var operators = [
    { latex: '\\sum_{#?}^{#?}#?', show: '\\sum_{' + B + '}^{' + B + '}', tip: ['ผลรวม', 'Summation'] },
    { latex: '\\prod_{#?}^{#?}#?', show: '\\prod_{' + B + '}^{' + B + '}', tip: ['ผลคูณ', 'Product'] },
    { latex: '\\int #?\\,\\mathrm{d}#?', show: '\\int ' + B + '\\,\\mathrm{d}x', tip: ['ปริพันธ์ไม่จำกัดเขต', 'Indefinite integral'] },
    { latex: '\\int_{#?}^{#?}#?\\,\\mathrm{d}#?', show: '\\int_{' + B + '}^{' + B + '}', tip: ['ปริพันธ์จำกัดเขต', 'Definite integral'] },
    { latex: '\\iint_{#?}#?\\,\\mathrm{d}A', show: '\\iint_{' + B + '}', tip: ['ปริพันธ์สองชั้น', 'Double integral'] },
    { latex: '\\iiint_{#?}#?\\,\\mathrm{d}V', show: '\\iiint_{' + B + '}', tip: ['ปริพันธ์สามชั้น', 'Triple integral'] },
    { latex: '\\oint_{#?}#?', show: '\\oint_{' + B + '}', tip: ['ปริพันธ์ตามเส้นปิด', 'Contour integral'] },
    { latex: '\\lim_{#?\\to #?}#?', show: '\\lim_{x\\to a}', tip: ['ลิมิต', 'Limit'] },
    { latex: '\\frac{\\mathrm{d}}{\\mathrm{d}#?}#?', show: '\\frac{\\mathrm{d}}{\\mathrm{d}x}', tip: ['อนุพันธ์', 'Derivative'] },
    { latex: '\\frac{\\mathrm{d}#?}{\\mathrm{d}#?}', show: '\\frac{\\mathrm{d}y}{\\mathrm{d}x}', tip: ['อนุพันธ์ dy/dx', 'Derivative dy/dx'] },
    { latex: '\\frac{\\partial #?}{\\partial #?}', show: '\\frac{\\partial f}{\\partial x}', tip: ['อนุพันธ์ย่อย', 'Partial derivative'] },
    { latex: '\\log_{#?}#?', show: '\\log_{' + B + '}', tip: ['ลอการิทึมฐาน', 'Logarithm with base'] },
    { latex: '\\log #?', show: '\\log', tip: ['ลอการิทึมฐานสิบ', 'Logarithm'] },
    { latex: '\\ln #?', show: '\\ln', tip: ['ลอการิทึมธรรมชาติ', 'Natural logarithm'] },
    { latex: 'e^{#?}', show: 'e^{' + B + '}', tip: ['เลขชี้กำลังฐาน e', 'Exponential'] },
    { latex: '\\sin #?', show: '\\sin', tip: ['ไซน์', 'Sine'] },
    { latex: '\\cos #?', show: '\\cos', tip: ['โคไซน์', 'Cosine'] },
    { latex: '\\tan #?', show: '\\tan', tip: ['แทนเจนต์', 'Tangent'] },
    { latex: '\\csc #?', show: '\\csc', tip: ['โคเซแคนต์', 'Cosecant'] },
    { latex: '\\sec #?', show: '\\sec', tip: ['เซแคนต์', 'Secant'] },
    { latex: '\\cot #?', show: '\\cot', tip: ['โคแทนเจนต์', 'Cotangent'] },
    { latex: '\\arcsin #?', show: '\\arcsin', tip: ['อาร์กไซน์', 'Arcsine'] },
    { latex: '\\arccos #?', show: '\\arccos', tip: ['อาร์กโคไซน์', 'Arccosine'] },
    { latex: '\\arctan #?', show: '\\arctan', tip: ['อาร์กแทนเจนต์', 'Arctangent'] }
  ];

  function grid(env, rows, cols) {
    var r = [];
    for (var i = 0; i < rows; i++) {
      var c = [];
      for (var j = 0; j < cols; j++) c.push('#?');
      r.push(c.join('&'));
    }
    return '\\begin{' + env + '}' + r.join('\\\\') + '\\end{' + env + '}';
  }
  function gridShow(env, rows, cols) {
    return grid(env, rows, cols).replace(/#\?/g, B);
  }

  var matrices = [
    { latex: grid('pmatrix', 2, 2), show: gridShow('pmatrix', 2, 2), tip: ['เมทริกซ์ 2×2', '2×2 matrix'] },
    { latex: grid('pmatrix', 3, 3), show: gridShow('pmatrix', 3, 3), tip: ['เมทริกซ์ 3×3', '3×3 matrix'] },
    { latex: grid('bmatrix', 2, 2), show: gridShow('bmatrix', 2, 2), tip: ['เมทริกซ์ 2×2 วงเล็บเหลี่ยม', '2×2 matrix (brackets)'] },
    { latex: grid('bmatrix', 3, 3), show: gridShow('bmatrix', 3, 3), tip: ['เมทริกซ์ 3×3 วงเล็บเหลี่ยม', '3×3 matrix (brackets)'] },
    { latex: grid('pmatrix', 2, 1), show: gridShow('pmatrix', 2, 1), tip: ['เวกเตอร์คอลัมน์ 2 มิติ', 'Column vector (2)'] },
    { latex: grid('pmatrix', 3, 1), show: gridShow('pmatrix', 3, 1), tip: ['เวกเตอร์คอลัมน์ 3 มิติ', 'Column vector (3)'] },
    { latex: grid('vmatrix', 2, 2), show: gridShow('vmatrix', 2, 2), tip: ['ดีเทอร์มิแนนต์ 2×2', '2×2 determinant'] },
    { latex: grid('vmatrix', 3, 3), show: gridShow('vmatrix', 3, 3), tip: ['ดีเทอร์มิแนนต์ 3×3', '3×3 determinant'] },
    { latex: grid('cases', 2, 2), show: gridShow('cases', 2, 2), tip: ['ฟังก์ชันเป็นช่วง 2 กรณี', 'Cases (2)'] },
    { latex: grid('cases', 3, 2), show: gridShow('cases', 3, 2), tip: ['ฟังก์ชันเป็นช่วง 3 กรณี', 'Cases (3)'] }
  ];

  // [คำสั่ง LaTeX, อักขระ Unicode]
  var greekPairs = [
    ['\\alpha', 'α'], ['\\beta', 'β'], ['\\gamma', 'γ'], ['\\delta', 'δ'], ['\\epsilon', 'ϵ'], ['\\varepsilon', 'ε'],
    ['\\zeta', 'ζ'], ['\\eta', 'η'], ['\\theta', 'θ'], ['\\vartheta', 'ϑ'], ['\\iota', 'ι'], ['\\kappa', 'κ'],
    ['\\lambda', 'λ'], ['\\mu', 'μ'], ['\\nu', 'ν'], ['\\xi', 'ξ'], ['\\pi', 'π'], ['\\rho', 'ρ'],
    ['\\sigma', 'σ'], ['\\tau', 'τ'], ['\\upsilon', 'υ'], ['\\phi', 'ϕ'], ['\\varphi', 'φ'], ['\\chi', 'χ'],
    ['\\psi', 'ψ'], ['\\omega', 'ω'],
    ['\\Gamma', 'Γ'], ['\\Delta', 'Δ'], ['\\Theta', 'Θ'], ['\\Lambda', 'Λ'], ['\\Xi', 'Ξ'], ['\\Pi', 'Π'],
    ['\\Sigma', 'Σ'], ['\\Upsilon', 'Υ'], ['\\Phi', 'Φ'], ['\\Psi', 'Ψ'], ['\\Omega', 'Ω']
  ];

  var symbolPairs = [
    ['\\pm', '±'], ['\\mp', '∓'], ['\\times', '×'], ['\\div', '÷'], ['\\cdot', '⋅'], ['\\circ', '∘'],
    ['\\le', '≤'], ['\\ge', '≥'], ['\\ne', '≠'], ['\\approx', '≈'], ['\\equiv', '≡'], ['\\sim', '∼'],
    ['\\cong', '≅'], ['\\propto', '∝'], ['\\ll', '≪'], ['\\gg', '≫'],
    ['\\infty', '∞'], ['\\in', '∈'], ['\\notin', '∉'], ['\\ni', '∋'], ['\\subset', '⊂'], ['\\subseteq', '⊆'],
    ['\\supset', '⊃'], ['\\supseteq', '⊇'], ['\\cup', '∪'], ['\\cap', '∩'], ['\\setminus', '∖'], ['\\emptyset', '∅'],
    ['\\forall', '∀'], ['\\exists', '∃'], ['\\neg', '¬'], ['\\land', '∧'], ['\\lor', '∨'],
    ['\\to', '→'], ['\\leftarrow', '←'], ['\\leftrightarrow', '↔'], ['\\Rightarrow', '⇒'], ['\\Leftarrow', '⇐'],
    ['\\Leftrightarrow', '⇔'], ['\\mapsto', '↦'], ['\\uparrow', '↑'], ['\\downarrow', '↓'],
    ['\\therefore', '∴'], ['\\because', '∵'], ['\\angle', '∠'], ['\\degree', '°'], ['\\perp', '⊥'], ['\\parallel', '∥'],
    ['\\triangle', '△'], ['\\partial', '∂'], ['\\nabla', '∇'],
    ['\\mathbb{R}', 'ℝ'], ['\\mathbb{N}', 'ℕ'], ['\\mathbb{Z}', 'ℤ'], ['\\mathbb{Q}', 'ℚ'], ['\\mathbb{C}', 'ℂ'],
    ['\\ldots', '…'], ['\\cdots', '⋯'], ['\\vdots', '⋮'], ['\\ddots', '⋱'], ['\\prime', '′']
  ];

  function pairsToItems(pairs) {
    return pairs.map(function (p) {
      return { latex: p[0], show: p[0], tip: [p[1] + '  ' + p[0], p[1] + '  ' + p[0]] };
    });
  }

  global.ThaiMathPalette = {
    tabs: [
      { id: 'structures', items: structures },
      { id: 'operators', items: operators },
      { id: 'matrices', items: matrices },
      { id: 'greek', items: pairsToItems(greekPairs) },
      { id: 'symbols', items: pairsToItems(symbolPairs) }
    ],
    greekPairs: greekPairs,
    symbolPairs: symbolPairs
  };
})(typeof window !== 'undefined' ? window : globalThis);
