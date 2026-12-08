#!/bin/bash
#
# uninstall.command — ถอนการติดตั้ง ThaiMath (ดับเบิลคลิกไฟล์นี้)
#
# สิ่งที่สคริปต์ทำ
#   1) ลบ manifest ของ ThaiMath ออกจากโฟลเดอร์ sideload ของ Word
#   2) ลบไฟล์แคชของปลั๊กอิน Office (Word จะโหลดใหม่เองเมื่อเปิดครั้งถัดไป)
#   3) ลบ /Library/Application Support/ThaiMath และประวัติการติดตั้ง .pkg (ต้องใส่รหัสผ่านเครื่อง)
# เอกสาร Word และสมการที่แทรกไว้แล้วไม่ถูกลบ สมการยังเป็นสมการของ Word ตามปกติ

TARGET_NAME="thaimath.manifest.xml"
WEF_DIR="$HOME/Library/Containers/com.microsoft.Word/Data/Documents/wef"
WEF_CACHE="$HOME/Library/Containers/com.microsoft.Word/Data/Library/Application Support/Microsoft/Office/16.0/Wef"
SUPPORT_DIR="/Library/Application Support/ThaiMath"
PKG_ID="com.wahedroh.thaimath"

finish() {
  echo
  read -r -n 1 -p "กดปุ่มใดก็ได้เพื่อปิดหน้าต่าง / Press any key to close..."
  echo
  exit "$1"
}

echo "=== WahedType uninstaller ==="
echo

if pgrep -x "Microsoft Word" >/dev/null 2>&1; then
  echo "✗ กรุณาปิด Microsoft Word ก่อน (⌘Q) แล้วดับเบิลคลิกไฟล์นี้อีกครั้ง"
  echo "  Please quit Word (⌘Q) first, then run this file again."
  finish 1
fi

# 1) manifest
if [ -f "$WEF_DIR/$TARGET_NAME" ]; then
  rm -f "$WEF_DIR/$TARGET_NAME" && echo "✓ ลบปลั๊กอินออกจาก Word แล้ว / Removed from Word"
else
  echo "- ไม่พบ manifest ใน Word (อาจลบไปแล้ว) / Manifest not found"
fi

# 2) แคชของปลั๊กอิน
if [ -d "$WEF_CACHE" ]; then
  rm -rf "${WEF_CACHE:?}/"* && echo "✓ ล้างแคชปลั๊กอินแล้ว / Cleared add-in cache"
fi

# 3) ไฟล์ที่ .pkg ติดตั้งไว้ (ต้องใช้สิทธิ์ผู้ดูแลเครื่อง)
if [ -d "$SUPPORT_DIR" ] || pkgutil --pkg-info "$PKG_ID" >/dev/null 2>&1; then
  echo
  echo "ขั้นต่อไปต้องใช้รหัสผ่านที่ใช้ล็อกอินเครื่อง (ตอนพิมพ์จะไม่เห็นตัวอักษร เป็นเรื่องปกติ)"
  echo "Enter your Mac login password (nothing appears while typing)."
  if sudo rm -rf "$SUPPORT_DIR" && { sudo pkgutil --forget "$PKG_ID" >/dev/null 2>&1 || true; }; then
    echo "✓ ลบไฟล์ติดตั้งแล้ว / Removed installed files"
  else
    echo "✗ ลบ $SUPPORT_DIR ไม่สำเร็จ / Could not remove installed files"
    finish 1
  fi
fi

echo
echo "✓ ถอนการติดตั้ง WahedType เรียบร้อย / WahedType has been uninstalled."
finish 0
