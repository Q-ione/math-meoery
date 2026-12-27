/* ============================================================
 * 专升本高数刷题宝 - 核心逻辑
 * 数据持久化：IndexedDB 分区存储 + localStorage 小配置/迁移标记
 * ============================================================ */

/* ---------- 存储层 ---------- */
const SETTINGS_DEFAULTS = {
  theme: 'light',                             // 主题：light | dark
  practiceCount: 10,                          // 刷题模式默认题目数量
  autoNext: false,                            // 答对后自动下一题
  apiBaseUrl: 'https://api.openai.com/v1',    // AI 接口地址（OpenAI 兼容）
  apiKey: '',                                 // AI 接口密钥（仅保存在本地）
  apiModel: 'gpt-4o-mini',                    // AI 接口模型
  reminderEnabled: false,                     // 每日刷题提醒开关（默认关闭）
  reminderTime: '20:00'                       // 每日提醒时间（手机本地时间 HH:MM）
};
function normalizeReminderSettingsObject(settings){
  if(!settings || typeof settings!=='object') return settings;
  const norm = window.Reminders && typeof window.Reminders.normalizeSettings==='function'
    ? window.Reminders.normalizeSettings(settings)
    : {
        reminderEnabled: settings.reminderEnabled === true,
        reminderTime: /^\d{2}:\d{2}$/.test(String(settings.reminderTime||'')) ? String(settings.reminderTime) : '20:00'
      };
  settings.reminderEnabled = norm.reminderEnabled;
  settings.reminderTime = norm.reminderTime;
  return settings;
}
let backController = null;
let appStateController = null;
let reminderAdapter = null;
let reminderActionListener = null;
let foregroundCheckPromise = null;
let flushQueue = Promise.resolve();
const STORE = {
  key: 'zsbk_math_v1',
  data: null,
  defaults(){
    const builtin = window.QuestionModel
      ? window.QuestionModel.normalizeQuestions(QUESTION_BANK, { builtinQuestions: QUESTION_BANK })
      : QUESTION_BANK.map(q => ({...q}));
    return {
      questions: builtin,  // 题库（可增删改）
      records: [],        // 做题记录 {qid, correct, ts, mode}
      wrong: {},          // 错题本 {qid: {count, lastTs, chapter, kp}}
      mastery: {},        // 知识点掌握 {kpId: {right, total}}
      recite: {},         // 背诵标记 {kpId: 'known'|'unknown'}
      examHistory: [],    // 组卷成绩
      aiGenerated: [],    // AI生成题缓存
      settings: Object.assign({}, SETTINGS_DEFAULTS)
    };
  },
  bankVerKey: 'zsbk_math_bank_ver',
  stemPatchKey: 'zsbk_math_stem_ver',
  _storage: null,
  async load(){
    const curVer = (typeof BANK_VERSION !== 'undefined') ? BANK_VERSION : 1;
    const store = window.MathStorage.createStorage({
      storage: localStorage,
      indexedDB: (typeof indexedDB !== 'undefined' ? indexedDB : null),
      defaults: this.defaults(),
      builtinQuestions: QUESTION_BANK,
      bankVersion: curVer,
      bankMigrator: window.BankMigrate,
      legacyKey: this.key,
      settingsKey: 'zsbk_math_settings_v1',
      metaKey: 'zsbk_math_storage_meta_v1',
      bankVersionKey: this.bankVerKey,
      backupKey: (window.BankMigrate && window.BankMigrate.BACKUP_KEY) || 'zsbk_math_backup',
      corruptBackupKey: (window.BankMigrate && window.BankMigrate.CORRUPT_BACKUP_KEY) || 'zsbk_math_corrupt_backup'
    });
    const res = await store.init();
    this._storage = store;
    this.data = res.data;
    this._migrated = !!res.migrated;
    this._fallback = !!res.fallback;
    this._notice = res.notice || '';
    this._backend = res.backend;
    // 兼容性：补齐字段与设置
    const d = this.defaults();
    for (const k in d) if (this.data[k] === undefined) this.data[k] = d[k];
    this.data.settings = Object.assign({}, SETTINGS_DEFAULTS, this.data.settings || {});
    delete this.data.settings.ocr;
    normalizeReminderSettingsObject(this.data.settings);
    // 题干措辞补丁：仅同步个别重名题的题干，不动题号与个人做题记录
    const savedStemVer = parseInt(localStorage.getItem(this.stemPatchKey) || '0', 10);
    if (savedStemVer < 1) {
      const patches = {
        q279: '下列广义积分发散的是（ ）【第1组】',
        q281: '下列广义积分发散的是（ ）【第2组】'
      };
      let changed = false;
      (this.data.questions || []).forEach(q => {
        if (patches[q.id] && q.stem !== patches[q.id]) { q.stem = patches[q.id]; changed = true; }
      });
      if (changed) { try { await this.saveBank(); } catch(e) { /* 已进入待保存队列 */ } }
      try { localStorage.setItem(this.stemPatchKey, '1'); } catch(e){}
    }
    return this.data;
  },
  async reload(){
    if (!this._storage) return this.data;
    this.data = await this._storage.loadMainData();
    this.data.settings = Object.assign({}, SETTINGS_DEFAULTS, this.data.settings || {});
    delete this.data.settings.ocr;
    normalizeReminderSettingsObject(this.data.settings);
    return this.data;
  },
  async saveSettings(){
    if (!this._storage) throw new Error('存储尚未初始化');
    const s = await this._storage.saveSettings(this.data.settings);
    this.data.settings = s;
    return s;
  },
  async saveBank(){
    if (!this._storage) throw new Error('存储尚未初始化');
    return this._storage.saveBank(this.data.questions);
  },
  async savePartition(key){
    if (!this._storage) throw new Error('存储尚未初始化');
    return this._storage.savePartition(key, this.data[key]);
  },
  async updatePartition(key, updater){
    if (!this._storage) throw new Error('存储尚未初始化');
    const res = await this._storage.updatePartition(key, updater);
    this.data[key] = res.value;
    return res.value;
  },
  hasPending(){ return !!(this._storage && this._storage.hasPending()); },
  getPendingCount(){ return this._storage ? this._storage.getPendingCount() : 0; },
  async flushPending(){ return this._storage ? this._storage.flushPending() : { ok: true, remaining: 0 }; },
  onExternalChange(fn){ if (this._storage) this._storage.onExternalChange(fn); },
  reset(){ this.data = this.defaults(); }
};
function applyTheme(){
  if (!STORE.data || !STORE.data.settings) return;
  document.documentElement.dataset.theme = STORE.data.settings.theme === 'dark' ? 'dark' : 'light';
}

/* ---------- 工具函数 ---------- */
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 将含数学符号的文本按试卷风格排版（变量斜体、LaTeX 公式渲染），其余文本保持原样转义 */
const mhtml = s => (window.MathText ? MathText.render(s) : esc(s));
const now = () => Date.now();
const SM = window.ScoreModel || null;
function shuffle(arr){ const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function fmtTime(ts){ const d=new Date(ts); return `${d.getMonth()+1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`; }

function toast(msg, type=''){
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
  el.innerHTML = (type==='success'?'✓ ':type==='error'?'✕ ':'') + esc(msg);
  $('#toastRoot').appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transition='opacity .3s'; setTimeout(()=>el.remove(),300); }, 2600);
}

/* 保存状态与失败处理：写入成功后才提示成功；失败保留待保存数据并明确提示，可重试 */
function updateSaveStatus(){
  const el = document.getElementById('savePendingTip');
  if(!el) return;
  const n = STORE.getPendingCount();
  el.textContent = n ? `有 ${n} 项数据尚未写入，请点击「重试保存」` : '';
  el.style.display = n ? '' : 'none';
  const btn = document.getElementById('setRetrySave');
  if(btn) btn.disabled = !n;
}
function handleSaveError(err, prefix){
  const msg = (err && err.message) ? err.message : '未知错误';
  if(err && err.code === 'STORAGE_CONFLICT'){
    toast('检测到其他标签页已更新数据，正在重新加载最新数据，请重试本次操作','error');
    STORE.reload().then(()=>{
      applyTheme(); updateBadges(); updateSaveStatus();
      if(currentView === 'settings') renderSettings();
      else if(currentView !== 'quiz' && currentView !== 'exam') renderView(currentView);
    }).catch(()=>{});
  } else {
    toast((prefix || '保存失败') + '：' + msg + '（数据已保留在待保存队列，可在设置中重试保存）','error');
  }
  updateSaveStatus();
}

let modalPrevFocus = null;
let modalKeyHandler = null;
function modal(title, bodyHtml, footHtml, wide=false){
  const root = $('#modalRoot');
  const wasOpen = !!(root && root.innerHTML.trim());
  if(!wasOpen){
    const active = document.activeElement;
    modalPrevFocus = (active && active !== document.body) ? active : null;
  }
  root.innerHTML = `<div class="modal-mask"><div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
    <div class="modal-head"><h3 id="modalTitle">${esc(title)}</h3><button type="button" class="modal-close" data-close aria-label="关闭弹窗">×</button></div>
    <div class="modal-body">${bodyHtml}</div>
    ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
  </div></div>`;
  const modalEl = root.querySelector('.modal');
  root.querySelector('.modal-mask').addEventListener('click', e=>{ if(e.target.classList.contains('modal-mask')) closeModal(); });
  root.querySelector('[data-close]').addEventListener('click', closeModal);
  if(modalKeyHandler) document.removeEventListener('keydown', modalKeyHandler, true);
  modalKeyHandler = function(e){
    if(!isModalOpen()) return;
    if(e.key === 'Escape' || e.key === 'Esc'){
      e.preventDefault();
      e.stopPropagation();
      closeModal();
      return;
    }
    if(e.key === 'Tab'){
      if(window.A11y && typeof window.A11y.trapTabKey === 'function'){
        window.A11y.trapTabKey(modalEl, e);
      }
    }
  };
  document.addEventListener('keydown', modalKeyHandler, true);
  if(modalEl && typeof modalEl.focus === 'function') modalEl.focus({preventScroll:true});
}
function closeModal(){
  const root = $('#modalRoot');
  if(!root || !root.innerHTML.trim()) return;
  if(modalKeyHandler){
    document.removeEventListener('keydown', modalKeyHandler, true);
    modalKeyHandler = null;
  }
  root.innerHTML = '';
  const target = modalPrevFocus;
  modalPrevFocus = null;
  if(target && document.contains(target) && typeof target.focus === 'function' && !target.disabled){
    try{ target.focus({preventScroll:true}); }catch(e){ try{ target.focus(); }catch(_){} }
  }
}

function chName(id){ const c=CHAPTERS.find(x=>x.id===id); return c?c.name:'未知章节'; }
function kpObj(id){ return KNOWLEDGE_POINTS.find(x=>x.id===id); }
function kpName(id){ const k=kpObj(id); return k?k.name:'未分类'; }
function kpQuestionCount(kpId){ return (STORE.data.questions||[]).filter(q=>q && q.kp===kpId).length; }
function getQuestion(qid){ return STORE.data.questions.find(q=>q.id===qid); }
const diffText = {1:'基础',2:'中等',3:'较难'};

/* ---------- 统计计算 ---------- */
function calcStats(){
  if (window.BankMigrate && typeof window.BankMigrate.computeStats === 'function') {
    return window.BankMigrate.computeStats(STORE.data);
  }
  const d = STORE.data;
  const total = d.questions.length;
  const ids = new Set(d.questions.map(q=>String(q.id)));
  const records = (d.records || []).filter(r=>r && r.qid!==undefined && ids.has(String(r.qid)));
  const doneIds = new Set(records.map(r=>String(r.qid)));
  const done = Math.min(doneIds.size, total);
  const right = records.filter(r=>SM ? SM.isRecordFullCorrect(r) : r.correct===true).length;
  const attempts = records.length;
  const acc = attempts ? Math.min(100, Math.max(0, Math.round(right/attempts*100))) : 0;
  const wrongCount = Object.keys(d.wrong || {}).filter(k=>ids.has(String(k)) && d.wrong[k] && typeof d.wrong[k]==='object').length;
  const progress = total ? Math.min(100, Math.max(0, Math.round(done/total*100))) : 0;
  return {total, done, right, attempts, acc, wrongCount, progress};
}

/* 计算知识点薄弱度：错误率越高、答错次数越多越薄弱 */
function calcWeak(){
  const d = STORE.data;
  const currentIds = new Set((d.questions || []).filter(q=>q && q.id!==undefined).map(q=>String(q.id)));
  const arr = [];
  KNOWLEDGE_POINTS.forEach(k=>{
    const m = d.mastery[k.id] || {right:0,total:0};
    const wrongRelated = Object.keys(d.wrong || {}).filter(qid=>currentIds.has(String(qid)) && d.wrong[qid] && d.wrong[qid].kp===k.id).length;
    if(m.total===0 && wrongRelated===0) return;
    const errRate = m.total ? Math.min(1, Math.max(0, (m.total-m.right)/m.total)) : 1;
    // 薄弱分 = 错误率*70 + 错题堆积*10，封顶100
    const score = Math.min(100, Math.round(errRate*70 + wrongRelated*10));
    arr.push({...k, ...m, wrongRelated, errRate, score});
  });
  return arr.sort((a,b)=>b.score-a.score);
}

/* 记录一次作答：追加记录 + 小分区更新错题/掌握度，不重写题库与整个 records 数组
 * result 可为布尔值（兼容旧调用）或 { earned, maxScore, selfEvaluated, correct }。
 * 只有写入成功后才更新内存；失败时保留存储层待保存队列，由调用方保留界面状态并重试。 */
async function recordAnswer(q, result, mode='practice', opts={}){
  const d = STORE.data;
  const ts = now();
  const o = opts || {};
  let maxScore, earned, correct, selfEvaluated;
  if(typeof result==='boolean'){
    maxScore = SM ? SM.resolveMaxScore(q, {mode, preferExamScore:!!o.preferExamScore})
      : (Number(q.examScore)>0 && (mode==='exam'||o.preferExamScore) ? Number(q.examScore) : (Number(q.fullScore)>0 ? Number(q.fullScore) : (Number(q.examScore)>0 ? Number(q.examScore) : 10)));
    correct = !!result;
    earned = correct ? maxScore : 0;
    selfEvaluated = false;
  } else if(result && typeof result==='object'){
    maxScore = Number(result.maxScore)>0 ? Number(result.maxScore)
      : (SM ? SM.resolveMaxScore(q, {mode, preferExamScore:!!o.preferExamScore}) : 10);
    earned = Number(result.earned);
    if(!Number.isFinite(earned)) earned = 0;
    earned = Math.max(0, Math.min(maxScore, earned));
    correct = SM ? SM.isFullCorrect(earned, maxScore) : (earned===maxScore && maxScore>0);
    selfEvaluated = result.selfEvaluated===true;
  } else {
    maxScore = SM ? SM.resolveMaxScore(q, {mode, preferExamScore:!!o.preferExamScore}) : 10;
    earned = 0; correct = false; selfEvaluated = false;
  }
  const recordId = (result && typeof result==='object' && result.recordId) ? String(result.recordId) : (SM ? SM.newRecordId(ts) : ('r_'+ts+'_'+Math.random().toString(36).slice(2,10)));
  const rec = SM ? SM.createRecord(q, {earned, maxScore, correct, selfEvaluated, recordId, corrected: result && result.corrected===true}, mode, ts)
    : {rid:recordId, qid:q.id, correct, earned, maxScore, selfEvaluated, ts, mode};
  if(result && typeof result==='object'){ result.recordId = rec.rid; result.ts = ts; }
  const wrongUpdater = latest => {
    if(SM) return SM.updateWrongMap(latest, q, rec);
    const w = latest && typeof latest === 'object' && !Array.isArray(latest) ? Object.assign({}, latest) : {};
    if(!rec.correct){
      const cur = w[q.id] && typeof w[q.id] === 'object' ? w[q.id] : {count:0, lastTs:0, chapter:q.chapter, kp:q.kp};
      w[q.id] = Object.assign({}, cur, {
        count: (Number(cur.count) || 0) + 1,
        lastTs: ts,
        chapter: q.chapter,
        kp: q.kp,
        lastEarned: rec.earned,
        lastMaxScore: rec.maxScore,
        lastSelfEvaluated: rec.selfEvaluated,
        lastCorrect: false
      });
    } else if(w[q.id]){
      delete w[q.id];
    }
    return w;
  };
  const masteryUpdater = latest => {
    if(SM) return SM.updateMasteryMap(latest, q, rec);
    const m = latest && typeof latest === 'object' && !Array.isArray(latest) ? Object.assign({}, latest) : {};
    const cur = m[q.kp] && typeof m[q.kp] === 'object' ? m[q.kp] : {right:0, total:0};
    m[q.kp] = {
      right: (Number(cur.right) || 0) + (rec.correct ? 1 : 0),
      total: (Number(cur.total) || 0) + 1
    };
    return m;
  };
  try {
    const res = await STORE._storage.recordAnswer(rec, { wrong: wrongUpdater, mastery: masteryUpdater });
    d.records.push(rec);
    if(res && res.values){
      if(res.values.wrong !== undefined) d.wrong = res.values.wrong;
      if(res.values.mastery !== undefined) d.mastery = res.values.mastery;
    } else {
      d.wrong = wrongUpdater(d.wrong);
      d.mastery = masteryUpdater(d.mastery);
    }
    updateBadges(); updateSaveStatus();
    return true;
  } catch(err) {
    handleSaveError(err, '作答记录保存失败');
    return false;
  }
}
/* 写入失败后重试：冲刷待保存队列并重新加载内存数据，成功后才允许界面标记为已保存 */
async function retryPendingAnswer(){
  try {
    const res = await STORE.flushPending();
    if(!res || !res.ok){
      handleSaveError((res && res.error) ? res.error : new Error('仍有未保存数据'), '作答记录保存失败');
      return false;
    }
    await STORE.reload();
    updateBadges(); updateSaveStatus();
    return true;
  } catch(err) {
    handleSaveError(err, '作答记录保存失败');
    return false;
  }
}
/* “这题判错了”：只更正当前已写入的作答记录为满分，不追加新记录，不修改标准答案；
 * 同时修复错题本（只扣本次错误贡献）和知识点掌握度（本次由错转对）。失败保留待保存状态可重试。 */
async function correctFillAnswer(q, result){
  if(!q || q.type!=='fill' || !result || result.correct) return { status:'skipped' };
  const rid = result.recordId;
  if(!rid) return { status:'failed', error:new Error('缺少作答记录标识，无法更正') };
  const maxScore = Number(result.maxScore)>0 ? Number(result.maxScore) : (SM ? SM.resolveMaxScore(q,{mode:result.mode||'practice'}) : 1);
  const ts = now();
  const patch = SM ? SM.buildCorrectionPatch({ maxScore }, ts) : { earned:maxScore, maxScore, correct:true, selfEvaluated:true, corrected:true, correctedAt:ts };
  patch.earned = maxScore; patch.maxScore = maxScore; patch.correct = true; patch.selfEvaluated = true; patch.corrected = true;
  const corrected = Object.assign({}, result, patch);
  const wrongUpdater = (latest, ctx) => {
    if(SM) return SM.correctWrongMap(latest, q, corrected, ctx);
    const w = latest && typeof latest==='object' && !Array.isArray(latest) ? Object.assign({}, latest) : {};
    const cur = w[q.id] && typeof w[q.id]==='object' ? w[q.id] : null;
    if(cur){
      const count = Math.max(0, (Number(cur.count)||0) - 1);
      if(count<=0) delete w[q.id];
      else w[q.id] = Object.assign({}, cur, { count, lastCorrect:false });
    }
    return w;
  };
  const masteryUpdater = (latest, ctx) => {
    if(SM) return SM.correctMasteryMap(latest, q, corrected, ctx && ctx.previousRecord);
    const m = latest && typeof latest==='object' && !Array.isArray(latest) ? Object.assign({}, latest) : {};
    const cur = m[q.kp] && typeof m[q.kp]==='object' ? m[q.kp] : { right:0, total:0 };
    const total = Number(cur.total)||0;
    const right = Number(cur.right)||0;
    const nextTotal = total>0 ? total : right+1;
    m[q.kp] = { right: Math.min(nextTotal, right+1), total: nextTotal };
    return m;
  };
  try {
    const res = await STORE._storage.correctRecord(rid, patch, { wrong: wrongUpdater, mastery: masteryUpdater });
    await STORE.reload();
    updateBadges(); updateSaveStatus();
    return { status: (res && res.alreadyCorrected) ? 'already' : 'corrected', record: res && res.record };
  } catch(err) {
    handleSaveError(err, '更正保存失败');
    return { status:'failed', error: err };
  }
}

/* ---------- 导航 ---------- */
const VIEW_TITLES = {
  dashboard:'学习总览', practice:'刷题模式', chapter:'章节练习', ai:'AI 智能出题',
  wrong:'错题本', weak:'薄弱点练习', knowledge:'知识点总结', recite:'背知识点',
  exam:'随机组卷', bank:'题库管理', history:'试卷历史', wrongbook:'试卷错题复习', settings:'设置'
};
let currentView = 'dashboard';
function syncDesktopNav(view){
  $$('.nav-item').forEach(n=>{
    const active = n.dataset.view === view;
    n.classList.toggle('active', active);
    if(active) n.setAttribute('aria-current','page'); else n.removeAttribute('aria-current');
  });
}

/* 手机底部标签栏分组：一级入口 5 个，二级入口通过页面内分段按钮到达 */
const MOBILE_GROUPS = [
  { id:'learn', label:'学习', ico:'▦', view:'dashboard', views:['dashboard'] },
  { id:'practice', label:'刷题', ico:'✎', view:'practice', views:['practice','chapter','ai'] },
  { id:'wrong', label:'错题', ico:'✕', view:'wrong', views:['wrong','weak','wrongbook'] },
  { id:'exam', label:'试卷', ico:'▧', view:'exam', views:['exam','history'] },
  { id:'me', label:'我的', ico:'⚙', view:'knowledge', views:['knowledge','recite','bank','settings'] }
];
const VIEW_GROUP = {};
MOBILE_GROUPS.forEach(g => g.views.forEach(v => { VIEW_GROUP[v] = g.id; }));

