(function () {
  'use strict';
  const container = document.querySelector('.article-views-live');
  if (!container) return;
  const value = container.querySelector('.article-views-value');
  const status = container.querySelector('.article-views-status');
  const canonical = new URL(container.dataset.url);
  const hasSnapshot = /^\d/.test(value.textContent);

  // Local previews and copies on other domains must never increase production counts.
  if (window.location.origin !== canonical.origin) {
    if (!hasSnapshot) value.textContent = '待统计';
    status.textContent = '（本地预览不计数）';
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const headers = { 'x-bsz-referer': canonical.href };
  try {
    const identity = localStorage.getItem('bsz-id');
    if (identity) headers.Authorization = 'Bearer ' + identity;
  } catch { /* Counts still work when browser storage is unavailable. */ }

  // Exactly one POST per article load. A failed POST is not retried (it may have counted).
  fetch(container.dataset.api, { method: 'POST', headers, signal: controller.signal, credentials: 'omit' })
    .then(async response => {
      if (!response.ok) throw new Error('Statistics unavailable');
      const result = await response.json();
      const count = result.data && result.data.page_pv;
      if (result.success !== true || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
      value.textContent = count.toLocaleString('zh-CN');
      status.textContent = '';
      container.title = '从新版统计启用后累计；刷新或再次打开文章会增加次数';
      const identity = response.headers.get('Set-Bsz-Identity');
      if (identity) {
        try { localStorage.setItem('bsz-id', identity); } catch { /* Optional storage. */ }
      }
    })
    .catch(() => {
      if (!hasSnapshot) value.textContent = '暂不可用';
      status.textContent = hasSnapshot ? '（上次发布数据，实时统计暂不可用）' : '（统计服务暂不可用）';
    })
    .finally(() => clearTimeout(timeout));
})();
