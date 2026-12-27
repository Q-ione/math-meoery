'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(root, rel));
const Privacy = require('../js/privacy-content.js');

test('正式发布签名配置：支持 keystore.properties/环境变量，缺失不完整时失败且不回退 debug', () => {
  const gradle = read('android/app/build.gradle');
  assert.match(gradle, /keystore\.properties/);
  assert.match(gradle, /ANDROID_KEYSTORE_PATH/);
  assert.match(gradle, /ANDROID_STORE_PASSWORD/);
  assert.match(gradle, /ANDROID_KEY_ALIAS/);
  assert.match(gradle, /ANDROID_KEY_PASSWORD/);
  assert.match(gradle, /signingConfigs\s*\{/);
  assert.match(gradle, /if\s*\(hasReleaseSigning\)\s*\{[\s\S]*?signingConfig\s+signingConfigs\.release/);
  assert.ok(!/signingConfig\s+signingConfigs\.debug/.test(gradle), 'release 不得回退 debug 签名');
  assert.match(gradle, /throw new GradleException\(/, '签名配置不完整时应直接失败');
  assert.match(gradle, /versionCode\s+1\b/);
  assert.match(gradle, /versionName\s+"1\.0\.0"/);

  const example = read('keystore.properties.example');
  for (const key of ['storeFile', 'storePassword', 'keyAlias', 'keyPassword']) {
    assert.match(example, new RegExp('^' + key + '=', 'm'), '模板应包含 ' + key);
  }
  assert.match(example, /替换为/, '模板不得包含真实密码');

  const ignore = read('.gitignore');
  for (const pattern of ['keystore.properties', '*.jks', '*.keystore', 'local.properties', '.env', '*.apk', '*.aab']) {
    assert.ok(ignore.split(/\r?\n/).includes(pattern), '.gitignore 应覆盖 ' + pattern);
  }
  assert.ok(exists('docs/android-signing.md'));
  assert.match(read('docs/android-signing.md'), /apksigner/);
  assert.match(read('docs/android-signing.md'), /未签名/);
  assert.ok(!exists('keystore.properties'), '仓库中不得包含真实 keystore.properties');
  assert.ok(!exists('android/keystore.properties'), '仓库中不得包含真实 android/keystore.properties');
});

test('Android release 构建脚本同时生成 APK 与 AAB，并明确未签名提示', () => {
  const script = read('scripts/android-build.mjs');
  assert.match(script, /assembleRelease/);
  assert.match(script, /bundleRelease/);
  assert.match(script, /\.aab/);
  assert.match(script, /未签名/);
  assert.ok(!/signingConfig.*debug/i.test(script));
});

test('AndroidManifest：关闭 allowBackup，权限仅保留实际用途并移除精确闹钟', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android:allowBackup="false"/);
  assert.ok(!/android:allowBackup="true"/.test(manifest));
  for (const perm of ['INTERNET', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED']) {
    assert.match(manifest, new RegExp('android\\.permission\\.' + perm));
  }
  assert.match(manifest, /SCHEDULE_EXACT_ALARM[^>]*tools:node="remove"/);
  assert.ok(!/READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|CAMERA|RECORD_AUDIO|ACCESS_FINE_LOCATION|READ_CONTACTS/.test(manifest));
});

test('离线隐私说明：应用内入口与内容完整，不依赖外链，不声称数据绝不离机', () => {
  assert.ok(Privacy.HTML && Privacy.HTML.length > 1000);
  const html = Privacy.HTML;
  for (const kw of [
    '待填写', 'IndexedDB', 'localStorage', 'API Key', '第三方', '开发者没有中转服务器',
    '本地通知', '不接入远程推送', '系统分享面板', 'INTERNET', 'POST_NOTIFICATIONS',
    'RECEIVE_BOOT_COMPLETED', 'WAKE_LOCK', 'SCHEDULE_EXACT_ALARM', '导出', '导入',
    '清空', '卸载', 'allowBackup=false', '不声称“所有数据绝不离机”'
  ]) {
    assert.ok(html.includes(kw), '离线隐私说明缺少：' + kw);
  }
  assert.ok(!/所有数据绝不离机/.test(html.replace('不声称“所有数据绝不离机”', '')), '不得声称所有数据绝不离机');
  assert.ok(!/https?:\/\//i.test(html), '离线隐私说明不得依赖外链');
  const index = read('index.html');
  assert.match(index, /<script src="js\/privacy-content\.js"><\/script>/);
  const app = read('js/app.js');
  assert.match(app, /id="setPrivacy"/);
  assert.match(app, /隐私说明与数据安全/);
  assert.match(app, /window\.PrivacyContent/);
  assert.match(read('scripts/build-web.mjs'), /js\/privacy-content\.js/);
});

test('隐私政策、数据安全清单与上架资料齐全且标记待填写项', () => {
  const policy = read('docs/privacy-policy.md');
  for (const kw of ['待填写', 'zsbk_math_db_v2', 'zsbk_history_db', 'API Key', '第三方', '本地通知', 'RECEIVE_BOOT_COMPLETED', 'WAKE_LOCK', '卸载', '不声称“所有数据绝不离机”']) {
    assert.ok(policy.includes(kw), '隐私政策缺少：' + kw);
  }
  const safety = read('docs/data-safety.md');
  for (const kw of ['待填写', 'Google Play Data Safety', '收集', '第三方', '权限清单', '删除']) {
    assert.ok(safety.includes(kw), '数据安全清单缺少：' + kw);
  }
  const listing = read('docs/store-listing.md');
  for (const kw of ['高数刷题宝', '1.0.0', 'AAB', 'Data Safety', 'APP 备案', '软件著作权', '待填写', 'docs/screenshots/']) {
    assert.ok(listing.includes(kw), '上架资料缺少：' + kw);
  }
  assert.ok(exists('docs/release-notes.md'), '应提供 release 说明与验证记录');
  assert.ok(exists('docs/screenshots'), '应提供真实界面截图目录');
});
