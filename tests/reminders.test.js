'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const R = require('../js/reminders.js');
const DataBackup = require('../js/data-backup.js');

function makeMockNotifications(overrides) {
  const state = {
    permission: 'prompt',
    pending: [],
    calls: [],
    listener: null,
    grantOnRequest: true
  };
  const plugin = {
    async checkPermissions() {
      state.calls.push(['check']);
      return { display: state.permission };
    },
    async requestPermissions() {
      state.calls.push(['request']);
      if (state.grantOnRequest) state.permission = 'granted';
      return { display: state.permission };
    },
    async createChannel(channel) {
      state.calls.push(['createChannel', channel]);
      state.channel = channel;
    },
    async cancel(args) {
      state.calls.push(['cancel', args]);
      const ids = new Set((args.notifications || []).map(n => String(n.id)));
      state.pending = state.pending.filter(n => !ids.has(String(n.id)));
    },
    async schedule(args) {
      state.calls.push(['schedule', args]);
      for (const n of args.notifications || []) {
        state.pending = state.pending.filter(p => String(p.id) !== String(n.id));
        state.pending.push(n);
      }
      return {};
    },
    async getPending() {
      state.calls.push(['getPending']);
      return { notifications: state.pending.slice() };
    },
    async removeDeliveredNotificationsById(args) {
      state.calls.push(['removeDelivered', args]);
    },
    addListener(event, cb) {
      state.calls.push(['addListener', event]);
      state.listener = cb;
      return { remove() {} };
    }
  };
  Object.assign(plugin, overrides || {});
  return { plugin, state };
}

function makeCap(plugin) {
  return {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    Plugins: { LocalNotifications: plugin }
  };
}

function callNames(state) { return state.calls.map(c => c[0]); }

test('默认关闭：不请求通知权限、不安排通知，只清理固定旧提醒', async () => {
  const { plugin, state } = makeMockNotifications();
  const adapter = R.createAdapter({ Capacitor: makeCap(plugin) });
  const res = await adapter.sync({ reminderEnabled: false, reminderTime: '20:00' }, { requestPermission: false });
  assert.equal(res.ok, true);
  assert.equal(res.enabled, false);
  assert.equal(res.scheduled, false);
  assert.ok(!callNames(state).includes('request'), '默认关闭不得请求权限');
  assert.ok(!callNames(state).includes('schedule'), '默认关闭不得安排通知');
  assert.ok(!callNames(state).includes('createChannel'), '关闭时无需创建渠道');
  const cancel = state.calls.find(c => c[0] === 'cancel');
  assert.ok(cancel, '关闭状态应取消固定旧提醒');
  assert.deepEqual(cancel[1].notifications.map(n => n.id), [R.NOTIFICATION_ID]);
  assert.equal(state.pending.length, 0);
});

test('时间校验与旧设置归一化', () => {
  assert.equal(R.normalizeTime('7:05'), '07:05');
  assert.equal(R.normalizeTime('23:59'), '23:59');
  assert.equal(R.normalizeTime('00:00'), '00:00');
  for (const bad of ['', '24:00', '12:60', 'abc', '7', '12:5', null, undefined]) {
    assert.equal(R.normalizeTime(bad), null, '非法时间应拒绝：' + bad);
  }
  assert.deepEqual(R.normalizeSettings({}), { reminderEnabled: false, reminderTime: '20:00' });
  assert.deepEqual(R.normalizeSettings({ reminderEnabled: 'yes', reminderTime: '99:99' }), { reminderEnabled: false, reminderTime: '20:00' });
  assert.deepEqual(R.normalizeSettings({ reminderEnabled: true, reminderTime: '7:30' }), { reminderEnabled: true, reminderTime: '07:30' });
});

