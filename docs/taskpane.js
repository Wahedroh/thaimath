/*
 * taskpane.js — การทำงานของแผง ThaiMath
 * ต้องโหลดหลัง mathlive.min.js, i18n.js, palette.js, convert.js, word.js, MathJax และ render.js
 */
(function () {
  'use strict';

  var I = window.ThaiMathI18n;
  var P = window.ThaiMathPalette;
  var WD = window.ThaiMathWord;
  var RD = window.ThaiMathRender;

  var state = {
    mode: 'inline',      // รูปแบบที่เลือกอยู่: inline | display | numbered
    editing: null,       // { id, mode } เมื่อกำลังแก้ไขสมการเดิม
    tab: 'structures',
    inWord: false,
    busy: false
  };
  var mf = null;
  var markupCache = {};

  function $(id) { return document.getElementById(id); }

  function setStatus(msg, kind) {
    var el = $('status');
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }

  function showError(err) {
    var code = err && err.message ? err.message : String(err);
    if (window.console) console.error(err);
    if (code === 'EQUATION_GONE' || code === 'EQUATION_NOT_FOUND_AFTER_INSERT' || code === 'TABLE_NOT_FOUND') {
      setStatus(I.t('equationGone'), 'err');
      return;
    }
    if (code === 'LATEX_ERROR') {
      setStatus(I.t('latexError', { msg: err.detail || '' }), 'err');
      return;
    }
    if (code === 'IMAGE_RENDER_FAILED' || code === 'MATHJAX_NOT_LOADED') {
      setStatus(I.t('renderFailed'), 'err');
      return;
    }
    if (code === 'LATEX_NOT_FOUND') {
      setStatus(I.t('latexNotFound'), 'err');
      return;
    }
    var detail = code;
    if (err && err.debugInfo && err.debugInfo.errorLocation) detail += ' (' + err.debugInfo.errorLocation + ')';
    setStatus(I.t('error', { msg: detail }), 'err');
  }

  // ---------------------------------------------------------------------------
  // ช่องแก้ไขสมการ (MathLive)
  // ---------------------------------------------------------------------------

  function createMathField() {
    var MFE = window.MathfieldElement;
    MFE.soundsDirectory = null;   // ไม่ใช้เสียง
    mf = new MFE();
    mf.mathVirtualKeyboardPolicy = 'manual';
    mf.smartMode = false;
    $('mfHost').appendChild(mf);
    mf.addEventListener('mode-change', updateTextModeButton);
    mf.addEventListener('focus', updateTextModeButton);
    mf.addEventListener('beforeinput', thaiToTextMode, true);
    if (mf.shadowRoot && window.MutationObserver) {
      new MutationObserver(function () { joinThaiMarks(mf.shadowRoot); })
        .observe(mf.shadowRoot, { childList: true, subtree: true, characterData: true });
    }
  }

  // พิมพ์อักษรไทยในโหมดสมการ: เปลี่ยนเป็นโหมดข้อความให้เอง อักษรไทยจะได้เป็นตัวตรงและอยู่ใน \text{}
  // (ถ้าไม่เปลี่ยน อักษรไทยแต่ละตัวจะกลายเป็นตัวแปรตัวเอียง และวรรณยุกต์แยกจากพยัญชนะ)
  var THAI_CHAR = /[\u0E00-\u0E7F]/;
  function thaiToTextMode(e) {
    if (mf.mode !== 'math' || e.inputType !== 'insertText' || !e.data || !THAI_CHAR.test(e.data)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    mf.executeCommand(['switchMode', 'text']);
    mf.insert(e.data, { mode: 'text', focus: true });
    updateTextModeButton();
  }

  // MathLive วาดอักษรในโหมดข้อความเป็นชิ้นละ 1 ตัว แต่ WebKit (Word for Mac) ไม่รวมสระบน/ล่าง
  // และวรรณยุกต์เข้ากับพยัญชนะที่อยู่คนละชิ้น จึงเห็นเป็น ก◌่ ฟังก์ชันนี้ย้ายเครื่องหมายเหล่านี้
  // ไปต่อท้ายชิ้นก่อนหน้า (แก้เฉพาะการแสดงผลในช่องแก้ไข ไม่เปลี่ยนโค้ด LaTeX)
  var THAI_MARKS = /^[\u0E31\u0E33-\u0E3A\u0E47-\u0E4E]+$/;
  function joinThaiMarks(root) {
    var spans = root.querySelectorAll('span.ML__text');
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      if (s.childElementCount !== 0 || !THAI_MARKS.test(s.textContent)) continue;
      var prev = s.previousElementSibling;
      // ข้ามชิ้นที่ว่างแล้ว และเคอร์เซอร์ (ML__text-caret)
      while (prev && (prev.classList.contains('ML__text-caret') || (prev.classList.contains('ML__text') && prev.textContent === ''))) {
        prev = prev.previousElementSibling;
      }
      if (!prev || !prev.classList.contains('ML__text') || prev.childElementCount !== 0) continue;
      prev.textContent += s.textContent;
      s.textContent = '';
    }
  }

  function updateTextModeButton() {
    var on = mf && mf.mode === 'text';
    var btn = $('textModeBtn');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = I.t(on ? 'textModeOn' : 'textMode');
  }

  function toggleTextMode() {
    mf.focus();
    mf.executeCommand(['switchMode', mf.mode === 'text' ? 'math' : 'text']);
    updateTextModeButton();
  }

  function currentLatex() {
    return mf.getValue('latex-without-placeholders').trim();
  }

  // ---------------------------------------------------------------------------
  // แผงสัญลักษณ์
  // ---------------------------------------------------------------------------

  function markup(latex) {
    if (!markupCache[latex]) {
      try {
        markupCache[latex] = window.MathLive.convertLatexToMarkup(latex);
      } catch (e) {
        markupCache[latex] = latex;
      }
    }
    return markupCache[latex];
  }

  function renderTabs() {
    var nav = $('tabs');
    nav.innerHTML = '';
    P.tabs.forEach(function (tab) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', tab.id === state.tab ? 'true' : 'false');
      b.textContent = I.t('tab_' + tab.id);
      b.addEventListener('click', function () {
        state.tab = tab.id;
        renderTabs();
        renderPalette();
      });
      nav.appendChild(b);
    });
  }

  function renderPalette() {
    var box = $('palette');
    box.innerHTML = '';
    var tab = P.tabs.filter(function (x) { return x.id === state.tab; })[0];
    var langIndex = I.getLang() === 'th' ? 0 : 1;
    tab.items.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.title = item.tip[langIndex];
      b.innerHTML = markup(item.show || item.latex);
      // ไม่ให้ปุ่มแย่งโฟกัสจากช่องสมการ (ข้อความที่เลือกไว้จะไม่หาย)
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { insertTemplate(item.latex); });
      box.appendChild(b);
    });
  }

  function insertTemplate(latex) {
    if (mf.mode === 'text') mf.executeCommand(['switchMode', 'math']);
    mf.insert(latex, { selectionMode: 'placeholder', focus: true, format: 'latex' });
    updateTextModeButton();
  }

  // ---------------------------------------------------------------------------
  // รูปแบบสมการ
  // ---------------------------------------------------------------------------

  function setMode(mode) {
    state.mode = mode;
    var radios = document.querySelectorAll('input[name="mode"]');
    for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === mode;
  }

  // ---------------------------------------------------------------------------
  // คำสั่งหลัก
  // ---------------------------------------------------------------------------

  function setBusy(b) {
    state.busy = b;
    ['insertBtn', 'editBtn', 'renumberBtn', 'cancelBtn'].forEach(function (id) { $(id).disabled = b; });
  }

  function requireWord() {
    if (!state.inWord) {
      setStatus(I.t('notInWord'), 'err');
      return false;
    }
    return true;
  }

  function commit() {
    if (state.busy || !requireWord()) return;
    var latex = currentLatex();
    if (!latex) { setStatus(I.t('empty'), 'err'); return; }
    setBusy(true);
    // วาดสมการเป็นรูปแบบ LaTeX ตามขนาดตัวอักษรตรงเคอร์เซอร์ แล้วจึงแทรกลง Word
    var job = WD.getFontSize().then(function (fontPt) {
      return RD.render(latex, { display: state.mode !== 'inline', fontPt: fontPt });
    }).then(function (img) {
      if (state.editing) {
        return WD.updateEquation(state.editing.id, state.editing.mode, state.mode, latex, img).then(function () {
          setStatus(I.t('updated'), 'ok');
          leaveEditing();
        });
      }
      return WD.insertEquation(latex, state.mode, img).then(function () {
        setStatus(I.t('inserted'), 'ok');
        mf.value = '';
      });
    });
    job.catch(showError).then(function () {
      setBusy(false);
      mf.focus();
    });
  }

  function editSelected() {
    if (state.busy || !requireWord()) return;
    setBusy(true);
    WD.loadSelectedEquation().then(function (r) {
      if (!r) {
        setStatus(I.t('noSelection'), 'err');
        return;
      }
      state.editing = { id: r.id, mode: r.mode };
      setMode(r.mode);
      mf.value = r.latex;
      enterEditingUi();
      setStatus(I.t(r.source === 'omml' ? 'loadedFromOmml' : 'loadedFromStore'), r.source === 'omml' ? '' : 'ok');
    }).catch(showError).then(function () {
      setBusy(false);
      mf.focus();
    });
  }

  function enterEditingUi() {
    $('editingBanner').hidden = false;
    $('cancelBtn').hidden = false;
    $('insertLabel').setAttribute('data-i18n', 'update');
    $('insertLabel').textContent = I.t('update');
  }

  function leaveEditing() {
    state.editing = null;
    $('editingBanner').hidden = true;
    $('cancelBtn').hidden = true;
    $('insertLabel').setAttribute('data-i18n', 'insert');
    $('insertLabel').textContent = I.t('insert');
    mf.value = '';
  }

  function cancelEditing() {
    if (!state.editing) return;
    leaveEditing();
    setStatus(I.t('canceled'));
    mf.focus();
  }

  function renumber() {
    if (state.busy || !requireWord()) return;
    setBusy(true);
    WD.renumber().then(function (n) {
      setStatus(I.t('renumbered', { n: n }), 'ok');
    }).catch(showError).then(function () { setBusy(false); });
  }

  // ---------------------------------------------------------------------------
  // คีย์ลัด (ทำงานเมื่อโฟกัสอยู่ในแผงเท่านั้น)
  // ---------------------------------------------------------------------------

  function inMathField(e) {
    var path = e.composedPath ? e.composedPath() : [];
    return path.indexOf(mf) >= 0;
  }

  function onKeyDown(e) {
    // ⌘↩ แทรกหรืออัปเดต
    if (e.metaKey && !e.ctrlKey && (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter')) {
      e.preventDefault();
      e.stopPropagation();
      commit();
      return;
    }
    // ⌃1 ⌃2 ⌃3 เปลี่ยนรูปแบบ
    if (e.ctrlKey && !e.metaKey && !e.altKey && /^Digit[123]$/.test(e.code)) {
      e.preventDefault();
      e.stopPropagation();
      setMode(['inline', 'display', 'numbered'][Number(e.code.slice(5)) - 1]);
      return;
    }
    // Esc ยกเลิกการแก้ไข (และไม่ให้ MathLive เข้าโหมดพิมพ์ LaTeX)
    if (e.key === 'Escape') {
      if (state.editing) {
        e.preventDefault();
        e.stopPropagation();
        cancelEditing();
        return;
      }
      if (inMathField(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    // Tab ไปช่องว่างถัดไป (Shift+Tab ย้อนกลับ)
    if (e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey && inMathField(e)) {
      if (mf.getValue('latex').indexOf('\\placeholder') >= 0) {
        var moved = mf.executeCommand(e.shiftKey ? 'moveToPreviousPlaceholder' : 'moveToNextPlaceholder');
        if (moved) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // เริ่มทำงาน
  // ---------------------------------------------------------------------------

  function bindUi() {
    $('langBtn').addEventListener('click', function () {
      I.toggle();
      renderTabs();
      renderPalette();
      updateTextModeButton();
      if (state.editing) $('insertLabel').textContent = I.t('update');
    });
    $('textModeBtn').addEventListener('mousedown', function (e) { e.preventDefault(); });
    $('textModeBtn').addEventListener('click', toggleTextMode);
    $('clearBtn').addEventListener('click', function () { mf.value = ''; mf.focus(); });
    $('insertBtn').addEventListener('click', commit);
    $('editBtn').addEventListener('click', editSelected);
    $('cancelBtn').addEventListener('click', cancelEditing);
    $('renumberBtn').addEventListener('click', renumber);
    var radios = document.querySelectorAll('input[name="mode"]');
    for (var i = 0; i < radios.length; i++) {
      radios[i].addEventListener('change', function (e) { if (e.target.checked) state.mode = e.target.value; });
    }
    document.addEventListener('keydown', onKeyDown, true);
  }

  function start() {
    I.apply();
    createMathField();
    renderTabs();
    renderPalette();
    bindUi();
    updateTextModeButton();
    setStatus(I.t('loading'));

    if (typeof Office === 'undefined') {
      setStatus(I.t('notInWord'));
      return;
    }
    Office.onReady(function (info) {
      if (info && info.host === Office.HostType.Word) {
        if (!WD.supports('WordApi', '1.3')) {
          setStatus(I.t('unsupported'), 'err');
          return;
        }
        state.inWord = true;
        setStatus(I.t('ready'));
      } else {
        setStatus(I.t('notInWord'));
      }
      mf.focus();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  // ให้ไฟล์ทดสอบเรียกใช้ได้
  window.ThaiMathPane = { commit: commit, editSelected: editSelected, cancelEditing: cancelEditing, setMode: setMode, state: state, getField: function () { return mf; } };
})();
