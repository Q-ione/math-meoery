'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const LC = require('../js/native-lifecycle.js');

function makeMockApp() {
  const listeners = {};
  const removed = [];
  let exitCount = 0;
  return {
    plugin: {
      addListener(event, cb) {
        listeners[event] = cb;
        return { remove() { removed.push(event); } };
      },
      exitApp() {
        exitCount++;
        return Promise.resolve();
      }
    },
    listeners,
    removed,
    get exitCount() { return exitCount; }
  };
}

test('返回键优先级：草稿纸 > 弹窗 > 导航/公式键盘浮层 > 答题/考试 > 非首页 > 首页二次返回', () => {
  const actions = [];
  const state = {
    scratchpad: true, modal: true, overlays: true, view: 'exam', home: false
  };
  let t = 1000;
  const controller = LC.createBackController({
    now: () => t,
    isScratchpadOpen: () => state.scratchpad,
    closeScratchpad: () => actions.push('closeScratchpad'),
    hasModal: () => state.modal,
    closeModal: () => actions.push('closeModal'),
    hasOverlays: () => state.overlays,
    closeOverlays: () => actions.push('closeOverlays'),
    getCurrentView: () => state.view,
    exitQuizOrExam: (view) => actions.push('exit:' + view),
    isHome: () => state.home,
    goHome: () => actions.push('goHome'),
    showToast: (msg) => actions.push('toast:' + msg),
    exitApp: () => actions.push('exitApp')
  });

  // 1. 草稿纸打开：只关闭草稿纸，一次返回只做一个动作
  assert.equal(controller.onBackPress(), 'scratchpad');
  assert.deepEqual(actions, ['closeScratchpad']);

  // 2. 弹窗优先于浮层和答题
  actions.length = 0;
  state.scratchpad = false;
  assert.equal(controller.onBackPress(), 'modal');
  assert.deepEqual(actions, ['closeModal']);

  // 3. 导航/公式键盘浮层
  actions.length = 0;
  state.modal = false;
  assert.equal(controller.onBackPress(), 'overlay');
  assert.deepEqual(actions, ['closeOverlays']);

  // 4. 答题中交给现有退出确认逻辑
  actions.length = 0;
  state.overlays = false;
  state.view = 'quiz';
  assert.equal(controller.onBackPress(), 'quiz');
  assert.deepEqual(actions, ['exit:quiz']);

  // 5. 考试中交给现有未交卷确认/草稿保存逻辑
  actions.length = 0;
  state.view = 'exam';
  assert.equal(controller.onBackPress(), 'exam');
  assert.deepEqual(actions, ['exit:exam']);

  // 6. 非首页普通页面回到学习总览
  actions.length = 0;
  state.view = 'settings';
  state.home = false;
  assert.equal(controller.onBackPress(), 'navigate-home');
  assert.deepEqual(actions, ['goHome']);

  // 7. 首页第一次提示，两秒内第二次才退出
  actions.length = 0;
  state.view = 'dashboard';
  state.home = true;
  t = 5000;
  assert.equal(controller.onBackPress(), 'double-back-prompt');
  assert.deepEqual(actions, ['toast:再按一次退出']);
  actions.length = 0;
  t = 6000;
  assert.equal(controller.onBackPress(), 'exit');
  assert.deepEqual(actions, ['exitApp']);

  // 超过两秒重新提示
  actions.length = 0;
  t = 10000;
  assert.equal(controller.onBackPress(), 'double-back-prompt');
  t = 12001;
  assert.equal(controller.onBackPress(), 'double-back-prompt');
  assert.deepEqual(actions, ['toast:再按一次退出', 'toast:再按一次退出']);
  t = 12500;
  assert.equal(controller.onBackPress(), 'exit');
});

test('返回键只通过 App.addListener 注册一次；普通浏览器无 App 插件时不报错', () => {
  const app = makeMockApp();
  const actions = [];
  let scratch = false;
  const controller = LC.createBackController({
    app: app.plugin,
    isScratchpadOpen: () => scratch,
    closeScratchpad: () => actions.push('closeScratchpad')
  });
  const h1 = controller.attach();
  const h2 = controller.attach();
  assert.ok(h1);
  assert.equal(h1, h2, '重复 attach 不应重复注册监听');
  assert.ok(app.listeners.backButton);
  app.listeners.backButton();
  assert.deepEqual(actions, []);
  scratch = true;
  app.listeners.backButton();
  assert.deepEqual(actions, ['closeScratchpad']);

  const browserController = LC.createBackController({ app: null });
  assert.equal(browserController.attach(), null);
  assert.equal(browserController.onBackPress(), 'double-back-prompt');
});

test('App 插件解析：仅 Android 原生环境启用，浏览器返回 null', () => {
  const mockPlugin = { addListener() {}, exitApp() {} };
  assert.equal(LC.resolveAppPlugin(null), null);
  assert.equal(LC.resolveAppPlugin({ isNativePlatform: () => false, getPlatform: () => 'web', Plugins: {} }), null);
  assert.equal(LC.resolveAppPlugin({ isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { App: mockPlugin } }), mockPlugin);
  assert.equal(LC.resolveAppPlugin({ isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} }), null);
});

