/*
 * commands.js — คำสั่งของปุ่ม "เรียงเลขสมการใหม่" บน Ribbon
 * ชื่อฟังก์ชันต้องตรงกับ <FunctionName> ใน manifest.xml
 */
(function () {
  'use strict';

  function renumberEquations(event) {
    window.ThaiMathWord.renumber()
      .catch(function (err) {
        if (window.console) console.error('ThaiMath renumber failed', err);
      })
      .then(function () {
        // ต้องเรียก completed() เสมอ ไม่เช่นนั้น Word จะรอไม่จบ
        if (event && typeof event.completed === 'function') event.completed();
      });
  }

  // วิธีเดิม: Word เรียกฟังก์ชันจากชื่อใน global scope
  window.renumberEquations = renumberEquations;

  Office.onReady(function () {
    // วิธีใหม่: ผูกชื่อผ่าน Office.actions ถ้า Word รุ่นนั้นรองรับ
    if (Office.actions && typeof Office.actions.associate === 'function') {
      Office.actions.associate('renumberEquations', renumberEquations);
    }
  });
})();
