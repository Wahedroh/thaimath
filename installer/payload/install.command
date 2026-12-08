#!/bin/bash
#
# install.command — ติดตั้ง ThaiMath เข้า Word ด้วยตัวเอง (ดับเบิลคลิกไฟล์นี้)
# ใช้เมื่อตัวติดตั้ง .pkg เพิ่มปลั๊กอินให้อัตโนมัติไม่ได้
# ไม่ต้องใช้รหัสผ่านผู้ดูแลเครื่อง

TARGET_NAME="thaimath.manifest.xml"
HERE="$(cd "$(dirname "$0")" && pwd)"
MANIFEST="$HERE/manifest.xml"
[ -f "$MANIFEST" ] || MANIFEST="/Library/Application Support/ThaiMath/manifest.xml"

WORD_CONTAINER="$HOME/Library/Containers/com.microsoft.Word"
WEF_DIR="$WORD_CONTAINER/Data/Documents/wef"

finish() {
  echo
  read -r -n 1 -p "กดปุ่มใดก็ได้เพื่อปิดหน้าต่าง / Press any key to close..."
  echo
  exit "$1"
}

echo "=== WahedType installer ==="
echo

if [ ! -f "$MANIFEST" ]; then
  echo "✗ ไม่พบไฟล์ manifest.xml (ต้องอยู่โฟลเดอร์เดียวกับไฟล์นี้ หรือติดตั้งไฟล์ .pkg ก่อน)"
  echo "  manifest.xml not found."
  finish 1
fi

if [ ! -d "$WORD_CONTAINER/Data" ]; then
  echo "✗ ยังไม่เคยเปิด Microsoft Word บนบัญชีนี้"
  echo "  เปิด Word 1 ครั้ง ปิดด้วย ⌘Q แล้วดับเบิลคลิกไฟล์นี้อีกครั้ง"
  echo "  Open Word once, quit it (⌘Q), then run this file again."
  finish 1
fi

if pgrep -x "Microsoft Word" >/dev/null 2>&1; then
  echo "! Word เปิดอยู่ ติดตั้งต่อได้ แต่ต้องปิด Word (⌘Q) แล้วเปิดใหม่หลังติดตั้ง"
  echo
fi

if mkdir -p "$WEF_DIR" && cp "$MANIFEST" "$WEF_DIR/$TARGET_NAME" && cmp -s "$MANIFEST" "$WEF_DIR/$TARGET_NAME"; then
  echo "✓ ติดตั้งเรียบร้อย / Installed:"
  echo "  $WEF_DIR/$TARGET_NAME"
  echo
  echo "ขั้นต่อไป: ปิด Word (⌘Q) เปิดใหม่ แล้วไปที่ Home ▸ Add-ins ▸ WahedType"
  echo "Next: quit Word (⌘Q), open it again, then Home ▸ Add-ins ▸ WahedType"
  finish 0
fi

echo
echo "✗ คัดลอกไฟล์ไม่สำเร็จ / Copy failed."
echo "  ถ้าเห็นข้อความ 'Operation not permitted' แปลว่า macOS ไม่ให้ Terminal เข้าถึงข้อมูลของ Word"
echo "  ไปที่ System Settings ▸ Privacy & Security ▸ Full Disk Access"
echo "  เปิดสวิตช์ของ Terminal แล้วดับเบิลคลิกไฟล์นี้อีกครั้ง"
finish 1