test('前后台监听：appStateChange 进入后台触发 flush，回到前台触发恢复检查', () => {
  const app = makeMockApp();
  const calls = [];
  const controller = LC.createAppStateController({
    app: app.plugin,
    onBackground: () => calls.push('background'),
    onForeground: () => calls.push('foreground')
  });
  controller.attach();
  assert.ok(app.listeners.appStateChange);
  app.listeners.appStateChange({ isActive: true });
  assert.deepEqual(calls, [], '初始 active 不重复触发前台');
  app.listeners.appStateChange({ isActive: false });
  app.listeners.appStateChange({ isActive: false });
  app.listeners.appStateChange({ isActive: true });
  assert.deepEqual(calls, ['background', 'foreground']);
  controller.detach();
  assert.ok(app.removed.includes('appStateChange'));

  const browser = LC.createAppStateController({ app: null });
  assert.equal(browser.attach(), null);
});

test('后台 flush：草稿、草稿纸、存储队列都触发；失败保留待保存数量并回调提示', async () => {
  const calls = [];
  const ok = await LC.runBackgroundFlush({
    flushDraft: () => { calls.push('draft'); return { ok: true }; },
    flushScratchpad: () => { calls.push('scratchpad'); return Promise.resolve(true); },
    flushStorage: () => { calls.push('storage'); return Promise.resolve({ ok: true, remaining: 0 }); }
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(calls, ['draft', 'scratchpad', 'storage']);

  let failure = null;
  const failed = await LC.runBackgroundFlush({
    flushDraft: () => ({ ok: false }), // 无考试草稿不算失败
    flushScratchpad: () => true,
    flushStorage: () => Promise.resolve({ ok: false, remaining: 2, error: new Error('idb busy') }),
    onFailure: (res) => { failure = res; }
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.storage.remaining, 2, '失败时待保存数量不得丢失');
  assert.equal(failed.storage.ok, false);
  assert.equal(failure, failed);

  let rejectedFailure = null;
  const rejected = await LC.runBackgroundFlush({
    flushScratchpad: () => Promise.reject(new Error('scratch fail')),
    flushStorage: () => Promise.reject(new Error('storage reject')),
    getPendingCount: () => 3,
    onFailure: (res) => { rejectedFailure = res; }
  });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.scratchpad.ok, false);
  assert.equal(rejected.storage.remaining, 3);
  assert.equal(rejectedFailure, rejected);

  const draftThrow = await LC.runBackgroundFlush({
    flushDraft: () => { throw new Error('draft fail'); },
    flushScratchpad: () => true,
    flushStorage: () => ({ ok: true, remaining: 0 })
  });
  assert.equal(draftThrow.ok, false);
  assert.ok(draftThrow.draft.error);
});

test('应用接线检查：生命周期保存保留旧事件、返回键复用退出确认、提醒/备份/清空/恢复同步', () => {
  const app = read('js/app.js');
  assert.match(app, /function flushAllOnLeave/);
  assert.match(app, /flushAllOnLeave\(reason \|\| 'leave'\)/);
  assert.match(app, /document\.addEventListener\('visibilitychange'/);
  assert.match(app, /window\.addEventListener\('pagehide'/);
  assert.match(app, /window\.addEventListener\('beforeunload'/);
  assert.match(app, /window\.Scratchpad\.flush/);
  assert.match(app, /STORE\.flushPending\(\)/);
  assert.match(app, /function handleAppForeground/);
  assert.match(app, /loadMainData\(\)/);
  assert.match(app, /STORE\.reload\(\)/);
  assert.match(app, /if\(STORE\.hasPending\(\)\)/);
  assert.match(app, /createBackController/);
  assert.match(app, /createAppStateController/);
  assert.match(app, /appStateChange|createAppStateController/);
  assert.match(app, /isScratchpadOpen/);
  assert.match(app, /hasModal:\s*isModalOpen/);
  assert.match(app, /hasOverlays:\s*hasOpenOverlays/);
  assert.match(app, /exitQuizOrExam/);
  assert.match(app, /function exitQuizWithConfirm/);
  assert.match(app, /exitQuizWithConfirm\(\)/);
  assert.match(app, /initNativeIntegrations\(\)/);
  assert.match(app, /ensureReminderSettings\(\)/);

  const scratchpad = read('js/scratchpad.js');
  assert.match(scratchpad, /function flush\(\)/);
  assert.match(scratchpad, /window\.Scratchpad\.flush = flush/);
  assert.match(read('js/scratchpad-native.js'), /function getState\(\)/);
  const mathInput = read('js/math-input.js');
  assert.match(mathInput, /function closeAll\(\)/);
  assert.match(mathInput, /closeAll/);
});
