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
const task = mode === 'release' ? 'assembleRelease' : (mode === 'test' ? 'testDebugUnitTest' : 'assembleDebug');
const cmd = isWin ? (process.env.ComSpec || 'cmd.exe') : './gradlew';
const args = isWin ? ['/d', '/s', '/c', `gradlew.bat ${task}`] : [task];
const res = spawnSync(cmd, args, { cwd: androidDir, env, stdio: 'inherit' });
if (res.error) {
  console.error('无法启动 Gradle：' + res.error.message);
  process.exit(1);
}
if (res.status !== 0) {
  console.error(`Gradle ${task} 失败，退出码：${res.status}`);
  process.exit(res.status || 1);
}
if (mode === 'test') {
  console.log('[android:build] JVM 单元测试通过：testDebugUnitTest');
  process.exit(0);
}

const outDir = path.join(androidDir, 'app', 'build', 'outputs', 'apk', mode);
const apks = fs.existsSync(outDir) ? fs.readdirSync(outDir).filter(f => f.endsWith('.apk')) : [];
if (!apks.length) {
  console.error('构建完成但未找到 APK：' + outDir);
  process.exit(1);
}
for (const f of apks) {
  const full = path.join(outDir, f);
  const size = fs.statSync(full).size;
  console.log(`[android:build] ${mode} APK：${full}（${(size / 1024 / 1024).toFixed(2)} MB）`);
}
if (mode === 'release') console.log('[android:build] release 当前为未签名包，正式发布前请配置签名 keystore。');
