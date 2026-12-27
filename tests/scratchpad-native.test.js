'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const Native = require('../js/scratchpad-native.js');

function makeMockPlugin() {
  const calls = { open: [], syncState: [], close: [] };
  let listener = null;
  const plugin = {
    async open(args) { calls.open.push(args); return { opened: true }; },
    async close(args) { calls.close.push(args); return { strokesJson: '[]', tool: 'pen', color: '#1f2329', size: 4, reason: 'close' }; },
    async syncState(args) { calls.syncState.push(args); return { ok: true }; },
    async addListener(eventName, callback) {
      assert.equal(eventName, 'stateChanged');
      listener = callback;
      return { remove: async () => {} };
    },
    emit(payload) { if (listener) listener(payload); }
  };
  return { plugin, calls };
}

function makeCap(plugin, extra) {
  return Object.assign({
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: { NativeScratchpad: plugin }
  }, extra || {});
}

test('原生环境选择：普通浏览器/桌面/iOS/无插件均不启用原生，Capacitor Android 插件可用才启用', () => {
  assert.equal(Native.resolvePlugin(null).available, false);
  assert.equal(Native.resolvePlugin(null).reason, 'no-capacitor');

  const webCap = { isNativePlatform: () => false, getPlatform: () => 'web' };
  const web = Native.resolvePlugin(webCap);
  assert.equal(web.available, false);
  assert.equal(web.isNativeAndroid, false);
  assert.equal(web.reason, 'not-native');

  const iosCap = { isNativePlatform: () => true, getPlatform: () => 'ios' };
  const ios = Native.resolvePlugin(iosCap);
  assert.equal(ios.available, false);
  assert.equal(ios.isNativeAndroid, false);
  assert.equal(ios.reason, 'not-android');

  const { plugin } = makeMockPlugin();
  const android = Native.resolvePlugin(makeCap(plugin));
  assert.equal(android.available, true);
  assert.equal(android.isNativeAndroid, true);
  assert.equal(android.plugin, plugin);

  const missing = Native.resolvePlugin({ isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} });
  assert.equal(missing.available, false);
  assert.equal(missing.isNativeAndroid, true);
  assert.equal(missing.reason, 'plugin-missing');

  let registered = null;
  const headerCap = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: {},
    PluginHeaders: [{ name: 'NativeScratchpad', methods: [] }],
    registerPlugin: name => { registered = name; return plugin; }
  };
  const viaHeader = Native.resolvePlugin(headerCap);
  assert.equal(viaHeader.available, true);
  assert.equal(registered, 'NativeScratchpad');

  const incomplete = { open: async () => ({}) };
  const bad = Native.resolvePlugin(makeCap(incomplete));
  assert.equal(bad.available, false);
  assert.equal(bad.reason, 'plugin-incomplete');
});

test('原生适配：open/sync/close 传递同一笔迹格式，事件状态可被网页读取且保留面板字段', async () => {
  const { plugin, calls } = makeMockPlugin();
  const adapter = Native.createAdapter({ Capacitor: makeCap(plugin) });
  assert.equal(adapter.available, true);
  let received = null;
  assert.equal(await adapter.init(payload => { received = payload; }), true);

  const state = {
    open: true,
    tool: 'pen',
    color: '#2563eb',
    size: 8,
    strokes: [{ tool: 'pen', color: '#2563eb', size: 8, baseW: 300, baseH: 200, points: [{ x: 10, y: 20, p: 0.6 }] }],
    panel: { x: 12, y: 34, w: 500, h: 420 }
  };
  await adapter.open(state);
  assert.equal(calls.open.length, 1);
  const openArgs = calls.open[0];
  assert.equal(openArgs.tool, 'pen');
  assert.equal(openArgs.color, '#2563eb');
  assert.equal(openArgs.size, 8);
  assert.equal(openArgs.strokesJson, JSON.stringify(state.strokes));
  assert.deepEqual(openArgs.panel, state.panel, 'open 必须把 panel 传给原生');

  plugin.emit({
    strokesJson: JSON.stringify([
      { tool: 'eraser', color: '#16a34a', size: 2, baseW: 300, baseH: 200, points: [{ x: 1, y: 2, p: 0.5 }] }
    ]),
    tool: 'eraser',
    color: '#16a34a',
    size: 2,
    reason: 'stroke'
  });
  assert.ok(received);
  assert.equal(received.reason, 'stroke');
  const next = adapter.normalizeState(received, state);
  assert.equal(next.tool, 'eraser');
  assert.equal(next.color, '#16a34a');
  assert.equal(next.size, 2);
  assert.equal(next.strokes.length, 1);
  assert.equal(next.strokes[0].tool, 'eraser');
  assert.deepEqual(next.panel, state.panel, '原生事件不能删掉浏览器端面板字段');

  await adapter.syncState({ strokes: [], tool: 'pen', color: '#dc2626', size: 4 });
  assert.equal(calls.syncState.length, 1);
  assert.equal(calls.syncState[0].strokesJson, '[]');
  assert.equal(calls.syncState[0].color, '#dc2626');

  const closed = await adapter.close();
  assert.equal(calls.close.length, 1);
  assert.equal(closed.reason, 'close');
  assert.equal(adapter.available, true);
});

