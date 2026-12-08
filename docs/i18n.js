/*
 * i18n.js — ข้อความบนหน้าจอ ภาษาไทยและอังกฤษ
 * ใส่ data-i18n="คีย์" ที่ element ใน HTML แล้วเรียก ThaiMathI18n.apply()
 * ใส่ data-i18n-title="คีย์" เพื่อแปลข้อความที่แสดงเมื่อชี้เมาส์
 */
(function (global) {
  'use strict';

  var STRINGS = {
    th: {
      appTitle: 'WahedType',
      langButton: 'EN',
      langButtonTitle: 'Switch to English',
      tab_structures: 'โครงสร้าง',
      tab_operators: 'ตัวดำเนินการ',
      tab_matrices: 'เมทริกซ์',
      tab_greek: 'กรีก',
      tab_symbols: 'สัญลักษณ์',
      editorLabel: 'สมการ',
      textMode: 'ก ข้อความ',
      textModeTitle: 'สลับโหมดข้อความเพื่อพิมพ์ภาษาไทย (\\text{...})',
      textModeOn: 'ก ข้อความ: เปิด',
      modeLabel: 'รูปแบบ',
      mode_inline: 'ในบรรทัด',
      mode_display: 'แยกบรรทัด',
      mode_numbered: 'มีเลขกำกับ',
      insert: 'แทรกสมการ',
      update: 'อัปเดตสมการ',
      editSelected: 'แก้ไขสมการที่เลือก',
      cancelEdit: 'ยกเลิกการแก้ไข',
      renumber: 'เรียงเลขสมการใหม่',
      clear: 'ล้าง',
      shortcuts: 'คีย์ลัด: ⌘↩ แทรก/อัปเดต · Esc ยกเลิกการแก้ไข · ⌃1 ⌃2 ⌃3 เปลี่ยนรูปแบบ',
      editingBanner: 'กำลังแก้ไขสมการที่เลือก',
      loading: 'กำลังโหลด...',
      ready: 'พร้อมใช้งาน',
      notInWord: 'เปิดหน้านี้นอก Word: ใช้ได้เฉพาะช่องแก้ไขสมการ',
      unsupported: 'Word รุ่นนี้ไม่รองรับ WordApi 1.3 กรุณาอัปเดต Microsoft Word',
      empty: 'ยังไม่มีสมการให้แทรก',
      inserted: 'แทรกสมการแล้ว',
      updated: 'อัปเดตสมการแล้ว',
      noSelection: 'ไม่พบสมการ WahedType ตรงตำแหน่งเคอร์เซอร์ คลิกที่สมการในเอกสารก่อน',
      loadedFromStore: 'เปิดสมการเพื่อแก้ไขแล้ว',
      loadedFromOmml: 'เปิดสมการแล้ว (แปลงจากสมการในเอกสาร เพราะไม่พบโค้ดเดิม ตรวจความถูกต้องก่อนอัปเดต)',
      canceled: 'ยกเลิกการแก้ไขแล้ว',
      renumbered: 'เรียงเลขสมการใหม่แล้ว: {n} สมการ',
      error: 'เกิดข้อผิดพลาด: {msg}',
      equationGone: 'ไม่พบสมการเดิมในเอกสาร (อาจถูกลบไปแล้ว) กด "ยกเลิกการแก้ไข" แล้วแทรกใหม่',
      latexError: 'สมการไม่ถูกต้อง: {msg}',
      renderFailed: 'สร้างรูปสมการไม่สำเร็จ ลองปิดแผงแล้วเปิดใหม่',
      latexNotFound: 'ไม่พบโค้ดของสมการนี้ (ข้อความแทนรูปถูกลบหรือแก้ไป) จึงเปิดแก้ไขไม่ได้'
    },
    en: {
      appTitle: 'WahedType',
      langButton: 'ไทย',
      langButtonTitle: 'เปลี่ยนเป็นภาษาไทย',
      tab_structures: 'Structures',
      tab_operators: 'Operators',
      tab_matrices: 'Matrices',
      tab_greek: 'Greek',
      tab_symbols: 'Symbols',
      editorLabel: 'Equation',
      textMode: 'Aa Text',
      textModeTitle: 'Toggle text mode to type Thai or words (\\text{...})',
      textModeOn: 'Aa Text: on',
      modeLabel: 'Style',
      mode_inline: 'Inline',
      mode_display: 'Display',
      mode_numbered: 'Numbered',
      insert: 'Insert equation',
      update: 'Update equation',
      editSelected: 'Edit selected equation',
      cancelEdit: 'Cancel editing',
      renumber: 'Renumber equations',
      clear: 'Clear',
      shortcuts: 'Shortcuts: ⌘↩ insert/update · Esc cancel editing · ⌃1 ⌃2 ⌃3 change style',
      editingBanner: 'Editing the selected equation',
      loading: 'Loading...',
      ready: 'Ready',
      notInWord: 'Opened outside Word: only the editor works',
      unsupported: 'This version of Word does not support WordApi 1.3. Please update Microsoft Word.',
      empty: 'There is no equation to insert',
      inserted: 'Equation inserted',
      updated: 'Equation updated',
      noSelection: 'No WahedType equation at the cursor. Click an equation in the document first.',
      loadedFromStore: 'Equation opened for editing',
      loadedFromOmml: 'Equation opened (rebuilt from the document because its original code was not found; check it before updating)',
      canceled: 'Editing canceled',
      renumbered: 'Renumbered {n} equations',
      error: 'Error: {msg}',
      equationGone: 'The original equation is no longer in the document. Click "Cancel editing" and insert it again.',
      latexError: 'Invalid equation: {msg}',
      renderFailed: 'Could not create the equation image. Try closing and reopening the pane.',
      latexNotFound: 'The code of this equation was not found (its alt text was removed or changed), so it cannot be edited.'
    }
  };

  var KEY = 'thaimath.lang';
  var lang = 'th';
  try {
    var saved = global.localStorage && localStorage.getItem(KEY);
    if (saved === 'th' || saved === 'en') lang = saved;
  } catch (e) { /* localStorage ใช้ไม่ได้ ใช้ภาษาไทย */ }

  function t(key, vars) {
    var s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    }
    return s;
  }

  function apply(root) {
    root = root || document;
    var els = root.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-i18n'));
    var tips = root.querySelectorAll('[data-i18n-title]');
    for (var j = 0; j < tips.length; j++) tips[j].title = t(tips[j].getAttribute('data-i18n-title'));
    document.documentElement.lang = lang;
  }

  function setLang(l) {
    lang = l === 'en' ? 'en' : 'th';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ข้าม */ }
    apply();
  }

  global.ThaiMathI18n = {
    t: t,
    apply: apply,
    setLang: setLang,
    getLang: function () { return lang; },
    toggle: function () { setLang(lang === 'th' ? 'en' : 'th'); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