function syncMobileNav(view){
  document.body.dataset.view = view || 'dashboard';
  const groupId = VIEW_GROUP[view] || (view === 'quiz' ? 'practice' : 'learn');
  $$('.mobile-tab').forEach(b => {
    const active = b.dataset.tab === groupId;
    b.classList.toggle('active', active);
    if(active) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  const sub = document.getElementById('mobileSubnav');
  if(!sub) return;
  const g = MOBILE_GROUPS.find(x => x.id === groupId);
  if(g && g.views.length > 1 && g.views.includes(view)){
    sub.hidden = false;
    sub.innerHTML = g.views.map(v => `<button type="button" class="mobile-subbtn${v===view?' active':''}" data-go="${v}"${v===view?' aria-current="page"':''}>${esc(VIEW_TITLES[v]||v)}</button>`).join('');
    sub.querySelectorAll('.mobile-subbtn').forEach(b => b.addEventListener('click', () => navigate(b.dataset.go)));
  } else {
    sub.hidden = true;
    sub.innerHTML = '';
  }
}

function navigate(view, opts){
  // 答题中离开：先同步保存草稿，有作答内容时再确认一次（避免误触返回导致进度丢失）
  if(currentView==='exam' && exam && !exam.submitted && view!=='exam' && !(opts && opts.skipDraftGuard)){
    flushDraftSave({silent:true});
    if(hasExamWork(exam) && !confirm('当前作答尚未提交，确定离开吗？作答进度已自动保存，可稍后继续作答。')) return false;
  }
  currentView = view;
  document.body.classList.remove('exam-answering');
  syncDesktopNav(view);
  syncMobileNav(view);
  $('#topbarTitle').textContent = VIEW_TITLES[view] || '学习总览';
  $('#sidebar').classList.remove('open');
  renderView(view);
  window.scrollTo(0,0);
  if(backController) backController.resetDoubleBack();
  return true;
}

function renderView(view){
  const map = {
    dashboard: renderDashboard, practice: renderPracticeSetup, chapter: renderChapter,
    wrong: renderWrong, weak: renderWeak, knowledge: renderKnowledge, recite: renderRecite,
    exam: renderExamSetup, bank: renderBank, ai: renderAI, settings: renderSettings,
    history: () => window.HistoryModule && window.HistoryModule.renderHistory(),
    wrongbook: () => window.HistoryModule && window.HistoryModule.renderWrongbook()
  };
  (map[view]||renderDashboard)();
}

function updateBadges(){
  const wc = calcStats().wrongCount;
  $('#wrongBadge').textContent = wc;
  const weak = calcWeak().filter(w=>w.score>=40).length;
  $('#weakBadge').textContent = weak;
  const s = calcStats();
  $('#sideProgress').textContent = s.progress+'%';
  $('#sideProgressFill').style.width = s.progress+'%';
  $('#topbarStats').innerHTML = `<span>题库 <b>${s.total}</b></span><span>已做 <b>${s.done}</b></span><span>正确率 <b>${s.acc}%</b></span>`;
}

/* ============================================================
 * 视图 1：学习总览
 * ============================================================ */
function renderDashboard(){
  const s = calcStats();
  const weakTop = calcWeak().slice(0,5);
  $('#viewWrap').innerHTML = `
    <div class="page-head">
      <h2>你好，加油备考！</h2>
      <p>浙江专升本高等数学 · 坚持每日刷题，薄弱点逐个击破</p>
    </div>
    <div class="stat-grid">
      <div class="stat-card c1"><div class="stat-ico">▤</div><div class="stat-info"><div class="num">${s.total}</div><div class="label">题库总题数</div></div></div>
      <div class="stat-card c2"><div class="stat-ico">✓</div><div class="stat-info"><div class="num">${s.done}</div><div class="label">已做题目</div></div></div>
      <div class="stat-card c3"><div class="stat-ico">✕</div><div class="stat-info"><div class="num">${s.wrongCount}</div><div class="label">待攻克错题</div></div></div>
      <div class="stat-card c4"><div class="stat-ico">◎</div><div class="stat-info"><div class="num">${s.acc}%</div><div class="label">总正确率</div></div></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px">
      <div class="card">
        <h3 class="section-title"><span class="bar"></span>快速开始</h3>
        <div class="btn-row">
          <button class="btn btn-primary" data-go="practice">✎ 开始刷题</button>
          <button class="btn btn-ghost" data-go="weak">◎ 薄弱点练习</button>
          <button class="btn btn-outline" data-go="exam">▧ 随机组卷</button>
          <button class="btn btn-outline" data-go="ai">✦ AI 出题</button>
        </div>
        <div style="margin-top:22px">
          <div class="section-title"><span class="bar"></span>各章进度</div>
          ${CHAPTERS.map(c=>{
            const qs=STORE.data.questions.filter(q=>q.chapter===c.id);
            const dn=qs.filter(q=>s_done(q.id)).length;
            const pct=qs.length?Math.min(100,Math.max(0,Math.round(dn/qs.length*100))):0;
            return `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px"><span>第${c.id}章 ${c.name}</span><span style="color:var(--muted)">${dn}/${qs.length}</span></div><div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:var(--primary)"></div></div></div>`;
          }).join('')}
        </div>
      </div>
      <div class="card">
        <h3 class="section-title"><span class="bar"></span>最薄弱知识点</h3>
        ${weakTop.length ? weakTop.map((w,i)=>{
          const color = w.score>=60?'var(--danger)':w.score>=35?'var(--accent)':'var(--success)';
          return `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px"><span>${i+1}. ${esc(w.name)}</span><span style="color:${color};font-weight:700">薄弱 ${w.score}</span></div><div class="weak-bar"><div class="weak-bar-fill" style="width:${w.score}%;background:${color}"></div></div></div>`;
        }).join('') : '<div class="empty"><div class="empty-ico">◈</div><p>还没有做题数据<br>开始刷题后这里会显示薄弱知识点</p></div>'}
        <button class="btn btn-ghost btn-sm" data-go="weak" style="margin-top:8px">针对性练习 →</button>
      </div>
    </div>`;
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));
}
function s_done(qid){ return STORE.data.records.some(r=>r && r.qid===qid); }

/* ============================================================
 * 通用答题引擎
 * ============================================================ */
let quiz = null; // {queue, idx, answers, revealed, selfScores, results, pendingResult, pendingScore, busy, mode, title}
function scoreValues(maxScore){
  const m = Number(maxScore);
  const top = Number.isFinite(m) ? Math.floor(m) : 0;
  if(top < 0) return [0];
  return Array.from({length: top + 1}, (_, i) => i);
}
function scoreButtonsHtml(qid, maxScore, selected, disabled){
  return scoreValues(maxScore).map(s =>
    `<button type="button" class="btn btn-sm ${selected===s?'btn-primary':'btn-outline'}" data-score="${esc(String(qid))}" data-v="${s}" ${disabled?'disabled':''} style="min-width:36px">${s}</button>`
  ).join('');
}
function startQuiz(questions, mode, title){
  if(!questions.length){ toast('没有符合条件的题目','error'); return; }
  quiz = {
    queue:questions, idx:0, answers:{}, revealed:{}, selfScores:{},
    results:{}, pendingResult:{}, pendingScore:{}, busy:{}, correctionPending:{}, correcting:{},
    gate: SM && SM.createAnswerGate ? SM.createAnswerGate() : null,
    mode, title, finished:false, focusTarget:'#qStem'
  };
  currentView='quiz';
  document.body.classList.remove('exam-answering');
  syncMobileNav('quiz');
  $('#topbarTitle').textContent = title;
  renderQuiz();
}
function renderQuiz(){
  const q = quiz.queue[quiz.idx];
  const total = quiz.queue.length;
  const pct = Math.round(quiz.idx/total*100);
  const isFill = q.type==='fill';
  const isSolve = q.type==='solve';
  const ans = quiz.answers[q.id];
  const result = quiz.results[q.id] || (quiz.gate ? quiz.gate.getResult(q.id) : null);
  const pending = quiz.pendingResult[q.id] || (quiz.gate ? quiz.gate.getPending(q.id) : null);
  const busy = quiz.gate ? quiz.gate.isBusy(q.id) : !!quiz.busy[q.id];
  const answered = !!result;
  const revealed = isSolve && !!quiz.revealed[q.id];
  const maxScore = SM ? SM.resolveMaxScore(q, {mode:quiz.mode, preferExamScore:false})
    : (Number(q.fullScore)>0 ? Number(q.fullScore) : (Number(q.examScore)>0 ? Number(q.examScore) : 10));
  const doneResults = quiz.queue.map(x=>quiz.results[x.id]).filter(Boolean);
  const sum = SM ? SM.summarizeResults(doneResults) : {score:0,maxScore:0,fullCount:0,partialCount:0};
  let optsHtml='';
  if(isSolve){
    if(!revealed){
      optsHtml = `<div class="field"><label for="essayAns">我的解答（可选，可全部写在草稿纸上）</label>
        <textarea class="essay-input" id="essayAns" placeholder="在此写下你的解答过程（允许留空）">${esc(ans||'')}</textarea></div>
        <div class="btn-row" style="margin-top:4px"><button type="button" class="btn btn-outline btn-sm" id="openScratch">打开草稿纸</button></div>`;
    } else {
      optsHtml = `<div class="field"><label for="essayAns">我的解答</label>
        <textarea class="essay-input" id="essayAns" disabled placeholder="未填写我的解答（可全部写在草稿纸上）">${esc(ans||'')}</textarea></div>
        <div class="btn-row" style="margin-top:4px"><button type="button" class="btn btn-outline btn-sm" id="openScratch">打开草稿纸</button></div>`;
    }
  } else if(!isFill){
    optsHtml = q.options.map((o,i)=>{
      const key='ABCD'[i];
      let cls='q-option';
      if(answered){
        if(key===q.answer) cls+=' correct';
        else if(key===ans) cls+=' wrong';
      } else if(ans===key) cls+=' selected';
      return `<button type="button" class="${cls}" role="radio" aria-checked="${ans===key?'true':'false'}" data-key="${key}"><span class="key">${key}</span><span>${mhtml(o)}</span></button>`;
    }).join('');
  } else {
    optsHtml = `<input type="text" class="fill-input" id="fillAns" aria-label="填空题答案" placeholder="请输入你的答案" value="${esc(ans||'')}" ${(answered||pending)?'disabled':''}>`;
  }
  let feedbackHtml='';
  if(isSolve && revealed){
    const selectedRaw = result ? result.earned : (pending ? pending.earned : quiz.selfScores[q.id]);
    const selected = selectedRaw===undefined || selectedRaw===null ? null : Number(selectedRaw);
    const locked = !!result || !!pending || busy;
    feedbackHtml = `<div class="feedback right">
      <div class="fb-title" id="feedbackTitle" tabindex="-1">📖 参考答案与解析</div>
      <div class="fb-ans"><span class="fb-label">答案：</span>${mhtml(q.answer)}</div>
      <div><span class="fb-label">详细解析：</span>${mhtml(q.analysis||'暂无解析')}</div>
      ${q.rubric ? `<div style="margin-top:8px"><span class="fb-label">评分要点：</span><div style="white-space:pre-wrap">${mhtml(q.rubric)}</div></div>` : ''}
      <div style="margin-top:10px;font-weight:700">本题满分 ${maxScore} 分</div>
      ${result ? `<div style="margin-top:6px;color:var(--success);font-weight:700">已评 ${result.earned}/${result.maxScore} 分${result.correct?'（完全正确）':'（未完全正确）'}</div>`
        : pending ? `<div style="margin-top:6px;color:var(--danger);font-weight:700">已选 ${pending.earned}/${pending.maxScore} 分，保存失败，请点击重试</div>`
        : `<div style="margin-top:6px;font-size:13px;color:var(--muted)">请选择得分（0~${maxScore} 分，按步骤给分）：</div>`}
      <div class="self-score-group" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${scoreButtonsHtml(q.id, maxScore, selected, locked)}</div>
      <div style="margin-top:6px"><span class="tag ch">${esc(chName(q.chapter))}</span><span class="tag kp">${esc(kpName(q.kp))}</span></div>
    </div>`;
  } else if(!isSolve && answered){
    const fillRes = isFill ? checkFillAnswer(ans, q.answer, q.acceptedAnswers) : { correct:false, formatDiff:false };
    const right = result.correct;
    const corrected = isFill && result.corrected===true;
    const corrPending = isFill && !!quiz.correctionPending[q.id];
    const canCorrect = isFill && !right && !corrected;
    feedbackHtml = `<div class="feedback ${right?'right':'wrong'}">
      <div class="fb-title" id="feedbackTitle" tabindex="-1">${corrected?'✓ 已更正为满分':(right?'✓ 回答正确':'✕ 回答错误')}</div>
      ${isFill && right && fillRes.formatDiff && !corrected ? `<div class="fb-hint">💡 你的写法与标准答案格式不同，但已识别为等价表达式，按正确计分。</div>` : ''}
      ${corrected ? `<div class="fb-hint">已按本题满分 ${result.earned}/${result.maxScore} 分更正本次作答（仅本次，不修改标准答案）。</div>` : ''}
      <div class="fb-ans"><span class="fb-label">正确答案：</span>${mhtml(q.answer)}${!isFill && q.options && q.options['ABCD'.indexOf(q.answer)] ? ' · '+mhtml(q.options['ABCD'.indexOf(q.answer)]) : ''}</div>
      <div><span class="fb-label">解析：</span>${mhtml(q.analysis||'暂无解析')}</div>
      <div style="margin-top:6px;font-weight:700">本题得分 ${result.earned}/${result.maxScore} 分</div>
      ${canCorrect ? `<div style="margin-top:10px;padding:10px;border:1px dashed var(--border);border-radius:8px">
        <div style="font-size:13px;color:${corrPending?'var(--danger)':'var(--muted)'}">${corrPending?'更正保存失败，尚未生效，请点击重试。':'如果你认为自动判分有误，可以将本次作答更正为满分。'}</div>
        <button type="button" class="btn btn-outline btn-sm" id="markWrong" style="margin-top:6px">${corrPending?'重试更正':'这题判错了'}</button>
      </div>` : ''}
      <div style="margin-top:6px"><span class="tag ch">${esc(chName(q.chapter))}</span><span class="tag kp">${esc(kpName(q.kp))}</span></div>
    </div>`;
  }
  let actions = '';
  if(quiz.idx>0) actions += `<button class="btn btn-outline" id="prevQ">← 上一题</button>`;
  if(isSolve){
    if(!revealed) actions += `<button class="btn btn-primary" id="submitAns" ${busy?'disabled':''}>提交并查看答案</button>`;
    else if(answered) actions += `<button class="btn btn-primary" id="nextQ">${quiz.idx===total-1?'查看结果':'下一题 →'}</button>`;
    else if(pending) actions += `<button class="btn btn-primary" id="retryRecord" ${busy?'disabled':''}>重试保存</button>`;
  } else if(!answered && !pending){
    actions += `<button class="btn btn-primary" id="submitAns" ${busy?'disabled':''}>提交答案</button>`;
  } else if(pending){
    actions += `<button class="btn btn-primary" id="retryRecord" ${busy?'disabled':''}>重试保存</button>`;
  } else if(answered){
    actions += `<button class="btn btn-primary" id="nextQ">${quiz.idx===total-1?'查看结果':'下一题 →'}</button>`;
  }
  const hasAi = quiz.mode==='ai' || quiz.queue.some(x=>x && x.source==='ai');
  $('#viewWrap').innerHTML = `<div class="quiz-shell">
    <div class="quiz-head">
      <div class="quiz-progress"><span class="q-counter">${quiz.idx+1} / ${total}</span><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div></div>
      <button class="btn btn-outline btn-sm" id="quitQuiz">退出</button>
    </div>
    <div style="font-size:12.5px;color:var(--muted);margin:-4px 0 10px">当前得分 <b style="color:var(--primary)">${sum.score}/${sum.maxScore}</b> · 完全正确 <b>${sum.fullCount}</b> · 部分得分 <b>${sum.partialCount}</b></div>
    ${hasAi?'<div class="ai-disclaimer" role="note">⚠ 本题由 AI 生成，未经人工审核，可能存在错误，请核对后再使用；与内置题库相互独立。</div>':''}
    ${feedbackHtml}
    <div class="q-card">
      <span class="q-type-tag ${isFill?'fill':''}">${isSolve?'解答题':isFill?'填空题':'选择题'} · ${diffText[q.difficulty]||'中等'}</span>
      <div class="q-stem" id="qStem" tabindex="-1">${mhtml(q.stem)}</div>
      <div class="q-options" role="${isSolve?'group':'radiogroup'}" aria-label="${isSolve?'解答区':(isFill?'填空答案':'选项')}">${optsHtml}</div>
      <div class="q-actions" style="display:flex;gap:8px;flex-wrap:wrap">${actions}</div>
    </div>
  </div>`;
  if(quiz.focusTarget){
    const target = $(quiz.focusTarget);
    quiz.focusTarget = null;
    if(target && typeof target.focus === 'function') target.focus({preventScroll:true});
  }

  $('#quitQuiz').addEventListener('click', ()=>exitQuizWithConfirm());
  if($('#prevQ')) $('#prevQ').addEventListener('click', ()=>{ if(quiz.idx>0){ quiz.idx--; quiz.focusTarget='#qStem'; renderQuiz(); } });
  if($('#openScratch')) $('#openScratch').addEventListener('click', ()=>{ if(window.Scratchpad) window.Scratchpad.toggle(true); });
  if(!isSolve && !isFill){
    $$('.q-option').forEach(o=>o.addEventListener('click',()=>{
      if(answered || pending || busy) return;
      quiz.answers[q.id]=o.dataset.key;
      $$('.q-option').forEach(x=>{
        const selected = x.dataset.key === o.dataset.key;
        x.classList.toggle('selected', selected);
        x.setAttribute('aria-checked', selected ? 'true' : 'false');
      });
    }));
  } else if(isFill && !answered && !pending){
    $('#fillAns').addEventListener('input', e=>{ quiz.answers[q.id]=e.target.value; });
    if(window.MathInput) window.MathInput.attach($('#fillAns'));
  } else if(isSolve && !revealed){
    if($('#essayAns')){
      $('#essayAns').addEventListener('input', e=>{ quiz.answers[q.id]=e.target.value; });
      if(window.MathInput) window.MathInput.attach($('#essayAns'));
    }
  }
  if($('#submitAns')) $('#submitAns').addEventListener('click', async ()=>{
    if((quiz.gate && quiz.gate.isBusy(q.id)) || quiz.busy[q.id]) return;
    if(isSolve){
      quiz.revealed[q.id]=true;
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
      return;
    }
    if(quiz.answers[q.id]===undefined || quiz.answers[q.id]===''){ toast('请先作答','error'); return; }
    const userAns = quiz.answers[q.id];
    const right = userAns===q.answer || (isFill && checkFillAnswer(userAns, q.answer, q.acceptedAnswers).correct);
    const result = SM ? SM.buildResult(q, userAns, null, {mode:quiz.mode, preferExamScore:false})
      : {correct:right, earned:right?maxScore:0, maxScore, selfEvaluated:false};
    if(quiz.gate){
      const gr = await quiz.gate.record(q.id, result, ()=>recordAnswer(q, result, quiz.mode, {preferExamScore:false}));
      if(gr.status==='recorded'){
        quiz.results[q.id]=gr.payload;
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
        if(result.correct && STORE.data.settings.autoNext){
          const cur = quiz;
          setTimeout(()=>{
            if(currentView==='quiz' && quiz===cur && cur.results[q.id] && cur.queue[cur.idx] && cur.queue[cur.idx].id===q.id) goNext();
          }, 1200);
        }
      } else if(gr.status==='failed'){
        quiz.pendingResult[q.id]=gr.payload;
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
      }
      return;
    }
    quiz.busy[q.id]=true;
    const ok = await recordAnswer(q, result, quiz.mode, {preferExamScore:false});
    quiz.busy[q.id]=false;
    if(ok){
      quiz.results[q.id]=result;
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
      // 完全正确且开启「自动下一题」时自动前进；若期间已切换题目则不抢跳
      if(result.correct && STORE.data.settings.autoNext){
        const cur = quiz;
        setTimeout(()=>{
          if(currentView==='quiz' && quiz===cur && cur.results[q.id] && cur.queue[cur.idx] && cur.queue[cur.idx].id===q.id) goNext();
        }, 1200);
      }
    } else {
      quiz.pendingResult[q.id]=result;
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
    }
  });
  $$('[data-score]').forEach(b=>b.addEventListener('click', async ()=>{
    if(String(b.dataset.score)!==String(q.id)) return;
    if(quiz.results[q.id] || quiz.pendingResult[q.id] || (quiz.gate && quiz.gate.isBusy(q.id)) || quiz.busy[q.id]) return;
    const score = Number(b.dataset.v);
    if(!SM || !SM.isValidSelfScore(score, maxScore)){
      toast('自评分必须是 0 到 '+maxScore+' 之间的整数','error'); return;
    }
    const result = SM.buildResult(q, quiz.answers[q.id], score, {mode:quiz.mode, preferExamScore:false});
    if(!result.selfEvaluated){ toast('自评分无效','error'); return; }
    quiz.selfScores[q.id]=score;
    if(quiz.gate){
      const gr = await quiz.gate.record(q.id, result, ()=>recordAnswer(q, result, quiz.mode, {preferExamScore:false}));
      if(gr.status==='recorded'){
        quiz.results[q.id]=gr.payload;
        delete quiz.pendingResult[q.id];
        delete quiz.pendingScore[q.id];
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
      } else if(gr.status==='failed'){
        quiz.pendingResult[q.id]=gr.payload;
        quiz.pendingScore[q.id]=score;
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
      }
      return;
    }
    quiz.busy[q.id]=true;
    const ok = await recordAnswer(q, result, quiz.mode, {preferExamScore:false});
    quiz.busy[q.id]=false;
    if(ok){
      quiz.results[q.id]=result;
      delete quiz.pendingResult[q.id];
      delete quiz.pendingScore[q.id];
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
    } else {
      quiz.pendingResult[q.id]=result;
      quiz.pendingScore[q.id]=score;
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
    }
  }));
  if($('#retryRecord')) $('#retryRecord').addEventListener('click', async ()=>{
    const pendingRes = quiz.pendingResult[q.id] || (quiz.gate ? quiz.gate.getPending(q.id) : null);
    if((quiz.gate && quiz.gate.isBusy(q.id)) || quiz.busy[q.id] || !pendingRes) return;
    if(quiz.gate){
      const gr = await quiz.gate.retry(q.id, ()=>retryPendingAnswer());
      if(gr.status==='recorded'){
        const res = gr.payload;
        quiz.results[q.id]=res;
        delete quiz.pendingResult[q.id];
        delete quiz.pendingScore[q.id];
        if(res.selfEvaluated) quiz.selfScores[q.id]=res.earned;
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
      } else {
        quiz.focusTarget='#feedbackTitle';
        renderQuiz();
      }
      return;
    }
    quiz.busy[q.id]=true;
    const ok = await retryPendingAnswer();
    quiz.busy[q.id]=false;
    if(ok){
      const res = pendingRes;
      quiz.results[q.id]=res;
      delete quiz.pendingResult[q.id];
      delete quiz.pendingScore[q.id];
      if(res.selfEvaluated) quiz.selfScores[q.id]=res.earned;
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
    } else {
      quiz.focusTarget='#feedbackTitle';
      renderQuiz();
    }
  });
  if($('#markWrong')) $('#markWrong').addEventListener('click', ()=>{
    if(!isFill || !result || result.correct || quiz.correcting[q.id]) return;
    if(!result.recordId){ toast('无法定位当前作答记录，请刷新后重试','error'); return; }
    const runCorrection = async ()=>{
      if(quiz.correcting[q.id]) return;
      quiz.correcting[q.id]=true;
      if($('#markWrong')) $('#markWrong').disabled=true;
      let ok=false;
      if(quiz.correctionPending[q.id]){
        ok = await retryPendingAnswer();
      } else {
        const r = await correctFillAnswer(q, result);
        ok = r.status==='corrected' || r.status==='already';
      }
      quiz.correcting[q.id]=false;
      if(ok){
        const curResult = quiz.results[q.id] || result;
        quiz.results[q.id] = Object.assign({}, curResult, {
          correct:true, earned:maxScore, maxScore, selfEvaluated:true, corrected:true
        });
        delete quiz.correctionPending[q.id];
        if(currentView==='quiz' && quiz.queue[quiz.idx] && quiz.queue[quiz.idx].id===q.id){
          quiz.focusTarget='#feedbackTitle';
          renderQuiz();
          toast('已按满分更正本次作答','success');
        } else {
          updateBadges(); updateSaveStatus();
        }
      } else {
        quiz.correctionPending[q.id]=true;
        if(currentView==='quiz' && quiz.queue[quiz.idx] && quiz.queue[quiz.idx].id===q.id){ quiz.focusTarget='#feedbackTitle'; renderQuiz(); }
      }
    };
    if(quiz.correctionPending[q.id]){ runCorrection(); return; }
    modal('这题判错了？',
      `<p>确认后会按本题满分 <b>${maxScore}</b> 分计入本次作答，并更正当前已保存的作答记录。</p><p style="color:var(--muted);font-size:13px">只更正本次作答，不会修改标准答案；确认后只生效一次。</p>`,
      '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-primary" id="confirmCorrect">确认更正</button>');
    const btn=$('#confirmCorrect');
    btn.addEventListener('click', async ()=>{
      if(btn.disabled || quiz.correcting[q.id]) return;
      btn.disabled=true;
      closeModal();
      await runCorrection();
    });
  });
  if($('#nextQ')) $('#nextQ').addEventListener('click', goNext);
}
function goNext(){
  if(quiz.idx===quiz.queue.length-1) showQuizResult();
  else { quiz.idx++; quiz.focusTarget='#qStem'; renderQuiz(); }
}
// 答案标准化：兼容 π/pi、y= 前缀、a/b 与 LaTeX 分数、上标/根号/空格等写法差异（见 answer-normalize.js）
function normalize(s){
  if(window.AnswerCheck) return window.AnswerCheck.normalize(s);
  return String(s).replace(/\s+/g,'').replace(/[，,]/g,',').replace(/[。．]/g,'.').toLowerCase();
}
// 填空判分：标准答案 + acceptedAnswers；先规范化精确匹配，再有限数值采样辅助（保守判分）
function checkFillAnswer(user, expected, acceptedAnswers){
  if(window.AnswerCheck){
    if(typeof window.AnswerCheck.checkAccepted==='function') return window.AnswerCheck.checkAccepted(user, expected, acceptedAnswers||[]);
    return window.AnswerCheck.check(user, expected);
  }
  const u = normalize(user);
  if(!u) return { correct:false, formatDiff:false, matchedAnswer:null };
  const list = [expected].concat(Array.isArray(acceptedAnswers)?acceptedAnswers:[]);
  for(const c of list){
    if(c!==undefined && c!==null && normalize(c)===u) return { correct:true, formatDiff:true, matchedAnswer:String(c) };
  }
  return { correct:false, formatDiff:false, matchedAnswer:null };
}
// 自评得分换算：兼容旧版布尔自评（true=满分/false=0分）与新版整数分值（0~满分）；满分来源由 ScoreModel 决定
function selfEvalScore(q, val){
  if(val===undefined || val===null || val==='') return null;
  if(SM){
    const maxScore = SM.resolveMaxScore(q, {mode:'exam', preferExamScore:true});
    const norm = SM.normalizeSelfEval(val, maxScore);
    return norm.valid ? norm.score : null;
  }
  const maxScore = Number(q.examScore)>0 ? Number(q.examScore) : (Number(q.fullScore)>0 ? Number(q.fullScore) : 10);
  if(val===true) return maxScore;
  if(val===false) return 0;
  const n=Number(val);
  return Number.isInteger(n) && n>=0 && n<=maxScore ? n : null;
}
// 试卷判分纯函数：供交卷判分与错题重做复用，保持判分口径一致
function judgeExamQuestion(q, ans, selfEval){
  if(SM){
    return SM.buildResult(q, ans, selfEval, {mode:'exam', preferExamScore:true}).correct;
  }
  if(q.autoJudge) return ans===q.answer||(q.type==='fill'&&ans&&checkFillAnswer(ans, q.answer, q.acceptedAnswers).correct);
  const sc=selfEvalScore(q, selfEval);
  return sc!==null && sc>=(q.examScore||0) && sc>0; // 主观题需自评满分才算“正确”
}
window.judgeExamQuestion = judgeExamQuestion;

function showQuizResult(){
  const results = quiz.queue.map(q=>quiz.results[q.id]).filter(Boolean);
  const sum = SM ? SM.summarizeResults(results)
    : {score:results.filter(r=>r.correct).length, maxScore:quiz.queue.length, fullCount:results.filter(r=>r.correct).length, partialCount:0, zeroCount:results.filter(r=>!r.correct).length, total:quiz.queue.length, rate:0};
  const rate = sum.rate;
  $('#viewWrap').innerHTML = `<div class="quiz-shell"><div class="card result-card">
    <div class="result-score">${sum.score}<small>/ ${sum.maxScore} 分</small></div>
    <div class="result-msg">${rate>=90?'太棒了，接近满分！':rate>=70?'不错，继续保持！':rate>=60?'及格啦，继续加油！':'别灰心，用薄弱点练习巩固一下！'}</div>
    <div class="result-detail" style="flex-wrap:wrap;gap:16px 26px">
      <div>总得分 <b style="color:var(--primary)">${sum.score}/${sum.maxScore}</b></div>
      <div>完全正确 <b style="color:var(--success)">${sum.fullCount}</b></div>
      <div>部分得分 <b style="color:var(--accent)">${sum.partialCount}</b></div>
      <div>未得分 <b style="color:var(--danger)">${sum.zeroCount}</b></div>
      <div>共 <b>${sum.total}</b> 题</div>
    </div>
    <div class="btn-row" style="justify-content:center;margin-top:26px">
      <button class="btn btn-primary" id="againSame">再刷一组</button>
      <button class="btn btn-ghost" id="goWeak">薄弱点练习</button>
      <button class="btn btn-outline" id="goHome">返回总览</button>
    </div>
  </div></div>`;
  $('#againSame').addEventListener('click',()=>startQuiz(shuffle(quiz.queue),quiz.mode,quiz.title));
  $('#goWeak').addEventListener('click',()=>navigate('weak'));
  $('#goHome').addEventListener('click',()=>navigate('dashboard'));
}

/* ============================================================
 * 视图 2：刷题模式（配置）
 * ============================================================ */
function renderPracticeSetup(){
  const d = STORE.data;
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>刷题模式</h2><p>按顺序或随机练习题库中的题目，即时判分并查看解析</p></div>
  <div class="card" style="max-width:720px">
    <div class="field"><label for="pChapter">选择范围</label>
      <select id="pChapter"><option value="all">全部章节</option>${CHAPTERS.map(c=>`<option value="${c.id}">第${c.id}章 ${c.name}（${d.questions.filter(q=>q.chapter===c.id).length}题）</option>`).join('')}</select>
    </div>
    <div class="field"><label id="pTypeLabel">题型</label>
      <div class="radio-group" id="pType" role="radiogroup" aria-labelledby="pTypeLabel"><button type="button" class="radio-pill checked" role="radio" aria-checked="true" data-v="all">全部</button><button type="button" class="radio-pill" role="radio" aria-checked="false" data-v="choice">选择题</button><button type="button" class="radio-pill" role="radio" aria-checked="false" data-v="fill">填空题</button><button type="button" class="radio-pill" role="radio" aria-checked="false" data-v="solve">解答题</button></div>
    </div>
    <div class="field"><label id="pOrderLabel">出题顺序</label>
      <div class="radio-group" id="pOrder" role="radiogroup" aria-labelledby="pOrderLabel"><button type="button" class="radio-pill checked" role="radio" aria-checked="true" data-v="random">随机</button><button type="button" class="radio-pill" role="radio" aria-checked="false" data-v="seq">顺序</button></div>
    </div>
    <div class="field"><label for="pCount">题目数量</label>
      <input type="number" id="pCount" value="${STORE.data.settings.practiceCount||10}" min="1" max="100">
    </div>
    <button class="btn btn-primary" id="pStart" style="margin-top:6px">开始刷题 →</button>
  </div>`;
  bindRadio('pType'); bindRadio('pOrder');
  $('#pStart').addEventListener('click',()=>{
    let qs=[...d.questions];
    const ch=$('#pChapter').value, type=selectedRadio('pType'), order=selectedRadio('pOrder');
    const cnt=Math.max(1,parseInt($('#pCount').value)||10);
    if(ch!=='all') qs=qs.filter(q=>q.chapter==ch);
    if(type!=='all') qs=qs.filter(q=>q.type===type);
    if(order==='random') qs=shuffle(qs);
    startQuiz(qs.slice(0,cnt),'practice','刷题模式');
  });
}
function bindRadio(id){ $$('#'+id+' .radio-pill').forEach(p=>p.addEventListener('click',()=>{ $$('#'+id+' .radio-pill').forEach(x=>{ x.classList.remove('checked'); x.setAttribute('aria-checked','false'); }); p.classList.add('checked'); p.setAttribute('aria-checked','true'); })); }
function selectedRadio(id){ const el=$('#'+id+' .radio-pill.checked'); return el?el.dataset.v:''; }

