/* ============================================================
 * 试卷历史 / 作答记录 / 试卷错题复习 独立模块（零依赖）
 * - 存储优先 IndexedDB，失败时降级 localStorage（带容量提示）
 * - 所有记录带 version 字段；Paper 保存完整题目快照，避免题库变动导致失联
 * - 挂载顺序：必须在 app.js 之后加载（复用其工具函数与判分逻辑）
 * ============================================================ */
(function () {
  'use strict';

  /* 数学文本排版（复用 math-render.js），缺失时退回普通转义 */
  const mhtml = s => (typeof MathText !== 'undefined' ? MathText.render(s) : esc(s));
  const SM = (typeof window !== 'undefined' && window.ScoreModel) || (typeof require === 'function' ? require('./score-model.js') : null);

  const DATA_VERSION = 1;
  const DB_NAME = 'zsbk_history_db';
  const DB_VER = 1;
  const FALLBACK_KEY = 'zsbk_history_fallback_v1';

  let db = null;
  let useFallback = false;
  let warnedFallback = false;
  let warnedQuota = false;

  /* 筛选状态（视图间切换保留） */
  const hiFilter = { kw: '', status: 'all', sort: 'new' };
  const wbFilter = { mastered: 'unmastered', paper: 'all', kp: 'all', sort: 'count' };
  let redo = null; // { items, idx, answers, selfEval, revealed }

  /* ---------- 存储层 ---------- */
  function blankFallback() {
    return { version: DATA_VERSION, papers: [], attempts: [], meta: {} };
  }
  function readFallback() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (!raw) return blankFallback();
      const o = JSON.parse(raw);
      if (!o || o.version !== DATA_VERSION) throw new Error('version mismatch');
      return o;
    } catch (e) {
      toast('历史数据损坏，已按空记录恢复');
      const b = blankFallback();
      writeFallback(b);
      return b;
    }
  }
  function writeFallback(o) {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(o));
    } catch (e) {
      if (!warnedQuota) {
        warnedQuota = true;
        toast('本地存储容量不足，请删除部分历史试卷', 'error');
      }
    }
  }
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VER); }
      catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('papers')) d.createObjectStore('papers', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('attempts')) {
          const s = d.createObjectStore('attempts', { keyPath: 'id' });
          s.createIndex('paperId', 'paperId', { unique: false });
        }
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('open failed'));
      req.onblocked = () => reject(new Error('blocked'));
    });
  }
  async function ensureDB() {
    if (useFallback) return null;
    if (db) return db;
    try {
      db = await openDB();
      return db;
    } catch (e) {
      useFallback = true;
      if (!warnedFallback) {
        warnedFallback = true;
        toast('当前环境不支持 IndexedDB，已改用 localStorage 保存历史', 'error');
      }
      return null;
    }
  }
  function tx(store, mode, op) {
    return ensureDB().then(d => {
      if (!d) return undefined;
      return new Promise((resolve, reject) => {
        const t = d.transaction(store, mode);
        const req = op(t.objectStore(store));
        t.oncomplete = () => resolve(req && req.result !== undefined ? req.result : undefined);
        t.onerror = () => reject(t.error || new Error('transaction failed'));
        t.onabort = () => reject(t.error || new Error('transaction abort'));
      });
    }).catch(e => {
      toast('历史记录读写失败：' + (e && e.message ? e.message : '未知错误'), 'error');
      throw e;
    });
  }
  async function getAll(store) {
    if (await ensureDB()) return (await tx(store, 'readonly', s => s.getAll())) || [];
    return readFallback()[store] || [];
  }
  async function putOne(store, obj) {
    if (await ensureDB()) return tx(store, 'readwrite', s => s.put(obj));
    const o = readFallback();
    o[store] = (o[store] || []).filter(x => x.id !== obj.id).concat(obj);
    writeFallback(o);
  }
  async function getMeta(key, def) {
    if (await ensureDB()) {
      const r = await tx('meta', 'readonly', s => s.get(key));
      return r ? r.value : def;
    }
    const v = readFallback().meta[key];
    return v === undefined ? def : v;
  }
  async function setMeta(key, value) {
    if (await ensureDB()) return tx('meta', 'readwrite', s => s.put({ key, value }));
    const o = readFallback();
    o.meta[key] = value;
    writeFallback(o);
  }

  /* ---------- 对外数据 API ---------- */
  async function savePaper(qs, mode) {
    const paper = {
      version: DATA_VERSION,
      id: 'p' + now() + '_' + Math.random().toString(36).slice(2, 7),
      title: (mode === 'real' ? '真题标准卷' : mode === 'ai' ? 'AI 智能组卷' : '自由组卷') + ' · ' + fmtTime(now()),
      createdAt: now(),
      source: 'random',
      seed: null,
      mode: mode,
      full: qs.reduce((s, q) => s + (q.examScore || 0), 0),
      // 完整题目快照（深拷贝），防止题库变动或重排导致试卷失联
      questions: qs.map(q => JSON.parse(JSON.stringify(q)))
    };
    await putOne('papers', paper);
    return paper;
  }

  async function saveAttempt(exam, score, right, rows) {
    const wrongIds = rows.filter(r => !r.ok).map(r => r.q.id);
    const results = {};
    rows.forEach(r => {
      results[r.q.id] = {
        earned: Number(r.earned) || 0,
        maxScore: Number(r.maxScore) > 0 ? Number(r.maxScore) : (Number(r.q.examScore) > 0 ? Number(r.q.examScore) : (Number(r.q.fullScore) > 0 ? Number(r.q.fullScore) : 10)),
        correct: r.ok === true,
        selfEvaluated: r.selfEvaluated === true,
        matchedAnswer: (r.result && r.result.matchedAnswer) || null
      };
    });
    const partial = rows.filter(r => !r.ok && (Number(r.earned) || 0) > 0).length;
    const attempt = {
      version: DATA_VERSION,
      id: 'a' + now() + '_' + Math.random().toString(36).slice(2, 7),
      paperId: exam.paperId,
      answers: JSON.parse(JSON.stringify(exam.answers || {})),
      selfEval: JSON.parse(JSON.stringify(exam.selfEval || {})),
      score, full: exam.full, right, partial, total: exam.questions.length,
      results,
      wrongQuestionIds: wrongIds,
      startedAt: exam.startedAt || now(),
      submittedAt: now()
    };
    await putOne('attempts', attempt);
    // 本次答错的题写入未掌握；此前出错过的题本次答对则自动标记已掌握
    const mastered = await getMeta('mastered', {});
    const wrongSet = new Set(wrongIds);
    const prefix = attempt.paperId + '::';
    exam.questions.forEach(q => {
      const k = prefix + q.id;
      if (wrongSet.has(q.id)) mastered[k] = false;
      else if (mastered[k] !== undefined) mastered[k] = true;
    });
    await setMeta('mastered', mastered);
    return attempt;
  }

  // 级联删除策略：删除试卷时同时删除其全部 Attempt，并清理对应的掌握/重做附加记录
  async function deletePaperCascade(paperId) {
    const attempts = await getAll('attempts');
    const ids = attempts.filter(a => a.paperId === paperId).map(a => a.id);
    if (await ensureDB()) {
      await tx('papers', 'readwrite', s => s.delete(paperId));
      for (const id of ids) await tx('attempts', 'readwrite', s => s.delete(id));
    } else {
      const o = readFallback();
      o.papers = o.papers.filter(p => p.id !== paperId);
      o.attempts = o.attempts.filter(a => a.paperId !== paperId);
      writeFallback(o);
    }
    for (const key of ['mastered', 'extraWrong', 'extraWrongAt', 'extraWrongScore']) {
      const m = Object.assign({}, await getMeta(key, {}));
      Object.keys(m).forEach(k => { if (k.startsWith(paperId + '::')) delete m[k]; });
      await setMeta(key, m);
    }
    return ids.length;
  }

  // 从全部 Attempt 派生错题聚合；key = paperId::questionId
  async function buildWrongRecords() {
    const [papers, attempts, mastered, extraWrong, extraWrongAt, extraWrongScore] = await Promise.all([
      getAll('papers'), getAll('attempts'),
      getMeta('mastered', {}), getMeta('extraWrong', {}), getMeta('extraWrongAt', {}), getMeta('extraWrongScore', {})
    ]);
    const paperMap = new Map(papers.map(p => [p.id, p]));
    const map = new Map();
    attempts.forEach(a => {
      const paper = paperMap.get(a.paperId);
      if (!paper) return;
      (a.wrongQuestionIds || []).forEach(qid => {
        const snap = paper.questions.find(q => q.id === qid);
        if (!snap) return;
        const key = paper.id + '::' + qid;
        if (!map.has(key)) {
          map.set(key, {
            key, paperId: paper.id, paperTitle: paper.title, questionId: qid,
            questionSnapshot: snap, wrongCount: 0, attemptIds: [], lastWrongAt: 0, mastered: false,
            lastEarned: undefined, lastMaxScore: undefined, lastSelfEvaluated: false
          });
        }
        const r = map.get(key);
        const qr = attemptQuestionResult(a, snap);
        r.wrongCount++;
        r.attemptIds.push(a.id);
        if ((a.submittedAt || 0) >= r.lastWrongAt) {
          r.lastEarned = qr.earned;
          r.lastMaxScore = qr.maxScore;
          r.lastSelfEvaluated = qr.selfEvaluated;
        }
        r.lastWrongAt = Math.max(r.lastWrongAt, a.submittedAt || 0);
      });
    });
    Object.keys(mastered).forEach(k => { if (map.has(k)) map.get(k).mastered = !!mastered[k]; });
    Object.keys(extraWrong).forEach(k => {
      if (map.has(k)) {
        map.get(k).wrongCount += Number(extraWrong[k]) || 0;
        map.get(k).lastWrongAt = Math.max(map.get(k).lastWrongAt, Number(extraWrongAt[k]) || 0);
      }
    });
    Object.keys(extraWrongScore).forEach(k => {
      const r = map.get(k);
      const sc = extraWrongScore[k];
      if (!r || !sc || typeof sc !== 'object') return;
      if ((Number(sc.ts) || 0) >= r.lastWrongAt) {
        r.lastEarned = Number(sc.earned) || 0;
        r.lastMaxScore = Number(sc.maxScore) || 0;
        r.lastSelfEvaluated = sc.selfEvaluated === true;
      }
    });
    return [...map.values()].sort((a, b) => b.lastWrongAt - a.lastWrongAt);
  }

  // 复用 app.js 抽取的纯判分函数（若缺失则等价兜底）
  function judge(q, ans, selfEval) {
    if (typeof window.judgeExamQuestion === 'function') return window.judgeExamQuestion(q, ans, selfEval);
    if (q.autoJudge) {
      if (q.type === 'fill' && ans) {
        if (window.AnswerCheck && typeof window.AnswerCheck.checkAccepted === 'function') {
          return window.AnswerCheck.checkAccepted(ans, q.answer, q.acceptedAnswers || []).correct;
        }
        if (window.AnswerCheck) return window.AnswerCheck.check(ans, q.answer).correct;
        return normalize(ans) === normalize(q.answer);
      }
      return ans === q.answer;
    }
    return selfEval === true;
  }

  // 读取某次试卷作答中单题的过程分；兼容旧 Attempt（无 results 字段，仅有 selfEval/answers）
  function attemptQuestionResult(a, q) {
    if (a && a.results && typeof a.results === 'object' && a.results[q.id] && typeof a.results[q.id] === 'object') {
      const rr = a.results[q.id];
      if (SM) return SM.normalizeRecord(rr, q, { preferExamScore: true });
      const maxScore = Number(rr.maxScore) > 0 ? Number(rr.maxScore) : (Number(q.examScore) > 0 ? Number(q.examScore) : 10);
      const earned = Math.max(0, Math.min(maxScore, Number(rr.earned) || 0));
      return { correct: rr.correct === true || earned === maxScore, earned, maxScore, selfEvaluated: rr.selfEvaluated === true };
    }
    const ans = a && a.answers ? a.answers[q.id] : undefined;
    const se = a && a.selfEval ? a.selfEval[q.id] : undefined;
    if (SM) {
      const r = SM.buildResult(q, ans, se, { mode: 'exam', preferExamScore: true });
      return { correct: r.correct, earned: r.earned, maxScore: r.maxScore, selfEvaluated: r.selfEvaluated };
    }
    const maxScore = Number(q.examScore) > 0 ? Number(q.examScore) : (Number(q.fullScore) > 0 ? Number(q.fullScore) : 10);
    if (q.autoJudge) {
      const ok = judge(q, ans, se);
      return { correct: ok, earned: ok ? maxScore : 0, maxScore, selfEvaluated: false };
    }
    const earned = se === true ? maxScore : (typeof se === 'number' && Number.isFinite(se) ? Math.max(0, Math.min(maxScore, se)) : 0);
    return { correct: earned === maxScore && maxScore > 0, earned, maxScore, selfEvaluated: se !== undefined };
  }
  function attemptPartialCount(a, p) {
    if (typeof a.partial === 'number') return a.partial;
    return (p.questions || []).filter(q => {
      const r = attemptQuestionResult(a, q);
      return !r.correct && r.earned > 0;
    }).length;
  }
  function resultStatusHtml(q, res) {
    if (q.autoJudge) {
      return res.correct
        ? `<span style="color:var(--success)">✓ 完全正确（${res.earned}/${res.maxScore}）</span>`
        : `<span style="color:var(--danger)">✕ 错误（0/${res.maxScore}）</span>`;
    }
    if (res.correct) return `<span style="color:var(--success)">✓ 完全正确 · 自评 ${res.earned}/${res.maxScore}</span>`;
    if (res.earned > 0) return `<span style="color:var(--accent)">部分得分 ${res.earned}/${res.maxScore}（自评）</span>`;
    return `<span style="color:var(--danger)">✕ 0/${res.maxScore} 分（未得分）</span>`;
  }
  function redoScoreValues(maxScore) {
    const m = Number(maxScore);
    const top = Number.isFinite(m) ? Math.floor(m) : 0;
    return Array.from({ length: Math.max(0, top) + 1 }, (_, i) => i);
  }

  /* ---------- 视图：试卷历史 ---------- */
  let hiViewState = null;
  let hiComposing = false;
  function draftProgressOf(d) {
    const total = (d.questions || []).length;
    const filled = Object.keys(d.answers || {}).filter(k => { const v = d.answers[k]; return v !== undefined && v !== null && String(v).trim() !== ''; }).length;
    return { filled, total };
  }
  // 仅重绘搜索结果区域，保留搜索框、光标、焦点与输入法组合状态
  function renderHistoryList() {
    if (!hiViewState) return;
    const { papers, attempts, byPaper, draftByPaper } = hiViewState;
    let list = papers.filter(p =>
      !hiFilter.kw || p.title.includes(hiFilter.kw) || p.questions.some(q => q.stem.includes(hiFilter.kw))
    );
    if (hiFilter.status === 'doing') list = list.filter(p => draftByPaper.has(p.id));
    else if (hiFilter.status === 'done') list = list.filter(p => !draftByPaper.has(p.id) && (byPaper.get(p.id) || []).length > 0);
    else if (hiFilter.status === 'todo') list = list.filter(p => !draftByPaper.has(p.id) && !(byPaper.get(p.id) || []).length);
    list.sort((a, b) => hiFilter.sort === 'old' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt);

    const countEl = $('#hiCount');
    if (countEl) countEl.textContent = `共 ${papers.length} 套试卷 · ${attempts.length} 次作答`;
    const box = $('#hiList');
    if (!box) return;
    box.innerHTML = list.length ? list.map(p => {
      const ats = (byPaper.get(p.id) || []).slice().sort((a, b) => b.submittedAt - a.submittedAt);
      const done = ats.length > 0;
      const last = ats[0];
      const draft = draftByPaper.get(p.id) || null;
      const dp = draft ? draftProgressOf(draft) : null;
      const tag = draft ? '<span class="hi-tag doing">进行中</span>' : (done ? '<span class="hi-tag done">已提交</span>' : '<span class="hi-tag todo">未作答</span>');
      return `<div class="hi-row">
        <div class="hi-row-main">
          <div class="hi-row-title">${esc(p.title)} ${tag}</div>
          <div class="hi-row-sub"><span>生成于 ${fmtTime(p.createdAt)}</span><span>${p.questions.length} 题 · 满分 ${p.full} 分</span><span>作答 ${ats.length} 次</span><span>${p.mode === 'real' ? '真题模式' : p.mode === 'ai' ? 'AI 组卷' : '自由组卷'}</span>${draft ? `<span>草稿已答 <b style="color:var(--primary)">${dp.filled}/${dp.total}</b> 题 · 更新于 ${fmtTime(draft.updatedAt)}</span>` : ''}${last && !draft ? `<span>最近得分 <b style="color:var(--primary)">${last.score}/${last.full}</b></span>` : ''}</div>
        </div>
        <div class="hi-row-actions">
          <button class="btn btn-outline btn-sm" data-hi-detail="${p.id}">查看详情</button>
          <button class="btn btn-primary btn-sm" data-hi-continue="${p.id}">${draft ? '继续作答' : (done ? '继续作答' : '开始作答')}</button>
          <button class="btn btn-outline btn-sm" data-hi-redo="${p.id}">重新作答</button>
          <button class="btn btn-danger btn-sm" data-hi-del="${p.id}">删除</button>
        </div>
      </div>`;
    }).join('') : '<div class="hi-empty"><div class="ico">▧</div>暂无符合条件的试卷，去「随机组卷」生成一套吧</div>';

    box.querySelectorAll('[data-hi-detail]').forEach(b => b.addEventListener('click', () => {
      const p = papers.find(x => x.id === b.dataset.hiDetail);
      if (p && p._draftKey) { const d = draftByPaper.get(p.id); if (d && typeof window.resumeExamDraft === 'function') { window.resumeExamDraft(d); return; } }
      renderPaperDetail(b.dataset.hiDetail);
    }));
    box.querySelectorAll('[data-hi-continue]').forEach(b => b.addEventListener('click', () => {
      const p = papers.find(x => x.id === b.dataset.hiContinue);
      if (!p) return;
      const draft = draftByPaper.get(p.id);
      if (draft && typeof window.resumeExamDraft === 'function') { window.resumeExamDraft(draft); return; } // 进行中草稿：直接恢复上次作答
      const ats = (byPaper.get(p.id) || []).slice().sort((a, b2) => b2.submittedAt - a.submittedAt);
      const last = ats[0];
      openPaperForAnswer(p, last ? last.answers : {}, last ? last.selfEval : {});
    }));
    box.querySelectorAll('[data-hi-redo]').forEach(b => b.addEventListener('click', () => {
      const p = papers.find(x => x.id === b.dataset.hiRedo);
      if (!p) return;
      const draft = draftByPaper.get(p.id);
      if (draft) {
        if (!confirm('该试卷有未提交的作答草稿，重新作答将放弃旧草稿，确定吗？')) return;
        if (window.ExamDraft) window.ExamDraft.remove(draft.key);
      }
      openPaperForAnswer(p, {}, {});
    }));
    box.querySelectorAll('[data-hi-del]').forEach(b => b.addEventListener('click', async () => {
      const p = papers.find(x => x.id === b.dataset.hiDel);
      if (!p) return;
      const cnt = (byPaper.get(p.id) || []).length;
      if (!confirm(`确定删除「${p.title}」吗？将同时删除其 ${cnt} 条作答记录及对应的错题记录，不可恢复。`)) return;
      if (window.ExamDraft) {
        const dd = draftByPaper.get(p.id);
        if (dd) window.ExamDraft.remove(dd.key);
        else if (!p._draftKey) window.ExamDraft.remove(p.id);
      }
      if (!p._draftKey) await deletePaperCascade(p.id);
      toast('试卷及关联记录已删除', 'success');
      updateBadges();
      renderHistory();
    }));
  }
  async function renderHistory() {
    const [papers, attempts] = await Promise.all([getAll('papers'), getAll('attempts')]);
    const byPaper = new Map();
    attempts.forEach(a => {
      if (!byPaper.has(a.paperId)) byPaper.set(a.paperId, []);
      byPaper.get(a.paperId).push(a);
    });
    // 读取本地「进行中」草稿：与已提交 Attempt 区分展示，草稿不占用/不覆盖已提交记录
    const drafts = (window.ExamDraft && typeof window.ExamDraft.list === 'function') ? window.ExamDraft.list() : [];
    const draftByPaper = new Map(); // paperId -> draft
    const paperIdSet = new Set(papers.map(p => p.id));
    drafts.forEach(d => { if (d.paperId && paperIdSet.has(d.paperId)) draftByPaper.set(d.paperId, d); });
    // 没有对应试卷快照的孤儿草稿（如快照保存失败）也列出，保证仍可恢复
    drafts.forEach(d => {
      if (d.paperId && paperIdSet.has(d.paperId)) return;
      const pid = 'draft::' + d.key;
      papers.push({ id: pid, title: d.title || '未命名试卷', createdAt: d.startedAt || Date.now(), questions: d.questions || [], full: d.full || 0, mode: d.mode || 'custom', _draftKey: d.key });
      draftByPaper.set(pid, d);
    });
    hiViewState = { papers, attempts, byPaper, draftByPaper };

    $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷历史</h2><p>每次随机组卷自动保存题目快照，可多次作答、查看历次成绩与错题</p></div>
    <div class="card">
      <div class="hi-toolbar">
        <input type="text" id="hiKw" aria-label="搜索试卷标题或题干" placeholder="搜索试卷标题或题干" value="${esc(hiFilter.kw)}">
        <select id="hiStatus" aria-label="按状态筛选"><option value="all" ${hiFilter.status==='all'?'selected':''}>全部状态</option><option value="doing" ${hiFilter.status==='doing'?'selected':''}>进行中</option><option value="todo" ${hiFilter.status==='todo'?'selected':''}>未作答</option><option value="done" ${hiFilter.status==='done'?'selected':''}>已提交</option></select>
        <select id="hiSort" aria-label="排序方式"><option value="new" ${hiFilter.sort==='new'?'selected':''}>最新生成</option><option value="old" ${hiFilter.sort==='old'?'selected':''}>最早生成</option></select>
        <span class="spacer"></span>
        <span id="hiCount" style="font-size:12px;color:var(--muted)"></span>
      </div>
      <div class="hi-storage-tip">存储方式：${useFallback ? 'localStorage（容量有限，建议定期清理）' : 'IndexedDB'} · 题目快照已随试卷保存</div>
      <div id="hiList"></div>
    </div>`;

    const kwInput = $('#hiKw');
    kwInput.addEventListener('compositionstart', () => { hiComposing = true; });
    kwInput.addEventListener('compositionend', () => {
      hiComposing = false;
      hiFilter.kw = kwInput.value;
      renderHistoryList();
    });
    kwInput.addEventListener('input', () => {
      if (hiComposing || kwInput.isComposing) return; // 中文输入法组合期间不刷新结果，避免打断输入
      hiFilter.kw = kwInput.value;
      renderHistoryList();
    });
    $('#hiStatus').addEventListener('change', e => { hiFilter.status = e.target.value; renderHistoryList(); });
    $('#hiSort').addEventListener('change', e => { hiFilter.sort = e.target.value; renderHistoryList(); });
    renderHistoryList();
  }

  /* ---------- 视图：试卷详情与历次作答 ---------- */
  async function renderPaperDetail(paperId) {
    const [papers, attempts] = await Promise.all([getAll('papers'), getAll('attempts')]);
    const p = papers.find(x => x.id === paperId);
    if (!p) { toast('试卷不存在或已删除', 'error'); renderHistory(); return; }
    const ats = attempts.filter(a => a.paperId === paperId).sort((a, b) => b.submittedAt - a.submittedAt);
    const draft = (window.ExamDraft && typeof window.ExamDraft.get === 'function') ? window.ExamDraft.get(paperId) : null;
    const dp = draft ? draftProgressOf(draft) : null;
    $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷详情</h2><p>${esc(p.title)} · ${fmtTime(p.createdAt)} · ${p.questions.length} 题 / ${p.full} 分</p></div>
    <div class="card">
      <div class="btn-row" style="margin-bottom:16px"><button class="btn btn-outline btn-sm" id="hiBack">← 返回试卷历史</button><button class="btn btn-primary btn-sm" id="hiDetailContinue">${draft ? '继续上次作答' : '继续作答'}</button><button class="btn btn-outline btn-sm" id="hiDetailRedo">重新作答</button></div>
      ${draft ? `<div class="hi-row" style="border-left:3px solid var(--primary)">
        <div class="hi-row-main"><div class="hi-row-title">进行中的草稿 <span class="hi-tag doing">进行中</span></div>
          <div class="hi-row-sub"><span>已作答 ${dp.filled}/${dp.total} 题</span><span>开始于 ${fmtTime(draft.startedAt)}</span><span>最近更新 ${fmtTime(draft.updatedAt)}</span></div></div>
        <div class="hi-row-actions"><button class="btn btn-primary btn-sm" id="hiDetailDraftResume">继续作答</button></div>
      </div>` : ''}
      <h3 class="section-title"><span class="bar"></span>作答记录（${ats.length}）</h3>
      ${ats.length ? ats.map((a, idx) => `<div class="hi-row">
        <div class="hi-row-main"><div class="hi-row-title">第 ${ats.length - idx} 次作答 · ${a.score}/${a.full} 分</div>
          <div class="hi-row-sub"><span>提交于 ${fmtTime(a.submittedAt)}</span><span>完全正确 ${a.right}/${a.total} 题</span><span>部分得分 ${attemptPartialCount(a, p)} 题</span><span>错题 ${(a.wrongQuestionIds || []).length} 道</span></div></div>
        <div class="hi-row-actions"><button class="btn btn-outline btn-sm" data-hi-attempt="${a.id}">查看作答详情</button></div>
        <div id="attemptBox_${a.id}" style="flex-basis:100%"></div>
      </div>`).join('') : '<div class="hi-empty" style="padding:20px">尚未作答，点击「继续作答」开始</div>'}
    </div>`;

    $('#hiBack').addEventListener('click', renderHistory);
    $('#hiDetailContinue').addEventListener('click', () => {
      if (draft && typeof window.resumeExamDraft === 'function') { window.resumeExamDraft(draft); return; }
      const last = ats[0];
      openPaperForAnswer(p, last ? last.answers : {}, last ? last.selfEval : {});
    });
    if ($('#hiDetailDraftResume')) $('#hiDetailDraftResume').addEventListener('click', () => {
      if (draft && typeof window.resumeExamDraft === 'function') window.resumeExamDraft(draft);
    });
    $('#hiDetailRedo').addEventListener('click', () => {
      if (draft) {
        if (!confirm('该试卷有未提交的作答草稿，重新作答将放弃旧草稿，确定吗？')) return;
        if (window.ExamDraft) window.ExamDraft.remove(draft.key);
      }
      openPaperForAnswer(p, {}, {});
    });
    $$('[data-hi-attempt]').forEach(b => b.addEventListener('click', () => {
      const a = ats.find(x => x.id === b.dataset.hiAttempt);
      const box = $('#attemptBox_' + a.id);
      if (box.innerHTML) { box.innerHTML = ''; return; }
      box.innerHTML = `<div style="background:var(--bg);border-radius:10px;padding:12px;margin-top:8px">
        ${p.questions.map((q, i) => {
          const res = attemptQuestionResult(a, q);
          const ansRaw = a.answers[q.id];
          const ansText = ansRaw !== undefined && ansRaw !== ''
            ? ansRaw
            : (res.selfEvaluated ? `自评 ${res.earned}/${res.maxScore} 分` : (q.autoJudge ? '未作答' : '未自评'));
          const ansColor = res.correct ? 'var(--success)' : (res.earned > 0 ? 'var(--accent)' : 'var(--danger)');
          return `<div class="hi-q">
          <div class="hi-q-head"><b>第 ${i + 1} 题（${q.examSection || q.type} · ${res.maxScore}分）${resultStatusHtml(q, res)}</b><span class="hi-tag kp">${esc(kpName(q.kp))}</span></div>
          <div class="hi-q-stem">${mhtml(q.stem)}</div>
          <div class="hi-q-ans">你的答案：<b style="color:${ansColor}">${esc(ansText)}</b>　正确答案：<b style="color:var(--success)">${mhtml(q.answer)}</b></div>
          ${q.rubric ? `<div class="hi-q-analysis">评分要点：<span style="white-space:pre-wrap">${mhtml(q.rubric)}</span></div>` : ''}
          <div class="hi-q-analysis">解析：${mhtml(q.analysis || '暂无解析')}</div>
        </div>`;
        }).join('')}
      </div>`;
    }));
  }

  /* ---------- 视图：试卷错题复习（来自历史试卷错题快照） ---------- */
  async function renderWrongbook() {
    let list = await buildWrongRecords();
    const paperIds = [...new Set(list.map(r => r.paperId))];
    const kpIds = [...new Set(list.map(r => r.questionSnapshot.kp))];
    let shown = list.filter(r => wbFilter.mastered === 'all' ? true : wbFilter.mastered === 'yes' ? r.mastered : !r.mastered);
    if (wbFilter.paper !== 'all') shown = shown.filter(r => r.paperId === wbFilter.paper);
    if (wbFilter.kp !== 'all') shown = shown.filter(r => r.questionSnapshot.kp === wbFilter.kp);
    shown.sort((a, b) => wbFilter.sort === 'time' ? b.lastWrongAt - a.lastWrongAt : (b.wrongCount - a.wrongCount || b.lastWrongAt - a.lastWrongAt));
    const unmastered = list.filter(r => !r.mastered).length;

    $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷错题复习</h2><p>汇总历史试卷作答中的错题快照，按试卷/知识点筛选，支持重做与标记掌握</p></div>
    <div class="card">
      <div class="hi-toolbar">
        <select id="wbMastered" aria-label="按掌握状态筛选"><option value="unmastered" ${wbFilter.mastered==='unmastered'?'selected':''}>未掌握</option><option value="yes" ${wbFilter.mastered==='yes'?'selected':''}>已掌握</option><option value="all" ${wbFilter.mastered==='all'?'selected':''}>全部</option></select>
        <select id="wbPaper" aria-label="按试卷筛选"><option value="all">全部试卷</option>${paperIds.map(id => {
          const p = list.find(r => r.paperId === id);
          return `<option value="${id}" ${wbFilter.paper===id?'selected':''}>${esc(p.paperTitle)}</option>`;
        }).join('')}</select>
        <select id="wbKp" aria-label="按知识点筛选"><option value="all">全部知识点</option>${kpIds.map(k => `<option value="${esc(k)}" ${wbFilter.kp===k?'selected':''}>${esc(kpName(k))}</option>`).join('')}</select>
        <select id="wbSort" aria-label="排序方式"><option value="count" ${wbFilter.sort==='count'?'selected':''}>按错误次数</option><option value="time" ${wbFilter.sort==='time'?'selected':''}>按最近错误</option></select>
        <span class="spacer"></span>
        <button class="btn btn-primary btn-sm" id="wbRedoAll">重做筛选错题</button>
      </div>
      <div class="hi-storage-tip">共 ${list.length} 道错题 · 未掌握 ${unmastered} 道 · 当前显示 ${shown.length} 道</div>
      ${shown.length ? shown.map(r => `<div class="hi-row">
        <div class="hi-row-main">
          <div class="hi-row-title"><span class="hi-badge-num">错 ${r.wrongCount} 次</span> <span class="hi-tag kp">${esc(kpName(r.questionSnapshot.kp))}</span> ${r.mastered ? '<span class="hi-tag done">已掌握</span>' : ''}</div>
          <div class="hi-q-stem" style="margin-top:6px">${mhtml(r.questionSnapshot.stem)}</div>
          <div class="hi-row-sub"><span>所属试卷：${esc(r.paperTitle)}</span><span>最近错误：${fmtTime(r.lastWrongAt)}</span><span>类型：${r.questionSnapshot.type === 'choice' ? '选择' : r.questionSnapshot.type === 'fill' ? '填空' : '解答'}</span>${r.lastMaxScore !== undefined ? `<span>上次得分：${r.lastEarned}/${r.lastMaxScore}${r.lastEarned > 0 && r.lastEarned < r.lastMaxScore ? '（部分得分）' : ''}</span>` : ''}</div>
        </div>
        <div class="hi-row-actions">
          <button class="btn btn-primary btn-sm" data-wb-redo="${r.key}">重做此题</button>
          <button class="btn btn-outline btn-sm" data-wb-master="${r.key}">${r.mastered ? '取消掌握' : '标记已掌握'}</button>
        </div>
      </div>`).join('') : '<div class="hi-empty"><div class="ico">✓</div>暂无符合条件的错题</div>'}
    </div>`;

    $('#wbMastered').addEventListener('change', e => { wbFilter.mastered = e.target.value; renderWrongbook(); });
    $('#wbPaper').addEventListener('change', e => { wbFilter.paper = e.target.value; renderWrongbook(); });
    $('#wbKp').addEventListener('change', e => { wbFilter.kp = e.target.value; renderWrongbook(); });
    $('#wbSort').addEventListener('change', e => { wbFilter.sort = e.target.value; renderWrongbook(); });
    $('#wbRedoAll').addEventListener('click', () => {
      if (!shown.length) { toast('暂无可重做的错题', 'error'); return; }
      startRedo(shown.map(r => r.questionSnapshot), shown.map(r => r.key));
    });
    $$('[data-wb-redo]').forEach(b => b.addEventListener('click', () => {
      const r = list.find(x => x.key === b.dataset.wbRedo);
      if (r) startRedo([r.questionSnapshot], [r.key]);
    }));
    $$('[data-wb-master]').forEach(b => b.addEventListener('click', async () => {
      const r = list.find(x => x.key === b.dataset.wbMaster);
      if (!r) return;
      const m = await getMeta('mastered', {});
      m[r.key] = !r.mastered;
      await setMeta('mastered', m);
      toast(m[r.key] ? '已标记为掌握' : '已取消掌握', 'success');
      renderWrongbook();
    }));
  }

  /* ---------- 试卷错题重做视图（0~满分自评，更新掌握状态与错误次数） ---------- */
  function redoMaxScore(q) {
    if (SM) return SM.resolveMaxScore(q, { mode: 'wrongbook', preferExamScore: true });
    return Number(q.examScore) > 0 ? Number(q.examScore) : (Number(q.fullScore) > 0 ? Number(q.fullScore) : 10);
  }
  function startRedo(qs, keys) {
    redo = { items: qs, keys, idx: 0, answers: {}, selfEval: {}, revealed: {}, results: [], pending: null, pendingMeta: null, busy: false };
    renderRedo();
  }
  function renderRedo() {
    const q = redo.items[redo.idx];
    const total = redo.items.length;
    const ans = redo.answers[q.id];
    const maxScore = redoMaxScore(q);
    const pending = redo.pending && redo.pending.q.id === q.id ? redo.pending : null;
    const pendingMeta = redo.pendingMeta && redo.pendingMeta.q.id === q.id ? redo.pendingMeta : null;
    const retryMode = !!(pending || pendingMeta);
    const busy = !!redo.busy;
    let body = '';
    if (q.type === 'choice' && q.options) {
      body = `<div class="q-options" role="radiogroup" aria-label="选项">${q.options.map((o, j) => `<button type="button" class="q-option ${ans === 'ABCD'[j] ? 'selected' : ''}" role="radio" aria-checked="${ans === 'ABCD'[j] ? 'true' : 'false'}" data-rq="${q.id}" data-key="${'ABCD'[j]}"><span class="key">${'ABCD'[j]}</span><span>${mhtml(o)}</span></button>`).join('')}</div>`;
    } else if (q.type === 'fill') {
      body = `<input type="text" class="fill-input" id="rdFill" aria-label="填空题答案" placeholder="输入答案" value="${ans ? esc(ans) : ''}" ${retryMode ? 'disabled' : ''}>`;
    } else {
      const revealed = !!redo.revealed[q.id];
      const selected = redo.selfEval[q.id];
      const selectedNum = selected !== undefined && selected !== null && SM && SM.isValidSelfScore(selected, maxScore) ? Number(selected) : null;
      body = `<textarea class="essay-input" id="rdEssay" aria-label="我的解答" placeholder="我的解答（可选，可全部写在草稿纸上）" ${retryMode ? 'disabled' : ''}>${ans ? esc(ans) : ''}</textarea>
        <div class="btn-row" style="margin-bottom:6px"><button type="button" class="btn btn-outline btn-sm" id="rdReveal" ${retryMode ? 'disabled' : ''}>${revealed ? '收起参考答案' : '查看参考答案'}</button><button type="button" class="btn btn-outline btn-sm" id="rdScratch">打开草稿纸</button></div>
        ${revealed ? `<div class="ref-answer">
          <div><b>参考答案：</b>${mhtml(q.answer)}</div>
          <div style="margin-top:6px;color:var(--muted)"><b>详细解析：</b>${mhtml(q.analysis || '暂无解析')}</div>
          ${q.rubric ? `<div style="margin-top:6px"><b>评分要点：</b><div style="white-space:pre-wrap">${mhtml(q.rubric)}</div></div>` : ''}
          <div style="margin-top:10px;font-weight:700">本题满分 ${maxScore} 分</div>
          <div class="self-eval" style="margin-top:8px;display:block">
            <div style="font-size:12px;color:var(--muted);margin-bottom:6px">请选择得分（0~${maxScore} 分，按步骤给分）${selectedNum !== null ? `：<b style="color:var(--primary)">已选 ${selectedNum}/${maxScore} 分</b>` : ''}</div>
            <div class="self-score-group" style="display:flex;flex-wrap:wrap;gap:6px">
              ${redoScoreValues(maxScore).map(s => `<button type="button" class="btn btn-sm ${selectedNum === s ? 'btn-primary' : 'btn-outline'}" data-rd-eval="${s}" ${(retryMode || busy) ? 'disabled' : ''} style="min-width:36px">${s}</button>`).join('')}
            </div>
          </div>
        </div>` : ''}`;
    }
    $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷错题重做</h2><p>第 ${redo.idx + 1} / ${total} 题 · 解答题按 0~满分自评；完全正确才标记已掌握，部分得分/0 分仍累加错误次数</p></div>
    <div class="card">
      <div class="eq-num">第 ${redo.idx + 1} 题 <span class="hi-tag kp">${esc(kpName(q.kp))}</span></div>
      <div class="eq-stem" id="rdStem" tabindex="-1" style="margin:12px 0">${mhtml(q.stem)}</div>
      ${body}
      ${retryMode ? `<div style="color:var(--danger);font-size:13px;margin-top:10px">${pending ? '作答记录保存失败，已保留当前选择和待保存状态，请点击重试保存。' : '掌握状态保存失败，请点击重试保存。'}</div>` : ''}
      <div class="btn-row" style="margin-top:20px"><button class="btn btn-primary" id="rdSubmit" ${busy ? 'disabled' : ''}>${retryMode ? '重试保存' : (redo.idx === total - 1 ? '提交并查看结果' : '提交并下一题 →')}</button><button class="btn btn-outline" id="rdExit">返回试卷错题复习</button></div>
    </div>`;

    $$('[data-rq]').forEach(o => o.addEventListener('click', () => {
      if (retryMode || busy) return;
      redo.answers[q.id] = o.dataset.key;
      $$('[data-rq]').forEach(x => { x.classList.remove('selected'); x.setAttribute('aria-checked', 'false'); });
      o.classList.add('selected');
      o.setAttribute('aria-checked', 'true');
    }));
    if ($('#rdFill')) {
      $('#rdFill').addEventListener('input', e => { redo.answers[q.id] = e.target.value; });
      if (window.MathInput && !retryMode) window.MathInput.attach($('#rdFill'));
    }
    if ($('#rdEssay')) {
      $('#rdEssay').addEventListener('input', e => { redo.answers[q.id] = e.target.value; });
      if (window.MathInput && !retryMode) window.MathInput.attach($('#rdEssay'));
    }
    if ($('#rdScratch')) $('#rdScratch').addEventListener('click', () => { if (window.Scratchpad) window.Scratchpad.toggle(true); });
    if ($('#rdReveal')) $('#rdReveal').addEventListener('click', () => {
      if (retryMode || busy) return;
      redo.revealed[q.id] = !redo.revealed[q.id];
      renderRedo();
    });
    $$('[data-rd-eval]').forEach(b => b.addEventListener('click', () => {
      if (retryMode || busy) return;
      const score = Number(b.dataset.rdEval);
      if (!SM || !SM.isValidSelfScore(score, maxScore)) { toast('自评分必须是 0 到 ' + maxScore + ' 之间的整数', 'error'); return; }
      redo.selfEval[q.id] = score;
      renderRedo();
    }));
    $('#rdExit').addEventListener('click', () => {
      if (redo.pending || redo.pendingMeta) { toast('有未保存的评分，请先重试保存', 'error'); return; }
      renderWrongbook();
    });
    $('#rdSubmit').addEventListener('click', async () => {
      if (redo.busy) return;
      const pend = redo.pending && redo.pending.q.id === q.id ? redo.pending : null;
      const pendMeta = redo.pendingMeta && redo.pendingMeta.q.id === q.id ? redo.pendingMeta : null;
      if (pend || pendMeta) {
        redo.busy = true;
        let entry = null;
        if (pend) {
          const ok = await retryPendingAnswer();
          if (ok) { entry = pend; redo.pending = null; }
          else { redo.busy = false; renderRedo(); return; }
        } else {
          entry = pendMeta;
          redo.pendingMeta = null;
        }
        const metaOk = await saveRedoMeta(entry);
        if (!metaOk) {
          redo.pendingMeta = entry;
          redo.busy = false;
          renderRedo();
          return;
        }
        redo.busy = false;
        await finalizeRedoEntry(entry);
        return;
      }
      if (q.type === 'solve') {
        if (!redo.revealed[q.id]) { toast('请先查看参考答案并完成自评', 'error'); return; }
        const sc = redo.selfEval[q.id];
        if (!SM || !SM.isValidSelfScore(sc, maxScore)) { toast('请选择 0~' + maxScore + ' 的整数得分', 'error'); return; }
      }
      const result = SM ? SM.buildResult(q, redo.answers[q.id], redo.selfEval[q.id], { mode: 'wrongbook', preferExamScore: true })
        : (() => {
            const ok = judge(q, redo.answers[q.id], redo.selfEval[q.id]);
            return { correct: ok, earned: ok ? maxScore : 0, maxScore, selfEvaluated: q.type === 'solve' };
          })();
      const entry = { q, key: redo.keys[redo.idx], result };
      redo.busy = true;
      const ok = await recordAnswer(q, result, 'wrongbook', { preferExamScore: true });
      if (!ok) {
        redo.pending = entry;
        redo.busy = false;
        renderRedo();
        return;
      }
      const metaOk = await saveRedoMeta(entry);
      if (!metaOk) {
        redo.pendingMeta = entry;
        redo.busy = false;
        renderRedo();
        return;
      }
      redo.busy = false;
      await finalizeRedoEntry(entry);
    });
  }
  async function saveRedoMeta(entry) {
    try {
      const mastered = await getMeta('mastered', {});
      const extraWrong = await getMeta('extraWrong', {});
      const extraWrongAt = await getMeta('extraWrongAt', {});
      const extraWrongScore = await getMeta('extraWrongScore', {});
      mastered[entry.key] = entry.result.correct;
      if (!entry.result.correct) {
        const ts = now();
        extraWrong[entry.key] = (Number(extraWrong[entry.key]) || 0) + 1;
        extraWrongAt[entry.key] = ts;
        extraWrongScore[entry.key] = {
          earned: entry.result.earned,
          maxScore: entry.result.maxScore,
          selfEvaluated: entry.result.selfEvaluated === true,
          ts
        };
      } else {
        delete extraWrongScore[entry.key];
      }
      await Promise.all([
        setMeta('mastered', mastered), setMeta('extraWrong', extraWrong),
        setMeta('extraWrongAt', extraWrongAt), setMeta('extraWrongScore', extraWrongScore)
      ]);
      return true;
    } catch (e) {
      return false;
    }
  }
  async function finalizeRedoEntry(entry) {
    redo.results.push(entry);
    if (redo.idx < redo.items.length - 1) {
      redo.idx++;
      renderRedo();
      const stem = $('#rdStem');
      if (stem) stem.focus();
    } else {
      finishRedo();
    }
  }
  function finishRedo() {
    const results = redo.results.map(r => ({ earned: r.result.earned, maxScore: r.result.maxScore, correct: r.result.correct }));
    const sum = SM ? SM.summarizeResults(results)
      : { score: redo.results.filter(r => r.result.correct).length, maxScore: redo.results.length, fullCount: redo.results.filter(r => r.result.correct).length, partialCount: 0, zeroCount: 0, total: redo.results.length };
    $('#viewWrap').innerHTML = `<div class="page-head"><h2>试卷错题重做结果</h2><p>总得分 ${sum.score}/${sum.maxScore} 分 · 完全正确 ${sum.fullCount} 题 · 部分得分 ${sum.partialCount} 题，掌握状态已更新</p></div>
    <div class="card">
      <div class="result-detail" style="margin-bottom:14px;flex-wrap:wrap;gap:16px 26px">
        <div>总得分 <b style="color:var(--primary)">${sum.score}/${sum.maxScore}</b></div>
        <div>完全正确 <b style="color:var(--success)">${sum.fullCount}</b></div>
        <div>部分得分 <b style="color:var(--accent)">${sum.partialCount}</b></div>
        <div>未得分 <b style="color:var(--danger)">${sum.zeroCount}</b></div>
        <div>共 <b>${sum.total}</b> 题</div>
      </div>
      ${redo.results.map((r, i) => {
        const res = r.result;
        return `<div class="hi-q"><div class="hi-q-head"><b>第 ${i + 1} 题 ${resultStatusHtml(r.q, res)}</b><span class="hi-tag kp">${esc(kpName(r.q.kp))}</span></div>
        <div class="hi-q-stem">${mhtml(r.q.stem)}</div><div class="hi-q-ans">正确答案：<b style="color:var(--success)">${mhtml(r.q.answer)}</b>　本题得分：<b style="color:${res.correct ? 'var(--success)' : (res.earned > 0 ? 'var(--accent)' : 'var(--danger)')}">${res.earned}/${res.maxScore} 分</b></div>
        ${r.q.rubric ? `<div class="hi-q-analysis">评分要点：<span style="white-space:pre-wrap">${mhtml(r.q.rubric)}</span></div>` : ''}
        <div class="hi-q-analysis">解析：${mhtml(r.q.analysis || '暂无解析')}</div></div>`;
      }).join('')}
      <div class="btn-row" style="margin-top:20px"><button class="btn btn-primary" id="rdBack">返回试卷错题复习</button></div>
    </div>`;
    $('#rdBack').addEventListener('click', () => { redo = null; updateBadges(); renderWrongbook(); });
  }

  /* ---------- 全量备份/恢复/清空：读取或替换全部试卷历史与试卷错题复习状态 ---------- */
  async function exportData() {
    if (await ensureDB()) {
      const [papers, attempts, metaRows] = await Promise.all([
        getAll('papers'), getAll('attempts'), getAll('meta')
      ]);
      const meta = {};
      (metaRows || []).forEach(row => {
        if (row && row.key !== undefined) meta[row.key] = row.value;
      });
      return {
        version: DATA_VERSION,
        papers: papers || [],
        attempts: attempts || [],
        meta
      };
    }
    const o = readFallback();
    return {
      version: DATA_VERSION,
      papers: Array.isArray(o.papers) ? o.papers : [],
      attempts: Array.isArray(o.attempts) ? o.attempts : [],
      meta: isPlainMeta(o.meta)
    };
  }

  function isPlainMeta(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }

  async function replaceAll(data) {
    const src = data && typeof data === 'object' ? data : {};
    const papers = Array.isArray(src.papers) ? JSON.parse(JSON.stringify(src.papers)) : [];
    const attempts = Array.isArray(src.attempts) ? JSON.parse(JSON.stringify(src.attempts)) : [];
    const meta = isPlainMeta(src.meta) ? JSON.parse(JSON.stringify(src.meta)) : {};
    if (await ensureDB()) {
      await new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['papers', 'attempts', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        try {
          const ps = t.objectStore('papers'); ps.clear(); papers.forEach(p => ps.put(p));
          const as = t.objectStore('attempts'); as.clear(); attempts.forEach(a => as.put(a));
          const ms = t.objectStore('meta'); ms.clear();
          Object.keys(meta).forEach(k => ms.put({ key: k, value: meta[k] }));
        } catch (e) {
          try { t.abort(); } catch (_) { /* 忽略 */ }
          reject(e);
          return;
        }
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error || new Error('transaction failed'));
        t.onabort = () => reject(t.error || new Error('transaction abort'));
      });
      // 清掉可能残留的降级数据，避免切换存储方式时旧记录复活
      try { localStorage.removeItem(FALLBACK_KEY); } catch (e) { /* 忽略 */ }
      return;
    }
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify({
        version: DATA_VERSION, papers, attempts, meta
      }));
    } catch (e) {
      throw new Error('历史记录写入失败：' + ((e && e.message) || '存储空间不足'));
    }
  }

  async function clearAll() {
    if (await ensureDB()) {
      await new Promise((resolve, reject) => {
        let t;
        try { t = db.transaction(['papers', 'attempts', 'meta'], 'readwrite'); }
        catch (e) { reject(e); return; }
        try {
          t.objectStore('papers').clear();
          t.objectStore('attempts').clear();
          t.objectStore('meta').clear();
        } catch (e) {
          try { t.abort(); } catch (_) { /* 忽略 */ }
          reject(e);
          return;
        }
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error || new Error('transaction failed'));
        t.onabort = () => reject(t.error || new Error('transaction abort'));
      });
    }
    try { localStorage.removeItem(FALLBACK_KEY); } catch (e) { /* 忽略 */ }
  }

  window.HistoryModule = {
    VERSION: DATA_VERSION,
    FALLBACK_KEY, DB_NAME,
    savePaper, saveAttempt, deletePaperCascade, buildWrongRecords,
    exportData, replaceAll, clearAll,
    renderHistory, renderWrongbook,
    // 供 app.js 在判分与组卷时调用
    isFallback: () => useFallback
  };
})();
