import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const arg = process.argv[2];
const mode = arg === 'release' || arg === 'test' ? arg : 'debug';

if (!fs.existsSync(androidDir)) {
  console.error('未找到 android 工程，请先运行 npm run android:add（需要 Android SDK）');
  process.exit(1);
}

const env = { ...process.env };
if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
  console.error('未设置 ANDROID_HOME 或 ANDROID_SDK_ROOT，请先安装并配置 Android SDK');
  process.exit(1);
}
if (!env.JAVA_HOME) {
  console.warn('[android:build] 未设置 JAVA_HOME，将使用 PATH 中的 java；如失败请安装 JDK 21 并设置 JAVA_HOME');
}

const isWin = process.platform === 'win32';
const tasks = mode === 'release' ? ['assembleRelease', 'bundleRelease']
  : (mode === 'test' ? ['testDebugUnitTest'] : ['assembleDebug']);
const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : './gradlew';
const args = isWin ? ['/d', '/s', '/c', `gradlew.bat ${tasks.join(' ')}`] : tasks;
const res = spawnSync(cmd, args, { cwd: androidDir, env, stdio: 'inherit' });
if (res.error) {
  console.error('无法启动 Gradle：' + res.error.message);
  process.exit(1);
}
if (res.status !== 0) {
  console.error(`Gradle ${tasks.join(' ')} 失败，退出码：${res.status}`);
  process.exit(res.status || 1);
}
if (mode === 'test') {
  console.log('[android:build] JVM 单元测试通过：testDebugUnitTest');
  process.exit(0);
}

const outDirs = mode === 'release'
  ? [
      { dir: path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release'), ext: '.apk' },
      { dir: path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release'), ext: '.aab' }
    ]
  : [{ dir: path.join(androidDir, 'app', 'build', 'outputs', 'apk', mode), ext: '.apk' }];
let found = 0;
let unsignedFound = false;
for (const { dir, ext } of outDirs) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(ext)) : [];
  for (const f of files) {
    found++;
    const full = path.join(dir, f);
    const size = fs.statSync(full).size;
    const kind = ext === '.aab' ? 'AAB' : 'APK';
    const isUnsigned = /unsigned/i.test(f);
    if (isUnsigned) unsignedFound = true;
    const unsignedNote = isUnsigned ? '，未签名' : '';
    console.log(`[android:build] ${mode} ${kind}：${full}（${(size / 1024 / 1024).toFixed(2)} MB${unsignedNote}）`);
  }
}
if (!found) {
  console.error('构建完成但未找到 release 产物：' + outDirs.map(o => o.dir).join('；'));
  process.exit(1);
}
if (mode === 'release') {
  if (unsignedFound) {
    console.log('[android:build] 未配置签名时输出未签名 APK/AAB，不能作为正式包发布；正式发布前请按 docs/android-signing.md 配置 keystore。');
    console.log('[android:build] release 当前为未签名包，正式发布前请配置签名 keystore。');
  } else {
    console.log('[android:build] release 已使用配置的 keystore 签名；正式发布前请用 apksigner verify / jarsigner -verify 复核签名证书。');
  }
}
