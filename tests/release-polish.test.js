const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const AI = require('../js/ai-content.js');
const A11y = require('../js/a11y.js');

function loadBankAndKnowledge() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(read('js/data-knowledge.js') + ';this.KNOWLEDGE_POINTS=KNOWLEDGE_POINTS;this.CHAPTERS=CHAPTERS;', ctx);
  vm.runInContext(read('js/data-questions.js') + ';this.QUESTION_BANK=QUESTION_BANK;', ctx);
  return { kps: ctx.KNOWLEDGE_POINTS, chapters: ctx.CHAPTERS, bank: ctx.QUESTION_BANK };
}

function makeValidExamRaw() {
  const arr = [];
  for (let i = 0; i < 5; i++) {
    arr.push({
      type: 'choice', section: '单选题', chapter: 1, difficulty: 2,
      stem: `测试单选题 ${i + 1}`, options: ['A项', 'B项', 'C项', 'D项'], answer: 'A',
      analysis: `解析 ${i + 1}：选 A。`
    });
  }
  for (let i = 0; i < 10; i++) {
    arr.push({
      type: 'fill', section: '填空题', chapter: 2, difficulty: 1,
      stem: `测试填空题 ${i + 1}`, answer: `${i + 1}`, analysis: `解析 ${i + 1}：答案为 ${i + 1}。`
    });
  }
  for (let i = 0; i < 8; i++) {
    arr.push({
      type: 'solve', section: '计算题', chapter: 3, difficulty: 2,
      stem: `测试计算题 ${i + 1}`, answer: `答案要点 ${i + 1}`, analysis: `计算过程 ${i + 1}。`
    });
  }
  for (let i = 0; i < 3; i++) {
    arr.push({
      type: 'solve', section: '综合题', chapter: 4, difficulty: 3,
      stem: `测试综合题 ${i + 1}`, answer: `综合答案 ${i + 1}`, analysis: `综合过程 ${i + 1}。`
    });
  }
  return arr;
}

test('试卷历史搜索只更新结果区域，保留输入框与中文输入法组合', () => {
  const src = read('js/history.js');
  const listFnStart = src.indexOf('function renderHistoryList()');
  const renderFnStart = src.indexOf('async function renderHistory()');
  assert.ok(listFnStart > 0 && renderFnStart > listFnStart, '应拆分 renderHistoryList 与 renderHistory');
  const listFn = src.slice(listFnStart, renderFnStart);
  assert.ok(!listFn.includes('hiKw'), '搜索结果刷新不得重建搜索输入框');
  assert.match(listFn, /#hiList/);
  assert.match(src, /compositionstart/);
  assert.match(src, /compositionend/);
  const inputHandler = src.match(/kwInput\.addEventListener\('input',[\s\S]*?\}\);/);
  assert.ok(inputHandler, '应绑定搜索框 input 事件');
  assert.match(inputHandler[0], /renderHistoryList\(\)/);
  assert.ok(!/renderHistory\(\)/.test(inputHandler[0]), '输入搜索词时不能整页重建');
  assert.match(src, /<div id="hiList"><\/div>/);
  assert.match(src, /id="hiKw"[^>]*aria-label="搜索试卷标题或题干"/);
});

test('错题相关入口改名后导航、标题与路由一致，不残留旧名称', () => {
  const index = read('index.html');
  const app = read('js/app.js');
  const history = read('js/history.js');
  assert.ok(!/错题重刷/.test(index + app + history), '不应残留旧名称“错题重刷”');
  assert.ok(!/(?<!试卷)错题复习(?!状态|模块|来自)/.test(index + app + history), '不应残留旧名称“错题复习”');
  assert.match(index, /data-view="weak"[^>]*>[\s\S]*?薄弱点练习/);
  assert.match(index, /data-view="wrongbook"[^>]*>[\s\S]*?试卷错题复习/);
  assert.match(index, /data-view="wrong"[^>]*>[\s\S]*?错题本/);
  assert.match(index, /aria-label="错题：错题本、薄弱点练习、试卷错题复习"/);
  assert.match(app, /weak:'薄弱点练习'/);
  assert.match(app, /wrongbook:'试卷错题复习'/);
  assert.match(app, /weak:\s*renderWeak/);
  assert.match(app, /wrongbook:\s*\(\)\s*=>\s*window\.HistoryModule\s*&&\s*window\.HistoryModule\.renderWrongbook\(\)/);
  assert.match(history, /<h2>试卷错题复习<\/h2>/);
  assert.match(history, /<h2>试卷错题重做<\/h2>/);
  assert.match(history, /返回试卷错题复习/);
});

