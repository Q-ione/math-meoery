/* ============================================================
 * 公式 OCR 适配器（可配置、可替换，零外部依赖）
 * - 配置来源（不硬编码 Key）：
 *   1) window.__OCR_CONFIG__ = { provider, baseUrl, apiKey, timeoutMs }（可用于环境注入）
 *   2) 应用设置 STORE（localStorage: zsbk_math_v1 → settings.ocr）
 * - 支持：simpletex / mathpix / custom（自定义 OpenAI 类表单上传接口）
 * - 统一接口：FormulaOCR.isConfigured() / recognize(blob, {dataUrl})
 *   返回 { latex, provider }；失败抛出带中文 message 的 Error
 * ============================================================ */
(function (root) {
  'use strict';

  const PROVIDERS = {
    simpletex: { name: 'SimpleTex', defaultBase: 'https://server.simpletex.cn' },
    mathpix: { name: 'Mathpix', defaultBase: 'https://api.mathpix.com' },
    custom: { name: '自定义接口', defaultBase: '' }
  };
  const DEFAULT_TIMEOUT = 15000;

  function readStoredConfig() {
    try {
      const raw = localStorage.getItem('zsbk_math_v1');
      if (!raw) return {};
      const d = JSON.parse(raw);
      return (d && d.settings && d.settings.ocr) || {};
    } catch (e) { return {}; }
  }

  function getConfig() {
    const g = root.__OCR_CONFIG__ || {};
    const st = readStoredConfig();
    return {
      provider: String(g.provider || st.provider || '').trim(),
      baseUrl: String(g.baseUrl || st.baseUrl || '').trim(),
      apiKey: String(g.apiKey || st.apiKey || '').trim(),
      timeoutMs: Math.max(2000, Number(g.timeoutMs || st.timeoutMs || DEFAULT_TIMEOUT) || DEFAULT_TIMEOUT)
    };
  }

  function isConfigured() {
    const c = getConfig();
    return !!(c.provider && c.apiKey && (c.provider !== 'custom' || c.baseUrl));
  }

  function cleanLatex(s) {
    let t = String(s == null ? '' : s).trim();
    t = t.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
    // 去掉数学定界符（保留内部 LaTeX）
    t = t.replace(/^\\\[|\\\]$/g, '').replace(/^\\\(|\\\)$/g, '').replace(/^\$\$?|\$\$?$/g, '').trim();
    return t;
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => reject(new Error('图片读取失败'));
      fr.readAsDataURL(blob);
    });
  }

  async function fetchWithTimeout(url, options, timeoutMs) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, Object.assign({}, options, { signal: ctrl.signal }));
      const text = await res.text();
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch (e) { /* 非 JSON 响应 */ }
      if (!res.ok) {
        const msg = (json && (json.error || json.message || json.msg)) || ('HTTP ' + res.status);
        throw new Error(typeof msg === 'string' ? msg : ('HTTP ' + res.status));
      }
      return json !== null ? json : text;
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('请求超时（' + Math.round(timeoutMs / 1000) + ' 秒）');
      if (err && err.message) throw err;
      throw new Error('网络请求失败');
    } finally {
      clearTimeout(timer);
    }
  }

  function pickLatex(json) {
    if (json == null) return '';
    if (typeof json === 'string') return json;
    const cands = [
      json.latex, json.latex_styled, json.latex_simplified,
      json.res && json.res.latex, json.data && json.data.latex,
      json.data && json.data.result, json.result && (json.result.latex || json.result),
      json.text
    ];
    for (const c of cands) if (typeof c === 'string' && c.trim()) return c;
    return '';
  }

  const adapters = {
    /* SimpleTex：multipart 上传 file，请求头 token 传 Key */
    async simpletex(blob, cfg) {
      const base = (cfg.baseUrl || PROVIDERS.simpletex.defaultBase).replace(/\/+$/, '');
      const fd = new FormData();
      fd.append('file', blob, 'formula.png');
      const json = await fetchWithTimeout(base + '/api/latex_ocr', {
        method: 'POST',
        headers: { token: cfg.apiKey },
        body: fd
      }, cfg.timeoutMs);
      const latex = pickLatex(json);
      if (!latex) {
        const msg = (json && (json.message || json.msg || (json.res && json.res.message))) || '未返回识别结果';
        throw new Error(typeof msg === 'string' ? msg : '未返回识别结果');
      }
      return latex;
    },
    /* Mathpix：JSON 传图片 dataUrl；API Key 格式为 app_id:app_key */
    async mathpix(blob, cfg, extra) {
      const base = (cfg.baseUrl || PROVIDERS.mathpix.defaultBase).replace(/\/+$/, '');
      const parts = cfg.apiKey.split(':');
      if (parts.length < 2) throw new Error('Mathpix 的 Key 需按 app_id:app_key 填写');
      const src = (extra && extra.dataUrl) || await blobToDataUrl(blob);
      const json = await fetchWithTimeout(base + '/v3/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', app_id: parts[0].trim(), app_key: parts.slice(1).join(':').trim() },
        body: JSON.stringify({ src, formats: ['latex_styled'], math_inline_delimiters: ['$', '$'] })
      }, cfg.timeoutMs);
      const latex = pickLatex(json);
      if (!latex) throw new Error('未返回识别结果');
      return latex;
    },
    /* 自定义公式 OCR 接口：POST FormData(file)，Authorization: Bearer <Key>，返回 JSON 含 latex/text 字段 */
    async custom(blob, cfg) {
      const base = cfg.baseUrl.replace(/\/+$/, '');
      const fd = new FormData();
      fd.append('file', blob, 'formula.png');
      const json = await fetchWithTimeout(base, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + cfg.apiKey },
        body: fd
      }, cfg.timeoutMs);
      const latex = pickLatex(json);
      if (!latex) throw new Error('接口未返回识别的公式');
      return latex;
    }
  };

  async function recognize(blob, extra) {
    const cfg = getConfig();
    if (!cfg.provider) throw new Error('未配置识别服务商，请在「设置 → 公式识别 OCR」中配置');
    if (!cfg.apiKey) throw new Error('未配置 OCR API Key，请在「设置 → 公式识别 OCR」中配置');
    if (cfg.provider === 'custom' && !cfg.baseUrl) throw new Error('自定义接口未填写 API 地址');
    if (!blob || !blob.size) throw new Error('图片为空，请先在草稿纸手写公式');
    const adapter = adapters[cfg.provider];
    if (!adapter) throw new Error('不支持的识别服务商：' + cfg.provider);
    const raw = await adapter(blob, cfg, extra || {});
    const latex = cleanLatex(raw);
    if (!latex) throw new Error('识别结果为空，请调整书写后重试');
    return { latex, provider: cfg.provider };
  }

  root.FormulaOCR = {
    PROVIDERS,
    getConfig,
    isConfigured,
    recognize,
    blobToDataUrl,
    cleanLatex,
    adapterNames: Object.keys(adapters)
  };
})(typeof window !== 'undefined' ? window : globalThis);
