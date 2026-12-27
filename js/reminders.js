/* ============================================================
 * 每日刷题提醒适配层（无打包器、零依赖、可独立测试）
 * - 使用官方 @capacitor/local-notifications（原生 Android）
 * - 固定通知 ID + 固定渠道，重新保存先取消旧提醒，避免重复安排
 * - 默认关闭；只有用户主动开启并保存时才请求通知权限
 * - 普通浏览器/插件缺失时返回“不支持”，不抛原生依赖错误
 * ============================================================ */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Reminders = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var PLUGIN_NAME = 'LocalNotifications';
  var NOTIFICATION_ID = 91001;
  var CHANNEL_ID = 'study-reminder';
  var CHANNEL_NAME = '每日刷题提醒';
  var CHANNEL_DESCRIPTION = '每天在设定时间提醒你练习高等数学，仅保存在本机';
  var REMINDER_TITLE = '高数刷题时间到了';
  var REMINDER_BODY = '今天也练几题，巩固薄弱点';
  var DEFAULT_TIME = '20:00';
  var DEFAULT_SETTINGS = { reminderEnabled: false, reminderTime: DEFAULT_TIME };

  var MSG_UNSUPPORTED = '当前设备或浏览器不支持本地学习提醒，请在 Android APP 中使用。';
  var MSG_PERMISSION_DENIED = '系统通知权限未开启，提醒未开启。请到系统设置 → 应用 → 高数刷题宝 → 通知中允许通知后重试。';
  var MSG_PERMISSION_PROMPT = '尚未授予通知权限，提醒未开启。请在设置页打开“每日刷题提醒”并点击保存，允许系统通知权限后重试。';

  function normalizeTime(raw) {
    if (raw == null) return null;
    var s = String(raw).trim();
    var m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    if (!isFinite(h) || !isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
    return (h < 10 ? '0' + h : String(h)) + ':' + (min < 10 ? '0' + min : String(min));
  }

  function normalizeSettings(settings) {
    var s = settings && typeof settings === 'object' ? settings : {};
    return {
      reminderEnabled: s.reminderEnabled === true,
      reminderTime: normalizeTime(s.reminderTime) || DEFAULT_TIME
    };
  }

  function parseTime(time) {
    var t = normalizeTime(time) || DEFAULT_TIME;
    return { hour: parseInt(t.slice(0, 2), 10), minute: parseInt(t.slice(3, 5), 10), time: t };
  }

  function errorMessage(err) {
    if (!err) return '';
    if (typeof err === 'string') return err;
    return err.message ? String(err.message) : String(err);
  }

  function mapPermissionDisplay(res) {
    var d = res && res.display ? String(res.display) : '';
    if (d === 'granted') return 'granted';
    if (d === 'denied') return 'denied';
    if (d === 'prompt' || d === 'prompt-with-rationale') return 'prompt';
    return d ? 'denied' : 'prompt';
  }

  function isUnavailableError(err) {
    var code = err && err.code ? String(err.code) : '';
    var msg = errorMessage(err);
    return /not implemented|unimplemented|unavailable|not available|unsupported/i.test(code + ' ' + msg) ||
      /OS-PLUG-LNOT-000[12]/.test(code);
  }

  function isPermissionError(err) {
    var code = err && err.code ? String(err.code) : '';
    var msg = errorMessage(err);
    return code === 'OS-PLUG-LNOT-0005' ||
      /notifications?\s*(are|is)?\s*(disabled|blocked|not enabled)|POST_NOTIFICATIONS|permission/i.test(msg);
  }

  function resolvePlugin(Cap, provided) {
    if (provided && typeof provided === 'object') return provided;
    if (!Cap) return null;
    try {
      if (Cap.Plugins && Cap.Plugins[PLUGIN_NAME]) return Cap.Plugins[PLUGIN_NAME];
      var native = false;
      try { native = typeof Cap.isNativePlatform === 'function' && !!Cap.isNativePlatform(); } catch (e) {}
      if (!native) return null;
      if (typeof Cap.registerPlugin === 'function') {
        var headers = Array.isArray(Cap.PluginHeaders) ? Cap.PluginHeaders : null;
        if (headers && !headers.some(function (h) { return h && h.name === PLUGIN_NAME; })) return null;
        return Cap.registerPlugin(PLUGIN_NAME);
      }
    } catch (e2) { /* 插件缺失或环境不支持时按不支持处理 */ }
    return null;
  }

  function createAdapter(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var Cap = opts.Capacitor !== undefined ? opts.Capacitor : (root ? root.Capacitor : null);
    var plugin = resolvePlugin(Cap, opts.LocalNotifications);
    var platform = '';
    var native = false;
    try {
      if (Cap && typeof Cap.isNativePlatform === 'function') native = !!Cap.isNativePlatform();
      if (Cap && typeof Cap.getPlatform === 'function') platform = String(Cap.getPlatform() || '');
    } catch (e) { /* 忽略环境探测错误 */ }
    var isNativeAndroid = native && platform === 'android';
    var supported = !!(plugin && typeof plugin.checkPermissions === 'function' &&
      typeof plugin.schedule === 'function' && typeof plugin.cancel === 'function');
    var queue = Promise.resolve();

    function enqueue(fn) {
      var run = queue.then(fn, fn);
      queue = run.then(function () {}, function () {});
      return run;
    }

    function safeCheckPermission() {
      if (!supported) {
        return Promise.resolve({ supported: false, permission: 'unsupported', message: MSG_UNSUPPORTED });
      }
      return Promise.resolve().then(function () {
        return plugin.checkPermissions();
      }).then(function (res) {
        var d = mapPermissionDisplay(res);
        return { supported: true, permission: d };
      }).catch(function (err) {
        if (isUnavailableError(err)) {
          return { supported: false, permission: 'unsupported', message: MSG_UNSUPPORTED, error: err };
        }
        if (isPermissionError(err)) {
          return { supported: true, permission: 'denied', message: MSG_PERMISSION_DENIED, error: err };
        }
        return { supported: true, permission: 'denied', message: '读取通知权限失败：' + errorMessage(err), error: err };
      });
    }

    function cancelFixed() {
      if (!supported) return Promise.resolve({ ok: true });
      return Promise.resolve().then(function () {
        return plugin.cancel({ notifications: [{ id: NOTIFICATION_ID }] });
      }).then(function () {
        // 已经显示的旧提醒也一并移除，避免关闭后仍留在通知栏
        if (typeof plugin.removeDeliveredNotificationsById === 'function') {
          return Promise.resolve(plugin.removeDeliveredNotificationsById({ ids: [NOTIFICATION_ID] })).catch(function () {});
        }
        return undefined;
      });
    }

    function ensureChannel() {
      if (!supported || typeof plugin.createChannel !== 'function') return Promise.resolve({ ok: true });
      return Promise.resolve().then(function () {
        return plugin.createChannel({
          id: CHANNEL_ID,
          name: CHANNEL_NAME,
          description: CHANNEL_DESCRIPTION,
          importance: 3,
          visibility: 1,
          lights: false,
          vibration: false
        });
      }).then(function () { return { ok: true }; }).catch(function (err) {
        if (!isNativeAndroid) return { ok: true };
        return { ok: false, error: err, message: '创建通知渠道失败：' + errorMessage(err) };
      });
    }

    function pendingReminder() {
      if (!supported || typeof plugin.getPending !== 'function') {
        return Promise.resolve({ known: false, scheduled: false });
      }
      return Promise.resolve().then(function () {
        return plugin.getPending();
      }).then(function (res) {
        var list = res && Array.isArray(res.notifications) ? res.notifications : [];
        var found = list.some(function (n) { return n && String(n.id) === String(NOTIFICATION_ID); });
        return { known: true, scheduled: found };
      }).catch(function () {
        return { known: false, scheduled: false };
      });
    }

    function getStatus(settings) {
      var s = normalizeSettings(settings);
      if (!supported) {
        return Promise.resolve({
          supported: false, permission: 'unsupported', scheduled: false, pendingKnown: false,
          enabled: false, storedEnabled: s.reminderEnabled, time: s.reminderTime, message: MSG_UNSUPPORTED
        });
      }
      return Promise.all([safeCheckPermission(), pendingReminder()]).then(function (arr) {
        var perm = arr[0];
        var pend = arr[1];
        var granted = perm.supported && perm.permission === 'granted';
        var scheduled = pend.known ? pend.scheduled : null;
        var enabled = !!(s.reminderEnabled && granted && (scheduled === null || scheduled));
        return {
          supported: perm.supported,
          permission: perm.permission,
          scheduled: scheduled,
          pendingKnown: pend.known,
          enabled: enabled,
          storedEnabled: s.reminderEnabled,
          time: s.reminderTime,
          message: perm.message || ''
        };
      });
    }

    function sync(settings, syncOpts) {
      var s = normalizeSettings(settings);
      var o = syncOpts && typeof syncOpts === 'object' ? syncOpts : {};
      var requestPermission = o.requestPermission === true;
      return enqueue(function () {
        if (!s.reminderEnabled) {
          if (!supported) {
            return { ok: true, supported: false, enabled: false, scheduled: false, permission: 'unsupported', message: MSG_UNSUPPORTED };
          }
          return cancelFixed().then(function () {
            return safeCheckPermission();
          }).then(function (perm) {
            return {
              ok: true, supported: true, enabled: false, scheduled: false,
              permission: perm.permission, message: ''
            };
          }).catch(function (err) {
            return {
              ok: false, supported: true, enabled: null, scheduled: null,
              permission: 'unknown', reason: 'cancel-failed',
              message: '取消旧提醒失败：' + errorMessage(err) + '，请重试。', error: err
            };
          });
        }

        if (!supported) {
          return { ok: false, supported: false, enabled: false, scheduled: false, permission: 'unsupported', reason: 'unsupported', message: MSG_UNSUPPORTED };
        }

        return safeCheckPermission().then(function (perm) {
          if (!perm.supported) {
            return { ok: false, supported: false, enabled: false, scheduled: false, permission: 'unsupported', reason: 'unsupported', message: MSG_UNSUPPORTED };
          }
          if (perm.permission === 'granted') return perm;
          if (perm.permission === 'prompt' && requestPermission) {
            return Promise.resolve().then(function () {
              return plugin.requestPermissions();
            }).then(function (res) {
              var d = mapPermissionDisplay(res);
              // 用户主动请求权限后仍未授予：无论系统返回 prompt 还是 denied，都按已拒绝处理
              return { supported: true, permission: d === 'granted' ? 'granted' : 'denied' };
            }).catch(function (err) {
              if (isUnavailableError(err)) return { supported: false, permission: 'unsupported', error: err };
              return { supported: true, permission: 'denied', error: err };
            });
          }
          return perm;
        }).then(function (perm) {
          if (!perm.supported) {
            return { ok: false, supported: false, enabled: false, scheduled: false, permission: 'unsupported', reason: 'unsupported', message: MSG_UNSUPPORTED };
          }
          if (perm.permission !== 'granted') {
            return cancelFixed().catch(function () {}).then(function () {
              var denied = perm.permission === 'denied';
              return {
                ok: false, supported: true, enabled: false, scheduled: false,
                permission: perm.permission || 'denied',
                reason: denied ? 'permission-denied' : 'permission-required',
                message: denied ? MSG_PERMISSION_DENIED : MSG_PERMISSION_PROMPT
              };
            });
          }
          return ensureChannel().then(function (ch) {
            if (!ch.ok) {
              return { ok: false, supported: true, enabled: false, scheduled: false, permission: 'granted', reason: 'channel-failed', message: ch.message, error: ch.error };
            }
            return cancelFixed().then(function () {
              var t = parseTime(s.reminderTime);
              var notification = {
                id: NOTIFICATION_ID,
                title: REMINDER_TITLE,
                body: REMINDER_BODY,
                channelId: CHANNEL_ID,
                autoCancel: true,
                isExactNotification: false,
                schedule: {
                  on: { hour: t.hour, minute: t.minute },
                  allowWhileIdle: true
                },
                extra: { kind: 'daily-study-reminder' }
              };
              return Promise.resolve().then(function () {
                return plugin.schedule({ notifications: [notification] });
              }).then(function () {
                return {
                  ok: true, supported: true, enabled: true, scheduled: true,
                  permission: 'granted', time: t.time, id: NOTIFICATION_ID, message: ''
                };
              }).catch(function (err) {
                // 仅安排阶段失败：清理可能残留的旧提醒后按排程失败返回
                return cancelFixed().catch(function () {}).then(function () {
                  var permErr = isPermissionError(err);
                  return {
                    ok: false, supported: true, enabled: false, scheduled: false,
                    permission: permErr ? 'denied' : 'granted',
                    reason: permErr ? 'permission-denied' : 'schedule-failed',
                    message: permErr ? MSG_PERMISSION_DENIED : ('安排每日提醒失败：' + errorMessage(err) + '，请重试。'),
                    error: err
                  };
                });
              });
            }, function (err) {
              // 取消旧提醒阶段失败：不得继续安排，也不得误报成功
              return {
                ok: false, supported: true, enabled: false, scheduled: false,
                permission: 'granted', reason: 'cancel-failed',
                message: '取消旧提醒失败：' + errorMessage(err) + '，请重试。', error: err
              };
            });
          });
        });
      });
    }

    function isReminderNotification(notification) {
      if (!notification || typeof notification !== 'object') return false;
      if (String(notification.id) === String(NOTIFICATION_ID)) return true;
      var extra = notification.extra;
      return !!(extra && typeof extra === 'object' && extra.kind === 'daily-study-reminder');
    }

    function onAction(callback) {
      if (typeof callback !== 'function' || !supported || typeof plugin.addListener !== 'function') return null;
      try {
        return plugin.addListener('localNotificationActionPerformed', function (evt) {
          var n = evt && evt.notification ? evt.notification : null;
          if (isReminderNotification(n)) {
            try { callback(evt); } catch (e) { /* 通知点击处理失败不影响应用 */ }
          }
        });
      } catch (e) { return null; }
    }

    function getPendingReminder() {
      return pendingReminder();
    }

    function cancelReminder() {
      return enqueue(function () {
        if (!supported) return { ok: true, supported: false, enabled: false, scheduled: false, permission: 'unsupported', message: MSG_UNSUPPORTED };
        return cancelFixed().then(function () {
          return { ok: true, supported: true, enabled: false, scheduled: false };
        }).catch(function (err) {
          return { ok: false, supported: true, enabled: null, scheduled: null, reason: 'cancel-failed', message: '取消旧提醒失败：' + errorMessage(err) + '，请重试。', error: err };
        });
      });
    }

    return {
      get supported() { return supported; },
      get isNativeAndroid() { return isNativeAndroid; },
      get plugin() { return plugin; },
      checkPermission: safeCheckPermission,
      getStatus: getStatus,
      getPendingReminder: getPendingReminder,
      sync: sync,
      cancelReminder: cancelReminder,
      onAction: onAction,
      isReminderNotification: isReminderNotification
    };
  }

  return {
    PLUGIN_NAME: PLUGIN_NAME,
    NOTIFICATION_ID: NOTIFICATION_ID,
    CHANNEL_ID: CHANNEL_ID,
    CHANNEL_NAME: CHANNEL_NAME,
    CHANNEL_DESCRIPTION: CHANNEL_DESCRIPTION,
    REMINDER_TITLE: REMINDER_TITLE,
    REMINDER_BODY: REMINDER_BODY,
    DEFAULT_TIME: DEFAULT_TIME,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    MSG_UNSUPPORTED: MSG_UNSUPPORTED,
    MSG_PERMISSION_DENIED: MSG_PERMISSION_DENIED,
    MSG_PERMISSION_PROMPT: MSG_PERMISSION_PROMPT,
    normalizeTime: normalizeTime,
    normalizeSettings: normalizeSettings,
    resolvePlugin: resolvePlugin,
    createAdapter: createAdapter
  };
});