test('主动开启并保存：请求权限、创建渠道、先取消旧提醒再安排固定 ID 每日通知', async () => {
  const { plugin, state } = makeMockNotifications();
  state.permission = 'prompt';
  const adapter = R.createAdapter({ Capacitor: makeCap(plugin) });
  const res = await adapter.sync({ reminderEnabled: true, reminderTime: '07:30' }, { requestPermission: true });
  assert.equal(res.ok, true);
  assert.equal(res.enabled, true);
  assert.equal(res.scheduled, true);
  assert.equal(res.time, '07:30');
  const names = callNames(state);
  assert.ok(names.includes('request'), '用户主动开启保存应请求权限');
  assert.ok(names.includes('createChannel'), '应创建通知渠道');
  const channel = state.calls.find(c => c[0] === 'createChannel')[1];
  assert.equal(channel.id, R.CHANNEL_ID);
  assert.equal(channel.name, '每日刷题提醒');
  assert.equal(channel.importance, 3);
  const cancelIdx = names.indexOf('cancel');
  const scheduleIdx = names.indexOf('schedule');
  assert.ok(cancelIdx >= 0 && scheduleIdx > cancelIdx, '必须先取消旧提醒再安排新提醒');
  assert.equal(state.pending.length, 1);
  const n = state.pending[0];
  assert.equal(n.id, R.NOTIFICATION_ID);
  assert.equal(n.channelId, R.CHANNEL_ID);
  assert.equal(n.title, '高数刷题时间到了');
  assert.equal(n.body, '今天也练几题，巩固薄弱点');
  assert.equal(n.isExactNotification, false, '不使用精确闹钟权限');
  assert.deepEqual(n.schedule.on, { hour: 7, minute: 30 });
  assert.equal(n.schedule.allowWhileIdle, true);
  assert.equal(n.extra.kind, 'daily-study-reminder');
  assert.equal(n.autoCancel, true);
});

test('重新保存时间或关闭再开启不会重复创建每日通知', async () => {
  const { plugin, state } = makeMockNotifications();
  state.permission = 'granted';
  const adapter = R.createAdapter({ Capacitor: makeCap(plugin) });
  await adapter.sync({ reminderEnabled: true, reminderTime: '08:15' }, { requestPermission: true });
  await adapter.sync({ reminderEnabled: true, reminderTime: '21:45' }, { requestPermission: true });
  await adapter.sync({ reminderEnabled: true, reminderTime: '21:45' }, { requestPermission: true });
  assert.equal(state.pending.length, 1, '固定 ID 不应重复安排多个通知');
  assert.equal(state.pending[0].id, R.NOTIFICATION_ID);
  assert.deepEqual(state.pending[0].schedule.on, { hour: 21, minute: 45 });
  const schedules = state.calls.filter(c => c[0] === 'schedule');
  const cancels = state.calls.filter(c => c[0] === 'cancel');
  assert.equal(schedules.length, 3);
  assert.ok(cancels.length >= 3, '每次重新安排前都应取消旧提醒');
  assert.equal(callNames(state).filter(n => n === 'request').length, 0, '已有权限不应重复请求');

  const off = await adapter.sync({ reminderEnabled: false, reminderTime: '21:45' }, { requestPermission: false });
  assert.equal(off.ok, true);
  assert.equal(state.pending.length, 0);
  const offScheduleCount = state.calls.filter(c => c[0] === 'schedule').length;
  assert.equal(offScheduleCount, 3, '关闭时不应再安排通知');

  await adapter.sync({ reminderEnabled: true, reminderTime: '21:45' }, { requestPermission: true });
  assert.equal(state.pending.length, 1);
  assert.equal(state.pending[0].id, R.NOTIFICATION_ID);
});

test('权限拒绝、系统不允许时状态不误报，并提示到系统设置开启', async () => {
  const denied = makeMockNotifications();
  denied.state.permission = 'denied';
  const adapterDenied = R.createAdapter({ Capacitor: makeCap(denied.plugin) });
  const res = await adapterDenied.sync({ reminderEnabled: true, reminderTime: '09:00' }, { requestPermission: true });
  assert.equal(res.ok, false);
  assert.equal(res.enabled, false);
  assert.equal(res.scheduled, false);
  assert.equal(res.permission, 'denied');
  assert.match(res.message, /系统设置/);
  assert.ok(!callNames(denied.state).includes('schedule'));
  const status = await adapterDenied.getStatus({ reminderEnabled: true, reminderTime: '09:00' });
  assert.equal(status.enabled, false);
  assert.equal(status.permission, 'denied');

  const rejected = makeMockNotifications();
  rejected.state.permission = 'prompt';
  rejected.state.grantOnRequest = false;
  const adapterRejected = R.createAdapter({ Capacitor: makeCap(rejected.plugin) });
  const res2 = await adapterRejected.sync({ reminderEnabled: true, reminderTime: '09:00' }, { requestPermission: true });
  assert.equal(res2.ok, false);
  assert.equal(res2.enabled, false);
  assert.equal(res2.permission, 'denied');
  assert.match(res2.message, /系统设置/);
  assert.ok(!callNames(rejected.state).includes('schedule'));

  // 系统禁止通知导致 schedule 抛出插件错误码
  const blocked = makeMockNotifications({
    async schedule() {
      blocked.state.calls.push(['schedule']);
      const err = new Error('Notifications are not enabled');
      err.code = 'OS-PLUG-LNOT-0005';
      throw err;
    }
  });
  blocked.state.permission = 'granted';
  const adapterBlocked = R.createAdapter({ Capacitor: makeCap(blocked.plugin) });
  const res3 = await adapterBlocked.sync({ reminderEnabled: true, reminderTime: '09:00' }, { requestPermission: true });
  assert.equal(res3.ok, false);
  assert.equal(res3.enabled, false);
  assert.equal(res3.permission, 'denied');
  assert.match(res3.message, /系统设置/);
});