test('旧草稿兼容：缺少 p/baseW/baseH 的网页笔迹可传给原生，原生返回也补全字段', () => {
  const oldStroke = {
    tool: 'pen',
    color: '#1f2329',
    size: 4,
    points: [{ x: 10, y: 20 }, { x: 30, y: 40 }]
  };
  const payload = Native.serializeState({ strokes: [oldStroke], tool: 'pen', color: '#1f2329', size: 4 });
  const arr = JSON.parse(payload.strokesJson);
  assert.equal(arr.length, 1);
  assert.equal(arr[0].baseW, 0);
  assert.equal(arr[0].baseH, 0);
  assert.equal(arr[0].points[0].p, 0.5);
  assert.equal(arr[0].points[1].p, 0.5);

  const prev = { open: false, tool: 'pen', color: '#1f2329', size: 4, strokes: [], panel: { x: 5, y: 6, w: 400, h: 320 } };
  const next = Native.normalizeState({
    strokesJson: JSON.stringify([
      oldStroke,
      { tool: 'eraser', color: 'bad', size: -1, points: [{ x: 'bad', y: 1 }, { x: 5, y: 6, p: 2 }] },
      { tool: 'pen', color: '#1f2329', size: 4, points: [] }
    ])
  }, prev);
  assert.equal(next.strokes.length, 2);
  assert.equal(next.strokes[0].points[0].p, 0.5);
  assert.equal(next.strokes[1].tool, 'eraser');
  assert.equal(next.strokes[1].color, '#1f2329');
  assert.equal(next.strokes[1].size, 4);
  assert.equal(next.strokes[1].points.length, 1);
  assert.equal(next.strokes[1].points[0].p, 0.5);
  assert.equal(next.tool, 'pen');
  assert.deepEqual(next.panel, prev.panel);

  const badJson = Native.normalizeState({ strokesJson: 'not-json', tool: 'eraser' }, prev);
  assert.deepEqual(badJson.strokes, [], '损坏 JSON 不应抛错或白屏');
  assert.equal(badJson.tool, 'eraser');
});

