// התראות בטלפון על הזמנה חדשה.
// מפעילים פעם אחת בהגדרות, בכל מכשיר שרוצים לקבל בו התראות. השליחה עצמה נעשית בענן (Supabase), כשנשמרת הזמנה חדשה.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  const C = window.APP_CONFIG || {};
  if (!h || !C.supabaseUrl) return;
  const VAPID_PUBLIC = 'BDekGlFBYOrVRDIN8m68xq4_ZDpW2TSqQ1SyTdi08dIIyqpyJgII-6IjiWFY3i1wxv5HbbPWGla6F02kjuPJW_c';
  const FN = C.supabaseUrl.replace(/\/$/, '') + '/functions/v1/notify-order';
  const TABLE = 'push_subs';
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const device = () => (isIOS ? 'אייפון' : /android/i.test(navigator.userAgent) ? 'אנדרואיד' : 'מחשב');
  const b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)); };
  const subs = () => h.rows[TABLE] || [];
  const token = () => { try { const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x)); return JSON.parse(localStorage.getItem(k)).access_token; } catch { return ''; } };

  async function currentSub() {
    if (!supported) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }
  async function enable() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { h.toast('ההתראות לא אושרו. אפשר לאשר אותן בהגדרות של הטלפון.'); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) }));
    const j = sub.toJSON();
    const old = subs().find(r => r.endpoint === j.endpoint);
    await h.save(TABLE, { ...(old || {}), endpoint: j.endpoint, keys: j.keys, device: device() });
    h.toast('ההתראות הופעלו במכשיר הזה');
    test(true);
  }
  async function disable() {
    const sub = await currentSub();
    if (sub) {
      const r = subs().find(x => x.endpoint === sub.endpoint);
      await sub.unsubscribe();
      if (r) await h.remove(TABLE, r.id);
    }
    h.toast('ההתראות כובו במכשיר הזה');
  }
  async function test(quiet) {
    const sub = await currentSub();
    if (!sub) return;
    const res = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }, body: JSON.stringify({ test: true, subscription: sub.toJSON() }) });
    if (!quiet) h.toast(res.ok ? 'נשלחה התראת בדיקה' : 'שליחת הבדיקה נכשלה');
  }

  async function paint(sec) {
    let state, btns;
    if (!supported) {
      state = isIOS && !standalone
        ? 'באייפון, התראות עובדות רק כשפותחים את המערכת מהאייקון במסך הבית.'
        : 'הדפדפן הזה לא תומך בהתראות.';
      btns = '';
    } else {
      const sub = await currentSub();
      const on = sub && Notification.permission === 'granted';
      state = on ? '<b style="color:var(--c-green)">פעילות במכשיר הזה.</b> כל הזמנה חדשה תקפוץ לך כהתראה, ובכל בוקר ב-8:00 סיכום מהסוכן.' : 'כבויות במכשיר הזה.';
      btns = on
        ? `<button class="btn btn--ghost btn--sm" data-push="test">שליחת התראת בדיקה</button><button class="btn btn--ghost btn--sm" data-push="off">כיבוי</button>`
        : `<button class="btn btn--primary btn--sm" data-push="on">${h.icon('check')}הפעלת התראות במכשיר הזה</button>`;
    }
    const others = subs().length;
    sec.innerHTML = `<h3>התראות וסיכום בוקר</h3>
      <p class="muted">${state}${others ? ` מכשירים שמקבלים התראות: ${others}.` : ''}</p>
      ${btns ? `<div class="btn-row" style="margin:0;flex-wrap:wrap">${btns}</div>` : ''}`;
  }

  const app = document.getElementById('app');
  new MutationObserver(() => {
    const root = app.querySelector('.app');
    if (!root || !location.hash.startsWith('#/settings') || root.querySelector('.vi-push-card')) return;
    const sec = document.createElement('section');
    sec.className = 'card set vi-push-card';
    const after = root.querySelector('.vi-pin-card') || root.querySelector('.card.set');
    if (after) after.after(sec); else root.append(sec);
    paint(sec);
  }).observe(app, { childList: true });
  app.addEventListener('click', async e => {
    const b = e.target.closest('[data-push]');
    if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.push === 'on') await enable();
      if (b.dataset.push === 'off') await disable();
      if (b.dataset.push === 'test') await test();
    } catch (err) { h.toast(err.message || 'משהו לא הצליח'); }
    const sec = app.querySelector('.vi-push-card');
    if (sec) paint(sec);
  });
})();
