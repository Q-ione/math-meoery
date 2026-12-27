'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const Native = require('../js/native-files.js');

const WORD_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function makeFakeBrowser() {
  const clicks = [];
  const revoked = [];
  const appended = [];
  const body = {
    appendChild(el) {
      appended.push(el);
      el.parentNode = { removeChild() {} };
      return el;
    }
  };
  const doc = {
    body,
    createElement(tag) {
      if (tag !== 'a') throw new Error('unexpected element: ' + tag);
      const a = {
        tagName: 'A',
        href: '',
        download: '',
        style: {},
        parentNode: null,
        click() { clicks.push({ href: a.href, download: a.download }); }
      };
      return a;
    }
  };
  let seq = 0;
  const URLImpl = {
    createObjectURL() { return 'blob:mock-' + (++seq); },
    revokeObjectURL(url) { revoked.push(url); }
  };
  return { doc, URL: URLImpl, clicks, revoked, appended };
}

function makeNativePlugin(overrides) {
  const calls = { share: [], pick: [] };
  const plugin = {
    async writeAndShare(args) {
      calls.share.push(args);
      return { fileName: args.fileName, size: 128, shared: true };
    },
    async pickJsonFile(args) {
      calls.pick.push(args);
      return { cancelled: false, fileName: 'backup.json', content: '{"schemaVersion":2}' };
    }
  };
  Object.assign(plugin, overrides || {});
  return { plugin, calls };
}

function makeAndroidCap(plugin) {
  return {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: { NativeFiles: plugin }
  };
}

test('文件名清理保留中文并移除非法字符，Base64 编码正确', () => {
  assert.equal(Native.sanitizeFileName('高数/试卷:2026*?.docx', '导出', ''), '高数_试卷_2026__.docx');
  assert.equal(Native.sanitizeFileName('高数学习数据_2026-12-27.json', '导出', ''), '高数学习数据_2026-12-27.json');
  assert.equal(Native.sanitizeFileName('  试卷  ', '导出', '.docx'), '试卷.docx');
  assert.equal(Native.sanitizeFileName('...', '导出文件', '.json'), '导出文件.json');
  assert.equal(Native.bytesToBase64(new Uint8Array([1, 2, 3, 4, 255])), Buffer.from([1, 2, 3, 4, 255]).toString('base64'));
  assert.equal(Native.bytesToBase64(new Uint8Array([])), '');
});

test('普通浏览器沿用 a[download] 下载，不调用原生插件', async () => {
  const fake = makeFakeBrowser();
  const cap = { isNativePlatform: () => false, getPlatform: () => 'web' };
  const adapter = Native.createAdapter({ Capacitor: cap, document: fake.doc, URL: fake.URL, Blob: global.Blob });
  assert.equal(adapter.isNativeAndroid, false);

  const res = await adapter.exportFile({
    fileName: '高数试卷.docx',
    mimeType: WORD_MIME,
    bytes: new Uint8Array([1, 2, 3, 4])
  });
  assert.equal(res.mode, 'download');
  assert.equal(res.fileName, '高数试卷.docx');
  assert.equal(fake.clicks.length, 1);
  assert.equal(fake.clicks[0].download, '高数试卷.docx');
  assert.match(fake.clicks[0].href, /^blob:mock-/);
  await new Promise(r => setTimeout(r, 1100));
  assert.equal(fake.revoked.length, 1, '下载后应释放 blob URL');
});

