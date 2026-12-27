/* ============================================================
 * 原生生命周期与 Android 返回键适配（无打包器、零依赖、可独立测试）
 * - 通过官方 @capacitor/app 监听 backButton / appStateChange
 * - 返回键优先级：草稿纸 > 弹窗 > 导航/公式键盘浮层 > 答题/考试 > 非首页 > 首页二次返回
 * - 前后台切换统一触发草稿、草稿纸与存储待保存队列 flush
 * ============================================================ */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NativeLifecycle = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var APP_PLUGIN_NAME = 'App';
  var DOUBLE_BACK_MS = 2000;

  function resolveAppPlugin(Cap, provided) {
    if (provided && typeof provided === 'object') return provided;
    if (!Cap) return null;
    try {
      if (Cap.Plugins && Cap.Plugins[APP_PLUGIN_NAME]) return Cap.Plugins[APP_PLUGIN_NAME];
      var native = false;
      try { native = typeof Cap.isNativePlatform === 'function' && !!Cap.isNativePlatform(); } catch (e) {}
      if (!native) return null;
      var platform = '';
      try { platform = typeof Cap.getPlatform === 'function' ? String(Cap.getPlatform() || '') : ''; } catch (e2) {}
      if (platform !== 'android') return null;
      if (typeof Cap.registerPlugin === 'function') {
        var headers = Array.isArray(Cap.PluginHeaders) ? Cap.PluginHeaders : null;
        if (headers && !headers.some(function (h) { return h && h.name === APP_PLUGIN_NAME; })) return null;
        return Cap.registerPlugin(APP_PLUGIN_NAME);
      }
    } catch (e3) { /* 插件缺失按无返回键适配处理 */ }
    return null;
  }

  function safeBool(fn) {
    try { return !!(typeof fn === 'function' && fn()); } catch (e) { return false; }
  }

  function createBackController(options) {
    var o = options && typeof options === 'object' ? options : {};
    var app = o.app || null;
    var now = typeof o.now === 'function' ? o.now : function () { return Date.now(); };
    var doubleBackMs = (typeof o.doubleBackMs === 'number' && o.doubleBackMs > 0) ? o.doubleBackMs : DOUBLE_BACK_MS;
    var lastBackAt = 0;
    var listener = null;

    function resetDoubleBack() { lastBackAt = 0; }

    function onBackPress() {
      // 1. 原生/网页草稿纸打开时只关闭草稿纸
      if (safeBool(o.isScratchpadOpen)) {
        lastBackAt = 0;
        try { if (typeof o.closeScratchpad === 'function') o.closeScratchpad(); } catch (e) {}
        return 'scratchpad';
      }
      // 2. 有弹窗先关闭弹窗
      if (safeBool(o.hasModal)) {
        lastBackAt = 0;
        try { if (typeof o.closeModal === 'function') o.closeModal(); } catch (e2) {}
        return 'modal';
      }
      // 3. 导航侧栏、公式键盘等浮层
      if (safeBool(o.hasOverlays)) {
        lastBackAt = 0;
        try { if (typeof o.closeOverlays === 'function') o.closeOverlays(); } catch (e3) {}
        return 'overlay';
      }
      // 4/5. 答题或考试中：交给现有退出确认与草稿保存逻辑
      var view = 'dashboard';
      try { view = typeof o.getCurrentView === 'function' ? o.getCurrentView() : 'dashboard'; } catch (e4) {}
      if (view === 'quiz' || view === 'exam') {
        lastBackAt = 0;
        try { if (typeof o.exitQuizOrExam === 'function') o.exitQuizOrExam(view); } catch (e5) {}
        return view === 'quiz' ? 'quiz' : 'exam';
      }
      // 6. 非首页普通页面：返回上一级/学习总览
      var isHome = typeof o.isHome === 'function' ? safeBool(o.isHome) : (view === 'dashboard');
      if (!isHome) {
        lastBackAt = 0;
        try { if (typeof o.goHome === 'function') o.goHome(); } catch (e6) {}
        return 'navigate-home';
      }
      // 7. 学习总览：约两秒内再按一次才退出 APP
      var t = now();
      if (lastBackAt && t >= lastBackAt && (t - lastBackAt) <= doubleBackMs) {
        lastBackAt = 0;
        try {
          if (typeof o.exitApp === 'function') {
            var r = o.exitApp();
            if (r && typeof r.catch === 'function') r.catch(function () {});
          }
        } catch (e7) {}
        return 'exit';
      }
      lastBackAt = t;
      try { if (typeof o.showToast === 'function') o.showToast('再按一次退出'); } catch (e8) {}
      return 'double-back-prompt';
    }

    function attach() {
      if (!app || typeof app.addListener !== 'function') return null;
      if (listener) return listener;
      try {
        listener = app.addListener('backButton', function () { onBackPress(); });
      } catch (e) {
        listener = null;
      }
      return listener;
    }

    return {
      onBackPress: onBackPress,
      attach: attach,
      resetDoubleBack: resetDoubleBack,
      getLastBackAt: function () { return lastBackAt; }
    };
  }

  function createAppStateController(options) {
    var o = options && typeof options === 'object' ? options : {};
    var app = o.app || null;
    var lastActive = true;
    var handles = [];

    function fire(active) {
      if (active) {
        try { if (typeof o.onForeground === 'function') o.onForeground(); } catch (e) {}
      } else {
        try { if (typeof o.onBackground === 'function') o.onBackground(); } catch (e2) {}
      }
    }

    function trigger(active, force) {
      var next = !!active;
      if (!force && next === lastActive) return false;
      lastActive = next;
      fire(next);
      return true;
    }

    function attach() {
      if (!app || typeof app.addListener !== 'function') return null;
      try {
        var h = app.addListener('appStateChange', function (state) {
          trigger(!!(state && state.isActive));
        });
        handles.push(h);
        return h;
      } catch (e) {
        return null;
      }
    }

    function detach() {
      handles.forEach(function (h) {
        try {
          if (h && typeof h.remove === 'function') h.remove();
          else if (typeof h.then === 'function') h.then(function (x) { if (x && typeof x.remove === 'function') x.remove(); }).catch(function () {});
        } catch (e) {}
      });
      handles = [];
    }

    return { attach: attach, detach: detach, trigger: trigger };
  }

  function runBackgroundFlush(deps) {
    var d = deps && typeof deps === 'object' ? deps : {};
    var result = { ok: true, draft: null, scratchpad: null, storage: null };
    try {
      result.draft = typeof d.flushDraft === 'function' ? d.flushDraft() : null;
      if (result.draft && result.draft.ok === false) {
        // 考试草稿未建立/无需保存不算失败；只有明确保存异常才标记
        if (result.draft.error) result.ok = false;
      }
    } catch (e) {
      result.ok = false;
      result.draft = { ok: false, error: e };
    }
    var sp = Promise.resolve().then(function () {
      return typeof d.flushScratchpad === 'function' ? d.flushScratchpad() : true;
    }).then(function (v) {
      result.scratchpad = v;
      if (v === false || (v && v.ok === false)) result.ok = false;
      return v;
    }).catch(function (err) {
      result.ok = false;
      result.scratchpad = { ok: false, error: err };
      return result.scratchpad;
    });
    var st = Promise.resolve().then(function () {
      return typeof d.flushStorage === 'function' ? d.flushStorage() : { ok: true, remaining: 0 };
    }).then(function (v) {
      result.storage = v;
      if (!v || v.ok === false) result.ok = false;
      return v;
    }).catch(function (err) {
      result.ok = false;
      result.storage = {
        ok: false,
        remaining: typeof d.getPendingCount === 'function' ? d.getPendingCount() : null,
        error: err
      };
      return result.storage;
    });
    return Promise.all([sp, st]).then(function () {
      if (!result.ok && typeof d.onFailure === 'function') {
        try { d.onFailure(result); } catch (e2) {}
      }
      return result;
    });
  }

  return {
    APP_PLUGIN_NAME: APP_PLUGIN_NAME,
    DOUBLE_BACK_MS: DOUBLE_BACK_MS,
    resolveAppPlugin: resolveAppPlugin,
    createBackController: createBackController,
    createAppStateController: createAppStateController,
    runBackgroundFlush: runBackgroundFlush
  };
});
