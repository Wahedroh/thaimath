/*
 * word.js — ส่วนที่ทำงานกับเอกสาร Word ของ ThaiMath
 *
 * สมการแต่ละอันเป็นรูป PNG แบบ LaTeX (วาดโดย render.js) ห่อด้วย content control
 *   inline   : <w:sdt tag="mtx:inline:<id>">  รูป (เลื่อนลงให้ตรงแนวบรรทัด) </w:sdt>
 *   display  : <w:sdt tag="mtx:display:<id>"> รูป </w:sdt> ในย่อหน้าจัดกึ่งกลาง
 *   numbered : ตารางไร้เส้น 3 ช่อง [ ว่าง | sdt "mtx:numbered:<id>" + รูป | sdt "mtxn:<id>" ( SEQ ) ]
 *
 * ที่เก็บ LaTeX
 *   1) Custom XML Part namespace "urn:thaimath:equations" (WordApi 1.4)
 *   2) ถ้าไม่รองรับ ใช้ Office.context.document.settings คีย์ "eq_<id>"
 *   3) ข้อความแทนรูป (alt text) ของรูปสมการ ขึ้นต้นด้วย "ThaiMath LaTeX: " ติดไปกับรูปเวลาคัดลอกไปไฟล์อื่น
 *   4) สมการแบบเดิม (สมการของ Word ที่แทรกด้วยรุ่นก่อน) แปลง OMML กลับเป็น LaTeX
 */
