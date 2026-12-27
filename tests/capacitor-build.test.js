'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const pkg = JSON.parse(read('package.json'));
const capConfig = JSON.parse(read('capacitor.config.json'));

function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('hex', 0, 8), '89504e470d0a1a0a', file + ' 不是 PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('Capacitor 依赖同主版本且 npm scripts 覆盖构建/同步/debug/release', () => {
  const versions = ['@capacitor/core', '@capacitor/cli', '@capacitor/android'].map(name => {
    const v = (pkg.dependencies && pkg.dependencies[name]) || (pkg.devDependencies && pkg.devDependencies[name]);
    assert.ok(v, '缺少依赖 ' + name);
    return v;
  });
  versions.forEach(v => assert.equal(v, '9.2.1'));
  assert.match(pkg.scripts['build:web'], /build-web\.mjs/);
  assert.match(pkg.scripts['cap:sync'], /npm run build:web/);
  assert.match(pkg.scripts['cap:sync'], /cap sync android/);
  assert.match(pkg.scripts['android:debug'], /npm run cap:sync/);
  assert.match(pkg.scripts['android:release'], /npm run cap:sync/);
  assert.match(pkg.scripts['android:test'], /android-build\.mjs test/);
  const buildScript = read('scripts/android-build.mjs');
  assert.match(buildScript, /assembleDebug/);
  assert.match(buildScript, /assembleRelease/);
  assert.match(buildScript, /testDebugUnitTest/);
  assert.match(buildScript, /未签名/);
});

test('Capacitor 配置使用本地 www，不配置远程 server.url', () => {
  assert.equal(capConfig.appId, 'com.qione.mathquiz');
  assert.equal(capConfig.appName, '高数刷题宝');
  assert.equal(capConfig.webDir, 'www');
  assert.ok(!capConfig.server || !capConfig.server.url, '不能配置 server.url');
  assert.ok(!JSON.stringify(capConfig).includes('http://'));
  assert.ok(!JSON.stringify(capConfig).includes('https://'));
});