test('panel 适配：serializeState 带 panel，normalizeState 接收原生 panel 并兼容旧版非法 panel', () => {
  const serialized = Native.serializeState({
    strokes: [],
    tool: 'pen',
    color: '#2563eb',
    size: 4,
    panel: { x: 12, y: 34, w: 520, h: 440 }
  });
  assert.deepEqual(serialized.panel, { x: 12, y: 34, w: 520, h: 440 });

  const noPanel = Native.serializeState({ strokes: [] });
  assert.deepEqual(noPanel.panel, { x: null, y: null, w: 400, h: 320 });

  const prev = {
    open: true, tool: 'pen', color: '#2563eb', size: 4, strokes: [],
    panel: { x: 12, y: 34, w: 500, h: 420 }
  };
  const updated = Native.normalizeState({
    panel: { x: 100.5, y: 200.25, w: 620, h: 480 },
    tool: 'eraser'
  }, prev);
  assert.deepEqual(updated.panel, { x: 100.5, y: 200.25, w: 620, h: 480 }, '原生 panel 应覆盖旧 panel');
  assert.equal(updated.tool, 'eraser');

  const kept = Native.normalizeState({ tool: 'pen' }, prev);
  assert.deepEqual(kept.panel, prev.panel, '旧事件没有 panel 时保留当前 panel');

  const fromJson = Native.normalizeState({ panelJson: '{"x":5,"y":6,"w":520,"h":440}' }, prev);
  assert.deepEqual(fromJson.panel, { x: 5, y: 6, w: 520, h: 440 });

  const defaults = Native.normalizeState({}, {});
  assert.deepEqual(defaults.panel, { x: null, y: null, w: 400, h: 320 });

  const legacyNull = Native.normalizeState({ panel: { x: null, y: null, w: 10, h: -5 } }, prev);
  assert.equal(legacyNull.panel.x, null);
  assert.equal(legacyNull.panel.y, null);
  assert.ok(legacyNull.panel.w >= 260);
  assert.ok(legacyNull.panel.h >= 200);

  const invalid = Native.normalizeState({ panel: { x: 'bad', y: NaN, w: 'bad', h: 0 } }, prev);
  assert.equal(invalid.panel.x, null);
  assert.equal(invalid.panel.y, null);
  assert.equal(invalid.panel.w, 400);
  assert.equal(invalid.panel.h, 320);

  const adapter = Native.createAdapter({ Capacitor: makeCap(makeMockPlugin().plugin) });
  const normalized = adapter.normalizeState({ panel: { x: 1, y: 2, w: 300, h: 320 } }, prev);
  assert.deepEqual(normalized.panel, { x: 1, y: 2, w: 300, h: 320 });
});

test('syncState 返回原生夹紧后的 panel 时，normalizeState 使用最新 panel', async () => {
  const { plugin, calls } = makeMockPlugin();
  plugin.syncState = async args => {
    calls.syncState.push(args);
    return {
      strokesJson: '[]', tool: 'pen', color: '#1f2329', size: 4,
      panel: { x: 388, y: 814.5, w: 400, h: 320 }, reason: 'sync'
    };
  };
  const adapter = Native.createAdapter({ Capacitor: makeCap(plugin) });
  const res = await adapter.syncState({ strokes: [], panel: { x: null, y: null, w: 400, h: 320 } });
  assert.equal(calls.syncState.length, 1);
  assert.equal(calls.syncState[0].panel.x, null);
  assert.deepEqual(res.panel, { x: 388, y: 814.5, w: 400, h: 320 });
  const next = adapter.normalizeState(res, { panel: { x: null, y: null, w: 400, h: 320 } });
  assert.deepEqual(next.panel, { x: 388, y: 814.5, w: 400, h: 320 });
});

test('插件失败回退：open 拒绝或监听失败只提示一次并标记不可用', async () => {
  const fallbackReasons = [];
  const { plugin } = makeMockPlugin();
  plugin.open = async () => { throw new Error('open failed'); };
  const adapter = Native.createAdapter({
    Capacitor: makeCap(plugin),
    onFallback: reason => fallbackReasons.push(reason)
  });
  await assert.rejects(adapter.open({ strokes: [] }), /open failed/);
  assert.equal(adapter.available, false);
  assert.equal(adapter.failed, true);
  assert.deepEqual(fallbackReasons, ['open']);
  await assert.rejects(adapter.open({ strokes: [] }));
  assert.equal(fallbackReasons.length, 1, '失败提示只触发一次');
  assert.equal(await adapter.syncState({ strokes: [] }), false);

  const listenerFallback = [];
  const second = makeMockPlugin();
  second.plugin.addListener = () => { throw new Error('listener failed'); };
  const adapter2 = Native.createAdapter({
    Capacitor: makeCap(second.plugin),
    onFallback: reason => listenerFallback.push(reason)
  });
  assert.equal(await adapter2.init(() => {}), false);
  assert.equal(adapter2.available, false);
  assert.deepEqual(listenerFallback, ['listener']);
});

test('原生插件缺失时仍识别为 Capacitor Android 并触发一次回退，不抛同步异常', async () => {
  const fallbackReasons = [];
  const adapter = Native.createAdapter({
    Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} },
    onFallback: reason => fallbackReasons.push(reason)
  });
  assert.equal(adapter.isNativeAndroid, true);
  assert.equal(adapter.available, false);
  assert.equal(adapter.reason, 'plugin-missing');
  await assert.rejects(adapter.open({ strokes: [] }));
  assert.deepEqual(fallbackReasons, ['plugin-missing']);
  await assert.rejects(adapter.open({ strokes: [] }));
  assert.equal(fallbackReasons.length, 1);
});

