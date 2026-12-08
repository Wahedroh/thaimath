#!/bin/bash
#
# build-pkg.sh — สร้างไฟล์ติดตั้ง ThaiMath (.pkg) และไฟล์ .zip สำรอง
# ต้องรันบน Mac (ใช้คำสั่ง pkgbuild ที่มากับ macOS)
#
# วิธีใช้:   bash installer/build-pkg.sh 1.0.0
# ผลลัพธ์:   installer/dist/WahedType-1.0.0.pkg
#            installer/dist/WahedType-1.0.0-tools.zip  (install.command, uninstall.command, manifest.xml)

set -euo pipefail

VERSION="${1:-1.0.0}"
IDENTIFIER="com.wahedroh.thaimath"
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
BUILD="$HERE/build"
DIST="$HERE/dist"
ROOT="$BUILD/root"
APP_DIR="$ROOT/Library/Application Support/ThaiMath"

if ! command -v pkgbuild >/dev/null 2>&1; then
  echo "ไม่พบคำสั่ง pkgbuild: สคริปต์นี้ต้องรันบน Mac"
  exit 1
fi

echo "1) ตรวจ manifest.xml"
xmllint --noout "$REPO/manifest.xml"

echo "2) เตรียมไฟล์ที่จะติดตั้ง"
rm -rf "$BUILD"
mkdir -p "$APP_DIR" "$DIST" "$BUILD/scripts"
cp "$REPO/manifest.xml" "$APP_DIR/manifest.xml"
cp "$HERE/payload/install.command" "$HERE/payload/uninstall.command" "$APP_DIR/"
chmod 644 "$APP_DIR/manifest.xml"
chmod 755 "$APP_DIR/install.command" "$APP_DIR/uninstall.command"
cp "$HERE/scripts/postinstall" "$BUILD/scripts/postinstall"
chmod 755 "$BUILD/scripts/postinstall"
# ลบข้อมูลแฝง (extended attributes) ที่อาจติดมากับไฟล์
xattr -cr "$ROOT" "$BUILD/scripts" 2>/dev/null || true

echo "3) สร้าง .pkg"
PKG="$DIST/WahedType-$VERSION.pkg"
rm -f "$PKG"
pkgbuild \
  --root "$ROOT" \
  --scripts "$BUILD/scripts" \
  --identifier "$IDENTIFIER" \
  --version "$VERSION" \
  --install-location "/" \
  "$PKG"

echo "4) สร้าง .zip สำรอง (สำหรับติดตั้งเองและถอนการติดตั้ง)"
ZIP_DIR="$BUILD/WahedType-$VERSION-tools"
mkdir -p "$ZIP_DIR"
cp "$APP_DIR/manifest.xml" "$APP_DIR/install.command" "$APP_DIR/uninstall.command" "$ZIP_DIR/"
ZIP="$DIST/WahedType-$VERSION-tools.zip"
rm -f "$ZIP"
# ditto เก็บสิทธิ์ให้รันได้ (executable) ของไฟล์ .command ไว้ใน zip
ditto -c -k --keepParent "$ZIP_DIR" "$ZIP"

echo "5) ตรวจผลลัพธ์"
pkgutil --payload-files "$PKG"
echo
shasum -a 256 "$PKG" "$ZIP"
echo
echo "เสร็จแล้ว:"
echo "  $PKG"
echo "  $ZIP"