test('启动/导入同步不主动请求权限；无权限时保持未开启', async () => {
  const { plugin, state } = makeMockNotifications();
  state.permission = 'prompt';
  const adapter = R.createAdapter({ Capacitor: makeCap(plugin) });
  const res = await adapter.sync({ reminderEnabled: true, reminderTime: '10:00' }, { requestPermission: false });
  assert.equal(res.ok, false);
  assert.equal(res.enabled, false);
  assert.equal(res.reason, 'permission-required');
  assert.ok(!callNames(state).includes('request'), '非用户保存路径不得弹权限窗口');
  assert.ok(!callNames(state).includes('schedule'));
});

test('系统不支持/插件缺失/浏览器环境不报错且不误报开启', async () => {
  const noCap = R.createAdapter({ Capacitor: null });
  assert.equal(noCap.supported, false);
  const status = await noCap.getStatus({ reminderEnabled: true, reminderTime: '20:00' });
  assert.equal(status.supported, false);
  assert.equal(status.enabled, false);
  const res = await noCap.sync({ reminderEnabled: true, reminderTime: '20:00' }, { requestPermission: true });
  assert.equal(res.ok, false);
  assert.equal(res.enabled, false);
  assert.equal(res.supported, false);
  assert.match(res.message, /不支持/);
  const off = await noCap.sync({ reminderEnabled: false, reminderTime: '20:00' }, { requestPermission: false });
  assert.equal(off.ok, true);
  assert.equal(off.enabled, false);

  const webCap = { isNativePlatform: () => false, getPlatform: () => 'web', Plugins: {} };
  const webAdapter = R.createAdapter({ Capacitor: webCap });
  assert.equal(webAdapter.supported, false);
  const webRes = await webAdapter.sync({ reminderEnabled: true, reminderTime: '20:00' }, { requestPermission: true });
  assert.equal(webRes.enabled, false);
});

test('渠道失败、取消失败、排程失败明确报错且不误报成功', async () => {
  const channelFail = makeMockNotifications({
    async createChannel() {
      channelFail.state.calls.push(['createChannel']);
      throw new Error('channel boom');
    }
  });
  channelFail.state.permission = 'granted';
  const a1 = R.createAdapter({ Capacitor: makeCap(channelFail.plugin) });
  const r1 = await a1.sync({ reminderEnabled: true, reminderTime: '20:00' }, { requestPermission: true });
  assert.equal(r1.ok, false);
  assert.equal(r1.enabled, false);
  assert.equal(r1.reason, 'channel-failed');
  assert.ok(!callNames(channelFail.state).includes('schedule'));

  const cancelFail = makeMockNotifications({
    async cancel() {
      cancelFail.state.calls.push(['cancel']);
      throw new Error('cancel boom');
    }
  });
  cancelFail.state.permission = 'granted';
  const a2 = R.createAdapter({ Capacitor: makeCap(cancelFail.plugin) });
  const r2 = await a2.sync({ reminderEnabled: true, reminderTime: '20:00' }, { requestPermission: true });
  assert.equal(r2.ok, false);
  assert.equal(r2.enabled, false);
  assert.equal(r2.reason, 'cancel-failed');
  assert.ok(!callNames(cancelFail.state).includes('schedule'));
  const rOff = await a2.sync({ reminderEnabled: false, reminderTime: '20:00' }, { requestPermission: false });
  assert.equal(rOff.ok, false);
  assert.equal(rOff.reason, 'cancel-failed');

  const scheduleFail = makeMockNotifications({
    async schedule() {
      scheduleFail.state.calls.push(['schedule']);
      throw new Error('schedule boom');
    }
  });
  scheduleFail.state.permission = 'granted';
  const a3 = R.createAdapter({ Capacitor: makeCap(scheduleFail.plugin) });
  const r3 = await a3.sync({ reminderEnabled: true, reminderTime: '20:00' }, { requestPermission: true });
  assert.equal(r3.ok, false);
  assert.equal(r3.enabled, false);
  assert.equal(r3.reason, 'schedule-failed');
  assert.match(r3.message, /重试/);
});