(function (global) {
  'use strict';

  var NS = 'urn:thaimath:equations';
  var TAG_MAIN = 'mtx';
  var TAG_NUM = 'mtxn';
  var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  var WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  var A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  var PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
  var R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var DESCR_PREFIX = 'ThaiMath LaTeX: ';
  var IMG_REL = 'rIdThaiMathImg';
  var EMU_PER_PT = 12700;

  // ---------------------------------------------------------------------------
  // สร้าง OOXML (ส่วนนี้ไม่ต้องใช้ Word ทดสอบใน Node.js ได้)
  // ---------------------------------------------------------------------------

  function newId() {
    var s = '';
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  // w:id ของ content control และ bookmark ต้องเป็นตัวเลข
  function numId() {
    return String(Math.floor(Math.random() * 2000000000) + 1);
  }

  function mainTag(mode, id) { return TAG_MAIN + ':' + mode + ':' + id; }
  function numTag(id) { return TAG_NUM + ':' + id; }

  function parseTag(tag) {
    if (!tag) return null;
    var m = /^mtx:(inline|display|numbered):([a-z0-9]+)$/.exec(tag);
    if (m) return { kind: 'main', mode: m[1], id: m[2] };
    m = /^mtxn:([a-z0-9]+)$/.exec(tag);
    if (m) return { kind: 'number', mode: 'numbered', id: m[1] };
    return null;
  }

  function sdtPr(tag) {
    return '<w:sdtPr><w:alias w:val="WahedType"/><w:tag w:val="' + tag + '"/><w:id w:val="' + numId() + '"/></w:sdtPr>';
  }

  // รูปสมการแบบ inline (อยู่ในบรรทัดข้อความ)
  // eq = { latex, img: { widthPt, heightPt, depthPt, base64 } }
  function pictureRun(eq, lowerToBaseline) {
    var img = eq.img;
    var cx = Math.max(1, Math.round(img.widthPt * EMU_PER_PT));
    var cy = Math.max(1, Math.round(img.heightPt * EMU_PER_PT));
    var pid = numId();
    var descr = escXml(DESCR_PREFIX + eq.latex.replace(/[\r\n]+/g, ' '));
    // w:position หน่วยครึ่ง point ค่าติดลบ = เลื่อนลง ให้เส้นฐานของสมการตรงกับเส้นบรรทัด
    var rPr = lowerToBaseline && img.depthPt > 0 ? '<w:rPr><w:position w:val="' + (-Math.round(img.depthPt * 2)) + '"/></w:rPr>' : '';
    return '<w:r>' + rPr + '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/>' +
      '<wp:docPr id="' + pid + '" name="WahedType ' + pid + '" descr="' + descr + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic><a:graphicData uri="' + PIC + '"><pic:pic>' +
      '<pic:nvPicPr><pic:cNvPr id="0" name="thaimath.png" descr="' + descr + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + IMG_REL + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  }

  // sdt ระดับข้อความ (run-level) ที่ห่อรูปสมการ
  function equationSdt(mode, id, eq) {
    return '<w:sdt>' + sdtPr(mainTag(mode, id)) + '<w:sdtContent>' + pictureRun(eq, mode === 'inline') + '</w:sdtContent></w:sdt>';
  }

  // เนื้อในช่องเลขสมการ: ( SEQ Equation )
  function numberRuns(n) {
    var text = n == null ? '?' : String(n);
    return '<w:r><w:t>(</w:t></w:r>' +
      '<w:fldSimple w:instr=" SEQ Equation \\* ARABIC "><w:r><w:rPr><w:noProof/></w:rPr><w:t>' + text + '</w:t></w:r></w:fldSimple>' +
      '<w:r><w:t>)</w:t></w:r>';
  }

  function numberSdt(id, n) {
    return '<w:sdt>' + sdtPr(numTag(id)) + '<w:sdtContent>' + numberRuns(n) + '</w:sdtContent></w:sdt>';
  }

  var NO_BORDERS = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>' +
    '<w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';

  function cell(widthPct, inner) {
    return '<w:tc><w:tcPr><w:tcW w:w="' + widthPct + '" w:type="pct"/><w:vAlign w:val="center"/></w:tcPr>' + inner + '</w:tc>';
  }

  function numberedTable(id, eq, n) {
    var bmId = numId();
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:jc w:val="center"/>' + NO_BORDERS +
      '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>' +
      '<w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="900"/><w:gridCol w:w="7200"/><w:gridCol w:w="900"/></w:tblGrid><w:tr>' +
      cell(500, '<w:p><w:pPr><w:spacing w:before="60" w:after="60"/></w:pPr></w:p>') +
      cell(4000, '<w:p><w:pPr><w:spacing w:before="60" w:after="60"/><w:jc w:val="center"/></w:pPr>' + equationSdt('numbered', id, eq) + '</w:p>') +
      cell(500, '<w:p><w:pPr><w:spacing w:before="60" w:after="60"/><w:jc w:val="right"/></w:pPr>' +
        '<w:bookmarkStart w:id="' + bmId + '" w:name="_mtx' + id + '"/>' + numberSdt(id, n) + '<w:bookmarkEnd w:id="' + bmId + '"/></w:p>') +
      '</w:tr></w:tbl>';
  }

  /**
   * สร้างเนื้อหา <w:body> ของสมการตามรูปแบบ
   */
  function bodyFor(mode, id, eq, n) {
    if (mode === 'inline') return '<w:p>' + equationSdt('inline', id, eq) + '</w:p>';
    if (mode === 'display') return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr>' + equationSdt('display', id, eq) + '</w:p>';
    return numberedTable(id, eq, n);
  }

  // img (ไม่บังคับ) = รูป PNG ที่ต้องแนบไปกับแพ็กเกจ
  function pkg(bodyXml, img) {
    var imageParts = '';
    if (img) {
      imageParts =
        '<pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="' + IMG_REL + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/thaimath.png"/>' +
        '</Relationships></pkg:xmlData></pkg:part>' +
        '<pkg:part pkg:name="/word/media/thaimath.png" pkg:contentType="image/png" pkg:compression="store"><pkg:binaryData>' +
        img.base64 + '</pkg:binaryData></pkg:part>';
    }
    return '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' +
      '<pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships></pkg:xmlData></pkg:part>' +
      '<pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData>' +
      '<w:document xmlns:w="' + W + '" xmlns:m="' + M + '" xmlns:wp="' + WP + '" xmlns:a="' + A + '" xmlns:pic="' + PIC +
      '" xmlns:r="' + R + '"><w:body>' + bodyXml + '</w:body></w:document>' +
      '</pkg:xmlData></pkg:part>' + imageParts + '</pkg:package>';
  }

  // ---------------------------------------------------------------------------
  // ตัวช่วยเรื่องความสามารถของ Word
  // ---------------------------------------------------------------------------

  function supports(set, ver) {
    try {
      return !!(global.Office && Office.context && Office.context.requirements &&
        Office.context.requirements.isSetSupported(set, ver));
    } catch (e) {
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // ที่เก็บ LaTeX
  // ---------------------------------------------------------------------------

  function escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function storeXml(map) {
    var s = '<?xml version="1.0" encoding="UTF-8"?><equations xmlns="' + NS + '" version="1">';
    Object.keys(map).forEach(function (id) {
      s += '<eq id="' + escXml(id) + '" mode="' + escXml(map[id].mode || '') + '">' + escXml(map[id].latex) + '</eq>';
    });
    return s + '</equations>';
  }

  function parseStoreXml(xml) {
    var map = {};
    if (!xml) return map;
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var eqs = doc.getElementsByTagNameNS(NS, 'eq');
    for (var i = 0; i < eqs.length; i++) {
      map[eqs[i].getAttribute('id')] = { latex: eqs[i].textContent, mode: eqs[i].getAttribute('mode') };
    }
    return map;
  }

  // อ่านทั้งหมด คืน { part, map }
  function loadStore(context) {
    if (!supports('WordApi', '1.4')) {
      return Promise.resolve({ part: null, map: null });
    }
    var parts = context.document.customXmlParts.getByNamespace(NS);
    parts.load('items');
    return context.sync().then(function () {
      if (!parts.items.length) return { part: null, map: {} };
      var part = parts.items[0];
      var xml = part.getXml();
      return context.sync().then(function () {
        return { part: part, map: parseStoreXml(xml.value) };
      });
    });
  }

  function saveSetting(key, value) {
    return new Promise(function (resolve) {
      var s = Office.context.document.settings;
      if (value === null) s.remove(key);
      else s.set(key, value);
      s.saveAsync(function () { resolve(); });
    });
  }

  function storeLatex(context, id, mode, latex) {
    return loadStore(context).then(function (st) {
      if (st.map === null) {
        return saveSetting('eq_' + id, JSON.stringify({ latex: latex, mode: mode }));
      }
      st.map[id] = { latex: latex, mode: mode };
      var xml = storeXml(st.map);
      if (st.part) st.part.setXml(xml);
      else context.document.customXmlParts.add(xml);
      return context.sync();
    });
  }

  function readLatex(context, id) {
    return loadStore(context).then(function (st) {
      if (st.map && st.map[id]) return st.map[id].latex;
      // ทางสำรอง: settings (ไฟล์ที่สร้างตอนเครื่องไม่รองรับ WordApi 1.4)
      try {
        var raw = Office.context.document.settings.get('eq_' + id);
        if (raw) return JSON.parse(raw).latex;
      } catch (e) { /* ไม่มีข้อมูล */ }
      return null;
    });
  }

  // ลบรายการที่ไม่มีสมการในเอกสารแล้ว
  function pruneStore(context, liveIds) {
    return loadStore(context).then(function (st) {
      if (!st.map || !st.part) return null;
      var changed = false;
      Object.keys(st.map).forEach(function (id) {
        if (!liveIds[id]) { delete st.map[id]; changed = true; }
      });
      if (changed) st.part.setXml(storeXml(st.map));
      return context.sync();
    });
  }

  // ---------------------------------------------------------------------------
  // ค้นหาสมการ
  // ---------------------------------------------------------------------------

  function allThaiMathControls(context) {
    var ccs = context.document.contentControls;
    ccs.load('items/tag');
    return context.sync().then(function () {
      return ccs.items.filter(function (cc) { return parseTag(cc.tag); });
    });
  }

  function findMain(context, id) {
    return allThaiMathControls(context).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var t = parseTag(list[i].tag);
        if (t.kind === 'main' && t.id === id) return list[i];
      }
      return null;
    });
  }

  /**
   * หาสมการ ThaiMath ที่เคอร์เซอร์อยู่หรือที่ถูกเลือก
   * คืน { cc, info } หรือ null
   */
  function getSelectedEquation(context) {
    var sel = context.document.getSelection();
    var parent = sel.parentContentControlOrNullObject;
    parent.load('tag');
    var inside = sel.contentControls;
    inside.load('items/tag');
    return context.sync().then(function () {
      var cc = null;
      if (!parent.isNullObject && parseTag(parent.tag)) cc = parent;
      if (!cc) {
        for (var i = 0; i < inside.items.length; i++) {
          if (parseTag(inside.items[i].tag)) { cc = inside.items[i]; break; }
        }
      }
      if (!cc) return null;
      var info = parseTag(cc.tag);
      if (info.kind === 'number') {
        return findMain(context, info.id).then(function (main) {
          return main ? { cc: main, info: parseTag(main.tag) } : null;
        });
      }
      return { cc: cc, info: info };
    });
  }

  // ---------------------------------------------------------------------------
  // แทรกและตรวจย่อหน้าว่างที่เกินมา
  // ---------------------------------------------------------------------------

  function paragraphCount(context) {
    var ps = context.document.body.paragraphs;
    ps.load('items/text');
    return context.sync().then(function () { return ps.items.length; });
  }

  // ถ้าจำนวนย่อหน้าเพิ่มมากกว่าที่ควร ลบย่อหน้าว่างที่ติดกับสมการ
  function removeExtraEmptyParagraph(context, id, mode, before, expected) {
    return paragraphCount(context).then(function (after) {
      if (after - before <= expected) return null;
      return findMain(context, id).then(function (cc) {
        if (!cc) return null;
        var anchor;
        if (mode === 'numbered') {
          var tbl = cc.parentTableOrNullObject;
          tbl.load('isNullObject');
          return context.sync().then(function () {
            if (tbl.isNullObject) return null;
            var afterP = tbl.getRange('After').paragraphs.getFirstOrNullObject();
            afterP.load('text,tableNestingLevel');
            return context.sync().then(function () {
              if (!afterP.isNullObject && afterP.text === '' && afterP.tableNestingLevel === 0) {
                var nextP = afterP.getNextOrNullObject();
                nextP.load('isNullObject');
                return context.sync().then(function () {
                  // เก็บย่อหน้าสุดท้ายของเอกสารไว้ เพราะ Word ต้องมีย่อหน้าหลังตาราง
                  if (!nextP.isNullObject) { afterP.delete(); return context.sync(); }
                  return null;
                });
              }
              return null;
            });
          });
        }
        anchor = cc.paragraphs.getFirst();
        var nxt = anchor.getNextOrNullObject();
        nxt.load('text,tableNestingLevel');
        var prv = anchor.getPreviousOrNullObject();
        prv.load('text,tableNestingLevel');
        return context.sync().then(function () {
          if (!nxt.isNullObject && nxt.text === '' && nxt.tableNestingLevel === 0) {
            var after2 = nxt.getNextOrNullObject();
            after2.load('isNullObject');
            return context.sync().then(function () {
              if (!after2.isNullObject) { nxt.delete(); return context.sync(); }
              return null;
            });
          }
          if (!prv.isNullObject && prv.text === '' && prv.tableNestingLevel === 0) {
            prv.delete();
            return context.sync();
          }
          return null;
        });
      });
    });
  }

  /**
   * แทรกสมการใหม่ที่ตำแหน่งเคอร์เซอร์
   */
  function insertEquation(latex, mode, img) {
    var eq = { latex: latex, img: img };
    return Word.run(function (context) {
      var id = newId();
      var before = 0;
      var sel = context.document.getSelection();
      var parent = sel.parentContentControlOrNullObject;
      parent.load('tag');
      var para = sel.paragraphs.getFirst();
      para.load('text,tableNestingLevel');
      return paragraphCount(context).then(function (c) {
        before = c;
        return context.sync();
      }).then(function () {
        var target = sel;
        // ถ้าเคอร์เซอร์อยู่ในสมการเดิม ให้แทรกต่อท้ายสมการนั้น ไม่ซ้อนกัน
        if (!parent.isNullObject && parseTag(parent.tag)) target = parent.getRange('After');
        var expected = 0;
        if (mode === 'inline') {
          target.insertOoxml(pkg(bodyFor('inline', id, eq), eq.img), 'Replace');
          return context.sync().then(function () { return expected; });
        }
        // display / numbered: ใช้ย่อหน้าของตัวเอง
        var targetPara;
        if (para.text.trim() === '' && (parent.isNullObject || !parseTag(parent.tag))) {
          targetPara = para;
        } else {
          targetPara = para.insertParagraph('', 'After');
          expected += 1;
        }
        if (mode === 'display') {
          targetPara.getRange('Start').insertOoxml(pkg(bodyFor('display', id, eq), eq.img), 'Replace');
        } else {
          targetPara.getRange('Start').insertOoxml(pkg(bodyFor('numbered', id, eq, null), eq.img), 'Replace');
          expected += 3; // ย่อหน้าในเซลล์ทั้ง 3 ช่อง
        }
        return context.sync().then(function () { return expected; });
      }).then(function (expected) {
        return removeExtraEmptyParagraph(context, id, mode, before, expected);
      }).then(function () {
        return findMain(context, id);
      }).then(function (cc) {
        if (!cc) throw new Error('EQUATION_NOT_FOUND_AFTER_INSERT');
        if (mode === 'display') {
          cc.paragraphs.getFirst().alignment = 'Centered';
        }
        if (mode === 'inline') cc.getRange('After').select();
        return context.sync();
      }).then(function () {
        return storeLatex(context, id, mode, latex);
      }).then(function () {
        if (mode === 'numbered') return renumberInContext(context);
        return null;
      }).then(function () {
        return id;
      });
    });
  }

  /**
   * อัปเดตสมการเดิม (id เดิม) ถ้ารูปแบบเปลี่ยน จะลบของเดิมแล้วสร้างใหม่ที่ตำแหน่งเดิม
   */
  function updateEquation(id, oldMode, newMode, latex, img) {
    var eq = { latex: latex, img: img };
    return Word.run(function (context) {
      var newIdForCopy = null;
      return allThaiMathControls(context).then(function (list) {
        // ถ้ามี id ซ้ำ (คัดลอกสมการในไฟล์เดียวกัน) ให้สมการที่แก้ใช้ id ใหม่
        var sameId = list.filter(function (cc) { var t = parseTag(cc.tag); return t.kind === 'main' && t.id === id; });
        if (sameId.length > 1) newIdForCopy = newId();
        return getSelectedEquation(context);
      }).then(function (selected) {
        var cc = selected && selected.info.id === id ? selected.cc : null;
        if (!cc) {
          return findMain(context, id).then(function (found) {
            if (!found) throw new Error('EQUATION_GONE');
            return found;
          });
        }
        return cc;
      }).then(function (cc) {
        var useId = newIdForCopy || id;
        if (oldMode === newMode) {
          if (newMode === 'numbered' && newIdForCopy) {
            // ต้องเปลี่ยน tag ของช่องเลขด้วย จึงสร้างตารางใหม่ทั้งตาราง
            return replaceStructure(context, cc, oldMode, newMode, useId, eq);
          }
          cc.getRange('Whole').insertOoxml(pkg('<w:p>' + equationSdt(newMode, useId, eq) + '</w:p>', eq.img), 'Replace');
          return context.sync().then(function () { return useId; });
        }
        return replaceStructure(context, cc, oldMode, newMode, useId, eq);
      }).then(function (useId) {
        return storeLatex(context, useId, newMode, latex).then(function () { return useId; });
      }).then(function (useId) {
        if (oldMode === 'numbered' || newMode === 'numbered') {
          return renumberInContext(context).then(function () { return useId; });
        }
        return useId;
      });
    });
  }

  function replaceStructure(context, cc, oldMode, newMode, id, eq) {
    var before = 0;
    return paragraphCount(context).then(function (c) {
      before = c;
      var holder; // ย่อหน้าว่างที่จะใส่สมการใหม่
      var expected = 0;
      if (oldMode === 'numbered') {
        var tbl = cc.parentTableOrNullObject;
        tbl.load('isNullObject');
        return context.sync().then(function () {
          if (tbl.isNullObject) throw new Error('TABLE_NOT_FOUND');
          holder = tbl.insertParagraph('', 'After');
          tbl.delete();
          expected = 1 - 3;
          return context.sync().then(function () { return { holder: holder, expected: expected }; });
        });
      }
      var para = cc.paragraphs.getFirst();
      if (oldMode === 'display') {
        cc.delete(false);
        holder = para;
        expected = 0;
      } else {
        // inline -> display/numbered: ย่อหน้าใหม่ต่อจากย่อหน้าเดิม
        holder = para.insertParagraph('', 'After');
        cc.delete(false);
        expected = 1;
      }
      return context.sync().then(function () { return { holder: holder, expected: expected }; });
    }).then(function (h) {
      var expected = h.expected;
      if (newMode === 'inline') {
        h.holder.getRange('Start').insertOoxml(pkg(bodyFor('inline', id, eq), eq.img), 'Replace');
      } else if (newMode === 'display') {
        h.holder.getRange('Start').insertOoxml(pkg(bodyFor('display', id, eq), eq.img), 'Replace');
      } else {
        h.holder.getRange('Start').insertOoxml(pkg(bodyFor('numbered', id, eq, null), eq.img), 'Replace');
        expected += 3;
      }
      return context.sync().then(function () {
        return removeExtraEmptyParagraph(context, id, newMode, before, expected);
      }).then(function () { return id; });
    });
  }

  function unescXml(s) {
    return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(+d); })
      .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
      .replace(/&amp;/g, '&');
  }

  // หา LaTeX จากข้อความแทนรูป (descr) ของรูปสมการใน OOXML
  function latexFromDescr(ooxml) {
    var re = /\sdescr="([^"]*)"/g;
    var m;
    while ((m = re.exec(ooxml))) {
      var d = unescXml(m[1]);
      if (d.indexOf(DESCR_PREFIX) === 0) return d.slice(DESCR_PREFIX.length);
    }
    return null;
  }

  /**
   * อ่าน LaTeX ของสมการ: ที่เก็บ -> alt text ของรูป -> แปลงจาก OMML (สมการแบบเดิม)
   */
  function readEquation(context, cc, info) {
    return readLatex(context, info.id).then(function (latex) {
      if (latex !== null && latex !== undefined) return { latex: latex, source: 'store' };
      var ox = cc.getOoxml();
      return context.sync().then(function () {
        var fromDescr = latexFromDescr(ox.value);
        if (fromDescr !== null) return { latex: fromDescr, source: 'image' };
        if (ox.value.indexOf('<m:oMath') !== -1) {
          return { latex: global.ThaiMathConvert.ommlToLatex(ox.value), source: 'omml' };
        }
        throw new Error('LATEX_NOT_FOUND');
      });
    });
  }

  /**
   * ขนาดตัวอักษร (pt) ตรงเคอร์เซอร์ ถ้าอ่านไม่ได้ (เช่น เลือกหลายขนาด) ใช้ 12
   */
  function getFontSize() {
    return Word.run(function (context) {
      var sel = context.document.getSelection();
      sel.load('font/size');
      return context.sync().then(function () {
        var sz = sel.font.size;
        return typeof sz === 'number' && sz > 0 ? sz : 12;
      });
    });
  }

  function loadSelectedEquation() {
    return Word.run(function (context) {
      return getSelectedEquation(context).then(function (found) {
        if (!found) return null;
        return readEquation(context, found.cc, found.info).then(function (r) {
          return { id: found.info.id, mode: found.info.mode, latex: r.latex, source: r.source };
        });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // เรียงเลขสมการ
  // ---------------------------------------------------------------------------

  function renumberInContext(context) {
    return allThaiMathControls(context).then(function (list) {
      var n = 0;
      var live = {};
      list.forEach(function (cc) {
        var t = parseTag(cc.tag);
        if (t.kind === 'main') live[t.id] = true;
        if (t.kind !== 'number') return;
        n += 1;
        cc.insertOoxml(pkg('<w:p>' + numberRuns(n) + '</w:p>'), 'Replace');
      });
      return context.sync().then(function () {
        return pruneStore(context, live);
      }).then(function () { return n; });
    });
  }

  function renumber() {
    return Word.run(function (context) { return renumberInContext(context); });
  }

  global.ThaiMathWord = {
    // ใช้กับ Word
    insertEquation: insertEquation,
    updateEquation: updateEquation,
    loadSelectedEquation: loadSelectedEquation,
    renumber: renumber,
    getFontSize: getFontSize,
    supports: supports,
    // ใช้ทดสอบ
    _build: { pkg: pkg, bodyFor: bodyFor, numberRuns: numberRuns, parseTag: parseTag, storeXml: storeXml, parseStoreXml: parseStoreXml, newId: newId, latexFromDescr: latexFromDescr }
  };
})(typeof window !== 'undefined' ? window : globalThis);
