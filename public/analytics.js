// Опциональный загрузчик счётчиков посещаемости (Яндекс.Метрика / GA4 / Meta Pixel).
// Активируется автоматически при задании ENV-переменных YANDEX_METRIKA_ID, GA4_MEASUREMENT_ID и/или META_PIXEL_ID на сервере.
(function initStudexAnalytics() {
  try {
    const cfg = window.STUDEX_ANALYTICS || {};
    const ymRaw = String(cfg.ymId ?? '').trim();
    const ymId = /^\d+$/.test(ymRaw) ? Number(ymRaw) : null;
    const ga4Id = String(cfg.ga4Id || '').trim().toUpperCase();
    const metaPixelId = String(cfg.metaPixelId || '').trim();

    if (Number.isInteger(ymId) && ymId > 0) {
      try {
        window.ym = window.ym || function ymProxy() {
          (window.ym.a = window.ym.a || []).push(arguments);
        };
        window.ym.l = Date.now();
        const s = document.createElement('script');
        s.async = true;
        s.src = 'https://mc.yandex.ru/metrika/tag.js';
        s.onerror = () => {};
        document.head.appendChild(s);
        window.ym(ymId, 'init', {
          clickmap: true,
          trackLinks: true,
          accurateTrackBounce: true,
          webvisor: true,
        });
      } catch { /* AdBlock / CSP safe */ }
    }

    if (/^G-[A-Z0-9]+$/.test(ga4Id)) {
      try {
        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
        const s = document.createElement('script');
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`;
        s.onerror = () => {};
        document.head.appendChild(s);
        window.gtag('js', new Date());
        window.gtag('config', ga4Id, { anonymize_ip: true });
      } catch { /* AdBlock / CSP safe */ }
    }

    if (/^\d+$/.test(metaPixelId)) {
      try {
        if (!window.fbq) {
          const n = function fbqProxy() {
            if (n.callMethod) n.callMethod.apply(n, arguments);
            else n.queue.push(arguments);
          };
          if (!window._fbq) window._fbq = n;
          n.push = n;
          n.loaded = true;
          n.version = '2.0';
          n.queue = [];
          window.fbq = n;
          const s = document.createElement('script');
          s.async = true;
          s.src = 'https://connect.facebook.net/en_US/fbevents.js';
          s.onerror = () => {};
          document.head.appendChild(s);
        }
        window.fbq('init', metaPixelId);
        window.fbq('track', 'PageView');
      } catch { /* AdBlock / CSP safe */ }
    }
  } catch { /* ignore */ }
})();
