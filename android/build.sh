#!/usr/bin/env bash
# 打安装包。用法：
#   ANDROID_HOME=工具目录 KEYSTORE=钥匙文件 KEYPASS=密码 android/build.sh 版本号 版本名 输出.apk
# 例：android/build.sh 1 1.0 /tmp/xiaotaofang.apk。每次更新版本号都要加一，并且必须用同一把钥匙。
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); game=$here/../game; code=$1 name=$2 out=$3
tools=$ANDROID_HOME/build-tools/36.1.0; jar=$ANDROID_HOME/platforms/android-36/android.jar
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{res,gen,classes,dex,assets}
cp -r "$game" "$work/assets/game"
"$tools/aapt2" compile --dir "$here/res" -o "$work/res/"
"$tools/aapt2" link -I "$jar" --manifest "$here/AndroidManifest.xml" --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "$code" --version-name "$name" -A "$work/assets" --java "$work/gen" -o "$work/base.apk" "$work"/res/*.flat
javac -nowarn -Xlint:-deprecation --release 11 -classpath "$jar" -d "$work/classes" $(find "$here/src" "$work/gen" -name '*.java')
"$tools/d8" --release --min-api 26 --lib "$jar" --output "$work/dex" $(find "$work/classes" -name '*.class')
(cd "$work/dex" && zip -q "$work/base.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$work/base.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$out" "$work/aligned.apk"
"$tools/apksigner" verify --print-certs "$out"