test('无配套题目知识点标记为“暂无配套练习”，不编造题目入库', () => {
  const { kps, bank } = loadBankAndKnowledge();
  const k25 = kps.find(k => k.id === 'k25');
  assert.ok(k25, '应存在知识点 k25');
  const count = bank.filter(q => q.kp === 'k25').length;
  assert.equal(count, 0, 'k25 当前不应有配套题');
  assert.equal(bank.length, 503, '内置题库数量不得因本步改变');
  const app = read('js/app.js');
  assert.match(app, /function kpQuestionCount/);
  assert.match(app, /暂无配套练习/);
  assert.match(app, /cnt===0\?'<span class="fc-nopractice">暂无配套练习/);
  assert.match(read('css/style.css'), /\.tag\.no-practice/);
});

test('AI 模板多次采样：选项数量/去重/答案有效/解析一致，导数定义极限数学正确', () => {
  assert.equal(AI.AI_TEMPLATES.length, 11);
  const deriv = AI.AI_TEMPLATES.find(t => t.name === '导数定义极限');
  assert.ok(deriv, '应存在导数定义极限模板');
  for (const tpl of AI.AI_TEMPLATES) {
    for (let i = 0; i < 80; i++) {
      const raw = tpl.make();
      const r = AI.normalizeAIQuestion(raw, { strictType: true, defaultChapter: tpl.chapter, defaultKp: tpl.kp });
      assert.ok(r.ok, `${tpl.name} 样本未通过校验：${r.error}`);
      const q = r.question;
      assert.equal(q.source, 'ai', `${tpl.name} 必须标记 AI 来源`);
      assert.ok(q.stem && q.answer && q.analysis && q.analysis !== '暂无解析', `${tpl.name} 字段不完整`);
      if (q.type === 'choice') {
        assert.equal(q.options.length, 4, `${tpl.name} 选择题必须 4 个选项`);
        assert.equal(new Set(q.options).size, 4, `${tpl.name} 选项不得重复：${q.options.join('|')}`);
        assert.match(q.answer, /^[A-D]$/, `${tpl.name} 答案必须在 A-D`);
        const idx = 'ABCD'.indexOf(q.answer);
        assert.ok(q.options[idx], `${tpl.name} 答案索引无效`);
        assert.ok(q.analysis.includes(q.options[idx]), `${tpl.name} 解析应与正确选项一致：${q.options[idx]} / ${q.analysis}`);
      } else {
        assert.equal(q.options, null);
      }
    }
  }
  // 导数定义极限专项：原式 = (a+b)f'(x₀)，选项与解析必须一致
  for (let i = 0; i < 120; i++) {
    const raw = deriv.make();
    const r = AI.normalizeAIQuestion(raw, { strictType: true });
    assert.ok(r.ok);
    const q = r.question;
    assert.equal(q.answer, 'B');
    const mStem = q.stem.match(/f\(x₀\+(\d+)h\)−f\(x₀−(\d+)h\)/);
    assert.ok(mStem, '题干应包含导数定义极限表达式');
    const a = Number(mStem[1]), b = Number(mStem[2]);
    const coeff = a + b;
    assert.equal(q.options[1], `${coeff}f′(x₀)`, '正确选项必须是 (a+b)f′(x₀)');
    assert.ok(q.analysis.includes(`(${a}+${b})f′(x₀)`), '解析应说明 (a+b)f′(x₀)');
    assert.ok(q.analysis.includes(`${coeff}f′(x₀)`), '解析结论应与选项一致');
    assert.ok(!q.options.includes(String(coeff)), '不能再把结果写成纯数字 a+b 选项');
  }
});

test('AI 标准卷严格校验：26 题/150 分/题型数量与字段错误均拒绝', () => {
  const good = makeValidExamRaw();
  const ok = AI.validateAIExamPaper(good);
  assert.equal(ok.ok, true, ok.errors.join(';'));
  assert.equal(ok.questions.length, 26);
  assert.equal(ok.questions.reduce((s, q) => s + q.examScore, 0), 150);
  assert.equal(ok.questions.filter(q => q.examSection === '单选题').length, 5);
  assert.equal(ok.questions.filter(q => q.examSection === '填空题').length, 10);
  assert.equal(ok.questions.filter(q => q.examSection === '计算题').length, 8);
  assert.equal(ok.questions.filter(q => q.examSection === '综合题').length, 3);
  assert.ok(ok.questions.every(q => q.source === 'ai'), 'AI 卷题目必须全部标记 AI 来源');

  const expectFail = (mutate, hint) => {
    const arr = makeValidExamRaw();
    mutate(arr);
    const res = AI.validateAIExamPaper(arr);
    assert.equal(res.ok, false, '应拒绝非法 AI 卷：' + hint);
    assert.ok(res.errors.length > 0, '应返回明确错误信息');
    assert.equal(res.questions.length, 0, '非法结果不得进入答题');
  };
  expectFail(a => a.pop(), '少于 26 题');
  expectFail(a => a.push(Object.assign({}, a[0])), '多于 26 题');
  expectFail(a => { a[0].options = ['A', 'B', 'C']; }, '选择题不足 4 个选项');
  expectFail(a => { a[0].options = ['A', 'A', 'C', 'D']; }, '选择题选项重复');
  expectFail(a => { a[0].answer = 'E'; }, '选择题答案超出 A-D');
  expectFail(a => { a[5].analysis = ''; }, '填空题缺少解析');
  expectFail(a => { a[5].analysis = '暂无解析'; }, '填空题解析为占位文本');
  expectFail(a => { a[5].answer = ''; }, '填空题缺少答案');
  expectFail(a => { a[15].answer = ''; }, '解答题缺少答案');
  expectFail(a => { a[15].analysis = ''; }, '解答题缺少解析');
  expectFail(a => { a[0].chapter = 9; }, '章节超出范围');
  expectFail(a => { a[0].difficulty = 5; }, '难度超出范围');
  expectFail(a => { a[0].section = '计算题'; }, '题型与 section 不一致');
  expectFail(a => { a[15].section = '综合题'; }, '计算题/综合题数量不符合标准');
  assert.equal(AI.validateAIExamPaper(null).ok, false);
  assert.equal(AI.validateAIExamPaper({}).ok, false);

  const app = read('js/app.js');
  assert.match(app, /validateAIExamPaper\(arr\)/);
  assert.match(app, /组卷结果不完整或格式错误/);
  assert.ok(!/if\(qs\.length<5\)/.test(app), '不能再接受少于 26 题的 AI 卷');
  assert.match(app, /AI 生成，未经人工审核/);
  assert.match(app, /ai-disclaimer/);
});

test('AI 接口配置折叠到高级/开发者设置，保留已有配置入口', () => {
  const app = read('js/app.js');
  assert.match(app, /<details class="card advanced-settings" id="advancedSettings"/);
  assert.match(app, /高级 \/ 开发者设置（AI 接口配置）/);
  assert.match(app, /id="setApiBase"/);
  assert.match(app, /id="setApiModel"/);
  assert.match(app, /id="setApiKey"/);
  assert.match(app, /id="setApiSave"/);
  assert.match(app, /id="setApiTest"/);
  assert.match(app, /id="setApiClear"/);
  assert.match(app, /无需配置 Key 即可正常使用/);
});

test('可访问性：键盘触发、弹窗焦点循环、Esc 关闭与焦点归还', () => {
  assert.equal(A11y.isActivationKey('Enter'), true);
  assert.equal(A11y.isActivationKey(' '), true);
  assert.equal(A11y.isActivationKey('Spacebar'), true);
  assert.equal(A11y.isActivationKey('a'), false);
  assert.equal(A11y.isEscapeKey('Escape'), true);
  assert.equal(A11y.isEscapeKey('Esc'), true);
  assert.equal(A11y.isEscapeKey('Enter'), false);
  assert.equal(A11y.nextFocusIndex(0, 0, false), -1);
  assert.equal(A11y.nextFocusIndex(3, 0, false), 1);
  assert.equal(A11y.nextFocusIndex(3, 2, false), 0);
  assert.equal(A11y.nextFocusIndex(3, 0, true), 2);
  assert.equal(A11y.nextFocusIndex(3, 1, true), 0);
  assert.equal(A11y.nextFocusIndex(3, -1, false), 0);
  assert.equal(A11y.nextFocusIndex(3, -1, true), 2);

  const app = read('js/app.js');
  assert.match(app, /role="dialog" aria-modal="true" aria-labelledby="modalTitle"/);
  assert.match(app, /modalPrevFocus/);
  assert.match(app, /A11y\.trapTabKey\(modalEl, e\)/);
  assert.match(app, /e\.key === 'Escape'/);
  assert.match(app, /document\.removeEventListener\('keydown', modalKeyHandler, true\)/);
  assert.match(app, /target\.focus\(\{preventScroll:true\}\)/);
  assert.match(app, /syncDesktopNav/);
  assert.match(app, /aria-current','page'/);
});

test('核心操作使用按钮/键盘可达，表单标签与 toast 状态完整', () => {
  const index = read('index.html');
  const app = read('js/app.js');
  const history = read('js/history.js');
  const css = read('css/style.css');
  assert.match(index, /<nav class="nav" id="nav" aria-label="主导航">/);
  assert.match(index, /<button type="button" class="nav-item/);
  assert.match(index, /role="status" aria-live="polite"/);
  assert.ok(!/<a class="nav-item/.test(index), '侧栏导航不应是点击用 a 标签');
  assert.match(app, /<button type="button" class="chapter-card"/);
  assert.match(app, /<button type="button" class="\$\{cls\}" role="radio"/);
  assert.match(app, /<button type="button" class="flashcard/);
  assert.match(app, /role="radiogroup"/);
  assert.match(history, /<button type="button" class="q-option/);
  assert.match(app, /el\.setAttribute\('role', type === 'error' \? 'alert' : 'status'\)/);
  assert.match(app, /id="qStem" tabindex="-1"/);
  assert.match(app, /quiz\.focusTarget='#qStem'/);
  assert.match(app, /quiz\.focusTarget='#feedbackTitle'/);
  // 主要表单控件带 label for 或 aria-label
  assert.match(app, /<label for="pChapter">/);
  assert.match(app, /<label for="pCount">/);
  assert.match(app, /<label for="setCount">/);
  assert.match(app, /<label for="setReminderTime">/);
  assert.match(app, /<label for="fStem">/);
  assert.match(history, /id="hiKw"[^>]*aria-label="搜索试卷标题或题干"/);
  assert.match(history, /id="rdFill"[^>]*aria-label="填空题答案"/);
  // 键盘焦点样式与移动端触控尺寸保留
  assert.match(css, /\.q-option:focus-visible/);
  assert.match(css, /\.chapter-card:focus-visible/);
  assert.match(css, /\.nav-item:focus-visible/);
  assert.match(css, /\.flashcard:focus-visible/);
  assert.match(css, /\.radio-pill\{[^}]*min-height:44px/);
});

test('深色模式覆盖关键状态区对比度，不破坏浅色与打印样式', () => {
  const css = read('css/style.css');
  const hist = read('css/history.css');
  for (const sel of [
    'html[data-theme="dark"] .feedback.right',
    'html[data-theme="dark"] .feedback.wrong',
    'html[data-theme="dark"] .q-option.correct',
    'html[data-theme="dark"] .q-option.wrong',
    'html[data-theme="dark"] .ref-answer',
    'html[data-theme="dark"] .kp-key',
    'html[data-theme="dark"] .kp-mistake',
    'html[data-theme="dark"] .ai-disclaimer',
    'html[data-theme="dark"] .weak-summary-card',
    'html[data-theme="dark"] .fb-hint'
  ]) {
    assert.ok(css.includes(sel), '缺少深色模式覆盖：' + sel);
  }
  for (const sel of [
    'html[data-theme="dark"] .hi-tag.todo',
    'html[data-theme="dark"] .hi-tag.done',
    'html[data-theme="dark"] .hi-tag.kp',
    'html[data-theme="dark"] .hi-tag.danger',
    'html[data-theme="dark"] .hi-badge-num'
  ]) {
    assert.ok(hist.includes(sel), '缺少历史/错题深色模式覆盖：' + sel);
  }
  // 浅色基础配色仍保留，深色覆盖仅限定在 data-theme="dark" 下
  assert.match(css, /\.feedback\.right\{background:#ecfdf5/);
  assert.match(css, /\.q-option\.correct\{border-color:var\(--success\);background:#ecfdf5\}/);
  assert.ok(css.includes('html[data-theme="dark"] .q-option.correct'), '深色覆盖必须带主题选择器');
});