/* ============================================================
 * 视图 3：章节练习
 * ============================================================ */
function renderChapter(){
  const s=calcStats();
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>章节练习</h2><p>按章节循序渐进，逐个知识点通关</p></div>
  <div class="chapter-grid">${CHAPTERS.map(c=>{
    const qs=STORE.data.questions.filter(q=>q.chapter===c.id);
    const dn=qs.filter(q=>s_done(q.id)).length;
    const pct=qs.length?Math.min(100,Math.max(0,Math.round(dn/qs.length*100))):0;
    return `<button type="button" class="chapter-card" data-ch="${c.id}" style="border-left-color:${['#4f46e5','#0ea5e9','#10b981','#f59e0b','#ec4899','#8b5cf6'][c.id-1]}">
      <span class="ch-num">CHAPTER ${c.id}</span>
      <span class="ch-title">${esc(c.name)}</span><span class="ch-desc">${esc(c.desc)}</span>
      <span class="ch-meta"><span>共 ${qs.length} 题 · 已做 ${dn} 题</span><span style="color:var(--primary);font-weight:700">${pct}%</span></span>
      <span class="ch-bar"><span class="ch-bar-fill" style="width:${pct}%"></span></span>
    </button>`;
  }).join('')}</div>`;
  $$('.chapter-card').forEach(c=>c.addEventListener('click',()=>{
    const id=+c.dataset.ch;
    const qs=STORE.data.questions.filter(q=>q.chapter===id);
    if(!qs.length){ toast('该章节暂无题目','error'); return; }
    modal('第'+id+'章 · '+chName(id),
      `<p style="color:var(--muted);margin-bottom:16px">本章共 ${qs.length} 道题（选择 ${qs.filter(q=>q.type==='choice').length} · 填空 ${qs.filter(q=>q.type==='fill').length} · 解答 ${qs.filter(q=>q.type==='solve').length}）</p>
       <div class="btn-row"><button class="btn btn-primary" id="chSeq">顺序练习</button><button class="btn btn-ghost" id="chRand">随机练习</button></div>`,
      '', true);
    $('#chSeq').addEventListener('click',()=>{closeModal();startQuiz(qs,'chapter','章节练习 · '+chName(id));});
    $('#chRand').addEventListener('click',()=>{closeModal();startQuiz(shuffle(qs),'chapter','章节练习 · '+chName(id));});
  }));
}

/* ============================================================
 * 视图 4：错题本
 * ============================================================ */
function renderWrong(){
  const d=STORE.data;
  const ids=Object.keys(d.wrong);
  let list=ids.map(id=>getQuestion(id)).filter(Boolean);
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>错题本</h2><p>共 ${list.length} 道错题，拿到满分（完全正确）后自动移出；部分得分会保留并显示具体分数</p></div>
  <div class="filter-bar">
    <select id="wChapter" aria-label="按章节筛选错题"><option value="all">全部章节</option>${CHAPTERS.map(c=>`<option value="${c.id}">第${c.id}章</option>`).join('')}</select>
    <div class="spacer"></div>
    <button class="btn btn-primary btn-sm" id="wRedo">重做全部错题</button>
    <button class="btn btn-danger btn-sm" id="wClear">清空错题本</button>
  </div>
  <div id="wrongList"></div>`;
  const drawList=(ch)=>{
    let l=list.filter(q=>ch==='all'||q.chapter==ch);
    const el=$('#wrongList');
    if(!l.length){ el.innerHTML=`<div class="card"><div class="empty"><div class="empty-ico">✓</div><p>暂无错题，保持得很好！</p></div></div>`; return; }
    el.innerHTML=`<div class="list">${l.map((q,i)=>`<div class="list-item">
      <div class="li-num">${i+1}</div>
      <div class="li-body"><div class="li-title">${mhtml(q.stem)}</div>
        <div class="li-sub"><span class="tag ch">${esc(chName(q.chapter))}</span><span class="tag kp">${esc(kpName(q.kp))}</span>错 ${d.wrong[q.id].count} 次 · ${fmtTime(d.wrong[q.id].lastTs)}${d.wrong[q.id].lastMaxScore!==undefined ? ` · 上次得分 <b>${d.wrong[q.id].lastEarned}/${d.wrong[q.id].lastMaxScore}</b>${d.wrong[q.id].lastCorrect===false ? '（未完全正确）' : ''}` : ''}</div></div>
      <button class="btn btn-outline btn-sm" data-redo="${q.id}">重做</button>
      <button class="btn btn-danger btn-sm" data-del="${q.id}">移除</button>
    </div>`).join('')}</div>`;
    $$('[data-redo]').forEach(b=>b.addEventListener('click',()=>startQuiz([getQuestion(b.dataset.redo)],'wrong','错题本重做')));
    $$('[data-del]').forEach(b=>b.addEventListener('click', async ()=>{
      delete d.wrong[b.dataset.del];
      updateBadges(); renderWrong();
      try{
        await STORE.savePartition('wrong');
        updateSaveStatus();
        toast('已移除','success');
      }catch(err){ handleSaveError(err,'错题本保存失败'); }
    }));
  };
  drawList('all');
  $('#wChapter').addEventListener('change',e=>drawList(e.target.value));
  $('#wRedo').addEventListener('click',()=>{ if(!list.length){toast('暂无错题','error');return;} startQuiz(shuffle(list),'wrong','错题本重做'); });
  $('#wClear').addEventListener('click',()=>{
    if(!list.length){toast('错题本已空');return;}
    modal('清空错题本','<p>确定清空全部错题记录吗？此操作不可撤销。</p>','<button class="btn btn-outline" data-close>取消</button><button class="btn btn-danger" id="confirmClear">确认清空</button>');
    $('#confirmClear').addEventListener('click', async ()=>{
      d.wrong={};
      updateBadges(); closeModal(); renderWrong();
      try{
        await STORE.savePartition('wrong');
        updateSaveStatus();
        toast('已清空','success');
      }catch(err){ handleSaveError(err,'错题本保存失败'); }
    });
  });
}

/* ============================================================
 * 视图 5：薄弱点练习（按知识点薄弱度抽题，不只抽做错的题）
 * ============================================================ */
function renderWeak(){
  const weak=calcWeak();
  const d=STORE.data;
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>薄弱点练习</h2><p>按知识点薄弱程度抽题，不只抽做错的题；优先攻克最薄弱的环节</p></div>
  ${weak.length ? `
  <div class="card weak-summary-card">
    <div class="section-title"><span class="bar" style="background:var(--danger)"></span>薄弱度分析</div>
    <p style="font-size:13px;color:var(--muted)">薄弱分综合了各知识点的错误率与错题堆积数量，分数越高越需要重点突破；练习会按知识点薄弱程度抽题，不只抽做错的题。</p>
  </div>
  <div class="btn-row" style="margin-bottom:18px">
    <button class="btn btn-primary" id="weakTop3">练习最薄弱 3 个知识点</button>
    <button class="btn btn-ghost" id="weakAll">练习全部薄弱题</button>
  </div>
  <div>${weak.map((w,i)=>{
    const color=w.score>=60?'var(--danger)':w.score>=35?'var(--accent)':'var(--success)';
    const level=w.score>=60?'高':w.score>=35?'中':'低';
    const lvCls=w.score>=60?'level-high':w.score>=35?'level-mid':'level-low';
    return `<div class="weak-item"><div class="weak-head">
      <div class="weak-name">${i+1}. ${esc(w.name)} <span class="tag ch">${esc(chName(w.chapter))}</span></div>
      <span class="weak-level ${lvCls}">薄弱度 ${level} · ${w.score}</span>
    </div>
    <div class="weak-bar"><div class="weak-bar-fill" style="width:${w.score}%;background:${color}"></div></div>
    <div class="weak-stats"><span>正确率 ${w.total?Math.round(w.right/w.total*100):0}%</span><span>作答 ${w.total} 次</span><span>答对 ${w.right} 次</span><span>错题堆积 ${w.wrongRelated}</span></div>
    <button class="btn btn-outline btn-sm" data-wk="${w.id}" style="margin-top:10px">只刷这个知识点</button>
  </div>`;
  }).join('')}</div>` : `<div class="card"><div class="empty"><div class="empty-ico">◎</div><p>还没有薄弱知识点数据<br>先去做题，系统会自动分析你的薄弱环节</p><button class="btn btn-primary" data-go="practice" style="margin-top:16px">去刷题</button></div></div>`}`;

  const getQs=(kps)=>shuffle(d.questions.filter(q=>kps.includes(q.kp)));
  const b3=$('#weakTop3'); if(b3) b3.addEventListener('click',()=>{
    const qs=getQs(weak.slice(0,3).map(w=>w.id)); startQuiz(qs,'weak','薄弱点练习 · 薄弱Top3');
  });
  const ba=$('#weakAll'); if(ba) ba.addEventListener('click',()=>{
    const qs=getQs(weak.map(w=>w.id)); startQuiz(qs,'weak','薄弱点练习 · 全部薄弱点');
  });
  $$('[data-wk]').forEach(b=>b.addEventListener('click',()=>{
    const qs=getQs([b.dataset.wk]); startQuiz(qs,'weak','薄弱点练习 · '+kpName(b.dataset.wk));
  }));
  $$('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));
}

/* ============================================================
 * 视图 6：知识点总结
 * ============================================================ */
function renderKnowledge(){
  const d=STORE.data;
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>知识点总结</h2><p>六大章节 ${KNOWLEDGE_POINTS.length} 个核心知识点，含要点、易错提示与掌握度</p></div>
  ${CHAPTERS.map(c=>{
    const kps=KNOWLEDGE_POINTS.filter(k=>k.chapter===c.id);
    return `<div style="margin-bottom:26px"><h3 class="section-title"><span class="bar"></span>第${c.id}章 ${esc(c.name)}</h3>
    <div class="kp-grid">${kps.map(k=>{
      const m=d.mastery[k.id]||{right:0,total:0};
      const pct=m.total?Math.min(100,Math.max(0,Math.round(m.right/m.total*100))):0;
      const cnt=kpQuestionCount(k.id);
      return `<div class="kp-card ${cnt===0?'no-practice':''}">
        <h4>${esc(k.name)} ${cnt===0?'<span class="tag no-practice">暂无配套练习</span>':`<span class="tag kp">${pct?pct+'%':'未练'}</span>`}</h4>
        <div class="kp-summary">${mhtml(k.summary)}</div>
        <div class="kp-content">${mhtml(k.content)}</div>
        <div class="kp-key">🔑 关键：${mhtml(k.key)}</div>
        <div class="kp-mistake">⚠ 易错：${mhtml(k.mistake)}</div>
        ${cnt===0?'<div class="kp-nopractice">暂无配套练习，仅提供知识讲解；请先结合背诵掌握，待题库补充后再练习。</div>':''}
        <div class="kp-mastery"><span>掌握度</span><div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${pct>=70?'var(--success)':pct>=40?'var(--accent)':'var(--danger)'}"></div></div><span>${m.right}/${m.total}</span></div>
      </div>`;
    }).join('')}</div></div>`;
  }).join('')}`;
}

/* ============================================================
 * 视图 7：背知识点（翻转卡片）
 * ============================================================ */