test('Capacitor Android 下 Word、学习数据 JSON、题库 JSON 全部走缓存写入 + 系统分享', async () => {
  const fake = makeFakeBrowser();
  const { plugin, calls } = makeNativePlugin();
  const adapter = Native.createAdapter({
    Capacitor: makeAndroidCap(plugin),
    document: fake.doc,
    URL: fake.URL,
    Blob: global.Blob
  });
  assert.equal(adapter.isNativeAndroid, true);
  assert.equal(adapter.available, true);

  const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff]);
  const word = await adapter.exportFile({
    fileName: '高数/试卷:2026.docx',
    mimeType: WORD_MIME,
    bytes,
    title: '分享 Word 试卷'
  });
  assert.equal(word.mode, 'share');
  assert.equal(word.shared, true);
  assert.equal(word.fileName, '高数_试卷_2026.docx');
  assert.equal(fake.clicks.length, 0, 'Android 不能再触发 a[download]');
  assert.equal(calls.share.length, 1);
  assert.equal(calls.share[0].fileName, '高数_试卷_2026.docx');
  assert.equal(calls.share[0].mimeType, WORD_MIME);
  assert.equal(calls.share[0].title, '分享 Word 试卷');
  assert.equal(calls.share[0].base64, Buffer.from(bytes).toString('base64'));

  const backup = await adapter.exportFile({
    fileName: '高数学习数据_2026-12-27.json',
    mimeType: 'application/json',
    text: '{"schemaVersion":2,"data":{}}',
    title: '分享学习数据备份'
  });
  assert.equal(backup.mode, 'share');
  assert.equal(calls.share[1].fileName, '高数学习数据_2026-12-27.json');
  assert.equal(calls.share[1].mimeType, 'application/json');
  assert.equal(calls.share[1].content, '{"schemaVersion":2,"data":{}}');
  assert.equal(calls.share[1].base64, undefined);

  const bank = await adapter.exportFile({
    fileName: '高数题库_2026-12-27.json',
    mimeType: 'application/json',
    text: '[{"id":"q1"}]',
    title: '分享题库 JSON'
  });
  assert.equal(bank.mode, 'share');
  assert.equal(calls.share[2].fileName, '高数题库_2026-12-27.json');
  assert.equal(calls.share[2].content, '[{"id":"q1"}]');
  assert.equal(fake.clicks.length, 0);
});

test('写入失败、分享失败、没有可用应用时返回明确错误且不误报成功', async () => {
  const cases = [
    { code: 'WRITE_FAILED', message: '写入缓存文件失败：磁盘空间不足' },
    { code: 'NO_SHARE_APP', message: '没有可用于分享的应用，请安装 WPS、Word 或文件管理器后重试' },
    { code: 'SHARE_FAILED', message: '打开分享面板失败：Activity 不可用' }
  ];
  for (const item of cases) {
    const { plugin } = makeNativePlugin({
      async writeAndShare() {
        const err = new Error(item.message);
        err.code = item.code;
        throw err;
      }
    });
    const adapter = Native.createAdapter({ Capacitor: makeAndroidCap(plugin) });
    await assert.rejects(
      adapter.exportFile({ fileName: '高数试卷.docx', mimeType: WORD_MIME, text: 'x' }),
      err => err.code === item.code && err.message === item.message
    );
  }

  const { plugin, calls } = makeNativePlugin();
  const adapter = Native.createAdapter({ Capacitor: makeAndroidCap(plugin) });
  await assert.rejects(
    adapter.exportFile({ fileName: '空.json', mimeType: 'application/json', text: '' }),
    err => err.code === 'EMPTY_CONTENT'
  );
  assert.equal(calls.share.length, 0, '空内容不应调用原生分享');

  const missing = Native.createAdapter({
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} }
  });
  const fake = makeFakeBrowser();
  const browserAdapter = Native.createAdapter({ Capacitor: null, document: fake.doc, URL: fake.URL, Blob: global.Blob });
  await assert.rejects(
    missing.exportFile({ fileName: 'x.json', mimeType: 'application/json', text: '{}' }),
    err => err.code === 'NATIVE_FILES_UNAVAILABLE'
  );
  // 普通 Web 无 Capacitor 不报错，继续走浏览器下载
  const ok = await browserAdapter.exportFile({ fileName: 'x.json', mimeType: 'application/json', text: '{}' });
  assert.equal(ok.mode, 'download');
});

test('系统文件选择器：成功返回内容、取消不报错、读取失败明确报错', async () => {
  const { plugin, calls } = makeNativePlugin();
  const adapter = Native.createAdapter({ Capacitor: makeAndroidCap(plugin) });
  const picked = await adapter.pickJsonFile();
  assert.deepEqual(picked, { cancelled: false, fileName: 'backup.json', content: '{"schemaVersion":2}' });
  assert.equal(calls.pick.length, 1);
  assert.equal(JSON.parse(picked.content).schemaVersion, 2);

  const cancelPlugin = makeNativePlugin({
    async pickJsonFile() { return { cancelled: true }; }
  });
  const cancelAdapter = Native.createAdapter({ Capacitor: makeAndroidCap(cancelPlugin.plugin) });
  assert.deepEqual(await cancelAdapter.pickJsonFile(), { cancelled: true });

  const failPlugin = makeNativePlugin({
    async pickJsonFile() {
      const err = new Error('读取文件失败：无法打开所选文件');
      err.code = 'READ_FAILED';
      throw err;
    }
  });
  const failAdapter = Native.createAdapter({ Capacitor: makeAndroidCap(failPlugin.plugin) });
  await assert.rejects(failAdapter.pickJsonFile(), err => err.code === 'READ_FAILED' && /读取文件失败/.test(err.message));

  const missing = Native.createAdapter({
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} }
  });
  await assert.rejects(missing.pickJsonFile(), err => err.code === 'NATIVE_FILES_UNAVAILABLE');
});

