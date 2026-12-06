/*
 * mathjax-config.js — ตั้งค่า MathJax 3.2.2 (ต้องโหลดก่อน vendor/mathjax/tex-svg-full.js)
 * MathJax ใช้วาดสมการเป็นรูปแบบ LaTeX (ฟอนต์ตระกูล Computer Modern)
 */
window.MathJax = {
  tex: {
    // คำสั่งที่ MathLive ใช้ แต่ MathJax ไม่รู้จัก
    macros: {
      degree: '{^\\circ}',
      differentialD: '\\mathrm{d}',
      capitalDifferentialD: '\\mathrm{D}',
      exponentialE: '\\mathrm{e}',
      imaginaryI: '\\mathrm{i}',
      mleft: '\\left',
      mright: '\\right',
      placeholder: ['{}', 1],
      R: '\\mathbb{R}',
      N: '\\mathbb{N}',
      Z: '\\mathbb{Z}',
      Q: '\\mathbb{Q}',
      C: '\\mathbb{C}'
    }
  },
  svg: {
    fontCache: 'none',        // ให้รูปแต่ละรูปมีเส้นตัวอักษรครบในตัวเอง
    mtextInheritFont: true    // ข้อความใน \text{} ใช้ฟอนต์ที่กำหนด (วาดทั้งคำ สระไทยไม่ลอย)
  },
  startup: {
    typeset: false            // ไม่ต้องค้นหาสมการในหน้าเว็บเอง
  }
};