let reciteIdx=0, reciteFlipped=false;
function renderRecite(){
  const list=KNOWLEDGE_POINTS;
  if(reciteIdx>=list.length) reciteIdx=0;
  const k=list[reciteIdx], d=STORE.data;
  const known=d.recite[k.id]==='known';
  const knownCount=list.filter(item=>d.recite[item.id]==='known').length;
  const recitePct=list.length?Math.min(100,Math.max(0,Math.round(knownCount/list.length*100))):0;
  const cnt=kpQuestionCount(k.id);
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>背知识点</h2><p>点击或按 Enter/Space 翻转卡片查看详细内容，适合快速记忆核心考点</p></div>
  <div class="recite-wrap">
    <button type="button" class="flashcard ${reciteFlipped?'flipped':''}" id="flashcard" aria-expanded="${reciteFlipped?'true':'false'}" aria-label="知识点卡片：${esc(k.name)}，${reciteFlipped?'点击翻回正面':'点击翻转查看详细内容'}">
      <span class="fc-chapter">第${k.chapter}章 · ${esc(chName(k.chapter))}</span>
      <span class="fc-name">${mhtml(k.name)}</span>
      <span class="fc-summary">${mhtml(k.summary)}</span>
      <span class="fc-detail">
        <span class="fc-content">${mhtml(k.content)}</span>
        <span class="kp-key" style="display:block;margin-bottom:8px">🔑 ${mhtml(k.key)}</span>
        <span class="kp-mistake" style="display:block">⚠ ${mhtml(k.mistake)}</span>
      </span>
      <span class="fc-hint">${reciteFlipped?'点击翻回正面':'点击卡片翻转查看答案 ↓'}</span>
      ${cnt===0?'<span class="fc-nopractice">暂无配套练习 · 仅知识讲解</span>':''}
    </button>
    <div class="recite-nav">
      <button class="btn btn-outline" id="rcPrev">← 上一个</button>
      <span class="recite-counter">${reciteIdx+1} / ${list.length} ${known?'· <span style="color:var(--success)">已掌握</span>':''}</span>
      <button class="btn btn-outline" id="rcNext">下一个 →</button>
    </div>
    <div class="btn-row" style="justify-content:center;margin-top:20px">
      <button class="btn ${known?'btn-success':'btn-outline'}" id="rcKnow">${known?'✓ 已掌握':'标记已掌握'}</button>
      <button class="btn btn-outline" id="rcUnknown">${d.recite[k.id]==='unknown'?'✕ 未掌握':'标记为未掌握'}</button>
    </div>
    <div style="margin-top:24px;font-size:13px;color:var(--muted)">
      已掌握 ${knownCount} / ${list.length} 个知识点
      <div class="progress-bar" style="margin-top:8px"><div class="progress-fill" style="width:${recitePct}%"></div></div>
    </div>
  </div>`;
  $('#flashcard').addEventListener('click',()=>{ reciteFlipped=!reciteFlipped; renderRecite(); const f=$('#flashcard'); if(f) f.focus(); });
  $('#rcPrev').addEventListener('click',()=>{ reciteIdx=(reciteIdx-1+list.length)%list.length; reciteFlipped=false; renderRecite(); const b=$('#rcPrev'); if(b) b.focus(); });
  $('#rcNext').addEventListener('click',()=>{ reciteIdx=(reciteIdx+1)%list.length; reciteFlipped=false; renderRecite(); const b=$('#rcNext'); if(b) b.focus(); });
  $('#rcKnow').addEventListener('click', async ()=>{
    d.recite[k.id]='known'; renderRecite();
    try{
      await STORE.savePartition('recite');
      updateSaveStatus();
      toast('已标记为掌握','success');
    }catch(err){ handleSaveError(err,'背诵标记保存失败'); }
  });
  $('#rcUnknown').addEventListener('click', async ()=>{
    d.recite[k.id]='unknown'; renderRecite();
    try{
      await STORE.savePartition('recite');
      updateSaveStatus();
    }catch(err){ handleSaveError(err,'背诵标记保存失败'); }
  });
}

/* ============================================================
 * 视图 8：随机组卷 + 自动判分
 * ============================================================ */
/* ============================================================
 * 视图 8：随机组卷 + 判分（贴合浙江专升本高数真题结构）
 * ============================================================ */
// 真题结构：满分150分 / 26题。单选5×4=20，填空10×4=40，计算8(前4×7+后4×8)=60，综合3×10=30
const EXAM_SECTIONS = [
  { key:'choice', name:'单选题', count:5,  type:'choice', per:4 },
  { key:'fill',   name:'填空题', count:10, type:'fill',   per:4 },
  { key:'calc',   name:'计算题', count:8,  type:'solve',  per:null },
  { key:'comp',   name:'综合题', count:3,  type:'solve',  per:10 }
];
// 各章分值权重（据2026真题各章总分占比：函数极限31、微分51、积分35、微分方程11、级数14、向量8）
const EXAM_CH_WEIGHT = {1:31, 2:51, 3:35, 4:11, 5:14, 6:8};
// 难度配额权重：易:中:难 = 2:5:3；综合题不设基础档、偏难
const EXAM_DIFF_WEIGHT = {
  choice:{1:2,2:5,3:3}, fill:{1:2,2:5,3:3},
  calc:{1:2,2:5,3:3},   comp:{1:0,2:3,3:7}
};
let exam=null, examMode='real';
/* ---------- 作答进度自动保存与草稿恢复 ---------- */
let draftTimer=null, autosaveTipEl=null, autosaveTipTimer=null, lastAutoSaveTipAt=0;
function hasExamWork(ex){
  if(!ex) return false;
  const ans=ex.answers||{};
  if(Object.keys(ans).some(k=>{ const v=ans[k]; return v!==undefined && v!==null && String(v).trim()!==''; })) return true;
  if(Object.keys(ex.selfEval||{}).length) return true;
  if(Object.keys(ex.revealed||{}).some(k=>ex.revealed[k])) return true;
  return false;
}
function hasQuizWork(q){
  if(!q || q.finished) return false;
  const ans=q.answers||{};
  if(Object.keys(ans).some(k=>{ const v=ans[k]; return v!==undefined && v!==null && String(v).trim()!==''; })) return true;
  if(Object.keys(q.results||{}).length) return true;
  if(Object.keys(q.pendingResult||{}).length) return true;
  if(Object.keys(q.revealed||{}).some(k=>q.revealed[k])) return true;
  if(Object.keys(q.selfEval||{}).length) return true;
  return false;
}
// 退出练习：有作答时确认，未作答时直接回到学习总览；返回键与退出按钮共用
function exitQuizWithConfirm(){
  if(currentView==='quiz' && quiz && !quiz.finished && hasQuizWork(quiz)){
    if(!confirm('当前练习尚未完成，确定退出吗？已作答内容将不会保留。')) return false;
  }
  return navigate('dashboard');
}
function showAutoSaveTip(){
  const t=Date.now();
  if(t-lastAutoSaveTipAt<5000) return; // 节流，避免每次输入都提示
  lastAutoSaveTipAt=t;
  if(!autosaveTipEl){
    autosaveTipEl=document.createElement('div');
    autosaveTipEl.className='autosave-tip';
    autosaveTipEl.textContent='已自动保存';
    document.body.appendChild(autosaveTipEl);
  }
  autosaveTipEl.classList.add('show');
  if(autosaveTipTimer) clearTimeout(autosaveTipTimer);
  autosaveTipTimer=setTimeout(()=>{ autosaveTipTimer=null; if(autosaveTipEl) autosaveTipEl.classList.remove('show'); }, 1400);
}
// 输入/选择时防抖保存（500ms），避免频繁写 localStorage
function scheduleDraftSave(){
  if(!exam || exam.submitted || !window.ExamDraft) return;
  if(draftTimer) clearTimeout(draftTimer);
  draftTimer=setTimeout(()=>{ draftTimer=null; flushDraftSave(); }, 500);
}
// 同步落盘：供防抖到期、切后台、离开页面、路由跳转时调用
function flushDraftSave(opts){
  if(draftTimer){ clearTimeout(draftTimer); draftTimer=null; }
  if(!exam || exam.submitted || !window.ExamDraft) return { ok:false };
  if(currentView!=='exam') return { ok:false };
  if(!exam.questions || !exam.questions.length) return { ok:false };
  const r=window.ExamDraft.saveSync(exam, { title: exam._paperTitle });
  if(r.ok && !r.skipped && !(opts && opts.silent)) showAutoSaveTip();
  return r;
}
// 原生画板每次落笔结束/关闭时触发原考试草稿保存，保证画板未关闭也能拿到最新笔迹
window.flushExamDraftForScratchpad = function(){ return flushDraftSave({ silent: true }); };
function markExamQuestion(el){
  if(!exam || !el || !el.closest) return;
  const box=el.closest('.exam-q');
  if(!box) return;
  const n=+box.dataset.eq;
  if(!Number.isNaN(n)) exam.currentIndex=n;
}
function draftProgress(d){
  const total=(d.questions||[]).length;
  const filled=Object.keys(d.answers||{}).filter(k=>{ const v=d.answers[k]; return v!==undefined && v!==null && String(v).trim()!==''; }).length;
  return { filled, total };
}
// 恢复草稿：还原题目顺序、已填答案、当前题号与草稿纸快照（不自动提交）
function resumeDraft(draft){
  if(!draft || !Array.isArray(draft.questions) || !draft.questions.length){ toast('草稿数据不完整，无法恢复','error'); return false; }
  if(draft.scratchpad && window.Scratchpad && window.Scratchpad.restoreSnapshot){
    try{ window.Scratchpad.restoreSnapshot(draft.scratchpad); }catch(e){}
  }
  exam={
    questions:draft.questions.map(q=>Object.assign({},q)),
    answers:Object.assign({},draft.answers||{}),
    selfEval:Object.assign({},draft.selfEval||{}),
    revealed:Object.assign({},draft.revealed||{}),
    mode:draft.mode||'real',
    full:draft.full||draft.questions.reduce((s,q)=>s+(q.examScore||0),0),
    submitted:false,
    paperId:draft.paperId||null,
    startedAt:draft.startedAt||now(),
    currentIndex:draft.currentIndex||0,
    _draftKey:draft.key,
    _paperTitle:draft.title,
    paperSavePromise:Promise.resolve()
  };
  examMode=exam.mode;
  currentView='exam';
  syncDesktopNav('exam');
  syncMobileNav('exam');
  $('#topbarTitle').textContent=VIEW_TITLES.exam;
  $('#sidebar').classList.remove('open');
  renderExam();
  window.scrollTo(0,0);
  const idx=exam.currentIndex||0;
  if(idx>0) setTimeout(()=>{ const el=document.querySelector('.exam-q[data-eq="'+idx+'"]'); if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth',block:'center'}); }, 60);
  flushDraftSave({silent:true});
  toast('已恢复上次作答进度','success');
  return true;
}
window.resumeExamDraft = resumeDraft;

function showDraftResumeModal(draft, onFresh){
  if(!draft) return;
  const p=draftProgress(draft);
  modal('恢复未完成的作答',
    `<p style="font-size:14px;line-height:1.9">检测到未完成的作答，是否继续上次作答？</p>
     <div style="background:var(--bg);border-radius:9px;padding:10px 12px;font-size:13px;color:var(--muted);line-height:1.8">
       <div><b style="color:var(--text)">${esc(draft.title||'未命名试卷')}</b></div>
       <div>已作答 ${p.filled} / ${p.total} 题 · 最近更新 ${fmtTime(draft.updatedAt)}</div>
     </div>`,
    `<button class="btn btn-outline" id="draftGiveUp">放弃草稿重新开始</button><button class="btn btn-primary" id="draftResumeGo">继续作答</button>`);
  $('#draftResumeGo').addEventListener('click',()=>{ closeModal(); resumeDraft(draft); });
  $('#draftGiveUp').addEventListener('click',()=>{
    closeModal();
    if(window.ExamDraft) window.ExamDraft.remove(draft.key);
    toast('已放弃草稿','success');
    if(typeof onFresh==='function') onFresh();
    else if(currentView!=='exam') navigate('exam');
    else renderExamSetup();
  });
}

// 最大余数法：按权重把 total 个名额整数分配给各章
function largestRemainder(total, weights){
  const keys=Object.keys(weights).filter(k=>weights[k]>0);
  const sum=keys.reduce((s,k)=>s+weights[k],0);
  if(!sum||total<=0) return {};
  const raw=keys.map(k=>({k,exact:total*weights[k]/sum}));
  const res={};
  raw.forEach(x=>res[x.k]=Math.floor(x.exact));
  let left=total-raw.reduce((s,x)=>s+Math.floor(x.exact),0);
  raw.sort((a,b)=>(b.exact-Math.floor(b.exact))-(a.exact-Math.floor(a.exact)));
  for(let i=0;i<left;i++) res[raw[i%raw.length].k]++;
  return res;
}
// 按难度权重无放回抽取 n 题
function pickWeighted(pool,n,secKey){
  const dw=EXAM_DIFF_WEIGHT[secKey]||{1:2,2:5,3:3};
  const items=pool.map(q=>({q,w:dw[q.difficulty]||1}));
  const picked=[];
  for(let i=0;i<n&&items.length;i++){
    const sum=items.reduce((s,x)=>s+x.w,0);
    let r=Math.random()*sum, idx=items.length-1;
    for(let j=0;j<items.length;j++){ r-=items[j].w; if(r<=0){idx=j;break;} }
    picked.push(items[idx].q); items.splice(idx,1);
  }
  return picked;
}
// 按「章节 × 难度」二维配额矩阵抽一类题，同时贴合章节分值占比与难度比
function pickSection(pool,count,secKey){
  const dw=EXAM_DIFF_WEIGHT[secKey]||{1:2,2:5,3:3};
  const chQ=largestRemainder(count,EXAM_CH_WEIGHT);   // 各章应抽数量
  const dQ=largestRemainder(count,dw);                // 各难度应抽数量
  // 构造 (章,难度) 目标矩阵，用最大余数法把 count 分配到各格
  const cells=[];
  Object.keys(chQ).forEach(ch=>Object.keys(dQ).forEach(d=>{
    const exact=chQ[ch]*dQ[d]/count;
    cells.push({ch:+ch,d:+d,exact,base:Math.floor(exact)});
  }));
  const quota={}; let assigned=0;
  cells.forEach(c=>{quota[c.ch+'_'+c.d]=c.base;assigned+=c.base;});
  const byRem=cells.slice().sort((a,b)=>(b.exact-b.base)-(a.exact-a.base));
  let left=count-assigned;
  for(let i=0;i<left;i++){const c=byRem[i%byRem.length];quota[c.ch+'_'+c.d]++;}
  // 第一遍：按矩阵格子抽题
  const out=[],used=new Set();
  cells.forEach(c=>{
    const need=quota[c.ch+'_'+c.d]; if(!need)return;
    shuffle(pool.filter(q=>q.chapter===c.ch&&q.difficulty===c.d&&!used.has(q.id)))
      .slice(0,need).forEach(q=>{used.add(q.id);out.push(q);});
  });
  // 补缺：某格题库不足时，先补难度档、再补章节，均不超总量
  Object.keys(dQ).forEach(d=>{
    const need=Math.min(dQ[d]-out.filter(q=>q.difficulty===+d).length,count-out.length);
    if(need>0) shuffle(pool.filter(q=>q.difficulty===+d&&!used.has(q.id)))
      .slice(0,need).forEach(q=>{used.add(q.id);out.push(q);});
  });
  Object.keys(chQ).forEach(ch=>{
    const need=Math.min(chQ[ch]-out.filter(q=>q.chapter===+ch).length,count-out.length);
    if(need>0) shuffle(pool.filter(q=>q.chapter===+ch&&!used.has(q.id)))
      .slice(0,need).forEach(q=>{used.add(q.id);out.push(q);});
  });
  // 兜底
  if(out.length<count) shuffle(pool.filter(q=>!used.has(q.id)))
    .slice(0,count-out.length).forEach(q=>{used.add(q.id);out.push(q);});
  return out;
}
function buildRealExam(){
  const pool=[...STORE.data.questions], used=new Set(), qs=[];
  EXAM_SECTIONS.forEach(sec=>{
    const cand=pool.filter(q=>q.type===sec.type&&!used.has(q.id));
    pickSection(cand,sec.count,sec.key).forEach((q,i)=>{
      used.add(q.id);
      const score=sec.key==='calc'?(i<4?7:8):sec.per;
      qs.push({...q,examScore:score,examSection:sec.name,autoJudge:sec.type!=='solve'});
    });
  });
  return qs;
}
function buildCustomExam(cfg){
  const pool=[...STORE.data.questions], used=new Set(), qs=[];
  const defs=[
    {key:'choice',name:'单选题',type:'choice',count:cfg.choice,per:4},
    {key:'fill',name:'填空题',type:'fill',count:cfg.fill,per:4},
    {key:'calc',name:'计算题',type:'solve',count:cfg.calc,per:7},
    {key:'comp',name:'综合题',type:'solve',count:cfg.comp,per:10}
  ];
  defs.forEach(sec=>{
    if(!sec.count)return;
    let cand=pool.filter(q=>q.type===sec.type&&!used.has(q.id));
    if(cfg.ch!=='all') cand=cand.filter(q=>q.chapter===+cfg.ch);
    if(cfg.diff!=='all') cand=cand.filter(q=>q.difficulty===+cfg.diff);
    pickWeighted(cand,sec.count,sec.key).forEach(q=>{
      used.add(q.id);
      qs.push({...q,examScore:sec.per,examSection:sec.name,autoJudge:sec.type!=='solve'});
    });
  });
  return qs;
}
function renderExamSetup(){
  document.body.classList.remove('exam-answering');
  syncMobileNav('exam');
  const d=STORE.data, isReal=examMode==='real';
  // 检测未完成草稿：在组卷页展示继续/放弃入口（不打断当前操作）
  const dLatest = window.ExamDraft ? (window.ExamDraft.list()[0] || null) : null;
  const dProg = dLatest ? draftProgress(dLatest) : null;
  const draftBanner = dLatest ? `<div class="card draft-banner" style="max-width:860px;border-left:4px solid var(--primary)">
    <div style="flex:1;min-width:0">
      <div style="font-weight:700;margin-bottom:4px">检测到未完成的作答，是否继续上次作答？</div>
      <div style="font-size:12.5px;color:var(--muted)">${esc(dLatest.title||'未命名试卷')} · 已作答 ${dProg.filled}/${dProg.total} 题 · 更新于 ${fmtTime(dLatest.updatedAt)}</div>
    </div>
    <div class="btn-row" style="margin:0;flex:none">
      <button class="btn btn-primary btn-sm" id="draftBannerResume">继续作答</button>
      <button class="btn btn-outline btn-sm" id="draftBannerDiscard">放弃草稿重新开始</button>
    </div>
  </div>` : '';
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>随机组卷</h2><p>按浙江专升本高等数学真题结构组卷，满分150分，交卷后自动判分</p></div>
  ${draftBanner}
  <div class="card" style="max-width:860px">
    <div class="radio-group" style="margin-bottom:20px" id="eMode" role="radiogroup" aria-label="组卷模式">
      <button type="button" class="radio-pill ${isReal?'checked':''}" role="radio" aria-checked="${isReal?'true':'false'}" data-v="real">真题模式（推荐）</button>
      <button type="button" class="radio-pill ${!isReal?'checked':''}" role="radio" aria-checked="${!isReal?'true':'false'}" data-v="custom">自由组卷</button>
    </div>
    ${isReal ? `
    <div style="background:var(--bg);border-radius:10px;padding:16px;margin-bottom:18px">
      <h3 class="section-title" style="margin-top:0"><span class="bar"></span>浙江专升本高数 · 标准试卷结构</h3>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="color:var(--muted);text-align:left"><th>题型</th><th>题量</th><th>单题分值</th><th>小计</th></tr></thead>
        <tbody>
          <tr><td data-label="题型">单选题</td><td data-label="题量">5 题</td><td data-label="单题分值">4 分</td><td data-label="小计"><b>20 分</b></td></tr>
          <tr><td data-label="题型">填空题</td><td data-label="题量">10 题</td><td data-label="单题分值">4 分</td><td data-label="小计"><b>40 分</b></td></tr>
          <tr><td data-label="题型">计算题</td><td data-label="题量">8 题</td><td data-label="单题分值">前4题7分 · 后4题8分</td><td data-label="小计"><b>60 分</b></td></tr>
          <tr><td data-label="题型">综合题</td><td data-label="题量">3 题</td><td data-label="单题分值">10 分</td><td data-label="小计"><b>30 分</b></td></tr>
          <tr style="border-top:2px solid var(--border);font-weight:700"><td data-label="题型">合计</td><td data-label="题量">26 题</td><td data-label="单题分值">—</td><td data-label="小计" style="color:var(--primary)">150 分</td></tr>
        </tbody>
      </table>
      <p style="font-size:12px;color:var(--muted);margin:12px 0 0">章节配比：函数极限连续约21% · 微分34% · 积分23% · 级数9% · 微分方程7% · 向量6%；难度比 易:中:难 ≈ 2:5:3。客观题60分自动判分，主观题90分对照答案自评。</p>
    </div>
    <div class="btn-row" style="margin-top:4px">
      <button class="btn btn-primary" id="eStart">生成真题试卷 →</button>
      <button class="btn btn-outline" id="eStartAI">✦ AI 组卷</button>
    </div>
    <p class="set-hint" style="margin-top:10px">AI 组卷：按真题标准结构（26 题 / 150 分）调用「设置 → 高级 / 开发者设置 → AI 接口配置」中的接口智能出题，结果会严格校验完整性和题型数量，不合格会提示重新生成。</p>
    ` : `
    <div class="exam-config">
      <div class="field"><label for="eChoice">单选题（每题4分）</label><input type="number" id="eChoice" value="5" min="0" max="20"></div>
      <div class="field"><label for="eFill">填空题（每题4分）</label><input type="number" id="eFill" value="10" min="0" max="20"></div>
      <div class="field"><label for="eCalc">计算题（每题7分）</label><input type="number" id="eCalc" value="4" min="0" max="15"></div>
      <div class="field"><label for="eComp">综合题（每题10分）</label><input type="number" id="eComp" value="2" min="0" max="10"></div>
    </div>
    <div class="exam-config" style="margin-top:12px">
      <div class="field"><label for="eChapter">章节范围</label><select id="eChapter"><option value="all">全部章节</option>${CHAPTERS.map(c=>`<option value="${c.id}">第${c.id}章</option>`).join('')}</select></div>
      <div class="field"><label for="eDiff">难度</label><select id="eDiff"><option value="all">不限</option><option value="1">基础</option><option value="2">中等</option><option value="3">较难</option></select></div>
    </div>
    <div class="btn-row" style="margin-top:16px">
      <button class="btn btn-primary" id="eStart">生成试卷 →</button>
      <button class="btn btn-outline" id="eStartAI">✦ AI 组卷</button>
    </div>
    <p class="set-hint" style="margin-top:10px">AI 组卷：按真题标准结构（26 题 / 150 分）调用「设置 → 高级 / 开发者设置 → AI 接口配置」中的接口智能出题。</p>
    `}
    ${d.examHistory.length?`<div style="margin-top:24px"><h3 class="section-title"><span class="bar"></span>历史成绩</h3><div class="list">${d.examHistory.slice(0,5).map(h=>`<div class="list-item"><div class="li-num">${h.score}</div><div class="li-body"><div class="li-title">得分 ${h.score}/${h.full||100} 分 · ${h.right}/${h.total} 题正确</div><div class="li-sub">${fmtTime(h.ts)}</div></div></div>`).join('')}</div></div>`:''}
  </div>`;
  $('#eMode').addEventListener('click',e=>{
    const p=e.target.closest('.radio-pill'); if(!p)return;
    examMode=p.dataset.v; renderExamSetup();
  });
  if(dLatest){
    $('#draftBannerResume').addEventListener('click',()=>{ resumeDraft(dLatest); });
    $('#draftBannerDiscard').addEventListener('click',()=>{
      if(!confirm('确定放弃未完成的作答草稿吗？此操作不可恢复。')) return;
      if(window.ExamDraft) window.ExamDraft.remove(dLatest.key);
      toast('已放弃草稿','success');
      renderExamSetup();
    });
  }
  $('#eStart').addEventListener('click',()=>{
    // 开始新试卷前，若内存里还有未提交的旧试卷先落盘，避免丢失
    if(exam && !exam.submitted && exam.questions && exam.questions.length) flushDraftSave({silent:true});
    let qs;
    if(examMode==='real') qs=buildRealExam();
    else{
      const cfg={choice:parseInt($('#eChoice').value)||0,fill:parseInt($('#eFill').value)||0,calc:parseInt($('#eCalc').value)||0,comp:parseInt($('#eComp').value)||0,ch:$('#eChapter').value,diff:$('#eDiff').value};
      if(cfg.choice+cfg.fill+cfg.calc+cfg.comp===0){toast('请至少选择一道题','error');return;}
      qs=buildCustomExam(cfg);
    }
    if(!qs.length){toast('没有符合条件的题目','error');return;}
    exam={questions:qs,answers:{},selfEval:{},revealed:{},mode:examMode,full:qs.reduce((s,q)=>s+q.examScore,0),submitted:false,paperId:null,startedAt:now(),currentIndex:0,_draftKey:null,_paperTitle:null};
    // 自动保存试卷快照：组卷成功即写入，即使未作答也会出现在「试卷历史」
    exam.paperSavePromise = window.HistoryModule
      ? window.HistoryModule.savePaper(qs, examMode).then(p=>{ exam.paperId=p.id; exam._paperTitle=p.title; flushDraftSave({silent:true}); return p; })
        .catch(()=>toast('试卷快照保存失败，作答记录可能无法归档','error'))
      : Promise.resolve();
    renderExam();
    flushDraftSave({silent:true}); // 进入答题即建立 in_progress 草稿（pending key，paperId 就绪后迁移）
  });
  $('#eStartAI').addEventListener('click',startAIExam);
}
/* 通用：调用已配置的 OpenAI 兼容接口并解析 JSON 数组 */
async function callAIJSON(prompt, sys){
  const st=STORE.data.settings;
  const base=String(st.apiBaseUrl||'').trim().replace(/\/+$/,'');
  if(!base||!st.apiKey) throw new Error('请先在「设置 → 高级 / 开发者设置 → AI 接口配置」中填写接口地址与 API Key');
  const model=String(st.apiModel||'').trim()||'gpt-4o-mini';
  const res=await fetch(base+'/chat/completions',{
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+st.apiKey},
    body:JSON.stringify({model,temperature:0.7,messages:[{role:'system',content:sys},{role:'user',content:prompt}]})
  });
  if(!res.ok) throw new Error('HTTP '+res.status);
  const json=await res.json();
  const content=json&&json.choices&&json.choices[0]&&json.choices[0].message&&json.choices[0].message.content;
  if(!content) throw new Error('返回内容为空');
  let text=String(content).trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();
  const s=text.indexOf('['), e=text.lastIndexOf(']');
  if(s>=0&&e>s) text=text.slice(s,e+1);
  try{ return JSON.parse(text); }
  catch(err){ throw new Error('返回内容不是有效 JSON'); }
}
/* AI 组卷：按真题标准结构用 AI 接口生成整套试卷 */
async function generateExamViaAPI(){
  const sys='你是浙江专升本高等数学命题专家。只输出 JSON 数组，不要输出解释或 Markdown 代码块。所有数学表达式使用纯文本 Unicode 数学符号，禁止输出任何 LaTeX 命令。';
  const prompt=`请按浙江专升本高等数学真题结构组一套完整试卷，共 26 题：
- 单选题 5 题（每题 4 分）
- 填空题 10 题（每题 4 分）
- 计算题 8 题（每题 7~8 分）
- 综合题 3 题（每题 10 分）
覆盖章节：第1章函数极限连续、第2章导数与微分、第3章积分及其应用、第4章微分方程、第5章无穷级数、第6章向量代数与空间解析几何。
每题一个 JSON 对象，字段：type（choice/fill/solve 之一）、section（单选题/填空题/计算题/综合题 之一）、stem（题干）、options（选择题为 4 个选项的字符串数组，不要带 A./B./C./D. 前缀；非选择题为 null）、answer（选择题填 A/B/C/D；填空题填最终答案；解答题填答案要点）、analysis（详细解析，解答题给出关键步骤）、chapter（1-6 的整数）、difficulty（1-3 的整数）。
排版要求：数学式用纯文本 Unicode（如 f(x)、x²、√(x+1)、π、lim(x→0)、a/b、∫、≤、≥、∞），不要使用 LaTeX（禁止反斜杠命令、$、\\( \\) 等标记）。要求中文出题、数学内容正确。只输出 JSON 数组。`;
  const arr=await callAIJSON(prompt, sys);
  const checked = AI_ASSIST.validateAIExamPaper
    ? AI_ASSIST.validateAIExamPaper(arr)
    : { ok:false, errors:['AI 结果校验模块未加载'] };
  if(!checked.ok){
    const first = checked.errors && checked.errors[0] ? checked.errors[0] : '返回格式不符合标准卷要求';
    const more = checked.errors && checked.errors.length > 1 ? '（共 ' + checked.errors.length + ' 项问题）' : '';
    throw new Error('组卷结果不完整或格式错误：' + first + more + '，请重新生成');
  }
  return checked.questions;
}
async function startAIExam(){
  const st=STORE.data.settings;
  if(!(st.apiKey&&st.apiBaseUrl)){ toast('请先在「设置 → 高级 / 开发者设置 → AI 接口配置」中填写 API Base URL 与 API Key','error'); return; }
  const btn=$('#eStartAI');
  if(btn){ btn.disabled=true; btn.textContent='AI 正在组卷…'; }
  try{
    const qs=await generateExamViaAPI();
    exam={questions:qs,answers:{},selfEval:{},revealed:{},mode:'ai',full:qs.reduce((s,q)=>s+q.examScore,0),submitted:false,paperId:null,startedAt:now(),currentIndex:0,_draftKey:null,_paperTitle:null};
    exam.paperSavePromise = window.HistoryModule
      ? window.HistoryModule.savePaper(qs, 'ai').then(p=>{ exam.paperId=p.id; exam._paperTitle=p.title; flushDraftSave({silent:true}); return p; })
        .catch(()=>toast('试卷快照保存失败，作答记录可能无法归档','error'))
      : Promise.resolve();
    renderExam();
    flushDraftSave({silent:true});
    toast('AI 组卷完成并通过完整性校验，共 '+qs.length+' 题','success');
  }catch(e){
    toast('AI 组卷失败：'+(e&&e.message?e.message:'请检查接口配置'),'error');
    if(btn){ btn.disabled=false; btn.textContent='✦ AI 组卷'; }
  }
}
function renderExam(){
  document.body.classList.add('exam-answering');
  syncMobileNav('exam');
  const q=exam.questions;
  const secNames=['单选题','填空题','计算题','综合题'];
  const secCn=['一','二','三','四'];
  const scoreOf=sec=>sec==='计算题'?'(前4题每题7分，后4题每题8分)':sec==='综合题'?'(每题10分)':'(每题4分)';
  const hasAi = exam.mode==='ai' || q.some(item=>item && item.source==='ai');
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷答题中</h2><p>共 ${q.length} 题，满分 ${exam.full} 分${exam.mode==='real'?'（浙江专升本高数标准卷）':exam.mode==='ai'?'（AI 智能组卷）':''} · 客观题自动判分，计算/综合题对照答案按步骤自评</p></div>
  ${hasAi?'<div class="ai-disclaimer" role="note">⚠ 本试卷包含 AI 生成题目，未经人工审核，可能存在错误，请核对后再作答；AI 题与内置题库相互独立。</div>':''}
  <div class="exam-toolbar">
    <button class="btn btn-outline btn-sm" id="eExitExam">← 退出考试</button>
    <button class="btn btn-outline btn-sm" id="eExportWord">⬇ 导出 Word</button>
    <span class="exam-toolbar-tip">导出空白试卷（含题目与答题区，不含答案）</span>
  </div>
  <div class="exam-paper">
    ${secNames.map(sec=>{
      const list=q.map((item,i)=>({item,i})).filter(x=>x.item.examSection===sec);
      if(!list.length) return '';
      const sub=list.reduce((s,x)=>s+x.item.examScore,0);
      return `<div class="exam-section"><h3 class="exam-section-title">${secCn[secNames.indexOf(sec)]}、${sec} <span style="font-size:12px;color:var(--muted);font-weight:400">共 ${list.length} 题 · ${sub} 分 ${scoreOf(sec)}</span></h3>
        ${list.map(({item,i})=>renderExamQ(item,i)).join('')}
      </div>`;
    }).join('')}
    <div style="margin-top:20px;text-align:center"><button class="btn btn-success" id="eSubmit" style="padding:12px 40px">交卷并判分</button></div>
  </div>`;
  bindExamEvents();
}
function renderExamQ(item,i){
  const ans=exam.answers[item.id];
  const maxScore = SM ? SM.resolveMaxScore(item, {mode:'exam', preferExamScore:true})
    : (Number(item.examScore)>0 ? Number(item.examScore) : (Number(item.fullScore)>0 ? Number(item.fullScore) : 10));
  const curScore = selfEvalScore(item, exam.selfEval[item.id]);
  let body='';
  if(item.type==='choice'){
    body=`<div class="q-options" role="radiogroup" aria-label="第 ${i+1} 题选项">${item.options.map((o,j)=>`<button type="button" class="q-option ${ans==='ABCD'[j]?'selected':''}" role="radio" aria-checked="${ans==='ABCD'[j]?'true':'false'}" data-q="${item.id}" data-key="${'ABCD'[j]}"><span class="key">${'ABCD'[j]}</span><span>${mhtml(o)}</span></button>`).join('')}</div>`;
  }else if(item.type==='fill'){
    body=`<input type="text" class="fill-input" data-fill="${item.id}" aria-label="第 ${i+1} 题填空答案" placeholder="输入答案" value="${ans?esc(ans):''}">`;
  }else{
    body=`<textarea class="essay-input" data-essay="${item.id}" aria-label="第 ${i+1} 题解答过程" placeholder="在此书写你的解题过程（自评参考，不计入自动判分）">${ans?esc(ans):''}</textarea>
      <div class="btn-row" style="margin-bottom:6px"><button type="button" class="btn btn-outline btn-sm" data-reveal="${item.id}">${exam.revealed[item.id]?'收起参考答案':'查看参考答案'}</button><button type="button" class="btn btn-outline btn-sm" data-scratch-open>打开草稿纸</button></div>
      ${exam.revealed[item.id]?`<div class="ref-answer">
        <div><b>参考答案：</b>${mhtml(item.answer)}</div>
        <div style="margin-top:6px;color:var(--muted)"><b>详细解析：</b>${mhtml(item.analysis||'暂无解析')}</div>
        ${item.rubric?`<div style="margin-top:6px"><b>评分要点：</b><div style="white-space:pre-wrap">${mhtml(item.rubric)}</div></div>`:''}
        <div class="self-eval" style="margin-top:10px;display:block">
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px">自评得分（0~${maxScore} 分，按步骤给分）：${exam.selfEval[item.id]!==undefined&&curScore!==null?'<b style="color:var(--primary)">已评 '+curScore+'/'+maxScore+' 分</b>':'<span style="color:var(--danger)">未评</span>'}</div>
          <div class="self-score-group" style="display:flex;flex-wrap:wrap;gap:6px">
            ${scoreValues(maxScore).map(s=>`<button type="button" class="btn btn-sm ${curScore===s?'btn-primary':'btn-outline'}" data-eval="${item.id}" data-v="${s}" aria-label="第 ${i+1} 题自评 ${s} 分" style="min-width:36px">${s}</button>`).join('')}
          </div>
        </div>
      </div>`:''}`;
  }
  return `<div class="exam-q" data-eq="${i}"><div class="eq-num">第 ${i+1} 题 <span style="float:right;color:var(--primary);font-weight:700">${maxScore} 分</span></div><div class="eq-stem">${mhtml(item.stem)}</div>${body}</div>`;
}
function bindExamEvents(){
  $$('.q-option').forEach(o=>o.addEventListener('click',()=>{
    if(exam.submitted)return;
    exam.answers[o.dataset.q]=o.dataset.key;
    markExamQuestion(o); scheduleDraftSave(); // 选择题作答实时保存（防抖）
    $$('.q-option[data-q="'+o.dataset.q+'"]').forEach(x=>{ x.classList.remove('selected'); x.setAttribute('aria-checked','false'); });
    o.classList.add('selected');
    o.setAttribute('aria-checked','true');
  }));
  $$('[data-fill]').forEach(inp=>{
    inp.addEventListener('input',e=>{ exam.answers[inp.dataset.fill]=e.target.value; markExamQuestion(inp); scheduleDraftSave(); });
    if(window.MathInput) window.MathInput.attach(inp); // 组卷填空题公式工具栏
  });
  $$('[data-essay]').forEach(inp=>{
    inp.addEventListener('input',e=>{ exam.answers[inp.dataset.essay]=e.target.value; markExamQuestion(inp); scheduleDraftSave(); });
    if(window.MathInput) window.MathInput.attach(inp); // 解答题多行输入公式工具栏（保留换行与草稿保存）
  });
  $$('[data-scratch-open]').forEach(b=>b.addEventListener('click',()=>{ if(window.Scratchpad) window.Scratchpad.toggle(true); }));
  $$('[data-reveal]').forEach(b=>b.addEventListener('click',()=>{
    exam.revealed[b.dataset.reveal]=!exam.revealed[b.dataset.reveal]; markExamQuestion(b); scheduleDraftSave(); renderExam();
  }));
  $$('[data-eval]').forEach(b=>b.addEventListener('click',()=>{
    exam.selfEval[b.dataset.eval]=+b.dataset.v; markExamQuestion(b); scheduleDraftSave(); renderExam();
  }));
  // 退出考试：复用 navigate 的草稿保存与未提交确认逻辑
  if($('#eExitExam')) $('#eExitExam').addEventListener('click',()=>{ navigate('dashboard'); });
  // 导出空白试卷（仅 Word）
  if($('#eExportWord')) $('#eExportWord').addEventListener('click', async ()=>{
    const btn=$('#eExportWord');
    if(btn && btn.disabled) return;
    if(btn) btn.disabled=true;
    try { if(window.ExamExport) await window.ExamExport.exportWord(exam); }
    finally { if(btn) btn.disabled=false; }
  });
  $('#eSubmit').addEventListener('click',()=>{
    const objUn=exam.questions.filter(x=>x.autoJudge&&(exam.answers[x.id]===undefined||exam.answers[x.id]===''));
    const subUn=exam.questions.filter(x=>!x.autoJudge&&exam.selfEval[x.id]===undefined);
    let msg='';
    if(objUn.length) msg+=`还有 ${objUn.length} 道客观题未作答`;
    if(subUn.length) msg+=(msg?'，':'')+`${subUn.length} 道主观题未自评（按0分计）`;
    if(msg&&!confirm(msg+'，确定交卷吗？')) return;
    submitExam();
  });
}
async function submitExam(){
  if(exam._submitting) return;
  exam._submitting=true;
  const submitBtn = $('#eSubmit');
  if(submitBtn) submitBtn.disabled = true;
  // 交卷：停止草稿计时器；等待记录、成绩摘要与正式 Attempt 都写入成功后再清理草稿
  if(draftTimer){ clearTimeout(draftTimer); draftTimer=null; }
  const clearExamDraft=()=>{
    if(!window.ExamDraft) return;
    if(exam._draftKey) window.ExamDraft.remove(exam._draftKey);
    if(exam.paperId) window.ExamDraft.remove(exam.paperId);
  };
  let score=0, right=0;
  const secStat={};
  const rows=exam.questions.map((q,i)=>{
    const ans=exam.answers[q.id];
    const result = SM ? SM.buildResult(q, ans, exam.selfEval[q.id], {mode:'exam', preferExamScore:true})
      : (()=>{
          const maxScore = Number(q.examScore)>0 ? Number(q.examScore) : (Number(q.fullScore)>0 ? Number(q.fullScore) : 10);
          if(q.autoJudge){ const ok=judgeExamQuestion(q, ans, exam.selfEval[q.id]); return {correct:ok, earned:ok?maxScore:0, maxScore, selfEvaluated:false}; }
          const sc=selfEvalScore(q, exam.selfEval[q.id]);
          const earned=sc===null?0:sc;
          return {correct:sc!==null && earned===maxScore && maxScore>0, earned, maxScore, selfEvaluated:sc!==null};
        })();
    const ok=result.correct, earned=result.earned, maxScore=result.maxScore;
    score+=earned; if(ok)right++;
    const partial = !ok && earned>0;
    if(!secStat[q.examSection]) secStat[q.examSection]={earned:0,full:0,right:0,partial:0,count:0};
    secStat[q.examSection].earned+=earned; secStat[q.examSection].full+=maxScore;
    secStat[q.examSection].count++; if(ok) secStat[q.examSection].right++;
    if(partial) secStat[q.examSection].partial++;
    return {q,i,ans,ok,earned,maxScore,selfEvaluated:result.selfEvaluated,result};
  });
  let allSaved = true;
  exam._recordedRows = exam._recordedRows || {};
  exam._pendingRows = exam._pendingRows || {};
  // 逐题追加记录（每题为独立追加写入，失败保留待保存队列；重试时跳过已成功题目）
  for(const r of rows){
    if(exam._recordedRows[r.q.id]) continue;
    let ok;
    if(exam._pendingRows[r.q.id]) ok = await retryPendingAnswer();
    else ok = await recordAnswer(r.q, r.result, 'exam', {preferExamScore:true});
    if(!ok){
      exam._pendingRows[r.q.id]=true;
      allSaved=false;
      break;
    }
    exam._recordedRows[r.q.id]=true;
    delete exam._pendingRows[r.q.id];
  }
  const total=exam.questions.length, full=exam.full;
  const partialTotal = rows.filter(r=>!r.ok && r.earned>0).length;
  if(!allSaved){
    exam._submitting=false;
    if(submitBtn) submitBtn.disabled=false;
    try { flushDraftSave({silent:true}); } catch(e) {}
    toast('交卷数据尚未写入，已保留当前作答与待保存状态，请重试交卷','error');
    return;
  }
  const pct=full?Math.round(score/full*100):0;
  if(!exam._historyAdded){
    STORE.data.examHistory.unshift({score,full,right,partial:partialTotal,total,ts:now()});
    if(STORE.data.examHistory.length>20) STORE.data.examHistory.pop();
    exam._historyAdded=true;
  }
  try{
    await STORE.savePartition('examHistory');
    updateSaveStatus();
  }catch(err){
    allSaved = false;
    handleSaveError(err, '成绩摘要保存失败');
  }
  // 保存本次作答记录（复用上面的 rows 判分结果，不覆盖同一试卷的历史作答）
  if(allSaved && window.HistoryModule){
    try{
      await Promise.resolve(exam.paperSavePromise);
      if(exam.paperId) await window.HistoryModule.saveAttempt(exam, score, right, rows);
    }catch(e){
      allSaved = false;
      toast('作答记录保存失败','error');
    }
  }
  if(!allSaved){
    exam._submitting=false;
    if(submitBtn) submitBtn.disabled=false;
    try { flushDraftSave({silent:true}); } catch(e) {}
    toast('交卷数据尚未写入，已保留当前作答与待保存状态，请重试交卷','error');
    return;
  }
  exam.submitted=true;
  exam._submitting=false;
  clearExamDraft();
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>成绩报告</h2><p>${exam.mode==='real'?'浙江专升本高数标准卷 · ':''}客观题自动判分，计算/综合题按自评计分</p></div>
  <div class="card result-card" style="margin-bottom:20px">
    <div class="result-score">${score}<small>/ ${full} 分</small></div>
    <div class="result-msg">${pct>=90?'优秀！':pct>=75?'良好！':pct>=60?'及格，继续加油':'还需努力，多刷错题'}</div>
    <div class="result-detail" style="flex-wrap:wrap;gap:16px 26px">
      <div>总得分 <b style="color:var(--primary)">${score}/${full}</b></div>
      <div>完全正确 <b style="color:var(--success)">${right}</b></div>
      <div>部分得分 <b style="color:var(--accent)">${partialTotal}</b></div>
      <div>未得分 <b style="color:var(--danger)">${total-right-partialTotal}</b></div>
      <div>共 <b>${total}</b> 题</div>
    </div>
  </div>
  <div class="card" style="margin-bottom:20px"><h3 class="section-title"><span class="bar"></span>各题型得分</h3>
    <div class="score-grid">${['单选题','填空题','计算题','综合题'].filter(k=>secStat[k]).map(k=>{
      const s=secStat[k], p=s.full?Math.round(s.earned/s.full*100):0;
      return `<div class="score-card"><div class="sc-name">${k}</div><div class="sc-score">${s.earned}<span>/${s.full}</span></div>
        <div class="sc-right">完全正确 ${s.right}/${s.count} · 部分得分 ${s.partial||0}</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${p}%;background:${p>=70?'var(--success)':p>=40?'var(--accent)':'var(--danger)'}"></div></div></div>`;
    }).join('')}</div>
  </div>
  <div class="card"><h3 class="section-title"><span class="bar"></span>逐题解析</h3>
    ${rows.map(r=>{
      const status = r.q.autoJudge
        ? (r.ok ? `<span style="color:var(--success)">✓ 完全正确（${r.earned}/${r.maxScore}）</span>` : `<span style="color:var(--danger)">✕ 错误（0/${r.maxScore}）</span>`)
        : (r.ok ? `<span style="color:var(--success)">✓ 完全正确 · 自评 ${r.earned}/${r.maxScore}</span>`
          : r.earned>0 ? `<span style="color:var(--accent)">部分得分 ${r.earned}/${r.maxScore}（自评）</span>`
          : `<span style="color:var(--danger)">✕ 0/${r.maxScore} 分（未得分）</span>`);
      const ansColor = r.ok ? 'var(--success)' : (r.earned>0 ? 'var(--accent)' : 'var(--danger)');
      return `<div style="padding:14px 0;border-bottom:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;margin-bottom:6px"><b>第 ${r.i+1} 题（${r.q.examSection}·${r.maxScore}分）${status}</b><span style="font-size:12px;color:var(--muted)">${esc(kpName(r.q.kp))} · 得 ${r.earned} 分</span></div>
      <div style="font-size:14px;margin-bottom:6px">${mhtml(r.q.stem)}</div>
      <div style="font-size:13px">你的答案：<b style="color:${ansColor}">${esc(r.ans||(r.q.autoJudge?'未作答':'自评 '+r.earned+'/'+r.maxScore+' 分'))}</b>　正确答案：<b style="color:var(--success)">${mhtml(r.q.answer)}</b></div>
      ${r.q.rubric?`<div style="font-size:13px;color:var(--muted);margin-top:6px">评分要点：<span style="white-space:pre-wrap">${mhtml(r.q.rubric)}</span></div>`:''}
      <div style="font-size:13px;color:var(--muted);margin-top:6px">解析：${mhtml(r.q.analysis)}</div>
    </div>`;
    }).join('')}
    <div class="btn-row" style="margin-top:20px"><button class="btn btn-primary" id="eAgain">再组一卷</button><button class="btn btn-outline" id="eExportWord2">⬇ 导出 Word</button><button class="btn btn-outline" id="eHome">返回总览</button></div>
  </div>`;
  $('#eAgain').addEventListener('click',renderExamSetup);
  if($('#eExportWord2')) $('#eExportWord2').addEventListener('click', async ()=>{
    const btn=$('#eExportWord2');
    if(btn && btn.disabled) return;
    if(btn) btn.disabled=true;
    try { if(window.ExamExport) await window.ExamExport.exportWord(exam); }
    finally { if(btn) btn.disabled=false; }
  });
  $('#eHome').addEventListener('click',()=>navigate('dashboard'));
}

/* ============================================================
 * 视图 9：题库管理
 * ============================================================ */
let bankFilter={ch:'all',type:'all',source:'all',kw:''};
function questionSource(q){
  if(q && (q.source==='custom'||q.source==='ai'||q.source==='builtin')) return q.source;
  return window.QuestionModel ? QuestionModel.inferSource(q, new Set(QUESTION_BANK.map(x=>String(x.id)))) : 'builtin';
}
function sourceLabel(src){ return src==='custom'?'自建题':src==='ai'?'AI 题':'内置'; }
function renderBank(){
  const d=STORE.data;
  const sources = d.questions.map(questionSource);
  const customCount = sources.filter(s=>s==='custom').length;
  const aiCount = sources.filter(s=>s==='ai').length;
  const builtinCount = sources.filter(s=>s==='builtin').length;
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>题库管理</h2><p>共 ${d.questions.length} 道题（内置 ${builtinCount} · 自建 ${customCount} · AI ${aiCount}），支持增删改查、导入导出</p></div>
  <div class="filter-bar">
    <select id="bCh" aria-label="按章节筛选题库"><option value="all">全部章节</option>${CHAPTERS.map(c=>`<option value="${c.id}" ${bankFilter.ch==c.id?'selected':''}>第${c.id}章</option>`).join('')}</select>
    <select id="bType" aria-label="按题型筛选题库"><option value="all">全部题型</option><option value="choice" ${bankFilter.type==='choice'?'selected':''}>选择题</option><option value="fill" ${bankFilter.type==='fill'?'selected':''}>填空题</option><option value="solve" ${bankFilter.type==='solve'?'selected':''}>解答题</option></select>
    <select id="bSource" aria-label="按来源筛选题库"><option value="all">全部来源</option><option value="custom" ${bankFilter.source==='custom'?'selected':''}>自建题</option><option value="ai" ${bankFilter.source==='ai'?'selected':''}>AI 题</option><option value="builtin" ${bankFilter.source==='builtin'?'selected':''}>内置题</option></select>
    <input type="text" id="bKw" aria-label="搜索题干、答案、解析或知识点" placeholder="搜索题干/答案/解析/知识点" value="${esc(bankFilter.kw)}" style="min-width:200px">
    <div class="spacer"></div>
    <button class="btn btn-primary btn-sm" id="bAdd">+ 新增题目</button>
    <button class="btn btn-outline btn-sm" id="bImport">导入</button>
    <button class="btn btn-outline btn-sm" id="bExport">导出</button>
    <button class="btn btn-danger btn-sm" id="bReset">重置题库</button>
  </div>
  <div class="table-wrap"><table><thead><tr><th>章</th><th>题型</th><th>来源</th><th>题干</th><th>答案</th><th>知识点</th><th>难度</th><th>操作</th></tr></thead><tbody id="bBody"></tbody></table></div>`;
  const draw=()=>{
    const kw = String(bankFilter.kw||'').trim().toLowerCase();
    let list=d.questions.filter(q=>{
      const src=questionSource(q);
      if(bankFilter.ch!=='all' && q.chapter!=bankFilter.ch) return false;
      if(bankFilter.type!=='all' && q.type!==bankFilter.type) return false;
      if(bankFilter.source!=='all' && src!==bankFilter.source) return false;
      if(!kw) return true;
      const hay=[q.stem,q.answer,q.analysis].concat(Array.isArray(q.options)?q.options:[]).concat(Array.isArray(q.acceptedAnswers)?q.acceptedAnswers:[]).concat([kpName(q.kp)]).join('\n').toLowerCase();
      return hay.includes(kw);
    });
    $('#bBody').innerHTML=list.length?list.map(q=>{
      const src=questionSource(q);
      const srcStyle='';
      const typeText=q.type==='choice'?'选择':q.type==='solve'?'解答':'填空';
      const extra=q.type==='solve'?`<div style="font-size:11px;color:var(--muted)">满分 ${Number(q.fullScore)>0?q.fullScore:10} 分${q.rubric?' · 有评分要点':''}</div>`
        :(q.type==='fill'&&Array.isArray(q.acceptedAnswers)&&q.acceptedAnswers.length?`<div style="font-size:11px;color:var(--muted)">其他写法 ${q.acceptedAnswers.length} 个</div>`:'');
      return `<tr>
      <td data-label="章"><div class="td-val">${q.chapter}</div></td><td data-label="题型"><div class="td-val">${typeText}${extra}</div></td>
      <td data-label="来源"><div class="td-val"><span class="tag ${src==='ai'?'ai':src==='custom'?'custom':''}" style="${srcStyle}" ${src==='ai'?'title="AI 生成，未经人工审核"':''}>${sourceLabel(src)}</span></div></td>
      <td data-label="题干"><div class="td-val"><div class="cell-stem" title="${esc(q.stem)}">${mhtml(q.stem)}</div></div></td>
      <td data-label="答案"><div class="td-val"><b style="color:var(--primary)">${mhtml(q.answer)}</b></div></td>
      <td data-label="知识点"><div class="td-val">${esc(kpName(q.kp))}</div></td><td data-label="难度"><div class="td-val"><span class="tag diff-${q.difficulty}">${diffText[q.difficulty]}</span></div></td>
      <td data-label="操作"><div class="td-val td-actions"><button class="btn btn-outline btn-sm" data-edit="${esc(String(q.id))}">编辑</button> <button class="btn btn-danger btn-sm" data-delete="${esc(String(q.id))}">删</button></div></td>
    </tr>`;
    }).join(''):'<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--muted)">没有符合条件的题目</td></tr>';
    $$('[data-edit]').forEach(b=>b.addEventListener('click',()=>openQuestionForm(b.dataset.edit)));
    $$('[data-delete]').forEach(b=>b.addEventListener('click', async ()=>{
      const id=b.dataset.delete;
      const target=d.questions.find(q=>String(q.id)===String(id));
      if(!target) return;
      const src=questionSource(target);
      const msg=src==='custom'?'确定删除这道自建题吗？删除后该题将从题库移除且无法恢复。'
        :src==='ai'?'确定删除这道 AI 题吗？删除后该题将从题库移除且无法恢复。'
        :'确定删除这道内置题吗？删除后该题将不再显示，可通过重置题库恢复。';
      if(!confirm(msg))return;
      d.questions=d.questions.filter(q=>String(q.id)!==String(id));
      updateBadges(); draw();
      try{
        await STORE.saveBank();
        updateSaveStatus();
        toast(src==='custom'?'自建题已删除':'已删除','success');
      }catch(err){ handleSaveError(err,'题库保存失败'); }
    }));
  };
  draw();
  $('#bCh').addEventListener('change',e=>{bankFilter.ch=e.target.value;draw();});
  $('#bType').addEventListener('change',e=>{bankFilter.type=e.target.value;draw();});
  $('#bSource').addEventListener('change',e=>{bankFilter.source=e.target.value;draw();});
  $('#bKw').addEventListener('input',e=>{bankFilter.kw=e.target.value;draw();});
  $('#bAdd').addEventListener('click',()=>openQuestionForm(null));
  $('#bExport').addEventListener('click', async ()=>{
  const btn=$('#bExport');
  if(btn && btn.disabled) return;
  if(btn) btn.disabled=true;
  try { await exportBank(); }
  finally { if(btn) btn.disabled=false; }
});
  $('#bImport').addEventListener('click',importBank);
  $('#bReset').addEventListener('click',()=>{
    modal('重置题库',`<p>将题库恢复为初始 ${QUESTION_BANK.length} 道内置题，你的做题记录和错题会保留；自行新增、导入或 AI 保存的题目（包括自建题）将被清除。确定吗？</p>`,'<button class="btn btn-outline" data-close>取消</button><button class="btn btn-danger" id="confirmReset">确认重置</button>');
    $('#confirmReset').addEventListener('click', async ()=>{
      const d=STORE.data; d.questions=STORE.defaults().questions;
      bankFilter={ch:'all',type:'all',source:'all',kw:''};
      closeModal(); renderBank(); updateBadges();
      try{
        await STORE.saveBank();
        updateSaveStatus();
        toast('题库已重置','success');
      }catch(err){ handleSaveError(err,'题库保存失败'); }
    });
  });
}
function openQuestionForm(qid){
  const q=qid?getQuestion(qid):null;
  if(qid && !q){ toast('未找到该题目','error'); return; }
  const isEdit=!!q;
  const qm=window.QuestionModel;
  const builtinSet=new Set(QUESTION_BANK.map(x=>String(x.id)));
  const initCh=q?q.chapter:1;
  const initType=q?q.type:'choice';
  const initOpts=q&&Array.isArray(q.options)?q.options.slice(0,4):[];
  const initOptCount=(initType==='choice'&&initOpts.length>=2&&initOpts.length<=4)?initOpts.length:4;
  const initAns=q&&q.answer?String(q.answer).trim().toUpperCase():'A';
  const initAccepted=q&&Array.isArray(q.acceptedAnswers)?q.acceptedAnswers.join('\n'):'';
  const initAnalysis=(q&&q.analysis&&q.analysis!=='暂无解析')?q.analysis:'';
  const bodyHtml=`<div class="form-grid">
    <div class="field"><label for="fCh">章节 <span class="req">*</span></label><select id="fCh">${CHAPTERS.map(c=>`<option value="${c.id}" ${initCh==c.id?'selected':''}>第${c.id}章 ${c.name}</option>`).join('')}</select></div>
    <div class="field"><label for="fType">题型 <span class="req">*</span></label><select id="fType"><option value="choice" ${initType==='choice'?'selected':''}>选择题</option><option value="fill" ${initType==='fill'?'selected':''}>填空题</option><option value="solve" ${initType==='solve'?'selected':''}>解答题</option></select></div>
    <div class="field"><label for="fKp">知识点 <span class="req">*</span></label><select id="fKp"></select></div>
    <div class="field"><label for="fDiff">难度 <span class="req">*</span></label><select id="fDiff"><option value="1" ${q&&q.difficulty==1?'selected':''}>基础</option><option value="2" ${!q||q.difficulty==2?'selected':''}>中等</option><option value="3" ${q&&q.difficulty==3?'selected':''}>较难</option></select></div>
  </div>
  <div class="field"><label for="fStem">题干 <span class="req">*</span></label><textarea id="fStem" placeholder="输入题目内容">${q?esc(q.stem):''}</textarea></div>
  <div id="choiceFields">
    <div class="field"><label for="fOptCount">选项数量（至少 2 个，默认 4 个）</label><select id="fOptCount"><option value="2" ${initOptCount===2?'selected':''}>2 个选项</option><option value="3" ${initOptCount===3?'selected':''}>3 个选项</option><option value="4" ${initOptCount===4?'selected':''}>4 个选项</option></select></div>
    <div id="optInputs" class="form-grid"></div>
    <div class="field"><label for="fAnsChoice">正确答案 <span class="req">*</span></label><select id="fAnsChoice"></select></div>
  </div>
  <div class="field" id="textAnsField"><label for="fAnsText">参考答案 <span class="req">*</span></label><textarea id="fAnsText" placeholder="填空题填最终答案，解答题填参考答案要点">${q&&q.type!=='choice'?esc(q.answer):''}</textarea></div>
  <div class="field" id="fillAcceptedField"><label for="fAccepted">其他可接受写法（每行一个）</label><textarea id="fAccepted" placeholder="可选，每行填写一个可接受的等价写法，例如：&#10;1/2&#10;0.5">${esc(initAccepted)}</textarea></div>
  <div id="solveFields">
    <div class="field"><label for="fFullScore">满分（分）<span class="req">*</span></label><input type="number" id="fFullScore" min="0.5" step="0.5" value="${q&&q.type==='solve'&&Number(q.fullScore)>0?q.fullScore:10}"></div>
    <div class="field"><label for="fRubric">评分要点（可选，供自评时展示）</label><textarea id="fRubric" placeholder="可选，例如：写出定义式 3 分；求导正确 4 分；结论正确 3 分">${q?esc(q.rubric||''):''}</textarea></div>
  </div>
  <div class="field"><label for="fAnalysis">详细解析 <span class="req">*</span></label><textarea id="fAnalysis" placeholder="必填，支持纯文本、换行和数学符号（不能只填“暂无解析”）">${esc(initAnalysis)}</textarea></div>`;
  modal(isEdit?'编辑题目':'新增题目',bodyHtml,`<button class="btn btn-outline" data-close>取消</button><button class="btn btn-primary" id="fSave">保存</button>`,true);
  const renderKpOptions=(preferred)=>{
    const ch=+$('#fCh').value;
    const list=KNOWLEDGE_POINTS.filter(k=>Number(k.chapter)===ch);
    const cur=preferred!==undefined?preferred:$('#fKp').value;
    $('#fKp').innerHTML=list.map(k=>`<option value="${k.id}" ${k.id===cur?'selected':''}>${esc(k.name)}</option>`).join('');
    if(list.length && !list.some(k=>k.id===cur)) $('#fKp').value=list[0].id;
  };
  const renderOptInputs=(count, vals, preferredAns)=>{
    const prevVals='ABCD'.slice(0,count).split('').map((L,i)=>{
      const el=$('#fOpt'+L);
      return el?el.value:(vals&&vals[i]!==undefined?vals[i]:'');
    });
    $('#optInputs').innerHTML='ABCD'.slice(0,count).split('').map((L,i)=>`<div class="field"><label for="fOpt${L}">选项 ${L}</label><input type="text" id="fOpt${L}" value="${esc(prevVals[i]||'')}" placeholder="选项 ${L} 内容"></div>`).join('');
    const ansSel=$('#fAnsChoice');
    const prevAns=preferredAns!==undefined?preferredAns:(ansSel.value||'A');
    ansSel.innerHTML='ABCD'.slice(0,count).split('').map(L=>`<option value="${L}">${L}</option>`).join('');
    ansSel.value='ABCD'.slice(0,count).includes(prevAns)?prevAns:'A';
  };
  const toggleType=()=>{
    const type=$('#fType').value;
    $('#choiceFields').style.display=type==='choice'?'':'none';
    $('#textAnsField').style.display=type==='choice'?'none':'';
    $('#fillAcceptedField').style.display=type==='fill'?'':'none';
    $('#solveFields').style.display=type==='solve'?'':'none';
  };
  renderKpOptions(q?q.kp:undefined);
  renderOptInputs(initOptCount, initOpts, initAns);
  toggleType();
  $('#fCh').addEventListener('change',()=>renderKpOptions());
  $('#fType').addEventListener('change',toggleType);
  $('#fOptCount').addEventListener('change',e=>{
    const count=Math.max(2,Math.min(4,parseInt(e.target.value,10)||4));
    renderOptInputs(count, undefined, $('#fAnsChoice').value);
  });
  $('#fSave').addEventListener('click', async ()=>{
    const type=$('#fType').value;
    const stem=$('#fStem').value.trim();
    const chapter=+$('#fCh').value;
    const kp=$('#fKp').value;
    const difficulty=+$('#fDiff').value;
    const analysis=$('#fAnalysis').value.trim();
    if(!stem){ toast('题干不能为空','error'); return; }
    if(!kp){ toast('请选择知识点','error'); return; }
    let options=null, answer='';
    if(type==='choice'){
      const count=Math.max(2,Math.min(4,parseInt($('#fOptCount').value,10)||4));
      options='ABCD'.slice(0,count).split('').map(L=>{
        const el=$('#fOpt'+L);
        return el?el.value.trim():'';
      });
      if(options.length<2){ toast('选择题至少需要 2 个选项','error'); return; }
      if(options.some(o=>!o)){ toast('选择题选项不能为空','error'); return; }
      answer=String($('#fAnsChoice').value||'').toUpperCase();
      if(!/^[A-D]$/.test(answer) || 'ABCD'.indexOf(answer)>=options.length){ toast('请选择有效的正确答案','error'); return; }
    } else {
      answer=$('#fAnsText').value.trim();
      if(!answer){ toast('参考答案不能为空','error'); return; }
    }
    if(!analysis || analysis==='暂无解析'){ toast('请填写详细解析（不能只填“暂无解析”）','error'); return; }
    let fullScore=4, rubric='';
    if(type==='solve'){
      const rawFs=$('#fFullScore').value.trim();
      fullScore=rawFs===''?NaN:Number(rawFs);
      if(!Number.isFinite(fullScore) || fullScore<=0){ toast('解答题满分必须是正数','error'); return; }
      rubric=$('#fRubric').value.trim();
    }
    const d=STORE.data;
    const acceptedAnswers = type==='fill'
      ? qm.normalizeAcceptedAnswers($('#fAccepted') ? $('#fAccepted').value : '')
      : (isEdit && q && Array.isArray(q.acceptedAnswers) ? qm.normalizeAcceptedAnswers(q.acceptedAnswers) : []);
    const base=isEdit?{...q}:{id:qm.createId(new Set(d.questions.map(x=>String(x.id))),'u')};
    const candidate={
      ...base,
      chapter, type, kp, difficulty, stem,
      options:type==='choice'?options:null,
      answer,
      acceptedAnswers,
      analysis,
      fullScore,
      rubric,
      source:isEdit?(q.source||qm.inferSource(q,builtinSet)):'custom'
    };
    const check=qm.validateQuestion(candidate,{checkKpChapter:true, requireAnalysis:true, requireFullScore:type==='solve'});
    if(!check.ok){ toast(check.error,'error'); return; }
    const finalQ=qm.normalizeQuestion(candidate,{builtinQuestions:QUESTION_BANK});
    if(isEdit){
      const idx=d.questions.findIndex(x=>String(x.id)===String(qid));
      if(idx<0){ toast('未找到原题目，保存失败','error'); return; }
      finalQ.id=q.id; // 编辑保留原 ID，不产生新题或重复记录
      if(q.no!==undefined) finalQ.no=q.no;
      d.questions[idx]=finalQ;
    } else {
      d.questions.push(finalQ);
    }
    closeModal(); renderBank(); updateBadges();
    try{
      await STORE.saveBank();
      updateSaveStatus();
      toast(isEdit?'已保存':'已添加','success');
    }catch(err){ handleSaveError(err,'题库保存失败'); }
  });
}
async function exportBank(){
  const list=window.QuestionModel
    ? QuestionModel.normalizeQuestions(STORE.data.questions,{builtinQuestions:QUESTION_BANK})
    : STORE.data.questions;
  const text=JSON.stringify(list,null,2);
  const fileName='高数题库_'+new Date().toISOString().slice(0,10)+'.json';
  try{
    let res;
    if(window.NativeFiles && typeof window.NativeFiles.exportFile==='function'){
      res=await window.NativeFiles.exportFile({fileName,mimeType:'application/json',text,title:'分享题库 JSON'});
    }else{
      const blob=new Blob([text],{type:'application/json'});
      const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fileName; a.click();
      setTimeout(()=>{ try{ URL.revokeObjectURL(a.href); }catch(e){} },1000);
      res={mode:'download'};
    }
    toast(res && res.mode==='share' ? '已生成题库文件，已打开分享面板' : '题库已导出','success');
  }catch(err){
    toast('题库导出失败：'+((err && err.message) || '请重试'),'error');
  }
}
async function pickJsonInto(textareaSel, fileNameSel, btn){
  if(!window.NativeFiles || typeof window.NativeFiles.pickJsonFile!=='function'){
    toast('当前环境不支持选择文件，请使用粘贴文本导入','error');
    return;
  }
  if(btn && btn.disabled) return;
  if(btn) btn.disabled=true;
  try{
    const res=await window.NativeFiles.pickJsonFile();
    if(!res || res.cancelled){
      toast('已取消选择文件');
      return;
    }
    let parsed;
    try{ parsed=JSON.parse(res.content); }
    catch(e){ toast('所选文件不是有效的 JSON，请重新选择','error'); return; }
    const ta=document.querySelector(textareaSel);
    if(ta) ta.value=res.content;
    const nameEl=document.querySelector(fileNameSel);
    if(nameEl) nameEl.textContent=res.fileName || '已选择文件';
    toast('已读取 '+(res.fileName || 'JSON 文件')+'，请点击导入','success');
  }catch(err){
    toast('读取文件失败：'+((err && err.message) || '请重试'),'error');
  }finally{
    if(btn) btn.disabled=false;
  }
}
function importBank(){
  modal('导入题目','<p style="margin-bottom:10px;color:var(--muted)">选择或粘贴 JSON 格式的题目数组（与导出格式相同）。导入会校验字段、跳过非法或重复题，不覆盖内置题库；旧题缺少满分、评分要点、来源、可接受写法时会补默认值。</p>'+
    '<div class="field"><label>选择 JSON 文件</label><button type="button" class="btn btn-outline btn-sm" id="impPick">选择 JSON 文件</button> <span id="impFileName" style="color:var(--muted);font-size:13px"></span></div>'+
    '<textarea id="impText" aria-label="粘贴题目 JSON" style="min-height:180px" placeholder=\'[{"chapter":1,"type":"choice","stem":"...","options":["...","..."],"answer":"A","kp":"k1","difficulty":2,"analysis":"...","source":"custom"}]\'></textarea>',
    '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-primary" id="impGo">导入</button>', true);
  const pickBtn=$('#impPick');
  if(pickBtn) pickBtn.addEventListener('click',()=>pickJsonInto('#impText','#impFileName',pickBtn));
  $('#impGo').addEventListener('click', async ()=>{
    const qm=window.QuestionModel;
    const builtinIds=new Set(QUESTION_BANK.map(q=>String(q.id)));
    let added=0, skippedDuplicate=0, skippedInvalid=0;
    try{
      const arr=JSON.parse($('#impText').value);
      if(!Array.isArray(arr))throw new Error('不是数组');
      const d=STORE.data;
      const existingIds=new Set(d.questions.map(q=>String(q.id)));
      const seen=new Set(d.questions.map(q=>qm.contentKey(q)));
      arr.forEach(raw=>{
        if(!qm.isPlainObject(raw)){ skippedInvalid++; return; }
        if(raw.chapter!==undefined&&raw.chapter!==null&&raw.chapter!==''){
          const ch=Number(raw.chapter);
          if(!Number.isInteger(ch)||ch<1||ch>6){ skippedInvalid++; return; }
        }
        if(raw.type!==undefined&&raw.type!==null&&raw.type!==''&&!qm.TYPES.includes(raw.type)){ skippedInvalid++; return; }
        if(raw.difficulty!==undefined&&raw.difficulty!==null&&raw.difficulty!==''&&![1,2,3].includes(Number(raw.difficulty))){ skippedInvalid++; return; }
        if(raw.type==='solve'&&raw.fullScore!==undefined&&raw.fullScore!==null&&raw.fullScore!==''){ const fs=Number(raw.fullScore); if(!Number.isFinite(fs)||fs<=0){ skippedInvalid++; return; } }
        const input=Object.assign({},raw);
        if((input.chapter===undefined||input.chapter===null||input.chapter==='')&&input.kp){
          const kp=KNOWLEDGE_POINTS.find(k=>k.id===input.kp);
          if(kp) input.chapter=kp.chapter;
        }
        let norm=qm.normalizeQuestion(input,{builtinQuestions:QUESTION_BANK});
        if(!norm){ skippedInvalid++; return; }
        const check=qm.validateQuestion(norm,{checkKpChapter:true, requireAnalysis:false});
        if(!check.ok){ skippedInvalid++; return; }
        const key=qm.contentKey(norm);
        if(seen.has(key)){ skippedDuplicate++; return; }
        seen.add(key);
        let id=raw.id!==undefined&&raw.id!==null?String(raw.id).trim():'';
        if(!id||existingIds.has(id)||builtinIds.has(id)){
          id=qm.createId(existingIds,'i');
        }
        norm.id=id;
        existingIds.add(id);
        d.questions.push(norm);
        added++;
      });
    }catch(e){ toast('导入失败：格式错误','error'); return; }
    closeModal(); renderBank(); updateBadges();
    if(!added){
      toast('未导入题目'+(skippedDuplicate||skippedInvalid?'：跳过重复 '+skippedDuplicate+' 道、非法 '+skippedInvalid+' 道':''),'error');
      return;
    }
    try{
      await STORE.saveBank();
      updateSaveStatus();
      const extra=[];
      if(skippedDuplicate) extra.push('重复 '+skippedDuplicate+' 道');
      if(skippedInvalid) extra.push('非法 '+skippedInvalid+' 道');
      toast('成功导入 '+added+' 道题'+(extra.length?'，跳过 '+extra.join('、'):''),'success');
    }catch(err){ handleSaveError(err,'题库保存失败'); }
  });
}