test('接入与下线检查：脚本加载、原生文件插件注册、SAF/FileProvider 与 PDF/打印入口移除', () => {
  const index = read('index.html');
  const filesPos = index.indexOf('js/native-files.js');
  const appPos = index.indexOf('js/app.js');
  const exportPos = index.indexOf('js/exam-export.js');
  assert.ok(filesPos > 0 && appPos > filesPos && exportPos > filesPos, 'native-files.js 必须在 app.js / exam-export.js 之前加载');
  assert.ok(index.indexOf('js/scratchpad-native.js') > 0);

  const main = read('android/app/src/main/java/com/qione/mathquiz/MainActivity.java');
  assert.match(main, /registerPlugin\(NativeFilesPlugin\.class\)/);
  assert.ok(main.indexOf('registerPlugin(NativeFilesPlugin.class)') < main.indexOf('super.onCreate(savedInstanceState)'));

  const pluginJava = read('android/app/src/main/java/com/qione/mathquiz/NativeFilesPlugin.java');
  assert.match(pluginJava, /@CapacitorPlugin\(name\s*=\s*"NativeFiles"\)/);
  assert.match(pluginJava, /@PluginMethod[\s\S]*?public void writeAndShare\(/);
  assert.match(pluginJava, /@PluginMethod[\s\S]*?public void pickJsonFile\(/);
  assert.match(pluginJava, /@ActivityCallback[\s\S]*?pickJsonResult\(/);
  assert.match(pluginJava, /ACTION_OPEN_DOCUMENT/);
  assert.match(pluginJava, /FileProvider\.getUriForFile/);
  assert.match(pluginJava, /Intent\.ACTION_SEND/);
  assert.match(pluginJava, /getCacheDir\(\),\s*"exports"/);
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/NativeFileNames.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/test/java/com/qione/mathquiz/NativeFileNamesTest.java')));

  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const permTags = [...manifest.matchAll(/<uses-permission[^>]*\/>/g)].map(m => m[0]);
  const perms = permTags
    .filter(t => !/tools:node="remove"/.test(t))
    .map(t => /android:name="([^"]+)"/.exec(t)[1]);
  assert.deepEqual(perms.sort(), [
    'android.permission.INTERNET',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECEIVE_BOOT_COMPLETED'
  ].sort(), '不申请存储/定位/相机等无关权限');
  assert.match(manifest, /android\.intent\.action\.SEND/);
  assert.match(read('android/app/src/main/res/xml/file_paths.xml'), /cache-path[^>]*path="exports\/"/);

  const app = read('js/app.js');
  assert.match(app, /NativeFiles\.exportFile/);
  assert.match(app, /NativeFiles\.pickJsonFile/);
  assert.doesNotMatch(app, /eExportPdf|eExportPdf2/);
  assert.doesNotMatch(app, /导出 PDF|导出 PDF（打印）|打印试卷/);
  assert.doesNotMatch(app, /id="impDataFile"|<input[^>]*type="file"/);
  assert.match(app, /id="impDataPick"/);
  assert.match(app, /id="impPick"/);
  assert.match(app, /已生成学习数据文件，已打开分享面板/);
  assert.match(app, /已生成题库文件，已打开分享面板/);

  const examExport = read('js/exam-export.js');
  assert.doesNotMatch(examExport, /window\.open|window\.print|exportPDF/);
  assert.match(examExport, /exportWord/);
  assert.match(examExport, /buildWordDocx/);
  assert.match(examExport, /已生成 Word，已打开分享面板/);
  assert.doesNotMatch(examExport, /已发送成功|发送成功/);
});