test('前端接入与 Android 注册：脚本顺序、同步接口、原生插件注册及权限检查', () => {
  const index = read('index.html');
  const nativePos = index.indexOf('js/scratchpad-native.js');
  const scratchPos = index.indexOf('js/scratchpad.js');
  assert.ok(nativePos > 0 && scratchPos > nativePos, '原生适配层必须在 scratchpad.js 之前加载');

  const scratchpad = read('js/scratchpad.js');
  assert.match(scratchpad, /window\.Scratchpad\s*=\s*\{\s*destroy,\s*toggle,\s*clearDraft,\s*exportPNG,\s*getSnapshot,\s*restoreSnapshot,\s*getState,\s*restoreState\s*\}/);
  assert.match(scratchpad, /ScratchpadNative/);
  assert.match(scratchpad, /flushExamDraftForScratchpad/);
  assert.match(scratchpad, /syncNativeState\(\)/);
  assert.match(scratchpad, /applyNativeState/);
  assert.match(scratchpad, /applyNativeState\(res \|\| \{\}\)/);
  assert.match(scratchpad, /applyNativeSyncResult/);
  assert.match(scratchpad, /state\.panel = next\.panel/);
  assert.match(scratchpad, /reason === 'close' \|\| reason === 'button' \|\| reason === 'back'/);
  assert.match(read('android/app/src/main/java/com/qione/mathquiz/NativeScratchpadPlugin.java'), /JSObject ret = statePayload\("open"\)/);
  const overlayJava = read('android/app/src/main/java/com/qione/mathquiz/NativeScratchpadOverlay.java');
  assert.match(overlayJava, /refreshHostInsets/);
  assert.match(overlayJava, /android\.R\.id\.content|hostView\(\)/);
  assert.match(overlayJava, /拖动调整画板大小/);
  assert.match(overlayJava, /onTitleTouch/);
  assert.match(overlayJava, /onResizeTouch/);
  assert.match(read('js/app.js'), /window\.flushExamDraftForScratchpad\s*=\s*function/);

  const main = read('android/app/src/main/java/com/qione/mathquiz/MainActivity.java');
  const registerPos = main.indexOf('registerPlugin(NativeScratchpadPlugin.class)');
  const superPos = main.indexOf('super.onCreate(savedInstanceState)');
  assert.ok(registerPos > 0, 'MainActivity 必须注册 NativeScratchpadPlugin');
  assert.ok(superPos > registerPos, 'registerPlugin 应在 super.onCreate 之前调用');

  const pluginJava = read('android/app/src/main/java/com/qione/mathquiz/NativeScratchpadPlugin.java');
  assert.match(pluginJava, /@CapacitorPlugin\(name\s*=\s*"NativeScratchpad"\)/);
  for (const method of ['open', 'close', 'syncState']) {
    assert.match(pluginJava, new RegExp('@PluginMethod[\\s\\S]*?public void ' + method + '\\('), '缺少插件方法 ' + method);
  }
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/ScratchpadModel.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/NativeScratchpadOverlay.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/ScratchpadCanvasView.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/PalmGuard.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/main/java/com/qione/mathquiz/ScratchpadPanel.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/test/java/com/qione/mathquiz/ScratchpadModelTest.java')));
  assert.ok(fs.existsSync(path.join(root, 'android/app/src/test/java/com/qione/mathquiz/ScratchpadPanelTest.java')));

  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const permTags = [...manifest.matchAll(/<uses-permission[^>]*\/>/g)].map(m => m[0]);
  const perms = permTags
    .filter(t => !/tools:node="remove"/.test(t))
    .map(t => /android:name="([^"]+)"/.exec(t)[1]);
  assert.deepEqual(perms.sort(), [
    'android.permission.INTERNET',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECEIVE_BOOT_COMPLETED'
  ].sort(), '仅保留网络、通知与重启恢复所需权限');
  assert.ok(permTags.some(t => /SCHEDULE_EXACT_ALARM/.test(t) && /tools:node="remove"/.test(t)), '明确移除精确闹钟权限');
});
