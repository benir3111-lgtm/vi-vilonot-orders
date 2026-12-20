// קוד נעילה של 4 ספרות: נדרש בכל פתיחה של המערכת, ואחרי דקה ברקע.
// הקוד נשמר (מוצפן חד-כיווני) בענן, כך שאותו קוד עובד בטלפון ובמחשב.
// "שכחתי את הקוד" מוציא מהמערכת. אחרי כניסה מחדש עם הקישור במייל בוחרים קוד חדש.
(function () {
  'use strict';
  if (new URLSearchParams(location.search).has('preview')) return;
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TABLE = 'app_lock';
  const LEN = 4;
  const AWAY_MS = 60 * 1000;
  const RESET_FLAG = 'vi-pin-reset';
  let unlocked = false, started = false, hiddenAt = 0, fails = 0, blockedUntil = 0;
  // רענון של הדף (למשל משיכה למטה) לא נועל מחדש, אם היית בפנים בדקה האחרונה
  const ALIVE = 'vi-pin-alive';
  try { const t = Number(sessionStorage.getItem(ALIVE)); if (t && Date.now() - t < AWAY_MS) unlocked = true; } catch (_) {}
  const keepAlive = () => { try { if (unlocked) sessionStorage.setItem(ALIVE, String(Date.now())); else sessionStorage.removeItem(ALIVE); } catch (_) {} };
  window.addEventListener('pagehide', keepAlive);
  window.addEventListener('beforeunload', keepAlive);

  const lockRow = () => (h.rows[TABLE] || [])[0];
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  async function hash(pin, salt) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin + ':vi-vilonot'));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ---------- המסך ----------
  const css = document.createElement('style');
  css.textContent = `
  .pin{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:24px 24px calc(24px + env(safe-area-inset-bottom));background:var(--bg);color:var(--text);font-family:var(--font-head)}
  .pin__logo{width:72px;height:72px;border-radius:20px;box-shadow:var(--shadow)}
  .pin h2{margin:0;font-size:24px;font-weight:800;text-align:center}
  .pin p{margin:-12px 0 0;min-height:22px;font-size:16px;color:var(--muted);text-align:center}
  .pin p.bad{color:var(--c-red,#DC2626)}
  .pin__dots{display:flex;gap:16px;direction:ltr}
  .pin__dots i{width:18px;height:18px;border-radius:50%;border:2px solid var(--muted)}
  .pin__dots i.on{background:var(--accent);border-color:var(--accent)}
  .pin__dots.shake{animation:pinshake .35s}
  @keyframes pinshake{20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
  .pin__pad{display:grid;grid-template-columns:repeat(3,76px);gap:14px;direction:ltr}
  .pin__pad button{height:76px;border:0;border-radius:50%;font:inherit;font-size:28px;font-weight:700;color:var(--text);background:var(--surface);box-shadow:var(--shadow);cursor:pointer}
  .pin__pad button:active{background:var(--accent);color:var(--on-accent)}
  .pin__pad button.ghost{background:transparent;box-shadow:none;font-size:16px;color:var(--muted)}
  .pin__forgot{border:0;background:none;font:inherit;font-size:16px;color:var(--muted);text-decoration:underline;min-height:48px;cursor:pointer}`;
  document.head.append(css);

  // mode: 'unlock' | 'set' | 'change'
  function show(mode) {
    let step = mode === 'change' ? 'old' : mode === 'set' ? 'new' : 'unlock';
    let entry = '', first = '';
    const el = document.createElement('div');
    el.className = 'pin';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.querySelector('.pin')?.remove();
    document.body.append(el);
    document.documentElement.style.overflow = 'hidden';
    const titles = { unlock: 'הקלד את קוד הכניסה', old: 'הקלד את הקוד הנוכחי', new: mode === 'set' ? 'בחר קוד כניסה של 4 ספרות' : 'בחר קוד חדש', confirm: 'הקלד שוב את הקוד, לאישור' };
    function draw(msg, bad) {
      el.innerHTML = `<img class="pin__logo" src="icon.svg" alt="">
        <h2>${titles[step]}</h2><p class="${bad ? 'bad' : ''}">${msg || ''}</p>
        <div class="pin__dots" aria-label="${entry.length} מתוך ${LEN}">${Array.from({ length: LEN }, (_, i) => `<i class="${i < entry.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="pin__pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-d="${n}">${n}</button>`).join('')}
          ${mode === 'change' ? '<button class="ghost" data-cancel>ביטול</button>' : '<span></span>'}<button data-d="0">0</button><button class="ghost" data-back aria-label="מחיקה">מחק</button></div>
        ${step === 'unlock' ? '<button class="pin__forgot" data-forgot>שכחתי את הקוד</button>' : ''}`;
    }
    function close() { el.remove(); document.documentElement.style.overflow = ''; }
    function shake(msg) { entry = ''; draw(msg, true); el.querySelector('.pin__dots').classList.add('shake'); }
    async function full() {
      const row = lockRow();
      if (step === 'unlock' || step === 'old') {
        if (Date.now() < blockedUntil) return shake('יותר מדי ניסיונות. נסה שוב בעוד חצי דקה.');
        const ok = row && (await hash(entry, row.salt)) === row.hash;
        if (!ok) { fails++; if (fails >= 5) { blockedUntil = Date.now() + 30000; fails = 0; } return shake('קוד שגוי, נסה שוב'); }
        fails = 0;
        if (step === 'unlock') { unlocked = true; close(); return; }
        step = 'new'; entry = ''; return draw();
      }
      if (step === 'new') { first = entry; step = 'confirm'; entry = ''; return draw(); }
      if (step === 'confirm') {
        if (entry !== first) { step = 'new'; first = ''; return shake('הקודים לא זהים. בוחרים שוב.'); }
        const salt = uuid();
        try {
          await h.save(TABLE, { ...(row || { id: uuid() }), salt, hash: await hash(entry, salt) });
          localStorage.removeItem(RESET_FLAG);
          unlocked = true; close(); h.toast(mode === 'change' ? 'הקוד הוחלף' : 'קוד הכניסה נשמר');
        } catch (e) { step = 'new'; shake('השמירה נכשלה. בדוק חיבור לאינטרנט ונסה שוב.'); }
      }
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.d !== undefined && entry.length < LEN) { entry += b.dataset.d; draw(); if (entry.length === LEN) setTimeout(full, 120); }
      else if (b.hasAttribute('data-back')) { entry = entry.slice(0, -1); draw(); }
      else if (b.hasAttribute('data-cancel')) close();
      else if (b.hasAttribute('data-forgot')) forgot();
    });
    document.addEventListener('keydown', function onKey(e) {
      if (!el.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if (/^\d$/.test(e.key)) el.querySelector(`[data-d="${e.key}"]`)?.click();
      if (e.key === 'Backspace') el.querySelector('[data-back]')?.click();
    });
    draw();
  }

  function forgot() {
    const live = (window.APP_CONFIG || {}).supabaseUrl;
    if (!confirmForgot()) return;
    localStorage.setItem(RESET_FLAG, '1');
    if (live) {
      Object.keys(localStorage).filter(k => /^sb-.*-auth-token$/.test(k)).forEach(k => localStorage.removeItem(k));
      location.reload();
    } else { show('set'); }
  }
  function confirmForgot() {
    const p = document.querySelector('.pin p');
    if (p && p.dataset.sure) return true;
    if (p) { p.dataset.sure = '1'; p.className = 'bad'; p.textContent = 'כדי לבחור קוד חדש תצא מהמערכת ותיכנס שוב עם הקישור במייל. לחץ שוב על "שכחתי את הקוד" לאישור.'; }
    return false;
  }

  function check() {
    if (unlocked) return;
    if (!lockRow() || localStorage.getItem(RESET_FLAG)) show('set');
    else show('unlock');
  }

  // מחכים שהנתונים ייטענו (המסך הראשי מצויר), ואז נועלים
  const app = document.getElementById('app');
  new MutationObserver(() => {
    if (!started && app.querySelector('.app')) { started = true; check(); }
    // כרטיס בהגדרות: החלפת קוד ונעילה עכשיו
    if (location.hash.startsWith('#/settings') && app.querySelector('.app') && !app.querySelector('.vi-pin-card')) {
      const sec = document.createElement('section');
      sec.className = 'card set vi-pin-card';
      sec.innerHTML = `<h3>קוד כניסה</h3><p class="muted">המערכת ננעלת בכל פתיחה, ואחרי דקה ברקע.</p>
        <div class="btn-row" style="margin:0;flex-wrap:wrap"><button class="btn btn--ghost btn--sm" data-pin-change>החלפת קוד</button><button class="btn btn--ghost btn--sm" data-pin-lock>נעילה עכשיו</button></div>`;
      const first = app.querySelector('.app .card.set');
      if (first) first.after(sec); else app.querySelector('.app').append(sec);
    }
  }).observe(app, { childList: true, subtree: false });
  app.addEventListener('click', e => {
    if (e.target.closest('[data-pin-change]')) show(lockRow() ? 'change' : 'set');
    if (e.target.closest('[data-pin-lock]')) { unlocked = false; keepAlive(); check(); }
  });
  if (app.querySelector('.app')) { started = true; check(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (started && unlocked && hiddenAt && Date.now() - hiddenAt > AWAY_MS) { unlocked = false; check(); }
  });
})();
