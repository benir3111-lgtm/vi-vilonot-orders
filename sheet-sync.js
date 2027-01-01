// הגדרות > סנכרון לגיליונות: מסביר מתי הסנכרון היומי רץ. לא מדביקים קוד בגיליון, כי הוא פתוח לעריכה לכל מי שיש לו קישור.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h || !h.saveSettings) return;
  function paint(sec) {
    sec.innerHTML = `<h3>סנכרון לגיליונות גוגל</h3>
      <p class="muted"><b>פעם ביום, בימים ראשון עד שישי בסביבות 13:00,</b> מה שהשתנה כאן עובר לגיליון של אותה שנה: הזמנה חדשה, תשלום, מחיר, עלות תפירה ובד, ותשלום לספק.</p>
      <p class="muted">הסנכרון רץ דרך Claude במחשב, אז המחשב ואפליקציית Claude צריכים להיות פתוחים. אם הם היו סגורים, הוא רץ כשפותחים אותם.</p>
      <p class="muted">צריך עכשיו? כותבים ל-Claude "תסתנכרן". גם מה ששונה בגיליון עובר לכאן רק ככה.</p>
      ${h.settings.mapsUrl ? `<div class="f"><label for="vi-gmap">מסלול לפי גוגל מאפ: הקישור מגוגל</label><input id="vi-gmap" type="url" dir="ltr" data-gmap value="${h.esc(h.settings.mapsUrl)}"></div>` : ''}`;
  }
  const app = document.getElementById('app');
  const place = () => {
    const root = app.querySelector('.app');
    if (!root || !location.hash.startsWith('#/settings') || root.querySelector('.vi-sheet-card')) return;
    const sec = document.createElement('section'); sec.className = 'card set vi-sheet-card';
    const after = root.querySelector('.vi-push-card') || root.querySelector('.card.set');
    if (after) after.after(sec); else root.append(sec);
    paint(sec);
  };
  new MutationObserver(place).observe(app, { childList: true, subtree: true });
  place(); // גם כשנכנסים ישר להגדרות
  app.addEventListener('change', async e => {
    const g = e.target.closest('[data-gmap]'); if (!g || !window.ViRoute) return;
    const u = g.value.trim(), old = h.settings.mapsUrl || '';
    if (u && !ViRoute.googleUrl.test(u)) { h.toast('זה לא הקישור הנכון. הוא מתחיל ב-script.google.com ונגמר ב-exec'); return; }
    try {
      await h.saveSettings({ mapsUrl: u }); if (!u) { h.toast('החיבור לגוגל מאפ הוסר'); return; }
      h.toast('בודק את החיבור לגוגל…');
      if (!await ViRoute.test().catch(() => false)) { await h.saveSettings({ mapsUrl: old === u ? '' : old }); h.toast('גוגל לא ענה. בודקים שנבחר Anyone ושהודבק הקוד החדש'); return; }
      h.toast('מחובר. המסלול יחושב לפי גוגל מאפ');
    } catch (_) { h.toast('לא נשמר. בודקים את הקליטה ומנסים שוב'); }
  });
})();
