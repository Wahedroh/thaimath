/*
 * render.js — วาดสมการ LaTeX เป็นรูป PNG แบบ LaTeX ด้วย MathJax
 *
 *   ThaiMathRender.render(latex, { display: true|false, fontPt: 12 })
 *     -> Promise<{ base64, widthPt, heightPt, depthPt }>
 *
 *   base64   : รูป PNG (ไม่มีส่วนหัว data:)
 *   widthPt  : ความกว้างในเอกสาร หน่วย point
 *   heightPt : ความสูงในเอกสาร หน่วย point
 *   depthPt  : ส่วนที่อยู่ใต้เส้นบรรทัด (ใช้เลื่อนรูปลงให้ตรงแนวข้อความ)
 */
(function (global) {
  'use strict';

  // ฟอนต์ของข้อความใน \text{} (มีอักษรไทย) ตัวแรกที่มีในเครื่องจะถูกใช้
  var TEXT_FONTS = '"TH Sarabun New", Thonburi, Sarabun, "Noto Sans Thai", "Leelawadee UI", sans-serif';
  var PX_PER_PT = 8;   // ความละเอียดของรูป: 8 พิกเซลต่อ point = 576 dpi พิมพ์ออกมาคมชัด
  var PAD_PT = 0.5;    // ขอบว่างรอบสมการ กันเส้นขอบตัวอักษรถูกตัด

  function ready() {
    if (!global.MathJax || !global.MathJax.startup || !global.MathJax.startup.promise) {
      return Promise.reject(new Error('MATHJAX_NOT_LOADED'));
    }
    return global.MathJax.startup.promise;
  }

  function toSvg(latex, display) {
    var container = global.MathJax.tex2svg(latex, { display: !!display, family: TEXT_FONTS });
    var svg = container.querySelector('svg');
    var err = svg && svg.querySelector('[data-mml-node="merror"]');
    if (err) {
      var e = new Error('LATEX_ERROR');
      e.detail = err.getAttribute('data-mjx-error') || err.textContent;
      throw e;
    }
    return svg;
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('IMAGE_RENDER_FAILED')); };
      img.src = src;
    });
  }

  function render(latex, opts) {
    opts = opts || {};
    var fontPt = opts.fontPt > 0 ? opts.fontPt : 12;
    return ready().then(function () {
      var svg = toSvg(latex, opts.display);
      // viewBox ของ MathJax ใช้หน่วย 1/1000 em
      var vb = svg.viewBox.baseVal;
      var widthEm = vb.width / 1000;
      var heightEm = vb.height / 1000;
      var hEx = parseFloat(svg.getAttribute('height')) || 1;
      var vaEx = parseFloat(svg.style.verticalAlign) || 0;
      var emPerEx = heightEm / hEx;
      var depthEm = Math.max(0, -vaEx * emPerEx);

      var widthPt = widthEm * fontPt + 2 * PAD_PT;
      var heightPt = heightEm * fontPt + 2 * PAD_PT;
      var depthPt = depthEm * fontPt + PAD_PT;
      var wPx = Math.ceil(widthPt * PX_PER_PT);
      var hPx = Math.ceil(heightPt * PX_PER_PT);

      // ปรับ SVG ให้มีขนาดเป็นพิกเซล ขอบว่าง และสีดำ
      var padEm = PAD_PT / fontPt * 1000;
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svg.setAttribute('viewBox', [vb.x - padEm, vb.y - padEm, vb.width + 2 * padEm, vb.height + 2 * padEm].join(' '));
      svg.setAttribute('width', String(wPx));
      svg.setAttribute('height', String(hPx));
      svg.setAttribute('color', '#000000');
      svg.style.verticalAlign = '';
      var xml = new XMLSerializer().serializeToString(svg);
      var src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);

      return loadImage(src).then(function (img) {
        var canvas = document.createElement('canvas');
        canvas.width = wPx;
        canvas.height = hPx;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, wPx, hPx);
        var dataUrl = canvas.toDataURL('image/png');
        return {
          base64: dataUrl.slice(dataUrl.indexOf(',') + 1),
          widthPt: widthPt,
          heightPt: heightPt,
          depthPt: depthPt
        };
      });
    });
  }

  global.ThaiMathRender = { render: render, TEXT_FONTS: TEXT_FONTS };
})(typeof window !== 'undefined' ? window : globalThis);
