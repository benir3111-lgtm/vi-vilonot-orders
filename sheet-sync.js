// הגדרות > חיבור לגיליון גוגל: יוצר קוד סודי, ומכין את הסקריפט שמדביקים פעם אחת בגיליון.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers, C = window.APP_CONFIG || {};
  if (!h || !h.saveSettings) return;
  let tpl = '';
  const load = async () => { if (!tpl) { const r = await fetch('sheet-script.txt?v=117'); if (!r.ok) throw new Error('no script'); tpl = await r.text(); } return tpl; };
  const status = () => (h.rows.sheet_sync || [])[0];
  function ago(at) { const m = Math.max(0, Math.round((Date.now() - new Date(at)) / 60000)); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דקות` : m < 1440 ? `לפני ${Math.round(m / 60)} שעות` : `לפני ${Math.round(m / 1440)} ימים`; }
  async function code() {
    const t = await load(); let tok = h.settings.sheetToken;
    if (!tok) {
      tok = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
      await h.saveSettings({ sheetToken: tok });
      if (h.sb && h.ws) { const { data } = await h.sb.from('workspaces').select('settings').eq('id', h.ws.id).single(); if (!data || (data.settings || {}).sheetToken !== tok) { delete h.settings.sheetToken; throw new Error('owner'); } }
    }
    return t.replace('__URL__', () => String(C.supabaseUrl || '').replace(/\/$/, '')).replace('__KEY__', () => C.supabaseKey || '').replace('__TOKEN__', () => tok);
  }
  function paint(sec) {
    const s = status(), fresh = s && Date.now() - new Date(s.at) < 36e5, miss = (s && s.report && s.report.missing) || [];
    sec.innerHTML = `<h3>חיבור לגיליון גוגל</h3>
      <p class="muted">${s ? `<b style="color:var(--c-${fresh ? 'green' : 'red'})">${fresh ? 'מחובר.' : 'החיבור נעצר.'}</b> עודכן ${h.esc(ago(s.at))}. ${+s.report.linked || 0} הזמנות מחוברות לשורה בגיליון.` : '<b style="color:var(--c-red)">עוד לא מחובר.</b> אחרי החיבור כל שינוי באפליקציה יעבור לבד לגיליון, בתוך כ-5 דקות: הזמנה חדשה, תשלום, מחיר, עלות תפירה ובד, ותשלום לספק.'}</p>
      ${miss.length ? `<p class="muted">לא נמצאה להן שורה מתאימה (אותו שם ואותו מחיר): ${miss.map(h.esc).join(', ')}</p>` : ''}
      <details ${s ? '' : 'open'}><summary style="font-weight:700;cursor:pointer;padding:8px 0">${s ? 'חיבור מחדש' : 'איך מחברים (פעם אחת, מהמחשב)'}</summary>
        <ol style="margin:8px 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>לוחצים כאן על "העתקת הקוד".</li>
          <li>פותחים את הגיליון של השנה (2027), ובתפריט: תוספים (Extensions) ואז Apps Script.</li>
          <li>מוחקים את מה שכתוב שם, מדביקים, ולוחצים על סמל השמירה.</li>
          <li>למעלה בוחרים connect ולוחצים "הפעלה" (Run).</li>
          <li>גוגל מבקש אישור: בוחרים את החשבון שלך ומאשרים. אם כתוב "Google hasn't verified this app", זה בגלל שהקוד פרטי שלך: לוחצים Advanced, ואז Go to, ומאשרים.</li>
        </ol>
        <button type="button" class="btn btn--primary btn--sm" data-sheet-copy>${h.icon('file')}העתקת הקוד</button>
        <p class="muted" style="margin:10px 0 0">הקוד סודי, לא שולחים אותו לאף אחד.</p></details>
      <details><summary style="font-weight:700;cursor:pointer;padding:8px 0">מסלול לפי גוגל מאפ${h.settings.mapsUrl ? ' ✓' : ' (לא חובה)'}</summary>
        <p class="muted">בלי זה המסלול מחושב לפי מפות חינמיות. עם זה גוגל עצמו מאתר את הכתובות ואת זמני הנסיעה. עושים אחרי החיבור שלמעלה, באותו חלון:</p>
        <ol style="margin:8px 0 14px;padding-inline-start:22px;line-height:1.7">
          <li>לוחצים Deploy (פריסה) ואז New deployment.</li>
          <li>בגלגל השיניים בוחרים Web app.</li>
          <li>ב-Execute as משאירים Me, וב-Who has access בוחרים Anyone.</li>
          <li>לוחצים Deploy, מעתיקים את הקישור שמופיע (Web app URL) ומדביקים כאן.</li>
        </ol>
        <div class="f"><label for="vi-gmap">הקישור מגוגל</label><input id="vi-gmap" type="url" dir="ltr" data-gmap value="${h.esc(h.settings.mapsUrl || '')}" placeholder="https://script.google.com/macros/s/.../exec"></div></details>`;
  }
  const app = document.getElementById('app');
  const place = () => {
    const root = app.querySelector('.app');
    if (!root || !location.hash.startsWith('#/settings') || root.querySelector('.vi-sheet-card')) return;
    const sec = document.createElement('section'); sec.className = 'card set vi-sheet-card';
    const after = root.querySelector('.vi-push-card') || root.querySelector('.card.set');
    if (after) after.after(sec); else root.append(sec);
    paint(sec); load().catch(() => {});
  };
  new MutationObserver(place).observe(app, { childList: true, subtree: true });
  place(); // גם כשנכנסים ישר להגדרות
  app.addEventListener('change', async e => {
    const g = e.target.closest('[data-gmap]'); if (!g || !window.ViRoute) return;
    const u = g.value.trim(), old = h.settings.mapsUrl || '';
    if (u && !ViRoute.googleUrl.test(u)) { h.toast('זה לא הקישור הנכון. הוא מתחיל ב-script.google.com ונגמר ב-exec'); return; }
    if (u && !h.settings.sheetToken) { h.toast('קודם מחברים את הגיליון: "העתקת הקוד"'); return; }
    try {
      await h.saveSettings({ mapsUrl: u }); if (!u) { h.toast('החיבור לגוגל מאפ הוסר'); return; }
      h.toast('בודק את החיבור לגוגל…');
      if (!await ViRoute.test().catch(() => false)) { await h.saveSettings({ mapsUrl: old === u ? '' : old }); h.toast('גוגל לא ענה. בודקים שנבחר Anyone ושהודבק הקוד החדש'); return; }
      h.toast('מחובר. המסלול יחושב לפי גוגל מאפ');
    } catch (_) { h.toast('לא נשמר. בודקים את הקליטה ומנסים שוב'); }
  });
  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-sheet-copy]'); if (!b) return;
    b.disabled = true;
    try {
      const text = await code(); let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(ta); ta.focus({ preventScroll: true }); ta.select(); ok = document.execCommand('copy'); ta.remove();
      }
      h.toast(ok ? 'הקוד הועתק. עכשיו פותחים את הגיליון' : 'ההעתקה נכשלה. לוחצים שוב');
    } catch (err) { h.toast(err.message === 'owner' ? 'רק בעל העסק יכול לחבר. נכנסים עם המייל הראשי' : 'לא הצליח. בודקים את החיבור לאינטרנט ומנסים שוב'); }
    b.disabled = false;
  });
})();
