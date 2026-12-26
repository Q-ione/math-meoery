'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const indexHtml = read('index.html');
const styleCss = read('css/style.css');
const scratchCss = read('css/scratchpad.css');
const scratchJs = read('js/scratchpad.js');
const mathCss = read('css/math-input.css');
const historyCss = read('css/history.css');
const appJs = read('js/app.js');

const PHONE_QUERY = '(max-width:599px)';

test('手机底部导航：五个一级入口、无障碍标签与二级导航容器', () => {
  assert.match(indexHtml, /viewport-fit=cover/);
  assert.match(indexHtml, /id="mobileNav"/);
  assert.match(indexHtml, /id="mobileSubnav"/);
  const tabs = [...indexHtml.matchAll(/class="mobile-tab"[^>]*data-tab="([^"]+)"[^>]*data-view="([^"]+)"[^>]*aria-label="([^"]+)"/g)];
  assert.deepEqual(tabs.map(t => t[1]), ['learn', 'practice', 'wrong', 'exam', 'me']);
  assert.deepEqual(tabs.map(t => t[2]), ['dashboard', 'practice', 'wrong', 'exam', 'knowledge']);
  tabs.forEach(t => assert.ok(t[3].length > 0));
  // 原侧栏入口全部能在手机分组中到达
  const navViews = [...indexHtml.matchAll(/class="nav-item[^"]*"[^>]*data-view="([^"]+)"/g)].map(m => m[1]);
  const groupBlock = appJs.slice(appJs.indexOf('const MOBILE_GROUPS'), appJs.indexOf('const VIEW_GROUP'));
  const groupedViews = [...groupBlock.matchAll(/views:\[([^\]]+)\]/g)]
    .flatMap(m => m[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')));
  navViews.forEach(v => assert.ok(groupedViews.includes(v), `手机导航缺少入口：${v}`));
  assert.equal(new Set(groupedViews).size, navViews.length);
});

test('手机导航交互：选中态、aria-current、答题/考试隐藏底部栏与退出入口', () => {
  assert.match(appJs, /function syncMobileNav\(/);
  assert.match(appJs, /aria-current/);
  assert.match(appJs, /b\.dataset\.tab === groupId/);
  assert.match(appJs, /syncMobileNav\('dashboard'\)/);
  assert.match(appJs, /syncMobileNav\('exam'\)/);
  assert.match(appJs, /syncMobileNav\('quiz'\)/);
  assert.match(appJs, /id="eExitExam"/);
  assert.match(appJs, /#eExitExam.*navigate\('dashboard'\)/);
  assert.match(styleCss, /body\[data-view="quiz"\] \.mobile-bottom-nav/);
  assert.match(styleCss, /body\.exam-answering \.mobile-bottom-nav/);
  // 手机端不再保留汉堡菜单
  assert.match(styleCss, /\.menu-toggle\{display:none!important\}/);
});

test('三档响应式：手机 / 平板竖屏 / 桌面，且移除旧 860px 单一断点', () => {
  assert.ok(styleCss.includes(PHONE_QUERY));
  assert.ok(styleCss.includes('(min-width:600px) and (max-width:1023px)'));
  assert.ok(!styleCss.includes('max-width:860px'));
  assert.ok(styleCss.includes('(max-height:500px) and (orientation:landscape) and (max-width:900px)'));
  // 平板窄图标侧栏，不照搬手机底部栏，也不强塞 240px 桌面侧栏
  assert.match(styleCss, /@media \(min-width:600px\) and \(max-width:1023px\)\{[\s\S]*?\.sidebar\{width:76px/);
  // 手机安全区与底部留白
  assert.match(styleCss, /env\(safe-area-inset-bottom\)/);
  assert.match(styleCss, /calc\(84px \+ env\(safe-area-inset-bottom\)\)/);
});

test('手机内容与弹窗：单列、表格卡片化、44px 触控、16px 输入、防横向溢出', () => {
  assert.match(styleCss, /html,body\{max-width:100%;overflow-x:hidden\}/);
  assert.match(styleCss, /\.chapter-grid,\.kp-grid\{grid-template-columns:1fr/);
  assert.match(styleCss, /\.form-grid\{grid-template-columns:1fr/);
  assert.match(styleCss, /#viewWrap td::before\{content:attr\(data-label\)/);
  assert.match(styleCss, /font-size:16px!important/);
  assert.match(styleCss, /min-height:44px/);
  assert.match(styleCss, /\.modal-body\{padding:14px 16px;overflow-y:auto;flex:1;min-height:0/);
  assert.match(styleCss, /\.modal-foot\{[\s\S]*?position:sticky;bottom:0/);
  assert.match(styleCss, /--vv-height/);
  assert.match(appJs, /visualViewport/);
  assert.match(appJs, /data-label="操作"/);
  assert.match(appJs, /data-label="题干"/);
});

test('草稿纸与公式键盘：手机全屏在导航上方、平板可拖动缩放、安全区与触控尺寸', () => {
  assert.ok(scratchCss.includes('(max-width: 599px)'));
  assert.ok(!scratchCss.includes('max-width: 768px'));
  assert.match(scratchCss, /z-index: calc\(var\(--sp-z\) \+ 1\)/);
  assert.match(scratchCss, /body\[data-view="quiz"\] \.sp-fab/);
  assert.match(scratchCss, /safe-area-inset-bottom/);
  assert.match(scratchCss, /@media \(min-width: 600px\) and \(max-width: 1024px\)/);
  assert.ok(scratchJs.includes('(max-width: 599px), (max-height: 500px) and (orientation: landscape) and (max-width: 900px)'));
  assert.ok(!scratchJs.includes("matchMedia('(max-width: 768px)')"));
  assert.match(mathCss, /\.mi-key\{min-width:44px;min-height:44px/);
  assert.match(mathCss, /\.mi-toggle\{min-height:44px;min-width:44px/);
  assert.match(historyCss, /\.hi-toolbar select,\.hi-toolbar input\{height:auto;min-height:46px;width:100%/);
});
