/* ============================================================
 * 原生草稿纸适配层（无打包器、无 npm import、独立挂载）
 * - 仅 Capacitor Android 且 NativeScratchpad 插件可用时启用
 * - 普通浏览器 / 桌面 / 无插件环境返回不可用，由 scratchpad.js 继续用网页版
 * - 与网页版共用笔迹格式：{ tool, color, size, baseW, baseH, points:[{x,y,p}] }
 * ============================================================ */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ScratchpadNative = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var PLUGIN_NAME = 'NativeScratchpad';
  var DEFAULT_TOOL = 'pen';
  var DEFAULT_COLOR = '#1f2329';
  var DEFAULT_SIZE = 4;
  var DEFAULT_PANEL = { x: null, y: null, w: 400, h: 320 };

  function isHexColor(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function sanitizeTool(value) {
    return value === 'eraser' ? 'eraser' : 'pen';
  }

  function sanitizeSize(value) {
    var n = Number(value);
    return (isFinite(n) && n > 0 && n <= 100) ? n : DEFAULT_SIZE;
  }

  // 兼容网页旧草稿：缺少 p / baseW / baseH 时补默认值；过滤无效笔划与点
  function sanitizeStrokes(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var st = raw[i];
      if (!st || typeof st !== 'object' || !Array.isArray(st.points) || !st.points.length) continue;
      var points = [];
      for (var j = 0; j < st.points.length; j++) {
        var pt = st.points[j];
        if (!pt || typeof pt !== 'object') continue;
        var x = Number(pt.x);
        var y = Number(pt.y);
        if (!isFinite(x) || !isFinite(y)) continue;
        var p = Number(pt.p);
        if (!isFinite(p) || p <= 0 || p > 1) p = 0.5;
        var copyPt = {};
        for (var pk in pt) {
          if (Object.prototype.hasOwnProperty.call(pt, pk)) copyPt[pk] = pt[pk];
        }
        copyPt.x = x;
        copyPt.y = y;
        copyPt.p = p;
        points.push(copyPt);
      }
      if (!points.length) continue;
      var copy = {};
      for (var sk in st) {
        if (Object.prototype.hasOwnProperty.call(st, sk)) copy[sk] = st[sk];
      }
      copy.tool = sanitizeTool(st.tool);
      copy.color = isHexColor(st.color) ? st.color : DEFAULT_COLOR;
      copy.size = sanitizeSize(st.size);
      var bw = Number(st.baseW);
      var bh = Number(st.baseH);
      copy.baseW = (isFinite(bw) && bw >= 0) ? bw : 0;
      copy.baseH = (isFinite(bh) && bh >= 0) ? bh : 0;
      copy.points = points;
      out.push(copy);
    }
    return out;
  }

  var MIN_PANEL_W = 260;
  var MIN_PANEL_H = 200;

  function clonePanel(panel) {
    if (!panel || typeof panel !== 'object') {
      return { x: DEFAULT_PANEL.x, y: DEFAULT_PANEL.y, w: DEFAULT_PANEL.w, h: DEFAULT_PANEL.h };
    }
    var rawX = panel.x;
    var rawY = panel.y;
    var x = (rawX === null || rawX === undefined || rawX === '') ? NaN : Number(rawX);
    var y = (rawY === null || rawY === undefined || rawY === '') ? NaN : Number(rawY);
    var w = Number(panel.w);
    var h = Number(panel.h);
    if (!isFinite(x)) x = null;
    if (!isFinite(y)) y = null;
    if (!isFinite(w) || w <= 0) w = DEFAULT_PANEL.w;
    if (!isFinite(h) || h <= 0) h = DEFAULT_PANEL.h;
    return {
      x: x,
      y: y,
      w: Math.max(MIN_PANEL_W, w),
      h: Math.max(MIN_PANEL_H, h)
    };
  }

  // 原生事件/返回值 -> 网页状态；保留 previous 中的 panel 等浏览器字段
  function normalizeState(payload, previous) {
    var prev = previous && typeof previous === 'object' ? previous : {};
    var strokes = sanitizeStrokes(prev.strokes || []);
    if (payload && typeof payload === 'object') {
      if (typeof payload.strokesJson === 'string') {
        try {
          strokes = sanitizeStrokes(JSON.parse(payload.strokesJson));
        } catch (e) {
          strokes = sanitizeStrokes(prev.strokes || []);
        }
      } else if (Array.isArray(payload.strokes)) {
        strokes = sanitizeStrokes(payload.strokes);
      }
    }
    var tool = sanitizeTool(payload && payload.tool !== undefined ? payload.tool : prev.tool);
    var color = isHexColor(payload && payload.color) ? payload.color
      : (isHexColor(prev.color) ? prev.color : DEFAULT_COLOR);
    var size = payload && payload.size !== undefined && isFinite(Number(payload.size)) && Number(payload.size) > 0
      ? Number(payload.size)
      : sanitizeSize(prev.size);
    var panel = clonePanel(prev.panel);
    if (payload && typeof payload === 'object') {
      if (payload.panel && typeof payload.panel === 'object') {
        panel = clonePanel(payload.panel);
      } else if (typeof payload.panelJson === 'string') {
        try { panel = clonePanel(JSON.parse(payload.panelJson)); } catch (e) {}
      }
    }
    return {
      open: typeof prev.open === 'boolean' ? prev.open : false,
      tool: tool,
      color: color,
      size: size,
      strokes: strokes,
      panel: panel
    };
  }

  function serializeState(state) {
    var s = state && typeof state === 'object' ? state : {};
    return {
      strokesJson: JSON.stringify(sanitizeStrokes(s.strokes || [])),
      tool: sanitizeTool(s.tool),
      color: isHexColor(s.color) ? s.color : DEFAULT_COLOR,
      size: sanitizeSize(s.size),
      panel: clonePanel(s.panel)
    };
  }

  function resolvePlugin(Cap) {
    if (!Cap || typeof Cap.isNativePlatform !== 'function') {
      return { isNativeAndroid: false, available: false, plugin: null, reason: 'no-capacitor' };
    }
    var nativePlatform = false;
    try {
      nativePlatform = !!Cap.isNativePlatform();
    } catch (e) {
      return { isNativeAndroid: false, available: false, plugin: null, reason: 'detect-error' };
    }
    if (!nativePlatform) {
      return { isNativeAndroid: false, available: false, plugin: null, reason: 'not-native' };
    }
    var platform = '';
    try {
      platform = typeof Cap.getPlatform === 'function' ? String(Cap.getPlatform() || '') : '';
    } catch (e2) {
      return { isNativeAndroid: false, available: false, plugin: null, reason: 'detect-error' };
    }
    if (platform !== 'android') {
      return { isNativeAndroid: false, available: false, plugin: null, reason: 'not-android' };
    }
    var plugin = null;
    try {
      if (Cap.Plugins && Cap.Plugins[PLUGIN_NAME]) {
        plugin = Cap.Plugins[PLUGIN_NAME];
      } else if (typeof Cap.registerPlugin === 'function') {
        var headers = Array.isArray(Cap.PluginHeaders) ? Cap.PluginHeaders : null;
        var available = true;
        if (headers) {
          available = headers.some(function (h) { return h && h.name === PLUGIN_NAME; });
        } else if (typeof Cap.isPluginAvailable === 'function') {
          try { available = !!Cap.isPluginAvailable(PLUGIN_NAME); } catch (e3) { available = true; }
        }
        if (available) plugin = Cap.registerPlugin(PLUGIN_NAME);
      }
    } catch (e4) {
      return { isNativeAndroid: true, available: false, plugin: null, reason: 'plugin-missing' };
    }
    if (!plugin) {
      return { isNativeAndroid: true, available: false, plugin: null, reason: 'plugin-missing' };
    }
    if (typeof plugin.open !== 'function' || typeof plugin.close !== 'function' ||
        typeof plugin.syncState !== 'function' || typeof plugin.addListener !== 'function') {
      return { isNativeAndroid: true, available: false, plugin: null, reason: 'plugin-incomplete' };
    }
    return { isNativeAndroid: true, available: true, plugin: plugin, reason: 'ok' };
  }

  function createAdapter(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var Cap = opts.Capacitor !== undefined ? opts.Capacitor : (root ? root.Capacitor : null);
    var onFallback = typeof opts.onFallback === 'function' ? opts.onFallback : function () {};
    var det = resolvePlugin(Cap);
    var failed = false;
    var failReason = '';
    var fallbackNotified = false;
    var listenerHandle = null;
    var stateCallback = null;
    var initPromise = null;

    function markFailed(reason) {
      if (failed) return;
      failed = true;
      failReason = reason || 'plugin-error';
      if (!fallbackNotified) {
        fallbackNotified = true;
        try { onFallback(failReason); } catch (e) {}
      }
    }

    function callPlugin(method, args) {
      if (!det.available || !det.plugin) return Promise.reject(new Error('native-unavailable'));
      try {
        return Promise.resolve(det.plugin[method](args || {}));
      } catch (e) {
        return Promise.reject(e);
      }
    }

    function init(onState) {
      if (typeof onState === 'function') stateCallback = onState;
      if (!det.available) {
        if (det.isNativeAndroid) markFailed(det.reason);
        return Promise.resolve(false);
      }
      if (failed) return Promise.resolve(false);
      if (initPromise) return initPromise;
      try {
        var handle = det.plugin.addListener('stateChanged', function (payload) {
          if (typeof stateCallback === 'function') stateCallback(payload || {});
        });
        initPromise = Promise.resolve(handle).then(function (h) {
          listenerHandle = h || null;
          return true;
        }).catch(function () {
          markFailed('listener');
          return false;
        });
        return initPromise;
      } catch (e) {
        markFailed('listener');
        return Promise.resolve(false);
      }
    }

    function open(state) {
      if (!det.available || failed) {
        if (det.isNativeAndroid) markFailed(det.reason || 'open');
        return Promise.reject(new Error('native-unavailable'));
      }
      return callPlugin('open', serializeState(state)).catch(function (err) {
        markFailed('open');
        throw err;
      });
    }

    function close() {
      if (!det.available || !det.plugin) return Promise.reject(new Error('native-unavailable'));
      return callPlugin('close', {}).catch(function (err) {
        markFailed('close');
        throw err;
      });
    }

    function syncState(state) {
      if (!det.available || failed) return Promise.resolve(false);
      return callPlugin('syncState', serializeState(state)).then(function (res) {
        return (res && typeof res === 'object') ? res : true;
      }).catch(function () {
        markFailed('sync');
        return false;
      });
    }

    function getState() {
      if (!det.available || failed) return Promise.resolve(null);
      return callPlugin('getState', {}).then(function (res) {
        return (res && typeof res === 'object') ? res : null;
      }).catch(function () {
        return null;
      });
    }

    return {
      get isNativeAndroid() { return det.isNativeAndroid; },
      get available() { return det.available && !failed; },
      get failed() { return failed; },
      get reason() { return failed ? failReason : det.reason; },
      init: init,
      open: open,
      close: close,
      syncState: syncState,
      getState: getState,
      normalizeState: normalizeState
    };
  }

  return {
    PLUGIN_NAME: PLUGIN_NAME,
    DEFAULT_TOOL: DEFAULT_TOOL,
    DEFAULT_COLOR: DEFAULT_COLOR,
    DEFAULT_SIZE: DEFAULT_SIZE,
    sanitizeStrokes: sanitizeStrokes,
    clonePanel: clonePanel,
    normalizeState: normalizeState,
    serializeState: serializeState,
    resolvePlugin: resolvePlugin,
    createAdapter: createAdapter
  };
});