/* ============================================================
 * 视图 10：AI 智能出题（基于题型的确定性生成器，前端可运行）
 * ============================================================ */
const AI_ASSIST = window.AIQuestions || {};
const AI_TEMPLATES = AI_ASSIST.AI_TEMPLATES || [];
function renderAI(){
  const st = STORE.data.settings;
  const useApi = !!(st.apiKey && st.apiBaseUrl);
  $('#viewWrap').innerHTML = `<div class="ai-banner">
    <h3>✦ AI 智能出题</h3>
    <p>基于真题题型模板，智能生成同类型的新题目。参数随机变化，可无限练习，生成的题目可加入题库或直接练习。</p>
  </div>
  <div class="card">
    <p class="set-hint">${useApi ? `当前使用已配置的 AI 接口（${esc(st.apiModel||'')}），可在「设置 → 高级 / 开发者设置」中修改或清除。` : '当前未配置 AI 接口，使用内置题型模板出题，无需配置 Key 即可正常使用；如需调用外部接口，可在「设置 → 高级 / 开发者设置 → AI 接口配置」中填写。'}</p>
    <div class="ai-disclaimer" role="note">AI 生成题目均会标记来源，未经人工审核，可能存在错误，请核对后再使用；不会混同内置题库。</div>
    <div class="form-grid">
      <div class="field"><label for="aiTpl">题目类型</label><select id="aiTpl"><option value="-1">全部章节 · 综合随机</option>${AI_TEMPLATES.map((t,i)=>`<option value="${i}">${esc(t.name)} · 第${t.chapter}章</option>`).join('')}</select></div>
      <div class="field"><label for="aiCount">生成数量</label><input type="number" id="aiCount" value="5" min="1" max="20"></div>
    </div>
    <button class="btn btn-primary" id="aiGen">✦ 生成题目</button>
  </div>
  <div id="aiResult"></div>`;
  $('#aiGen').addEventListener('click', async ()=>{
    const idx=+$('#aiTpl').value, cnt=Math.max(1,parseInt($('#aiCount').value)||5);
    const tpl = idx>=0 ? AI_TEMPLATES[idx] : null; // null 表示「全部章节综合随机」
    $('#aiResult').innerHTML='<div class="loading"><div class="spinner"></div>AI 正在生成题目…</div>';
    let gen=null;
    if(useApi){
      try{ gen = await generateViaAPI(tpl, cnt); }
      catch(e){ toast('AI 接口调用失败，已改用内置模板：'+e.message,'error'); }
    }
    if(!gen){
      gen=[];
      for(let i=0;i<cnt;i++){
        const t = tpl || AI_TEMPLATES[Math.floor(Math.random()*AI_TEMPLATES.length)];
        const q=t.make();
        q.id='ai'+now()+i; q.difficulty=q.difficulty||2; q.source='ai';
        gen.push(q);
      }
    }
    if(window.QuestionModel){
      gen=gen.map((q,i)=>{
        const id=q&&q.id?q.id:('ai'+now()+i);
        return QuestionModel.normalizeQuestion(Object.assign({},q,{id,source:'ai'}),{builtinQuestions:QUESTION_BANK});
      }).filter(Boolean);
    }
    STORE.data.aiGenerated=gen;
    try{
      await STORE.savePartition('aiGenerated');
      updateSaveStatus();
    }catch(err){ handleSaveError(err,'AI 缓存保存失败'); }
    drawAIResult(gen);
  });
}
/* 调用已配置的 OpenAI 兼容 Chat Completions 接口生成题目 */
async function generateViaAPI(tpl, cnt){
  const st = STORE.data.settings;
  const base = String(st.apiBaseUrl||'').trim().replace(/\/+$/,'');
  if(!base || !st.apiKey) throw new Error('接口未配置');
  const model = String(st.apiModel||'').trim() || 'gpt-4o-mini';
  const sys = '你是浙江专升本高等数学命题老师。只输出 JSON 数组，不要输出解释或 Markdown 代码块。所有数学表达式使用纯文本 Unicode 数学符号，禁止输出任何 LaTeX 命令。';
  const basePrompt = tpl
    ? `请仿照题型「${tpl.name}」（第 ${tpl.chapter} 章，知识点：${kpName(tpl.kp)}）生成 ${cnt} 道高等数学题目。`
    : `请综合浙江专升本高等数学第 1~6 章（函数极限连续、导数与微分、积分学、微分方程、无穷级数、向量与空间解析几何）随机生成 ${cnt} 道题目，尽量覆盖不同章节，题型包含选择、填空、解答。`;
  const kpRule = tpl ? `kp（知识点 ID，固定为 "${tpl.kp}"）` : 'kp（可留空，系统会自动匹配）';
  const prompt = `${basePrompt}每题是一个 JSON 对象，字段：type（choice/fill/solve 之一）、stem（题干）、options（选择题为 4 个选项的字符串数组，只写选项内容不要带 A./B./C./D. 前缀；非选择题为 null）、answer（选择题填 A/B/C/D，填空题填最终答案，解答题填答案要点）、analysis（详细解析）、chapter（1~6 章节号整数）、${kpRule}、difficulty（1-3 的整数）。
排版要求：数学式一律用纯文本 Unicode 书写，不要使用 LaTeX（禁止出现反斜杠命令、$、\\( \\) 等标记）。示例写法：f(x)、x₀、f′(x₀)、lim(h→0)、√(x+1)、x²、∫、π、α、≤、≥、≠、∞、分式写成 a/b 或带括号的 (a)/(b)，下标用 ₀₁₂₃，上标用 ²³。要求中文出题、数学内容正确。只输出 JSON 数组。`;
  const res = await fetch(base + '/chat/completions', {
    method:'POST',
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+st.apiKey},
    body: JSON.stringify({ model, temperature:0.7, messages:[{role:'system',content:sys},{role:'user',content:prompt}] })
  });
  if(!res.ok) throw new Error('HTTP '+res.status);
  const json = await res.json();
  const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
  if(!content) throw new Error('返回内容为空');
  let text = String(content).trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();
  const s = text.indexOf('['), e = text.lastIndexOf(']');
  if(s>=0 && e>s) text = text.slice(s, e+1);
  const arr = JSON.parse(text);
  if(!Array.isArray(arr) || !arr.length) throw new Error('解析失败');
  const fallbackType = tpl ? (tpl.make().type || 'choice') : 'choice';
  const list = [];
  arr.forEach((q, i) => {
    const built = AI_ASSIST.normalizeAIQuestion ? AI_ASSIST.normalizeAIQuestion(q, {
      defaultType: fallbackType,
      defaultChapter: tpl ? tpl.chapter : 1,
      defaultKp: tpl ? tpl.kp : '',
      id: 'ai' + now() + i
    }) : { ok:false };
    if(!built.ok) return; // 严格丢弃字段错误/不完整题目，不混入答题流程
    const item = built.question;
    if(!item.kp){
      item.kp = ((KNOWLEDGE_POINTS.find(k => k.chapter === item.chapter)) || KNOWLEDGE_POINTS[0]).id;
    }
    list.push(item);
  });
  if(!list.length) throw new Error('未生成有效题目，请重新生成');
  return window.QuestionModel
    ? list.map(q=>QuestionModel.normalizeQuestion(q,{builtinQuestions:QUESTION_BANK})).filter(Boolean)
    : list;
}
function drawAIResult(gen){
  $('#aiResult').innerHTML = `<div class="card" style="margin-top:20px">
    <div class="section-title"><span class="bar"></span>生成结果（${gen.length} 题）</div>
    <div class="ai-disclaimer" role="note">⚠ 以下题目由 AI 生成，未经人工审核，可能存在错误，请核对后再使用；加入题库后会保留「AI 题」来源标记，不与内置题库混同。</div>
    <div class="btn-row" style="margin-bottom:16px">
      <button class="btn btn-primary" id="aiPractice">直接练习这些题</button>
      <button class="btn btn-ghost" id="aiSaveBank">加入题库</button>
    </div>
    ${gen.map((q,i)=>`<div style="padding:14px 0;border-bottom:1px solid var(--border)">
      <div style="font-weight:600;margin-bottom:6px">${i+1}. ${mhtml(q.stem)}</div>
      ${q.options?`<div style="font-size:13px;color:var(--muted)">${q.options.map((o,j)=>'ABCD'[j]+'. '+mhtml(o)).join('　')}</div>`:''}
      <div style="font-size:13px;margin-top:6px;color:var(--primary)">答案：${mhtml(q.answer)}　<span style="color:var(--muted)">${mhtml(q.analysis)}</span></div>
      <span class="tag ch">${esc(chName(q.chapter))}</span><span class="tag kp">${esc(kpName(q.kp))}</span><span class="tag ai">AI 生成 · 未人工审核</span>
    </div>`).join('')}
  </div>`;
  $('#aiPractice').addEventListener('click',()=>startQuiz(gen,'ai','AI 智能出题练习'));
  $('#aiSaveBank').addEventListener('click', async ()=>{
    const d=STORE.data;
    const qm=window.QuestionModel;
    const used=new Set(d.questions.map(q=>String(q.id)));
    gen.forEach(g=>{
      const id=qm?qm.createId(used,'ai'):('aiq'+now()+Math.random().toString(36).slice(2,6));
      used.add(id);
      const q=qm?qm.normalizeQuestion({...g,id,source:'ai'},{builtinQuestions:QUESTION_BANK}):{...g,id,source:'ai'};
      if(q) d.questions.push(q);
    });
    updateBadges();
    try{
      await STORE.saveBank();
      updateSaveStatus();
      toast('已加入题库 '+gen.length+' 题','success');
    }catch(err){ handleSaveError(err,'题库保存失败'); }
  });
}

