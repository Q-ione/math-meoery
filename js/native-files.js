/* ============================================================
 * 文件能力适配层（无打包器、零依赖、独立挂载）
 * - 普通浏览器：沿用 a[download] 下载
 * - Capacitor Android：写入应用缓存 + 系统分享面板；JSON 导入走系统文件选择器
 * - 业务代码只调用 exportFile / pickJsonFile，不直接依赖 Capacitor
 * ============================================================ */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NativeFiles = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var PLUGIN_NAME = 'NativeFiles';

  function makeError(code, message) {
    var err = new Error(message || code);
    err.code = code;
    return err;
  }

  function normalizeError(err, fallbackCode, fallbackMessage) {
    var message = err && err.message ? String(err.message) : fallbackMessage;
    var code = err && err.code ? String(err.code) : fallbackCode;
    var out = new Error(message);
    out.code = code;
    return out;
  }

  function sanitizeFileName(raw, fallback, extension) {
    var ext = extension ? String(extension).trim() : '';
    if (ext && ext.charAt(0) !== '.') ext = '.' + ext;
    var base = raw == null ? '' : String(raw);
    if (ext && base.toLowerCase().slice(-ext.length) === ext.toLowerCase()) {
      base = base.slice(0, -ext.length);
    }
    base = base.replace(/[\x00-\x1f\x7f]/g, '').replace(/[\\/:*?"<>|]/g, '_').trim();
    while (base.length && (base.charAt(base.length - 1) === '.' || base.charAt(base.length - 1) === ' ')) {
      base = base.slice(0, -1).trim();
    }
    if (!base) base = fallback ? String(fallback).trim() : '';
    if (!base) base = '导出文件';
    if (base.length > 80) base = base.slice(0, 80).trim() || '导出文件';
    return base + ext;
  }

  function bytesToBase64(input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input || []);
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += chars.charAt(b0 >> 2);
      out += chars.charAt(((b0 & 3) << 4) | (b1 >> 4));
      out += i + 1 < bytes.length ? chars.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=';
      out += i + 2 < bytes.length ? chars.charAt(b2 & 63) : '=';
    }
    return out;
  }

  function detect(Cap) {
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
    if (typeof plugin.writeAndShare !== 'function' || typeof plugin.pickJsonFile !== 'function') {
      return { isNativeAndroid: true, available: false, plugin: null, reason: 'plugin-incomplete' };
    }
    return { isNativeAndroid: true, available: true, plugin: plugin, reason: 'ok' };
  }

  function createAdapter(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var Cap = opts.Capacitor !== undefined ? opts.Capacitor : (root ? root.Capacitor : null);
    var doc = opts.document !== undefined ? opts.document : (root ? root.document : null);
    var URLImpl = opts.URL !== undefined ? opts.URL : (root ? root.URL : null);
    var BlobImpl = opts.Blob !== undefined ? opts.Blob : (root ? root.Blob : null);
    var det = detect(Cap);

    function browserDownload(o) {
      if (!doc || !URLImpl || typeof URLImpl.createObjectURL !== 'function' || !BlobImpl) {
        throw makeError('BROWSER_DOWNLOAD_UNAVAILABLE', '当前浏览器不支持文件下载');
      }
      var blob = o.blob;
      if (!blob) {
        if (o.bytes != null) blob = new BlobImpl([o.bytes], { type: o.mimeType });
        else blob = new BlobImpl([o.text == null ? '' : String(o.text)], { type: o.mimeType });
      }
      var url = URLImpl.createObjectURL(blob);
      var a = doc.createElement('a');
      a.href = url;
      a.download = o.fileName;
      if (a.style) a.style.display = 'none';
      if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a);
      try {
        a.click();
      } catch (e) {
        try { URLImpl.revokeObjectURL(url); } catch (e2) {}
        throw makeError('DOWNLOAD_FAILED', '触发浏览器下载失败');
      }
      if (a.parentNode && typeof a.parentNode.removeChild === 'function') a.parentNode.removeChild(a);
      var revoke = function () { try { URLImpl.revokeObjectURL(url); } catch (e3) {} };
      if (typeof setTimeout === 'function') setTimeout(revoke, 1000); else revoke();
      return {
        mode: 'download',
        fileName: o.fileName,
        size: blob && typeof blob.size === 'number' ? blob.size : undefined
      };
    }

    function exportFile(fileOptions) {
      var o = fileOptions && typeof fileOptions === 'object' ? fileOptions : {};
      var fileName = sanitizeFileName(o.fileName, '导出文件', o.extension || '');
      var mimeType = o.mimeType || 'application/octet-stream';
      if (!det.isNativeAndroid) {
        return Promise.resolve().then(function () {
          return browserDownload({
            fileName: fileName,
            mimeType: mimeType,
            text: o.text,
            bytes: o.bytes,
            blob: o.blob
          });
        });
      }
      if (!det.available) {
        return Promise.reject(makeError('NATIVE_FILES_UNAVAILABLE', 'Android 原生文件能力不可用，无法导出'));
      }
      var args = {
        fileName: fileName,
        mimeType: mimeType,
        title: o.title || fileName
      };
      if (o.base64 != null) {
        if (!String(o.base64).length) return Promise.reject(makeError('EMPTY_CONTENT', '文件内容为空，无法导出'));
        args.base64 = String(o.base64);
      } else if (o.bytes != null) {
        if (!o.bytes || !o.bytes.length) return Promise.reject(makeError('EMPTY_CONTENT', '文件内容为空，无法导出'));
        args.base64 = bytesToBase64(o.bytes);
      } else {
        var text = o.text == null ? '' : String(o.text);
        if (!text.length) return Promise.reject(makeError('EMPTY_CONTENT', '文件内容为空，无法导出'));
        args.content = text;
      }
      return Promise.resolve().then(function () {
        return det.plugin.writeAndShare(args);
      }).then(function (res) {
        return {
          mode: 'share',
          fileName: fileName,
          shared: true,
          size: res && typeof res.size === 'number' ? res.size : undefined
        };
      }).catch(function (err) {
        throw normalizeError(err, 'EXPORT_FAILED', '导出或打开分享面板失败，请重试');
      });
    }

    function pickJsonFile() {
      if (det.isNativeAndroid) {
        if (!det.available) {
          return Promise.reject(makeError('NATIVE_FILES_UNAVAILABLE', 'Android 原生文件选择能力不可用'));
        }
        return Promise.resolve().then(function () {
          return det.plugin.pickJsonFile({});
        }).then(function (res) {
          if (!res || res.cancelled) return { cancelled: true };
          if (typeof res.content !== 'string') {
            throw makeError('READ_FAILED', '读取文件失败：未返回文件内容');
          }
          return {
            cancelled: false,
            fileName: res.fileName || 'backup.json',
            content: res.content
          };
        }).catch(function (err) {
          if (err && err.code) throw err;
          throw normalizeError(err, 'READ_FAILED', '读取文件失败，请重试');
        });
      }
      if (!doc || typeof doc.createElement !== 'function') {
        return Promise.reject(makeError('PICKER_UNAVAILABLE', '当前环境不支持选择文件'));
      }
      return new Promise(function (resolve, reject) {
        var input = doc.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        if (input.style) input.style.display = 'none';
        var done = false;
        function cleanup() {
          if (input.parentNode && typeof input.parentNode.removeChild === 'function') {
            input.parentNode.removeChild(input);
          }
          if (root && typeof root.removeEventListener === 'function') {
            root.removeEventListener('focus', onFocus);
          }
        }
        function finish(result) {
          if (done) return;
          done = true;
          cleanup();
          resolve(result);
        }
        function fail(err) {
          if (done) return;
          done = true;
          cleanup();
          reject(err);
        }
        function onFocus() {
          if (done) return;
          setTimeout(function () {
            if (!done && (!input.files || !input.files.length)) finish({ cancelled: true });
          }, 600);
        }
        input.addEventListener('cancel', function () { finish({ cancelled: true }); });
        input.addEventListener('change', function () {
          var f = input.files && input.files[0];
          if (!f) { finish({ cancelled: true }); return; }
          var reader = new FileReader();
          reader.onload = function () {
            finish({
              cancelled: false,
              fileName: f.name || 'backup.json',
              content: String(reader.result || '')
            });
          };
          reader.onerror = function () { fail(makeError('READ_FAILED', '读取文件失败，请重试')); };
          reader.readAsText(f);
        });
        if (root && typeof root.addEventListener === 'function') {
          root.addEventListener('focus', onFocus);
        }
        if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(input);
        input.click();
      });
    }

    return {
      get isNativeAndroid() { return det.isNativeAndroid; },
      get available() { return det.available; },
      get reason() { return det.reason; },
      exportFile: exportFile,
      pickJsonFile: pickJsonFile
    };
  }

  var defaultAdapter = null;
  function getDefaultAdapter() {
    if (!defaultAdapter) defaultAdapter = createAdapter({});
    return defaultAdapter;
  }

  return {
    PLUGIN_NAME: PLUGIN_NAME,
    sanitizeFileName: sanitizeFileName,
    bytesToBase64: bytesToBase64,
    detect: detect,
    createAdapter: createAdapter,
    getDefaultAdapter: getDefaultAdapter,
    exportFile: function (options) { return getDefaultAdapter().exportFile(options); },
    pickJsonFile: function () { return getDefaultAdapter().pickJsonFile(); }
  };
});