test('build-web 只拷贝完整网页资源到 www，不含 tests/.screenshots/node_modules 等无关文件', () => {
  const res = spawnSync(process.execPath, [path.join(root, 'scripts', 'build-web.mjs')], { cwd: root, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  const www = path.join(root, 'www');
  for (const rel of ['index.html', 'css/style.css', 'css/history.css', 'css/math-input.css', 'css/scratchpad.css', 'js/app.js', 'js/ai-content.js', 'js/a11y.js', 'js/privacy-content.js', 'js/storage-layer.js', 'js/score-model.js', 'js/question-model.js', 'js/answer-normalize.js', 'js/math-input.js', 'js/math-render.js', 'js/native-files.js', 'js/reminders.js', 'js/native-lifecycle.js', 'js/scratchpad-native.js', 'js/scratchpad.js', 'js/history.js', 'js/data-questions.js', 'js/data-knowledge.js', 'js/bank-migrate.js', 'js/data-backup.js', 'js/exam-draft.js', 'js/exam-export.js']) {
    assert.ok(fs.existsSync(path.join(www, rel)), 'www 缺少 ' + rel);
  }
  for (const rel of ['tests', '.screenshots', 'node_modules', '.git', 'android', 'package.json', 'package-lock.json', 'capacitor.config.json', 'www']) {
    assert.ok(!fs.existsSync(path.join(www, rel)), 'www 不应包含 ' + rel);
  }
  const index = read('www/index.html');
  assert.equal(index, read('index.html'), 'www/index.html 必须是当前仓库版本');
  assert.equal(read('www/js/app.js'), read('js/app.js'));
  assert.equal(read('www/js/storage-layer.js'), read('js/storage-layer.js'));
  assert.equal(read('www/css/style.css'), read('css/style.css'));
  assert.ok(!/src="https?:|href="https?:/.test(index), '页面不应依赖远程 CDN');
  for (const m of index.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(#|data:|javascript:)/i.test(ref)) continue;
    assert.ok(fs.existsSync(path.join(www, ref.split('?')[0])), '页面引用的资源不存在：' + ref);
  }
  // 输出文件数应为 index.html + css 4 + js 22 = 27
  const files = [];
  (function walk(dir, prefix = '') {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? prefix + '/' + ent.name : ent.name;
      if (ent.isDirectory()) walk(path.join(dir, ent.name), rel); else files.push(rel);
    }
  })(www);
  assert.equal(files.length, 27);
  assert.ok(files.every(f => f === 'index.html' || f.startsWith('css/') || f.startsWith('js/')));
});

test('Android 工程信息：应用名、applicationId、版本与本地配置正确', () => {
  const appGradle = read('android/app/build.gradle');
  assert.match(appGradle, /namespace\s*=\s*"com\.qione\.mathquiz"/);
  assert.match(appGradle, /applicationId\s+"com\.qione\.mathquiz"/);
  assert.match(appGradle, /versionCode\s+1\b/);
  assert.match(appGradle, /versionName\s+"1\.0\.0"/);
  const strings = read('android/app/src/main/res/values/strings.xml');
  assert.match(strings, /<string name="app_name">高数刷题宝<\/string>/);
  assert.match(strings, /<string name="package_name">com\.qione\.mathquiz<\/string>/);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.ok(!/capacitor\.server|server\.url|android:host|android:scheme/i.test(manifest), 'Manifest 不应写入远程地址');
  assert.ok(!manifest
    .replace(/xmlns:android="http:\/\/schemas\.android\.com\/apk\/res\/android"/g, '')
    .replace(/xmlns:tools="http:\/\/schemas\.android\.com\/tools"/g, '')
    .includes('http'), 'Manifest 不应包含远程 URL');
  const mainActivity = read('android/app/src/main/java/com/qione/mathquiz/MainActivity.java');
  assert.match(mainActivity, /package com\.qione\.mathquiz;/);
  assert.match(mainActivity, /extends BridgeActivity/);
  const variables = read('android/variables.gradle');
  assert.match(variables, /compileSdkVersion\s*=\s*37/);
  const settings = read('android/settings.gradle');
  assert.match(settings, /include ':app'/);
  assert.match(settings, /capacitor\.settings\.gradle/);
  assert.match(read('android/gradlew.bat'), /gradle/);
  assert.ok(fs.existsSync(path.join(root, 'android/gradle/wrapper/gradle-wrapper.jar')));
});

test('Android 图标与启动页资源：品牌靛蓝配色、各密度齐全、无默认图标残留', () => {
  const res = path.join(root, 'android/app/src/main/res');
  const mip = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const fg = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
  for (const [d, size] of Object.entries(mip)) {
    assert.deepEqual(pngSize(path.join(res, `mipmap-${d}/ic_launcher.png`)), { width: size, height: size });
    assert.deepEqual(pngSize(path.join(res, `mipmap-${d}/ic_launcher_round.png`)), { width: size, height: size });
    assert.deepEqual(pngSize(path.join(res, `mipmap-${d}/ic_launcher_foreground.png`)), { width: fg[d], height: fg[d] });
  }
  const splashes = {
    'drawable/splash.png': [480, 320],
    'drawable-land-mdpi/splash.png': [480, 320],
    'drawable-land-hdpi/splash.png': [800, 480],
    'drawable-land-xhdpi/splash.png': [1280, 720],
    'drawable-land-xxhdpi/splash.png': [1600, 960],
    'drawable-land-xxxhdpi/splash.png': [1920, 1280],
    'drawable-port-mdpi/splash.png': [320, 480],
    'drawable-port-hdpi/splash.png': [480, 800],
    'drawable-port-xhdpi/splash.png': [720, 1280],
    'drawable-port-xxhdpi/splash.png': [960, 1600],
    'drawable-port-xxxhdpi/splash.png': [1280, 1920]
  };
  for (const [rel, [w, h]] of Object.entries(splashes)) {
    assert.deepEqual(pngSize(path.join(res, rel)), { width: w, height: h }, rel);
  }
  assert.match(read('android/app/src/main/res/values/ic_launcher_background.xml'), /#4F46E5/i);
  assert.match(read('android/app/src/main/res/values/colors.xml'), /colorPrimary.*#4F46E5/i);
  const adaptive = read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml');
  assert.match(adaptive, /@color\/ic_launcher_background/);
  assert.match(adaptive, /@mipmap\/ic_launcher_foreground/);
  assert.match(read('android/app/src/main/res/values/styles.xml'), /@drawable\/splash/);
  // 默认 Capacitor/Android 模板图标已移除
  assert.ok(!fs.existsSync(path.join(res, 'drawable/ic_launcher_background.xml')));
  assert.ok(!fs.existsSync(path.join(res, 'drawable-v24/ic_launcher_foreground.xml')));
});

test('忽略规则：生成产物与本地构建/签名文件不提交', () => {
  const rootIgnore = read('.gitignore');
  assert.match(rootIgnore, /^\/www\/$/m);
  assert.match(rootIgnore, /^node_modules\/$/m);
  assert.match(rootIgnore, /^\*\.keystore$/m);
  assert.match(rootIgnore, /^\*\.jks$/m);
  assert.match(rootIgnore, /^local\.properties$/m);
  assert.match(rootIgnore, /^android\/app\/build\/$/m);
  const androidIgnore = read('android/.gitignore');
  assert.match(androidIgnore, /app\/src\/main\/assets\/public/);
  assert.match(androidIgnore, /app\/src\/main\/assets\/capacitor\.config\.json/);
  assert.match(androidIgnore, /^\.gradle\/$/m);
  assert.match(androidIgnore, /^build\/$/m);
  assert.match(androidIgnore, /^local\.properties$/m);
});