/* 从试卷历史打开已保存试卷（携带题目快照与上次作答），复用现有答题与判分界面 */
window.openPaperForAnswer = function(paper, answers, selfEval){
  const qs=(paper.questions||[]).map(q=>({...q}));
  exam={
    questions:qs,
    answers:Object.assign({},answers||{}),
    selfEval:Object.assign({},selfEval||{}),
    revealed:{},
    mode:paper.mode||'custom',
    full:paper.full||qs.reduce((s,q)=>s+(q.examScore||0),0),
    submitted:false,
    paperId:paper.id,
    startedAt:now(),
    currentIndex:0,
    _draftKey:null,
    _paperTitle:paper.title||null,
    paperSavePromise:Promise.resolve()
  };
  currentView='exam';
  syncDesktopNav('exam');
  syncMobileNav('exam');
  $('#topbarTitle').textContent=VIEW_TITLES.exam;
  $('#sidebar').classList.remove('open');
  renderExam();
  window.scrollTo(0,0);
  flushDraftSave({silent:true}); // 打开试卷即建立/更新进行中草稿
};

/* ============================================================
 * 视图 11：设置
 * ============================================================ */
function getReminderAdapter(){
  if(!reminderAdapter && window.Reminders && typeof window.Reminders.createAdapter==='function'){
    try{ reminderAdapter = window.Reminders.createAdapter({ Capacitor: window.Capacitor }); }catch(e){ reminderAdapter = null; }
  }
  return reminderAdapter;
}
function reminderStatusMessage(status, enabled, time){
  const R = window.Reminders;
  if(!status || !status.supported) return R ? R.MSG_UNSUPPORTED : '当前设备或浏览器不支持本地学习提醒，请在 Android APP 中使用。';
  if(status.permission === 'denied') return R ? R.MSG_PERMISSION_DENIED : '系统通知权限未开启，提醒未开启。请到系统设置中允许通知后重试。';
  if(status.permission === 'prompt' || status.permission === 'prompt-with-rationale') return R ? R.MSG_PERMISSION_PROMPT : '尚未授予通知权限，请在设置页打开开关并点击保存后允许通知。';
  if(enabled) return '已开启：每天 ' + time + ' 通过系统本地通知提醒（仅保存在本机，不接入远程推送）。';
  return '当前已关闭。开启并保存后才会请求系统通知权限；默认不会自动安排通知。';
}
async function refreshReminderCard(overrideMessage, overrideIsError, opts){
  const checkbox = document.getElementById('setReminderEnabled');
  if(!checkbox) return;
  const st = STORE.data.settings;
  const adapter = getReminderAdapter();
  let status = { supported:false, permission:'unsupported', scheduled:false, enabled:false };
  if(adapter){
    if(opts && opts.trustedEnabled){
      status = { supported:true, permission:'granted', scheduled:true, enabled:true };
    }else{
      try{ status = await adapter.getStatus(st); }
      catch(e){ status = { supported:true, permission:'denied', scheduled:null, enabled:false }; }
      if(st.reminderEnabled && (!status.supported || status.permission !== 'granted')){
        // 系统通知被禁止/设备不支持时，页面必须保持真实“未开启”状态，并取消旧提醒
        st.reminderEnabled = false;
        try{ await STORE.saveSettings(); updateSaveStatus(); }catch(e){ handleSaveError(e,'保存提醒设置失败'); }
        try{ await adapter.sync({ reminderEnabled:false, reminderTime:st.reminderTime }, { requestPermission:false }); }catch(e){}
        try{ status = await adapter.getStatus(st); }catch(e){}
      }else if(st.reminderEnabled && status.supported && status.permission === 'granted' && status.scheduled === false){
        // 系统提醒未排程（如系统清理后）：不弹权限窗口地重新同步一次
        try{
          const res = await adapter.sync(st, { requestPermission:false });
          if(!(res && res.ok && res.enabled)){
            st.reminderEnabled = false;
            try{ await STORE.saveSettings(); updateSaveStatus(); }catch(e){ handleSaveError(e,'保存提醒设置失败'); }
          }
          status = await adapter.getStatus(st);
        }catch(e){}
      }
    }
  }
  if(!document.getElementById('setReminderEnabled')) return;
  const enabled = !!(st.reminderEnabled && status && status.supported && status.permission === 'granted' && status.enabled !== false);
  checkbox.checked = enabled;
  checkbox.setAttribute('aria-checked', String(enabled));
  const toggleText = document.getElementById('setReminderToggleText');
  if(toggleText) toggleText.textContent = enabled ? '已开启' : '已关闭';
  const timeInput = document.getElementById('setReminderTime');
  if(timeInput) timeInput.value = st.reminderTime || '20:00';
  const statusEl = document.getElementById('setReminderStatus');
  if(statusEl){
    let msg = reminderStatusMessage(status, enabled, st.reminderTime);
    if(overrideMessage) msg = overrideMessage;
    statusEl.textContent = msg;
    const isError = !!(overrideIsError || (status && status.permission === 'denied') || (status && !status.supported));
    statusEl.className = 'reminder-status' + (isError ? ' error' : (enabled ? ' ok' : ''));
  }
}
async function saveReminderSettings(){
  const checkbox = document.getElementById('setReminderEnabled');
  const timeInput = document.getElementById('setReminderTime');
  const btn = document.getElementById('setReminderSave');
  const statusEl = document.getElementById('setReminderStatus');
  const R = window.Reminders;
  if(!R){ toast('当前设备不支持本地学习提醒','error'); return; }
  const time = R.normalizeTime(timeInput ? timeInput.value : '');
  if(!time){ toast('请选择有效的提醒时间（HH:MM）','error'); return; }
  const want = !!(checkbox && checkbox.checked);
  const adapter = getReminderAdapter();
  if(!adapter){ toast(R.MSG_UNSUPPORTED,'error'); return; }
  const prev = { reminderEnabled: STORE.data.settings.reminderEnabled === true, reminderTime: STORE.data.settings.reminderTime };
  if(btn) btn.disabled = true;
  if(statusEl){ statusEl.textContent = '正在保存提醒设置…'; statusEl.className = 'reminder-status'; }
  let res = null;
  try{
    res = await adapter.sync({ reminderEnabled: want, reminderTime: time }, { requestPermission: want });
  }catch(err){
    res = { ok:false, supported:true, enabled:false, scheduled:false, reason:'error', message:'保存提醒失败：'+((err && err.message)||'未知错误') };
  }
  let overrideMessage = '';
  let isError = false;
  let trustedEnabled = false;
  try{
    if(!want){
      if(res && res.ok){
        STORE.data.settings.reminderEnabled = false;
        STORE.data.settings.reminderTime = time;
        try{ await STORE.saveSettings(); updateSaveStatus(); }catch(err){ handleSaveError(err,'保存提醒设置失败'); }
        toast('每日提醒已关闭','success');
      }else{
        STORE.data.settings.reminderEnabled = prev.reminderEnabled;
        STORE.data.settings.reminderTime = prev.reminderTime;
        overrideMessage = (res && res.message) || '关闭提醒失败，请重试';
        isError = true;
        toast(overrideMessage,'error');
      }
    }else if(res && res.ok && res.enabled && res.scheduled){
      STORE.data.settings.reminderEnabled = true;
      STORE.data.settings.reminderTime = time;
      try{ await STORE.saveSettings(); updateSaveStatus(); }catch(err){ handleSaveError(err,'保存提醒设置失败'); }
      trustedEnabled = true;
      toast('每日刷题提醒已开启，将在每天 '+time+' 提醒','success');
    }else{
      STORE.data.settings.reminderEnabled = false;
      STORE.data.settings.reminderTime = time;
      try{ await STORE.saveSettings(); updateSaveStatus(); }catch(err){ handleSaveError(err,'保存提醒设置失败'); }
      overrideMessage = (res && res.message) || '开启提醒失败，请重试';
      isError = true;
      toast(overrideMessage,'error');
    }
  }finally{
    if(btn) btn.disabled = false;
  }
  await refreshReminderCard(overrideMessage, isError, trustedEnabled ? { trustedEnabled:true } : null);
}
async function reconcileReminderFromSettings(opts){
  const o = opts || {};
  normalizeReminderSettingsObject(STORE.data.settings);
  const adapter = getReminderAdapter();
  if(!adapter) return { ok:true, supported:false, enabled:false, message: window.Reminders ? window.Reminders.MSG_UNSUPPORTED : '' };
  let res = null;
  try{ res = await adapter.sync(STORE.data.settings, { requestPermission:false }); }
  catch(err){ res = { ok:false, supported:true, enabled:false, message:(err && err.message) || '提醒同步失败' }; }
  if(STORE.data.settings.reminderEnabled && !(res && res.ok && res.enabled)){
    STORE.data.settings.reminderEnabled = false;
    try{ await STORE.saveSettings(); updateSaveStatus(); }catch(e){ handleSaveError(e,'保存提醒设置失败'); }
  }
  if(o.refreshUI && currentView === 'settings'){
    try{ await refreshReminderCard(); }catch(e){}
  }
  return res;
}
function handleReminderNotificationAction(){
  try{
    // 不打断正在进行的练习或考试；也不打断当前打开的弹窗（避免未保存输入被覆盖）
    if(currentView === 'quiz' && quiz && !quiz.finished) return;
    if(currentView === 'exam' && exam && !exam.submitted && document.body.classList.contains('exam-answering')) return;
    const modalRoot = document.getElementById('modalRoot');
    if(modalRoot && modalRoot.innerHTML.trim()) return;
    if(currentView !== 'dashboard') navigate('dashboard');
  }catch(e){ /* 通知点击导航失败不影响应用 */ }
}
let advancedSettingsOpen = false;
function renderSettings(){
  const st = STORE.data.settings;
  normalizeReminderSettingsObject(st);
  const reminderTime = st.reminderTime || '20:00';
  const s = calcStats();
  $('#viewWrap').innerHTML = `<div class="page-head"><h2>设置</h2><p>外观主题、刷题偏好、每日提醒、高级设置与本地学习数据管理</p></div>

  <div class="card" style="max-width:820px">
    <h3 class="section-title"><span class="bar"></span>外观</h3>
    <div class="field" style="margin-bottom:0"><label id="setThemeLabel">主题模式</label>
      <div class="radio-group" id="setTheme" role="radiogroup" aria-labelledby="setThemeLabel">
        <button type="button" class="radio-pill ${st.theme!=='dark'?'checked':''}" role="radio" aria-checked="${st.theme!=='dark'?'true':'false'}" data-v="light">浅色模式</button>
        <button type="button" class="radio-pill ${st.theme==='dark'?'checked':''}" role="radio" aria-checked="${st.theme==='dark'?'true':'false'}" data-v="dark">深色模式</button>
      </div>
    </div>
  </div>

  <div class="card" style="max-width:820px">
    <h3 class="section-title"><span class="bar"></span>刷题偏好</h3>
    <div class="form-grid">
      <div class="field"><label for="setCount">刷题模式默认题目数量</label><input type="number" id="setCount" min="1" max="100" value="${st.practiceCount||10}"></div>
      <div class="field"><label id="setAutoNextLabel">答对后自动进入下一题（约 1.2 秒后）</label>
        <div class="radio-group" id="setAutoNext" role="radiogroup" aria-labelledby="setAutoNextLabel">
          <button type="button" class="radio-pill ${st.autoNext?'':'checked'}" role="radio" aria-checked="${st.autoNext?'false':'true'}" data-v="0">关闭</button>
          <button type="button" class="radio-pill ${st.autoNext?'checked':''}" role="radio" aria-checked="${st.autoNext?'true':'false'}" data-v="1">开启</button>
        </div>
      </div>
    </div>
  </div>

  <div class="card" style="max-width:820px" id="reminderCard">
    <h3 class="section-title"><span class="bar"></span>每日刷题提醒</h3>
    <p class="set-hint">每天在手机本地时间通过系统本地通知提醒你刷题，仅保存在本机，不接入远程推送。默认关闭；只有主动打开开关并点击保存时才会请求系统通知权限，首次启动不会自动弹权限窗口，也不会默认安排通知。</p>
    <div class="field">
      <label for="setReminderEnabled">开启每日刷题提醒</label>
      <div class="switch-row">
        <label class="switch" title="开启或关闭每日刷题提醒">
          <input type="checkbox" id="setReminderEnabled" role="switch" aria-checked="${st.reminderEnabled?'true':'false'}" ${st.reminderEnabled?'checked':''}>
          <span class="switch-track" aria-hidden="true"></span>
        </label>
        <span id="setReminderToggleText">${st.reminderEnabled?'已开启':'已关闭'}</span>
      </div>
    </div>
    <div class="field" style="max-width:280px">
      <label for="setReminderTime">提醒时间（手机本地时间）</label>
      <input type="time" id="setReminderTime" value="${esc(reminderTime)}" step="60">
    </div>
    <div class="btn-row">
      <button class="btn btn-primary" id="setReminderSave">保存提醒设置</button>
    </div>
    <p class="reminder-status" id="setReminderStatus">正在检查系统通知状态…</p>
  </div>

  <details class="card advanced-settings" id="advancedSettings" style="max-width:820px" ${advancedSettingsOpen?'open':''}>
    <summary><span class="adv-title">高级 / 开发者设置（AI 接口配置）</span><span class="tag ch" style="margin-left:6px">${st.apiKey?'已配置':'未配置'}</span><span class="adv-arrow" aria-hidden="true">▾</span></summary>
    <p class="set-hint" style="margin-top:12px">可选高级功能，不影响正常刷题、随机组卷和内置模板出题。支持 OpenAI Chat Completions 兼容接口；保存后「AI 智能出题 / AI 组卷」会优先调用该接口，未配置或调用失败时自动回退到内置模板。API Key 仅保存在当前浏览器本地（localStorage），不会上传到本网站，也不会进入全量导出备份；请求由浏览器直接发往你填写的接口地址，请确认该接口允许跨域（CORS）访问。</p>
    <div class="form-grid">
      <div class="field"><label for="setApiBase">接口地址（Base URL）</label><input type="text" id="setApiBase" placeholder="https://api.openai.com/v1" value="${esc(st.apiBaseUrl||'')}"></div>
      <div class="field"><label for="setApiModel">模型名称</label><input type="text" id="setApiModel" placeholder="gpt-4o-mini" value="${esc(st.apiModel||'')}"></div>
    </div>
    <div class="field"><label for="setApiKey">API Key</label><input type="password" id="setApiKey" placeholder="sk-..." value="${esc(st.apiKey||'')}" autocomplete="off"></div>
    <div class="btn-row">
      <button class="btn btn-primary" id="setApiSave">保存接口配置</button>
      <button class="btn btn-outline" id="setApiTest">测试连接</button>
      <button class="btn btn-danger" id="setApiClear">清除密钥</button>
    </div>
  </details>

  <div class="card" style="max-width:820px">
    <h3 class="section-title"><span class="bar"></span>数据管理</h3>
    <p class="set-hint">当前本地数据：做题 ${s.attempts} 题次 · 错题 ${s.wrongCount} 道 · 成绩摘要 ${(STORE.data.examHistory||[]).length} 份 · 题库 ${s.total} 题。存储方式：${STORE._backend === 'indexeddb' ? 'IndexedDB 分区存储（题库、记录、AI 缓存等）+ localStorage 小配置' : 'localStorage 降级存储'}。导出为带版本号的全量备份（含做题记录、错题、掌握度、背诵、自建题、AI 缓存、设置、试卷历史及历次作答、试卷错题复习状态、未交卷草稿与草稿纸），不包含 API Key。</p>
    ${STORE._fallback ? `<p class="set-hint" style="color:var(--danger)">⚠ 当前环境无法使用 IndexedDB，已降级为 localStorage 保存，容量有限，请及时导出备份。</p>` : ''}
    <p class="set-hint" id="savePendingTip" style="color:var(--danger);display:none"></p>
    <div class="btn-row">
      <button class="btn btn-outline" id="setExport">导出学习数据</button>
      <button class="btn btn-outline" id="setImport">导入学习数据</button>
      <button class="btn btn-outline" id="setRetrySave">重试保存</button>
      <button class="btn btn-danger" id="setClearRecords">清空做题记录</button>
      <button class="btn btn-danger" id="setResetAll">恢复全部默认</button>
    </div>
  </div>

  <div class="card" style="max-width:820px">
    <h3 class="section-title"><span class="bar"></span>关于</h3>
    <p class="set-hint">专升本高数刷题宝 · 浙江专升本高等数学刷题工具（版本 1.0.0 / 1）。学习数据默认保存在本机，无需登录即可离线使用；仅在主动调用第三方 AI 接口或系统分享时，相关数据才会离开设备。</p>
    <div class="btn-row" style="margin-top:12px">
      <button type="button" class="btn btn-outline" id="setPrivacy" aria-haspopup="dialog">隐私说明与数据安全</button>
    </div>
  </div>`;

  // 高级设置折叠状态保持
  const advDetails = $('#advancedSettings');
  if(advDetails){
    advDetails.addEventListener('toggle', ()=>{ advancedSettingsOpen = advDetails.open; });
  }
  // 外观主题
  bindRadio('setTheme');
  $$('#setTheme .radio-pill').forEach(p=>p.addEventListener('click', async ()=>{
    STORE.data.settings.theme = p.dataset.v==='dark' ? 'dark' : 'light';
    applyTheme();
    try{
      await STORE.saveSettings();
      updateSaveStatus();
      toast('主题已切换','success');
    }catch(err){ handleSaveError(err,'设置保存失败'); }
  }));

  // 刷题偏好
  $('#setCount').addEventListener('change', async e=>{
    const v = Math.min(100, Math.max(1, parseInt(e.target.value)||10));
    e.target.value = v;
    STORE.data.settings.practiceCount = v;
    try{
      await STORE.saveSettings();
      updateSaveStatus();
      toast('默认题目数量已保存','success');
    }catch(err){ handleSaveError(err,'设置保存失败'); }
  });
  bindRadio('setAutoNext');
  $$('#setAutoNext .radio-pill').forEach(p=>p.addEventListener('click', async ()=>{
    STORE.data.settings.autoNext = p.dataset.v==='1';
    try{
      await STORE.saveSettings();
      updateSaveStatus();
      toast('已'+(STORE.data.settings.autoNext?'开启':'关闭')+'自动下一题','success');
    }catch(err){ handleSaveError(err,'设置保存失败'); }
  }));

  // 每日刷题提醒
  const reminderToggle = $('#setReminderEnabled');
  if(reminderToggle){
    reminderToggle.addEventListener('change', ()=>{
      const on = reminderToggle.checked;
      reminderToggle.setAttribute('aria-checked', String(on));
      const txt = $('#setReminderToggleText');
      if(txt) txt.textContent = on ? '已开启（点击保存后生效）' : '已关闭（点击保存后生效）';
    });
  }
  const reminderSaveBtn = $('#setReminderSave');
  if(reminderSaveBtn) reminderSaveBtn.addEventListener('click', ()=>saveReminderSettings());
  refreshReminderCard();

  // AI 接口配置
  $('#setApiSave').addEventListener('click', async ()=>{
    const st2 = STORE.data.settings;
    st2.apiBaseUrl = $('#setApiBase').value.trim() || 'https://api.openai.com/v1';
    st2.apiModel = $('#setApiModel').value.trim() || 'gpt-4o-mini';
    st2.apiKey = $('#setApiKey').value.trim();
    try{
      await STORE.saveSettings();
      updateSaveStatus();
      renderSettings();
      toast(st2.apiKey?'接口配置已保存':'配置已保存（API Key 为空，仍使用内置模板）','success');
    }catch(err){ handleSaveError(err,'接口配置保存失败'); }
  });
  $('#setApiTest').addEventListener('click', async ()=>{
    const base = ($('#setApiBase').value.trim() || 'https://api.openai.com/v1').replace(/\/+$/,'');
    const key = $('#setApiKey').value.trim();
    const model = $('#setApiModel').value.trim() || 'gpt-4o-mini';
    if(!key){ toast('请先填写 API Key','error'); return; }
    const btn = $('#setApiTest'); btn.disabled = true; const old = btn.textContent; btn.textContent = '测试中…';
    try{
      const res = await fetch(base + '/chat/completions', {
        method:'POST',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
        body: JSON.stringify({ model, messages:[{role:'user',content:'回复 OK'}], max_tokens:5 })
      });
      if(!res.ok) throw new Error('HTTP '+res.status);
      toast('连接成功，接口可用','success');
    }catch(err){
      toast('连接失败：'+err.message,'error');
    }finally{ btn.disabled = false; btn.textContent = old; }
  });
  // 离线隐私说明与数据安全清单（不依赖外链）
  $('#setPrivacy').addEventListener('click',()=>{
    const pc = window.PrivacyContent;
    modal(pc ? pc.TITLE : '隐私说明与数据安全',
      `<div class="privacy-doc">${pc ? pc.HTML : '<p>隐私说明内容未加载，请重新打开应用。</p>'}</div>`,
      '<button class="btn btn-primary" id="privacyClose">我知道了</button>', true);
    const closeBtn = $('#privacyClose');
    if(closeBtn) closeBtn.addEventListener('click', closeModal);
  });
  $('#setApiClear').addEventListener('click',()=>{
    if(!STORE.data.settings.apiKey){ toast('当前未配置密钥'); return; }
    modal('清除密钥','<p>确定清除已保存的 API Key 吗？清除后「AI 智能出题」将使用内置题型模板。</p>',
      '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-danger" id="confirmApiClear">确认清除</button>');
    $('#confirmApiClear').addEventListener('click', async ()=>{
      STORE.data.settings.apiKey = '';
      closeModal(); renderSettings();
      try{
        await STORE.saveSettings();
        updateSaveStatus();
        toast('API Key 已清除','success');
      }catch(err){ handleSaveError(err,'API Key 清除保存失败'); }
    });
  });

  // 数据管理
  const backupAdapters = () => ({
    storage: localStorage,
    mainStore: STORE._storage,
    getMainData: () => STORE.data,
    history: window.HistoryModule,
    scratchpad: window.Scratchpad,
    defaults: () => STORE.defaults(),
    builtinQuestions: QUESTION_BANK,
    bankVersion: (typeof BANK_VERSION !== 'undefined') ? BANK_VERSION : 1
  });
  $('#setRetrySave').addEventListener('click', async ()=>{
    const btn = $('#setRetrySave');
    if(btn) btn.disabled = true;
    try{
      const res = await STORE.flushPending();
      if(res.ok){
        await STORE.reload();
        applyTheme(); updateBadges(); updateSaveStatus();
        toast('待保存数据已写入','success');
      }else{
        updateSaveStatus();
        toast('仍有 '+res.remaining+' 项数据未写入：'+((res.error && res.error.message) || '请稍后重试'),'error');
      }
    }catch(err){
      toast('重试保存失败：'+((err && err.message) || '未知错误'),'error');
      updateSaveStatus();
    }
  });
  $('#setExport').addEventListener('click', async ()=>{
    const btn = $('#setExport');
    if(btn) btn.disabled = true;
    try{
      const payload = await window.DataBackup.createExport(backupAdapters());
      const text = JSON.stringify(payload,null,2);
      const fileName = '高数学习数据_'+new Date().toISOString().slice(0,10)+'.json';
      let res;
      if(window.NativeFiles && typeof window.NativeFiles.exportFile==='function'){
        res = await window.NativeFiles.exportFile({fileName,mimeType:'application/json',text,title:'分享学习数据备份'});
      }else{
        const blob = new Blob([text],{type:'application/json'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fileName;
        a.click();
        setTimeout(()=>{ try{ URL.revokeObjectURL(a.href); }catch(e){} }, 1000);
        res = { mode: 'download' };
      }
      toast(res && res.mode==='share' ? '已生成学习数据文件，已打开分享面板' : '学习数据已导出','success');
    }catch(err){
      toast('导出失败：'+((err && err.message) || '未知错误'),'error');
    }finally{
      if(btn) btn.disabled = false;
    }
  });
  $('#setImport').addEventListener('click',()=>{
    modal('导入学习数据',
      '<p class="set-hint">选择或粘贴此前导出的 JSON 备份文件。导入前会自动保留当前数据，格式或版本校验失败、写入中断时自动回滚；将恢复做题记录、错题、掌握度、背诵、成绩摘要、自建题、AI 缓存、设置、试卷历史及历次作答、试卷错题复习状态、未交卷考试草稿与草稿纸。已保存的 API Key 不受影响，迁移自动备份不会作为正式数据导入。</p>'+
      '<div class="field"><label for="impDataText">备份内容（选择 JSON 文件或直接粘贴）</label><button type="button" class="btn btn-outline btn-sm" id="impDataPick">选择 JSON 文件</button> <span id="impDataFileName" style="color:var(--muted);font-size:13px"></span></div>'+
      '<textarea id="impDataText" aria-label="粘贴备份 JSON" style="min-height:180px" placeholder="粘贴导出的 JSON..."></textarea>',
      '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-primary" id="impDataGo">导入</button>', true);
    const pickBtn = $('#impDataPick');
    if(pickBtn) pickBtn.addEventListener('click',()=>pickJsonInto('#impDataText','#impDataFileName',pickBtn));
    $('#impDataGo').addEventListener('click', async ()=>{
      const btn = $('#impDataGo');
      if(btn) btn.disabled = true;
      try{
        const text = $('#impDataText').value;
        if(!text || !text.trim()) throw new Error('请选择或粘贴备份内容');
        const obj = JSON.parse(text);
        const res = await window.DataBackup.importPayload(backupAdapters(), obj);
        STORE.data = res.mainData;
        STORE.data.settings = Object.assign({}, SETTINGS_DEFAULTS, STORE.data.settings || {});
        delete STORE.data.settings.ocr;
        normalizeReminderSettingsObject(STORE.data.settings);
        const importedReminderEnabled = STORE.data.settings.reminderEnabled === true;
        const reminderRes = await reconcileReminderFromSettings();
        exam = null;
        closeModal(); applyTheme(); updateBadges(); renderSettings();
        let msg = '学习数据已导入'+(res.skippedCustom?'（跳过 '+res.skippedCustom+' 道无效或重复的自建题）':'');
        if(importedReminderEnabled){
          if(reminderRes && reminderRes.ok && reminderRes.enabled){
            msg += '；每日提醒已按备份设置重新同步';
          }else{
            msg += '；提醒未开启：'+((reminderRes && reminderRes.message) || '请到系统设置开启通知权限后重新保存');
          }
        }
        toast(msg,'success');
      }catch(err){
        toast('导入失败：'+((err && err.message) || '格式错误'),'error');
        if(btn) btn.disabled = false;
      }
    });
  });
  $('#setClearRecords').addEventListener('click',()=>{
    modal('清空做题记录','<p>将清空全部学习数据：做题记录、错题本、知识点掌握度、背诵标记、成绩摘要、AI 出题缓存、试卷历史及历次作答、试卷错题复习状态、未交卷考试草稿、草稿纸内容与迁移备份；题库（含自建题）与设置保持不变。此操作不可撤销。</p>',
      '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-danger" id="confirmClearRecords">确认清空</button>');
    $('#confirmClearRecords').addEventListener('click', async ()=>{
      const btn = $('#confirmClearRecords');
      if(btn) btn.disabled = true;
      try{
        const res = await window.DataBackup.clearLearningData(backupAdapters());
        STORE.data = res.mainData;
        normalizeReminderSettingsObject(STORE.data.settings);
        exam = null;
        closeModal(); updateBadges(); renderSettings(); toast('做题记录已清空','success');
      }catch(err){
        toast('清空失败：'+((err && err.message) || '未知错误'),'error');
        if(btn) btn.disabled = false;
      }
    });
  });
  $('#setResetAll').addEventListener('click',()=>{
    modal('恢复全部默认','<p>将清空所有本地学习数据（含试卷历史、未交卷草稿、草稿纸与迁移备份），把题库恢复为初始题库（自建题也会清除），外观、刷题偏好、每日提醒（会关闭并取消已安排通知）与 AI 接口配置（含 Key）也会重置为默认值。此操作不可撤销。</p>',
      '<button class="btn btn-outline" data-close>取消</button><button class="btn btn-danger" id="confirmResetAll">确认恢复</button>');
    $('#confirmResetAll').addEventListener('click', async ()=>{
      const btn = $('#confirmResetAll');
      if(btn) btn.disabled = true;
      try{
        const res = await window.DataBackup.resetAllDefaults(backupAdapters());
        STORE.data = res.mainData;
        normalizeReminderSettingsObject(STORE.data.settings);
        const reminderRes = await reconcileReminderFromSettings();
        exam = null;
        applyTheme(); closeModal(); updateBadges(); renderSettings();
        if(reminderRes && reminderRes.ok === false){
          toast('已恢复全部默认，但取消旧提醒失败：'+((reminderRes.message) || '请稍后重试'),'error');
        }else{
          toast('已恢复全部默认','success');
        }
      }catch(err){
        toast('恢复失败：'+((err && err.message) || '未知错误'),'error');
        if(btn) btn.disabled = false;
      }
    });
  });
  updateSaveStatus();
}

function isModalOpen(){
  const r = document.getElementById('modalRoot');
  return !!(r && r.innerHTML.trim());
}
function hasOpenOverlays(){
  const sidebar = document.getElementById('sidebar');
  if(sidebar && sidebar.classList.contains('open')) return true;
  if(document.querySelector('.mi-panel:not([hidden])')) return true;
  return false;
}
function closeOpenOverlays(){
  let closed = false;
  const sidebar = document.getElementById('sidebar');
  if(sidebar && sidebar.classList.contains('open')){
    sidebar.classList.remove('open');
    closed = true;
  }
  if(window.MathInput && typeof window.MathInput.closeAll === 'function'){
    if(window.MathInput.closeAll()) closed = true;
  }
  document.querySelectorAll('.mi-panel').forEach(p=>{ if(!p.hidden){ p.hidden = true; closed = true; } });
  return closed;
}
// 统一触发：考试草稿、草稿纸最新笔迹、存储层待保存队列；失败保留待保存数据并刷新提示
function flushAllOnLeave(reason){
  const run = ()=>{
    const LC = window.NativeLifecycle;
    const deps = {
      flushDraft: ()=>flushDraftSave({silent:true}),
      flushScratchpad: ()=> (window.Scratchpad && typeof window.Scratchpad.flush === 'function') ? window.Scratchpad.flush() : Promise.resolve(true),
      flushStorage: ()=>STORE.flushPending(),
      getPendingCount: ()=>STORE.getPendingCount(),
      onFailure: ()=>{ try{ updateSaveStatus(); }catch(e){} }
    };
    let p;
    if(LC && typeof LC.runBackgroundFlush === 'function'){
      p = LC.runBackgroundFlush(deps);
    }else{
      const draft = (()=>{ try{ return deps.flushDraft(); }catch(e){ return {ok:false,error:e}; } })();
      const sp = Promise.resolve().then(deps.flushScratchpad).catch(()=>false);
      const st = Promise.resolve().then(deps.flushStorage).catch(err=>({ok:false,remaining:STORE.getPendingCount(),error:err}));
      p = Promise.all([sp,st]).then(([s,stored])=>({ok:s!==false && !!(stored && stored.ok), draft, scratchpad:s, storage:stored}));
    }
    return Promise.resolve(p).then(res=>{
      try{ updateSaveStatus(); }catch(e){}
      return res;
    }).catch(err=>({ok:false,error:err,reason}));
  };
  flushQueue = flushQueue.then(run, run);
  return flushQueue;
}
// 回到前台：未完成的保存先按存储层待保存队列重试；检测外部修订号变化时恢复最新数据，不覆盖待保存队列
async function handleAppForeground(){
  if(foregroundCheckPromise) return foregroundCheckPromise;
  foregroundCheckPromise = (async()=>{
    try{
      if(STORE.hasPending()){
        const res = await flushAllOnLeave('resume');
        if(!res || !res.ok || STORE.hasPending()){
          updateSaveStatus();
          const n = STORE.getPendingCount();
          if(n > 0) toast('仍有 '+n+' 项数据未保存，已保留待保存队列，请点击“重试保存”','error');
          return;
        }
      }
      if(!STORE._storage || typeof STORE._storage.loadMainData !== 'function') return;
      const before = STORE._storage.revision;
      await STORE._storage.loadMainData();
      const after = STORE._storage.revision;
      if(after !== before){
        await STORE.reload();
        applyTheme(); updateBadges(); updateSaveStatus();
        if(currentView === 'settings') renderSettings();
        else if(currentView !== 'quiz' && currentView !== 'exam') renderView(currentView);
        toast('检测到其他来源已更新学习数据，已恢复最新数据','success');
      }
    }catch(err){
      try{ updateSaveStatus(); }catch(e){}
      toast('恢复前台同步检查失败：'+((err && err.message) || '未知错误'),'error');
    }
  })();
  foregroundCheckPromise = foregroundCheckPromise.then(
    ()=>{ foregroundCheckPromise = null; },
    ()=>{ foregroundCheckPromise = null; }
  );
  return foregroundCheckPromise;
}
// 初始化本地提醒、Android 返回键和前后台监听（浏览器无原生插件时静默跳过）
async function initNativeIntegrations(){
  // 1) 每日提醒：启动时只做无弹窗的状态同步与点击监听
  try{
    ensureReminderSettings();
    const adapter = getReminderAdapter();
    if(adapter){
      if(!reminderActionListener && typeof adapter.onAction === 'function'){
        reminderActionListener = adapter.onAction(handleReminderNotificationAction);
      }
      const res = await adapter.sync(STORE.data.settings, { requestPermission:false });
      if(STORE.data.settings.reminderEnabled && !(res && res.ok && res.enabled)){
        STORE.data.settings.reminderEnabled = false;
        try{ await STORE.saveSettings(); updateSaveStatus(); }catch(e){ handleSaveError(e,'保存提醒设置失败'); }
        toast('每日提醒未开启：'+((res && res.message) || '请检查系统通知权限'),'error');
      }else if(res && res.ok === false && res.reason === 'cancel-failed'){
        toast(res.message || '取消旧提醒失败，请重试','error');
      }
    }
  }catch(e){ /* 提醒初始化失败不影响应用启动 */ }

  // 2) Android 返回键与前后台生命周期
  try{
    const LC = window.NativeLifecycle;
    const AppPlugin = LC && typeof LC.resolveAppPlugin === 'function'
      ? LC.resolveAppPlugin(window.Capacitor)
      : null;
    if(AppPlugin){
      if(!backController){
        backController = LC.createBackController({
          app: AppPlugin,
          getCurrentView: ()=>currentView,
          isScratchpadOpen: ()=>!!(window.Scratchpad && typeof window.Scratchpad.getState==='function' && window.Scratchpad.getState().open),
          closeScratchpad: ()=>{ if(window.Scratchpad) window.Scratchpad.toggle(false); },
          hasModal: isModalOpen,
          closeModal: closeModal,
          hasOverlays: hasOpenOverlays,
          closeOverlays: closeOpenOverlays,
          exitQuizOrExam: (view)=>{
            if(view === 'quiz') exitQuizWithConfirm();
            else if(document.body.classList.contains('exam-answering')) navigate('dashboard');
            else navigate('dashboard', {skipDraftGuard:true}); // 仅试卷组卷页返回总览时不再弹出未交卷确认
          },
          isHome: ()=>currentView === 'dashboard',
          goHome: ()=>{ navigate('dashboard'); },
          showToast: (msg)=>toast(msg),
          exitApp: ()=>AppPlugin.exitApp()
        });
        backController.attach();
      }
      if(!appStateController){
        appStateController = LC.createAppStateController({
          app: AppPlugin,
          onBackground: ()=>{ flushAllOnLeave('background').catch(()=>{}); },
          onForeground: ()=>{ handleAppForeground(); }
        });
        appStateController.attach();
      }
    }
  }catch(e){ /* 返回键/生命周期初始化失败不影响应用使用 */ }
}
function ensureReminderSettings(){
  if(STORE && STORE.data && STORE.data.settings) normalizeReminderSettingsObject(STORE.data.settings);
}

/* ============================================================
 * 初始化（异步加载本地数据，加载完成后再初始化界面）
 * ============================================================ */
function initUI(){
  $$('.nav-item').forEach(n=>n.addEventListener('click',()=>navigate(n.dataset.view)));
  $$('.mobile-tab').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.view)));
  $('#menuToggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  // 手机软键盘/动态视口：让弹窗与全屏草稿纸随可视区域收缩，避免按钮被软键盘遮挡
  const syncViewport = () => {
    const vv = window.visualViewport;
    if(!vv) return;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--vv-height', vv.height + 'px');
    rootStyle.setProperty('--vv-top', Math.max(0, vv.offsetTop) + 'px');
    const keyboardOpen = (window.innerHeight - vv.height) > 120;
    document.documentElement.classList.toggle('keyboard-open', keyboardOpen);
  };
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize', syncViewport);
    window.visualViewport.addEventListener('scroll', syncViewport);
    syncViewport();
  }
  // 键盘快捷键：答题时 A/B/C/D
  document.addEventListener('keydown',e=>{
    if(currentView!=='quiz'||!quiz||quiz.finished)return;
    if(e.isComposing || e.defaultPrevented) return;
    const t = e.target;
    if(t && t.closest && t.closest('button,input,textarea,select,a,[role="button"],[role="radio"],[role="switch"],summary')) return; // 让原生控件自行处理键盘激活
    const q=quiz.queue[quiz.idx];
    if(q.type==='choice' && !quiz.results[q.id] && !quiz.pendingResult[q.id] && !(quiz.gate && quiz.gate.isBusy(q.id)) && !quiz.busy[q.id] && 'ABCD'.includes(e.key.toUpperCase())){
      const k=e.key.toUpperCase();
      if(k.charCodeAt(0)-65 < q.options.length){ quiz.answers[q.id]=k; renderQuiz(); }
    }
    if(e.key==='Enter'){
      if($('#submitAns')) $('#submitAns').click();
      else if($('#nextQ')) $('#nextQ').click();
    }
  });
  // 页面切后台 / 锁屏 / 关闭或刷新：保存考试草稿、草稿纸最新笔迹并冲刷存储待保存队列（不依赖定时器）
  const flushOnLeave = (reason) => {
    flushAllOnLeave(reason || 'leave').catch(()=>{});
  };
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') flushOnLeave('visibility'); });
  window.addEventListener('pagehide', ()=>flushOnLeave('pagehide'));
  window.addEventListener('beforeunload', e=>{
    flushOnLeave('beforeunload');
    if(currentView==='exam' && exam && !exam.submitted && hasExamWork(exam)){
      e.preventDefault();
      e.returnValue='当前作答尚未提交，确定离开吗？';
      return e.returnValue;
    }
  });
  updateBadges();
  renderDashboard();
  syncMobileNav('dashboard');
  // 刷新/重开页面后检测未完成草稿并提示恢复（轻延迟，避免阻塞首屏渲染）
  setTimeout(()=>{
    if(currentView!=='dashboard' || $('#modalRoot').innerHTML) return;
    const drafts = window.ExamDraft ? window.ExamDraft.list() : [];
    if(drafts.length) showDraftResumeModal(drafts[0]);
  }, 350);
  if (STORE._migrated) {
    setTimeout(()=>toast('题库已更新至最新 '+STORE.data.questions.length+' 题','success'), 400);
  }
  if (STORE._notice) {
    setTimeout(()=>toast(STORE._notice,'error'), 500);
  }
  STORE.onExternalChange(async ()=>{
    try{
      await STORE.reload();
      applyTheme(); updateBadges(); updateSaveStatus();
      if(currentView === 'settings') renderSettings();
      else if(currentView !== 'quiz' && currentView !== 'exam') renderView(currentView);
      toast('其他标签页已更新学习数据，已刷新','success');
    }catch(e){ /* 忽略刷新失败 */ }
  });
}
function showLoadError(err){
  const msg = (err && err.message) ? err.message : '未知错误';
  const wrap = document.getElementById('viewWrap');
  if(wrap){
    wrap.innerHTML = `<div class="card" style="max-width:640px;margin:40px auto;text-align:center">
      <h2 style="margin-bottom:12px">本地学习数据加载失败</h2>
      <p style="color:var(--muted);line-height:1.8;margin-bottom:18px">${esc(msg)}</p>
      <button class="btn btn-primary" id="appRetryLoad">重试加载</button>
    </div>`;
    const btn = document.getElementById('appRetryLoad');
    if(btn) btn.addEventListener('click',()=>location.reload());
  }
  toast('加载本地数据失败：'+msg,'error');
}
async function boot(){
  try{
    await STORE.load();
    applyTheme();
    initUI();
    initNativeIntegrations();
  }catch(err){
    showLoadError(err);
  }
}
boot();
