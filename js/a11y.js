/* ============================================================
 * 可访问性纯逻辑：键盘激活、弹窗焦点循环与 Esc 关闭判断（零依赖，可单测）
 * ============================================================ */
(function (root) {
  'use strict';

  const FOCUSABLE_SELECTOR = [
    'button:not([disabled])',
    'a[href]',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  function isActivationKey(key) {
    return key === 'Enter' || key === ' ' || key === 'Spacebar';
  }

  function isEscapeKey(key) {
    return key === 'Escape' || key === 'Esc';
  }

  /* 计算 Tab 焦点在弹窗内循环的下一个索引；count<=0 返回 -1 */
  function nextFocusIndex(count, currentIndex, shiftKey) {
    const n = Number(count) || 0;
    if (n <= 0) return -1;
    const cur = Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < n ? currentIndex : -1;
    if (shiftKey) {
      if (cur <= 0) return n - 1;
      return cur - 1;
    }
    if (cur < 0 || cur >= n - 1) return 0;
    return cur + 1;
  }

  /* 收集容器内可聚焦元素（DOM 环境使用） */
  function focusableWithin(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(el => {
      if (!el || el.hidden) return false;
      if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
      if (el.offsetParent === null && el !== document.activeElement) return false;
      return true;
    });
  }

  /* 弹窗内 Tab 循环；返回是否已处理 */
  function trapTabKey(container, event) {
    if (!container || !event || event.key !== 'Tab') return false;
    const list = focusableWithin(container);
    if (!list.length) {
      if (event.preventDefault) event.preventDefault();
      return true;
    }
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    let idx = list.indexOf(active);
    if (idx < 0) idx = event.shiftKey ? list.length : -1;
    const next = nextFocusIndex(list.length, idx, !!event.shiftKey);
    if (event.preventDefault) event.preventDefault();
    if (next >= 0) list[next].focus();
    return true;
  }

  const api = {
    FOCUSABLE_SELECTOR,
    isActivationKey,
    isEscapeKey,
    nextFocusIndex,
    focusableWithin,
    trapTabKey
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.A11y = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
