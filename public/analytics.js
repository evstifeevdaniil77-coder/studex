// Опциональный загрузчик счётчиков посещаемости (Яндекс.Метрика / GA4).
// Активируется автоматически при задании ENV-переменных YANDEX_METRIKA_ID и/или GA4_MEASUREMENT_ID на сервере.
(function initStudexAnalytics() {
  const cfg = window.STUDEX_ANALYTICS || {};
  const ymId = Number(cfg.ymId);
  const ga4Id = String(cfg.ga4Id || '').trim();

  if (Number.isInteger(ymId) && ymId > 0) {
    window.ym = window.ym || function ymProxy() {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
    window.ym.l = Date.now();
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(s);
    window.ym(ymId, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
    });
  }

  if (/^G-[A-Z0-9]{6,}$/i.test(ga4Id)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
    document.head.appendChild(s);
    window.gtag('js', new Date());
    window.gtag('config', ga4Id, { anonymize_ip: true });
  }
})();
