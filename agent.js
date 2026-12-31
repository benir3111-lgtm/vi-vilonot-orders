// הסוכן: מסך אחד עם כל מה שצריך לטפל בו בעסק, הודעות וואטסאפ מוכנות, דחייה, ותזכורות שכותבים ביד.
// מה צריך טיפול נקבע ב-agent-rules.js. שום הודעה לא נשלחת לבד: הלחיצה פותחת וואטסאפ, ובעל העסק שולח.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers, R = window.ViAgentRules;
  if (!h || !R) return;
  const esc = h.esc, rows = t => h.rows[t] || [], today = () => R.ymd(new Date());
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
  const all = () => R.tasks(h.rows, today()), FOREVER = '9999-12-31';
  const GROUPS = [['day', 'היום ומה שלא נסגר'], ['money', 'כסף'], ['sales', 'לקוחות שמחכים לך'], ['wa', 'וואטסאפ שמחכה לתשובה'], ['mail', 'מיילים שמחכים לתשובה'], ['orders', 'הזמנות']];
  const paint = () => { const y = window.scrollY; h.render(); window.scrollTo(0, y); };
  const onScreen = () => /^#\/x\/agent/.test(location.hash);
  let more = '', showOff = false, busy = false;

  const css = document.createElement('style');
  css.textContent = `.ag{padding:14px 16px 150px;display:grid;gap:12px;max-width:900px;margin-inline:auto}.ag h2{margin:12px 0 0;font-size:19px}.ag p{margin:0;font-size:16px}.ag .btn{justify-content:center}
  .ag__sum{margin:0!important;display:grid;gap:6px;background:#1A1A1F!important;color:#fff}.ag__sum b{font-size:22px}.ag__sum a{color:#E9C77B;font-size:16px;font-weight:700;padding:6px 0}
  .ag__t{margin:0!important;display:grid;gap:10px;border-inline-start:5px solid var(--line)!important}.ag__t.hot{border-inline-start-color:#D11A2A!important}.ag__t b{font-size:18px;overflow-wrap:anywhere}.ag__t small{display:block;margin-top:2px;font-size:15px;color:var(--muted);overflow-wrap:anywhere}
  .ag__b{display:flex;flex-wrap:wrap;gap:6px}.ag__b>*{flex:1 1 0;min-width:max-content;min-height:48px}.ag__wa{display:flex;align-items:center;justify-content:center;gap:7px;padding:4px 14px;border-radius:14px;background:#15803D;color:#fff;font-size:16px;font-weight:700;text-decoration:none}.ag__wa .i{width:20px;height:20px}
  .ag__b .btn,.ag__wa{padding-inline:10px!important}.ag__b .ag__m{flex:0 0 auto}.ag__off{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:16px}.ag__off:first-child{border-top:0}.ag__off span{min-width:0;overflow-wrap:anywhere}
  .ag__new{margin:0!important;display:grid;gap:10px}.ag__new div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.ag__new input{width:100%;min-width:0;min-height:48px;box-sizing:border-box;padding:0 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-size:17px}
  .ag__new .btn{padding-inline:14px;box-shadow:none}.ag__new input[type=date]{padding:0 8px;font-size:16px}
  .ag-home{display:flex;justify-content:space-between;align-items:center;gap:12px;background:#1A1A1F!important;color:#fff!important;text-decoration:none}.ag-home span{min-width:0}.ag-home b{display:block;font-size:20px}.ag-home small{display:block;font-size:15px;opacity:.85;overflow-wrap:anywhere}.ag-home i{flex:none;display:grid;place-items:center;min-width:46px;height:46px;padding:0 6px;box-sizing:border-box;border-radius:23px;background:#D11A2A;color:#fff;font-style:normal;font-size:20px;font-weight:800}.ag-home i.ok{background:#15803D}.ag-home i .i{width:22px;height:22px}`;
  document.head.append(css);

  function card(t) {
    const k = esc(t.key), wa = t.phone && t.msg;
    const main = t.note ? `<button type="button" class="btn btn--primary" data-ag-done="${esc(t.note)}">${h.icon('check')}בוצע</button>`
      : `${wa ? `<a class="ag__wa" target="_blank" rel="noopener" data-ag-wa="${k}" href="https://wa.me/${t.phone}?text=${encodeURIComponent(t.msg)}">${h.icon('chat')}וואטסאפ</a>` : ''}${t.href ? `<a class="btn ${wa ? 'btn--ghost' : 'btn--primary'}" href="${esc(t.href)}"${t.out ? ' target="_blank" rel="noopener"' : ''}>${esc(t.open)}</a>` : ''}${t.ans ? `<button type="button" class="btn ${t.href ? 'btn--ghost' : 'btn--primary'}" data-ag-off="ok">${h.icon('check')}עניתי</button>` : ''}`;
    const nophone = t.msg && !t.phone && t.customer ? ' · אין נייד בכרטיס הלקוח' : '';
    return `<section class="card set ag__t ${t.level < 2 ? 'hot' : ''}" data-ag-card="${k}"><div><b>${esc(t.title)}</b><small>${esc((t.sub || '') + nophone)}</small></div>
      <div class="ag__b">${main}<button type="button" class="btn btn--ghost ag__m" data-ag-more="${k}" aria-expanded="${more === t.key}">לדחות</button></div>
      ${more === t.key ? `<div class="ag__b"><button type="button" class="btn btn--ghost btn--sm" data-ag-off="1">למחר</button><button type="button" class="btn btn--ghost btn--sm" data-ag-off="7">לעוד שבוע</button><button type="button" class="btn btn--ghost btn--sm" data-ag-off="x">לא צריך</button></div>` : ''}</section>`;
  }
  function pay() {
    const V = window.ViOrder; if (!V) return '';
    const l = rows('suppliers').map(s => ({ s, now: V.supplierDebt(s).now })).filter(x => x.now > 0).sort((a, b) => b.now - a.now);
    return l.length ? `<h2>לשלם לספקים</h2><section class="card set" style="margin:0">${l.map(x => `<a class="ag__off" style="color:inherit;text-decoration:none" href="#/t/suppliers/${esc(x.s.id)}"><span>${esc(x.s.name)}</span><b class="ltr" style="color:#D11A2A">${esc(V.money(x.now))}</b></a>`).join('')}</section>` : '';
  }
  function mailNote() {
    const m = rows('agent_mail')[0];
    return !m ? '<a href="#/settings">לחיבור המייל של העסק</a>' : Date.now() - new Date(m.at) > 864e5 ? '<a href="#/settings">החיבור למייל נעצר. לחיבור מחדש</a>' : '';
  }
  function screen() {
    const d = today(), list = all(), open = list.filter(t => !t.off), off = list.filter(t => t.off), tm = R.plus(d, 1);
    const later = rows('agent_notes').filter(n => !n.done && R.ymd(n.date) > d).sort((a, b) => a.date.localeCompare(b.date));
    const day = (x, l) => { const s = R.dayLine(h.rows, x); return s ? `<p>${l}: ${esc(s)}</p>` : ''; };
    const plan = day(d, 'היום') + day(tm, 'מחר');
    return `${h.top('הסוכן', 'עובר על כל העסק ואומר לך מה לעשות')}<div class="ag">
      <section class="card set ag__sum"><b>${open.length ? (open.length === 1 ? 'דבר אחד מחכה לטיפול' : `${open.length} דברים מחכים לטיפול`) : 'הכול מטופל'}</b>${plan || '<p>אין התקנות וביקורים היום ומחר.</p>'}
        ${rows('push_subs').length ? '' : '<a href="#/settings">להפעלת סיכום בוקר כהתראה בטלפון</a>'}
        ${mailNote()}
        ${rows('agent_wa_state').length ? '' : '<a href="#/settings">לחיבור הוואטסאפ של העסק</a>'}</section>
      <form class="card set ag__new" data-ag-new><label for="ag-text"><b>להזכיר לי</b></label><input id="ag-text" name="text" maxlength="200" placeholder="למשל: להתקשר לספק הבדים" autocomplete="off"><div><input type="date" name="date" value="${tm}" min="${d}" aria-label="באיזה יום להזכיר"><button class="btn btn--primary">${h.icon('plus')}הוספה</button></div></form>
      ${GROUPS.map(([g, l]) => { const x = open.filter(t => t.group === g); return x.length ? `<h2>${l} (${x.length})</h2>${x.map(card).join('')}` : ''; }).join('')}
      ${pay()}
      ${later.length ? `<h2>תזכורות לימים הבאים</h2><section class="card set" style="margin:0">${later.map(n => `<div class="ag__off"><span><b>${esc(R.dm(R.ymd(n.date)))}</b> · ${esc(n.text)}</span><button type="button" class="btn btn--ghost btn--sm" data-ag-kill="${esc(n.id)}">מחיקה</button></div>`).join('')}</section>` : ''}
      ${off.length ? `<button type="button" class="btn btn--ghost" data-ag-showoff aria-expanded="${showOff}">${showOff ? 'להסתיר את מה שנדחה' : `מה שנדחה או סומן שלא צריך (${off.length})`}</button>${showOff ? `<section class="card set" style="margin:0">${off.map(t => `<div class="ag__off"><span>${esc(t.title)}<small class="muted" style="display:block">${t.off === FOREVER ? 'לא צריך' : `יחזור ב-${R.dm(t.off)}`}</small></span><button type="button" class="btn btn--ghost btn--sm" data-ag-back="${esc(t.key)}">להחזיר</button></div>`).join('')}</section>` : ''}` : ''}</div>`;
  }

  async function mark(key, until) {
    const old = rows('agent_marks').filter(m => m.key === key).sort((a, b) => String(b.until).localeCompare(String(a.until)));
    for (const x of old.slice(1)) await h.remove('agent_marks', x.id);
    await h.save('agent_marks', { ...(old[0] || { id: newId() }), key, until });
  }
  const undoTo = (key, was) => async () => { try { await mark(key, was || ''); } catch (_) { h.toast('לא נשמר. נסה שוב'); } paint(); };
  const app = document.getElementById('app');
  app.addEventListener('click', async e => {
    if (!onScreen()) return;
    const wa = e.target.closest('[data-ag-wa]');
    if (wa) { // הוואטסאפ נפתח מהקישור עצמו. כאן רק נרשם שנשלח, והתזכורת תחזור אם אין שינוי
      const key = wa.dataset.agWa;
      try { await mark(key, R.plus(today(), 3)); setTimeout(() => { if (onScreen()) { paint(); h.toast('אם לא ישתנה כלום, אזכיר שוב בעוד 3 ימים', undoTo(key)); } }, 400); } catch (_) { h.toast('ההודעה נפתחה, אבל הסימון לא נשמר'); }
      return;
    }
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.agMore) { more = more === d.agMore ? '' : d.agMore; return paint(); }
    if ('agShowoff' in d) { showOff = !showOff; return paint(); }
    if (busy || !(d.agOff || d.agBack || d.agDone || d.agKill)) return; busy = true;
    try {
      if (d.agOff) { const key = b.closest('[data-ag-card]').dataset.agCard; await mark(key, 'x ok'.includes(d.agOff) ? FOREVER : R.plus(today(), +d.agOff)); more = ''; paint(); h.toast(d.agOff === 'ok' ? 'סומן שענית' : d.agOff === 'x' ? 'לא אזכיר את זה יותר' : d.agOff === '1' ? 'אזכיר מחר' : 'אזכיר בעוד שבוע', undoTo(key)); }
      if (d.agBack) { await mark(d.agBack, ''); paint(); }
      if (d.agDone) { const n = { ...rows('agent_notes').find(x => x.id === d.agDone) }; await h.save('agent_notes', { ...n, done: true }); paint(); h.toast('סומן שבוצע', async () => { await h.save('agent_notes', n).catch(() => h.toast('לא נשמר. נסה שוב')); paint(); }); }
      if (d.agKill) { const n = { ...rows('agent_notes').find(x => x.id === d.agKill) }; await h.remove('agent_notes', n.id); paint(); h.toast('התזכורת נמחקה', async () => { await h.save('agent_notes', n).catch(() => h.toast('לא נשמר. נסה שוב')); paint(); }); }
    } catch (_) { h.toast('השמירה נכשלה. בדוק את הקליטה ונסה שוב'); } finally { busy = false; }
  });
  app.addEventListener('submit', async e => {
    const f = e.target.closest('[data-ag-new]'); if (!f) return; e.preventDefault(); if (busy) return;
    const text = f.text.value.trim(), date = f.date.value || today(); if (!text) { f.text.focus(); return h.toast('קודם כותבים מה להזכיר'); }
    busy = true;
    try { await h.save('agent_notes', { id: newId(), text, date, done: false }); document.activeElement.blur(); paint(); h.toast(date <= today() ? 'נוסף לרשימה של היום' : `אזכיר לך ב-${R.dm(date)}`); }
    catch (_) { h.toast('התזכורת לא נשמרה. בדוק את הקליטה ונסה שוב'); } finally { busy = false; }
  });

  // כרטיס בראש מסך הבית
  function home() {
    if (location.hash.replace(/^#\/?/, '').split('?')[0]) return;
    const g = app.querySelector('.greet'); if (!g || app.querySelector('.ag-home')) return;
    const open = all().filter(t => !t.off), a = document.createElement('a'); a.className = 'card set ag-home'; a.href = '#/x/agent';
    a.innerHTML = `<span><b>הסוכן</b><small>${open.length ? esc(open[0].title) + (open.length > 1 ? ` ועוד ${open.length - 1}` : '') : 'הכול מטופל'}</small></span><i class="${open.length ? '' : 'ok'}">${open.length || h.icon('check')}</i>`;
    g.after(a);
  }
  new MutationObserver(home).observe(app, { childList: true }); home();
  LazyApp.view('agent', screen);
})();