test('通知点击监听只响应本应用固定提醒 ID/标识', () => {
  const { plugin, state } = makeMockNotifications();
  const adapter = R.createAdapter({ Capacitor: makeCap(plugin) });
  const seen = [];
  const handle = adapter.onAction(evt => seen.push(evt.notification));
  assert.ok(handle);
  assert.ok(callNames(state).includes('addListener'));
  state.listener({ notification: { id: 123, extra: { kind: 'other' } } });
  assert.equal(seen.length, 0);
  state.listener({ notification: { id: R.NOTIFICATION_ID } });
  assert.equal(seen.length, 1);
  state.listener({ notification: { id: 99, extra: { kind: 'daily-study-reminder' } } });
  assert.equal(seen.length, 2);
});

test('提醒设置进入备份校验：默认关闭、时间归一化、排除 API Key', () => {
  const s1 = DataBackup.sanitizeSettings({ apiKey: 'SECRET', reminderEnabled: true, reminderTime: '7:05', theme: 'dark' });
  assert.equal(s1.reminderEnabled, true);
  assert.equal(s1.reminderTime, '07:05');
  assert.equal(s1.apiKey, undefined);
  const s2 = DataBackup.sanitizeSettings({ reminderEnabled: 'yes', reminderTime: '25:99' });
  assert.equal(s2.reminderEnabled, false);
  assert.equal(s2.reminderTime, '20:00');
  const s3 = DataBackup.sanitizeSettings({});
  assert.equal(s3.reminderEnabled, false);
  assert.equal(s3.reminderTime, '20:00');
});

test('静态接入检查：官方插件版本锁定、设置页提醒区域、权限与渠道、恢复/导入/清空接线', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies['@capacitor/local-notifications'], '9.0.1');
  assert.equal(pkg.dependencies['@capacitor/app'], '9.0.3');
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.packages['node_modules/@capacitor/local-notifications'].version, '9.0.1');
  assert.equal(lock.packages['node_modules/@capacitor/app'].version, '9.0.3');

  const index = read('index.html');
  assert.ok(index.indexOf('js/reminders.js') > 0);
  assert.ok(index.indexOf('js/native-lifecycle.js') > 0);
  assert.ok(index.indexOf('js/reminders.js') < index.indexOf('js/app.js'));
  assert.ok(index.indexOf('js/native-lifecycle.js') < index.indexOf('js/app.js'));

  const app = read('js/app.js');
  assert.match(app, /每日刷题提醒/);
  assert.match(app, /id="setReminderEnabled"/);
  assert.match(app, /id="setReminderTime"/);
  assert.match(app, /id="setReminderSave"/);
  assert.match(app, /id="setReminderStatus"/);
  assert.match(app, /reminderEnabled:\s*false/);
  assert.match(app, /reminderTime:\s*'20:00'/);
  assert.match(app, /requestPermission:\s*want/);
  assert.match(app, /requestPermission:false/);
  assert.match(app, /reconcileReminderFromSettings/);
  assert.match(app, /clearLearningData[\s\S]*normalizeReminderSettingsObject/);
  assert.match(app, /resetAllDefaults[\s\S]*reconcileReminderFromSettings/);
  assert.match(app, /importPayload[\s\S]*reconcileReminderFromSettings/);
  assert.match(app, /handleReminderNotificationAction/);
  assert.match(app, /currentView === 'quiz'[\s\S]*return;/, '通知点击不得打断进行中的练习');

  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /android\.permission\.RECEIVE_BOOT_COMPLETED/);
  assert.match(manifest, /SCHEDULE_EXACT_ALARM[^>]*tools:node="remove"/);
  assert.doesNotMatch(manifest, /ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION|CAMERA|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|MANAGE_EXTERNAL_STORAGE/);
});
