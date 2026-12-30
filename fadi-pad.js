// פנקס הזמנות עבודה לפאדי: ממלאים במסך פשוט, והדף יוצא כ-PDF שנראה בדיוק כמו הדף בפנקס, ונשלח לפאדי בוואטסאפ.
// מספר הדף רץ אוטומטית, החל מ-2116 (כמו הפנקס המודפס).
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TABLE = 'fadi_pad';
  const FIRST_NUM = 2116;
  const MAX_ROWS = 7;
  const PLEATS = [{ v: 'אמריקאי', label: 'אמריקאי' }, { v: 'בננה', label: 'בננה' }, { v: 'שטוח', label: 'שטוח' }, { v: 'כיווץ', label: 'כיווץ' }, { v: 'פרוס', label: 'פרוס' }];
  const STEIFS = ['20', '15', '12', '10'];
  const BLUE = '#1E40AF';

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  // הדפים של מרסל נמצאים באותה טבלה עם maker, והם שייכים לפנקס שלו (marcel-pad.js)
  const pages = () => (h.rows[TABLE] || []).filter(p => !p.maker).sort((a, b) => (+b.num || 0) - (+a.num || 0));
  const nextNum = () => Math.max(FIRST_NUM - 1, ...pages().map(p => +p.num || 0)) + 1;
  const fadi = () => (h.rows.suppliers || []).find(s => /פאדי/.test(s.name || ''));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fmtDate = v => { const d = new Date(v); return v && !isNaN(d) ? d.toLocaleDateString('he-IL') : ''; };
  const custName = id => { const c = (h.rows.customers || []).find(x => x.id === id); return c ? c.name : ''; };
  const esc = h.esc;
  const fabrics = () => { const f = h.field && h.field(h.table('orders'), 'fabric'); return ((f && f.options) || []).filter(x => x !== 'אחר'); };

  // ---------- אייקונים של סוגי הקפל, כמו בפנקס ----------
  const pleatSvg = v => v === 'אמריקאי'
    ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M4 6v20h24V6M32 6v20h24V6M18 6v14M46 6v14"/></svg>'
    : v === 'כיווץ'
      ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 8h56M6 8c2 8-2 12 0 18M16 8c2 8-2 12 0 18M26 8c2 8-2 12 0 18M36 8c2 8-2 12 0 18M46 8c2 8-2 12 0 18M56 8c-2 8 2 12 0 18"/></svg>'
    : v === 'פרוס'
      ? '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 6h56M4 6v20h52V6"/></svg>'
    : v === 'בננה'
      ? '<svg viewBox="0 0 60 40" width="44" height="30" fill="none" stroke="currentColor" stroke-width="3"><path d="M40 2c8 14 0 32-24 36 14-8 20-22 16-34"/></svg>'
      : '<svg viewBox="0 0 60 30" width="54" height="27" fill="none" stroke="currentColor" stroke-width="3"><path d="M2 26h14V4h28v22h14"/></svg>';

  // ---------- המצב של הדף שבעריכה ----------
  let draft = null, draftKey = '';
  function blank(orderId) {
    const o = orderId && (h.rows.orders || []).find(x => x.id === orderId);
    return { id: uuid(), num: '', customer: o ? custName(o.customer) : '', date: today(), extra: '', pleat: '', steif: '', rows: [{ half: '', h: '', w: '' }], p: '', s: '', m: '', qty: '', fabricType: o && o.fabric && o.fabric !== 'אחר' ? o.fabric : '', orderId: orderId || '', sentAt: '' };
  }

  // ---------- המידות מגיעות לבד מההזמנה (או מהצעת המחיר). כל בד נכנס לדף משלו ----------
  let filled = ''; // מה שמולא לבד: אם לא נגעו בו, מותר להחליף אותו
  const orderById = id => (h.rows.orders || []).find(o => o.id === id);
  const flat = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069()]/g, ' ').trim().replace(/\s+/g, ' ');
  function groupsOf(o) {
    const out = [];
    (o && window.ViRails ? ViRails.windows(o.sizes, o.fabric) : []).forEach(w => {
      let g = out.find(x => x.fabric === w.fabricType && x.pleat === w.pleat && x.rows.length < MAX_ROWS);
      if (!g) out.push(g = { fabric: w.fabricType, pleat: w.pleat, rows: [], warn: [] }); // כמה אורכים נכתבים עם רווח, כמו שכותבים לפאדי
      const room = [w.blind && 'רומאי', w.room].filter(Boolean).join(' ');
      g.rows.push({ room, h: w.h.replace(/ \/ /g, ' '), w: w.w.replace(/ \/ /g, ' '), half: w.split });
      const note = [w.check, w.notes].filter(Boolean).join('. '); if (note) g.warn.push(`${room || 'רוחב ' + w.w}: ${note}`);
    });
    return out;
  }
  const n1 = v => parseFloat(String(v || '').trim()) || 0;
  // לאיזה בד כבר יש דף: כל הרוחבים שלו כבר כתובים בדפים של ההזמנה
  const hasPage = (o, g) => { const have = pages().filter(p => p.orderId === o.id && p.id !== (draft || {}).id).flatMap(p => (p.rows || []).map(x => n1(x.w))).map(x => (x > 20 ? x / 100 : x)); return g.rows.every(x => have.some(v => Math.abs(v - n1(x.w)) < 0.061)); };
  const rowsKey = d => JSON.stringify(d.rows);
  const untouched = d => !d.rows.some(x => x.h || x.w || x.room || x.half) || rowsKey(d) === filled;
  function fillFrom(o, i) {
    const list = groupsOf(o); if (!list.length) return false;
    if (i == null) { i = list.findIndex(g => !hasPage(o, g)); if (i < 0) i = 0; }
    const g = list[i]; if (!g) return false;
    draft.rows = g.rows.map(x => ({ ...x, h: less2(x.h) })); if (g.fabric) draft.fabricType = g.fabric; draft.pleat = g.pleat || ''; filled = rowsKey(draft); return true;
  }
  // הזמנות פתוחות של הלקוח שכתוב בדף
  const openOf = name => (flat(name) ? (h.rows.orders || []).filter(o => flat(custName(o.customer)) === flat(name) && !['שולם', 'לא רלוונטי'].includes(o.status)) : []);
  function linkOrder(o) {
    draft.orderId = o ? o.id : '';
    if (!untouched(draft)) return;
    draft.rows = [{ half: '', h: '', w: '' }]; filled = '';
    if (o) { if (!fillFrom(o) && o.fabric && o.fabric !== 'אחר' && !draft.fabricType) draft.fabricType = o.fabric; }
  }
  const NUMS = /\d+(?:\.\d+){0,2}/g;
  const less2 = t => String(t || '').replace(NUMS, x => { const p = x.split('.'), v = p.length === 3 ? +(p[0] + '.' + p[1] + p[2]) : +x; if (v < 0.3) return x; return v >= 20 ? String(Math.round((v - 2) * 10) / 10) : (v - 0.02).toFixed(3).replace(/0$/, ''); });
  // הדף הנוכחי הוא הקבוצה הזו (אותם רוחבים), והאורכים כבר אחרי ההורדה
  const isGroup = g => g.rows.length === draft.rows.length && g.rows.every((x, i) => x.w === draft.rows[i].w);
  const isCut = g => g.rows.every((x, i) => draft.rows[i].h === less2(x.h));
  function fromOrderHtml() {
    const d = draft; if (d.sentAt) return '';
    const o = d.orderId && orderById(d.orderId), list = o ? groupsOf(o) : [];
    const many = d.num ? [] : openOf(d.customer);
    const pick = many.length > 1 ? `<p style="margin:0 0 8px">ל${esc(d.customer.trim())} יש ${many.length} הזמנות. לאיזו הדף?</p><div class="opts" style="margin-bottom:12px">${many.map(x => { const n = groupsOf(x).reduce((a, g) => a + g.rows.length, 0); return `<button type="button" class="chip-btn ${x.id === d.orderId ? 'on' : ''}" data-fp-order="${esc(x.id)}">${esc([x.num && 'מס׳ ' + x.num, x.status, n ? (n === 1 ? 'חלון אחד' : n + ' חלונות') : 'בלי מידות'].filter(Boolean).join(' · '))}</button>`; }).join('')}</div>` : '';
    if (!list.length) return pick || (o && !d.num) ? `<section class="card set"><h3>המידות מההזמנה</h3>${pick}${o ? `<p class="muted" style="margin:0">${o.sizes ? 'לא הצלחתי לקרוא מידות של וילונות לתפירה מההזמנה, אז ממלאים כאן ביד.' : 'בהזמנה עוד לא רשומות מידות, אז ממלאים כאן ביד.'}</p>` : ''}${o && o.sizes ? `<pre class="fp-src">${esc(o.sizes)}</pre>` : ''}</section>` : '';
    const isOn = isGroup, cur = list.find(isOn);
    const name = g => `${g.fabric || 'בלי בד'}${g.pleat ? ' ' + g.pleat : ''} · ${g.rows.length === 1 ? 'חלון אחד' : g.rows.length + ' חלונות'}`;
    return `<section class="card set"><h3>המידות מההזמנה</h3>${pick}
      ${list.length > 1 || !cur ? `<p style="margin:0 0 8px">${list.length > 1 ? 'יש כמה בדים, וכל בד בדף משלו. מה נכנס לדף הזה?' : 'לחיצה ממלאת את הדף:'}</p><div class="opts">${list.map((g, i) => `<button type="button" class="chip-btn ${isOn(g) ? 'on' : ''}" data-fp-group="${i}">${esc(name(g))}${hasPage(o, g) ? ' · כבר יש דף' : ''}</button>`).join('')}</div>` : ''}
      ${cur ? `${cur.rows.every(x => !x.h) ? '' : isCut(cur) ? '<p style="margin:10px 0"><b>ירדו 2 ס״מ מכל אורך</b> שכתוב בהזמנה.</p><button type="button" class="btn btn--ghost btn--sm" data-fp-less="0">להחזיר לאורך שבהזמנה</button>' : '<p style="margin:10px 0">האורך בדף לא קצר ב-2 ס״מ מההזמנה.</p><button type="button" class="btn btn--ghost btn--sm" data-fp-less="1">האורך מההזמנה, פחות 2 ס״מ</button>'}
      ${cur.warn.map(x => `<p style="margin:10px 0 0;color:var(--c-red);font-weight:700">${esc(x)}. כדאי לבדוק</p>`).join('')}` : ''}
      <details style="margin-top:12px"><summary style="font-weight:700;cursor:pointer;padding:6px 0">מה שכתוב בהזמנה</summary><pre class="fp-src">${esc(o.sizes)}</pre></details></section>`;
  }

  // ---------- המסכים ----------
  const fadiView = params => {
    const id = params.get('id'), isNew = params.has('new');
    if (!id && !isNew) { draft = null; return listView(); }
    const key = id || 'new:' + (params.get('order') || '');
    if (!draft || (id ? draft.id !== id : draftKey !== key)) {
      const saved = id && pages().find(p => p.id === id);
      draft = saved ? JSON.parse(JSON.stringify(saved)) : blank(params.get('order'));
      draftKey = key; filled = '';
      if (!saved && draft.orderId) linkOrder(orderById(draft.orderId));
      if (!draft.rows || !draft.rows.length) draft.rows = [{ half: '', h: '', w: '' }];
      if (draft.pleat === 'גלי') draft.pleat = 'בננה';
    }
    return formView();
  };

  function listView() {
    const list = pages();
    return `<style>.fp-prev{display:flex;align-items:stretch;gap:6px}.fp-prev .item{flex:1;min-width:0}.fp-prev__rm{flex:none;width:48px;border:1.5px solid var(--line);border-radius:14px;background:var(--surface);color:var(--muted);display:grid;place-items:center;cursor:pointer}.fp-prev__rm svg{width:20px;height:20px}</style>${h.top('פנקס לפאדי', 'הזמנות עבודה לתפירה', '#/')}
      <div style="padding:16px 16px 0"><a class="btn btn--primary" style="width:100%" href="#/x/fadi?new=1">${h.icon('plus')}דף חדש לפאדי</a></div>
      <section class="section"><div class="section__head"><h2>דפים קודמים</h2></div>
        <div class="list">${list.length ? list.map(p => `<div class="fp-prev"><a class="item" href="#/x/fadi?id=${esc(p.id)}">
          <span class="item__av" style="font-size:13px;font-weight:800">${esc(p.num)}</span>
          <span class="item__main"><b>${esc(p.customer || 'בלי שם לקוח')}</b><small>${esc(fmtDate(p.date))}${p.fabricType ? ' · ' + esc(p.fabricType) : ''}${p.rows ? ' · ' + p.rows.filter(r => r.h || r.w).length + ' חלונות' : ''}</small></span>
          <span class="item__end"><small style="${p.sentAt ? 'color:var(--c-green)' : 'color:var(--muted)'}">${p.sentAt ? 'נשלח' : 'טיוטה'}</small></span></a><button type="button" class="fp-prev__rm" data-fp-rm="${esc(p.id)}" aria-label="מחיקת הדף">${h.icon('trash')}</button></div>`).join('') : '<div class="empty"><b>עוד אין דפים</b>לוחצים על "דף חדש לפאדי" כדי למלא את הדף הראשון.</div>'}</div></section>
      ${deletedHtml()}
      <div style="height:120px"></div>`;
  }

  // דפים שנמחקו: שחזור או מחיקה לצמיתות (דרך סל המחזור)
  function deletedHtml() {
    const del = window.ViTrash ? ViTrash.of(TABLE).filter(e => !(e.row && e.row.maker)) : [];
    if (!del.length) return '';
    return `<section class="section"><div class="section__head"><h2>דפים שנמחקו (${del.length})</h2></div>
      <div style="padding:0 16px">${del.map(ViTrash.card).join('')}</div></section>`;
  }

  const chip = (group, v, label, on, extra) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-fp-pick="${group}" data-v="${esc(v)}" ${extra || ''}>${label}</button>`;
  const num = (key, val, ph, idx) => `<input inputmode="decimal" class="fp-in ${String(val || '').length > 7 ? 'long' : ''}" data-fp="${key}"${idx != null ? ` data-i="${idx}"` : ''} value="${esc(val || '')}" placeholder="${ph || ''}" aria-label="${ph || key}">`;

  function formView() {
    const d = draft, f = fadi();
    const numTxt = d.num || nextNum();
    const custOpts = (h.rows.customers || []).map(c => `<option value="${esc(c.name || '')}">`).join('');
    return `${h.top(`דף לפאדי · מס׳ ${numTxt}`, 'הזמנת עבודה מלקוח', '#/x/fadi')}
      <style>
        .fp{padding:0 16px 140px}
        .fp .card{margin:14px 0 0}
        .fp h3{margin:0 0 12px;font-size:18px}
        .fp .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .fp-in{width:100%;min-width:0;min-height:52px;padding:10px 4px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:18px;text-align:center;direction:ltr}
        .fp-in:focus{border-color:var(--accent);outline:none}
        .fp .opts{display:flex;gap:8px;flex-wrap:wrap}
        .fp .pleat{flex:1;flex-direction:column;height:auto;padding:10px 6px;gap:4px;border-radius:14px;flex:1 1 calc(33% - 8px);min-width:0}
        .fp .steif{flex:1 1 0;min-width:0;justify-content:center;height:48px;font-size:18px}
        .fp .win{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1.45fr) minmax(0,1fr) 64px;gap:6px;align-items:center}
        .fp .winbox{padding:6px 0}
                                .fp .room{width:100%;min-width:0;min-height:52px;padding:6px 8px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:14px}
        .fp .room:focus{border-color:var(--accent);outline:none}
        .fp .win.head{padding:0 0 4px;font-size:14px;color:var(--muted);font-weight:700;text-align:center}
        .fp .win b{text-align:center;color:var(--muted)}
        .fp .half{display:flex;min-width:0;border:1.5px solid var(--line);border-radius:12px;overflow:hidden;height:52px}
        .fp .half button{flex:1;border:0;background:var(--surface);font:inherit;font-size:15px;font-weight:700;color:var(--muted);cursor:pointer}
        .fp .half button.on{background:var(--accent);color:var(--on-accent)}
        .fp .winbox .fp-in.long{font-size:13px}.fp .winbox small{display:block;margin-top:4px;font-size:14px;color:var(--muted)}.fp-src{white-space:pre-wrap;font:inherit;margin:8px 0 0}
        .fp .three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
        .fp label.l{display:block;font-size:14px;font-weight:700;color:var(--muted);margin:0 0 6px;text-align:center}
        .fp .f{margin:0 0 12px}
        .fp .actions{display:flex;flex-direction:column;gap:10px;margin-top:18px}
      </style>
      <div class="fp">
        <section class="card set">
          <div class="f"><label for="fp-c">שם הלקוח</label><input id="fp-c" data-fp="customer" list="fp-custs" value="${esc(d.customer)}" autocomplete="off"><datalist id="fp-custs">${custOpts}</datalist></div>
          <div class="f" style="margin:0"><label for="fp-d">תאריך</label><input id="fp-d" type="date" data-fp="date" value="${esc(d.date)}"></div>
        </section>

        ${fromOrderHtml()}
        <section class="card set"><h3>סוג הקפל</h3>
          <div class="opts">${PLEATS.map(p => chip('pleat', p.v, pleatSvg(p.v) + `<span>${p.label}</span>`, d.pleat === p.v, 'style="" class-extra')).join('').replace(/class="chip-btn/g, 'class="chip-btn pleat').replace(/ class-extra/g, '')}</div>
          <h3 style="margin-top:18px">שטייף</h3>
          <div class="opts">${STEIFS.map(s => chip('steif', s, s, d.steif === s)).join('').replace(/class="chip-btn/g, 'class="chip-btn steif')}</div>
        </section>

        <section class="card set"><h3>מידות</h3>
          <div class="win head"><span>חדר</span><span>גובה</span><span>רוחב</span><span>חצי</span></div>
          ${d.rows.map((r, i) => `<div class="winbox"><div class="win"><input class="room" data-fp="room" data-i="${i}" value="${esc(r.room || '')}" placeholder="סלון" aria-label="חדר ${i + 1}">${num('h', r.h, 'גובה', i)}${num('w', r.w, 'רוחב', i)}
            <div class="half"><button type="button" class="${r.half === 'כן' ? 'on' : ''}" data-fp-half="${i}" data-v="כן">כן</button><button type="button" class="${r.half === 'לא' ? 'on' : ''}" data-fp-half="${i}" data-v="לא">לא</button></div></div>${String(r.h || '').length > 9 || String(r.w || '').length > 7 ? `<small>גובה <span class="ltr" dir="ltr">${esc(r.h || '-')}</span> · רוחב ${esc(r.w || '-')}</small>` : ''}</div>`).join('')}
          ${d.rows.length < MAX_ROWS ? `<button type="button" class="btn btn--ghost btn--sm" style="margin-top:8px" data-fp-addrow>${h.icon('plus')}עוד חלון</button>` : ''}
        </section>

        <section class="card set">
          <div class="three">
            <div><label class="l">פי</label>${num('p', d.p)}</div>
            <div><label class="l">סיכה</label>${num('s', d.s)}</div>
            <div><label class="l">מכפלת</label>${num('m', d.m)}</div>
          </div>
          <div class="two" style="margin-top:14px">
            <div class="f"><label for="fp-q">כמות הבד</label><input id="fp-q" data-fp="qty" value="${esc(d.qty)}" placeholder="למשל: 12 מטר"></div>
            <div class="f"><label for="fp-t">סוג הבד</label><input id="fp-t" data-fp="fabricType" list="fp-fabs" value="${esc(d.fabricType)}" placeholder="למשל: פשתן" autocomplete="off"><datalist id="fp-fabs">${fabrics().map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
          </div>
        </section>

        ${f && !f.phone ? `<section class="card set"><div class="f" style="margin:0"><label for="fp-ph">הטלפון של פאדי (פעם אחת, כדי שהשליחה תגיע ישר אליו)</label><input id="fp-ph" type="tel" inputmode="tel" data-fp-phone placeholder="05X-XXXXXXX"></div></section>` : ''}

        <div class="actions">
          <button type="button" class="btn btn--primary" data-fp-send>${h.icon('chat')}${d.sentAt ? 'שליחה שוב לפאדי' : 'שליחה לפאדי בוואטסאפ'}</button>
          <div class="two">
            <button type="button" class="btn btn--ghost" data-fp-save>${h.icon('check')}שמירה</button>
            <button type="button" class="btn btn--ghost" data-fp-pdf>${h.icon('download')}קובץ PDF</button>
          </div>
          ${d.sentAt ? `<p class="muted" style="text-align:center;margin:0">נשלח לפאדי ב-${esc(fmtDate(d.sentAt))}</p>` : ''}
        </div>
      </div>`;
  }

  // ---------- עדכון הטיוטה מהמסך ----------
  const app = document.getElementById('app');
  const onPad = () => location.hash.startsWith('#/x/fadi?') && draft;
  app.addEventListener('input', e => {
    if (!onPad()) return;
    const el = e.target.closest('[data-fp]');
    if (!el) return;
    if (el.dataset.i != null) draft.rows[+el.dataset.i][el.dataset.fp] = el.value;
    else draft[el.dataset.fp] = el.value;
  });
  // מציירים מחדש בלי לאבד את המקום ואת השדה שעומדים בו
  function redraw() {
    if (!onPad()) return;
    const el = document.activeElement, k = el && el.dataset && el.dataset.fp, i = k && el.dataset.i, y = window.scrollY;
    h.render(); window.scrollTo(0, y);
    const back = k && app.querySelector(`[data-fp="${k}"]${i != null ? `[data-i="${i}"]` : ''}`); if (back) back.focus({ preventScroll: true });
  }
  // נבחר לקוח: מתחברים להזמנה שלו, והמידות נכנסות
  app.addEventListener('change', e => {
    if (!e.target.matches('[data-fp="customer"]') || !onPad() || draft.num) return;
    const list = openOf(draft.customer); if (draft.orderId && list.some(o => o.id === draft.orderId)) return;
    const sized = list.filter(o => groupsOf(o).length), one = list.length === 1 ? list[0] : sized.length === 1 ? sized[0] : null;
    const was = draft.orderId; linkOrder(one);
    if (list.length || was) { const d = draft; setTimeout(() => { if (draft === d && !d.num) redraw(); }, 250); }
  });
  app.addEventListener('click', async e => {
    const rm = e.target.closest('[data-fp-rm]');
    if (rm) {
      const p = pages().find(x => x.id === rm.dataset.fpRm);
      if (!p || !confirm(`למחוק את דף מס׳ ${p.num}? הוא יעבור ל"דפים שנמחקו" ואפשר יהיה לשחזר אותו.`)) return;
      try { await h.remove(TABLE, p.id); h.toast('הדף נמחק. אפשר לשחזר אותו למטה'); h.render(); } catch (err) { h.toast('המחיקה נכשלה'); }
      return;
    }
    if (!onPad()) return;
    const ob = e.target.closest('[data-fp-order]'), gb = e.target.closest('[data-fp-group]');
    if (ob || gb) {
      if (!untouched(draft) && !confirm('להחליף את המידות שכבר כתובות בדף במידות מההזמנה?')) return;
      draft.rows = [{ half: '', h: '', w: '' }]; filled = '';
      if (ob) linkOrder(orderById(ob.dataset.fpOrder)); else fillFrom(orderById(draft.orderId), +gb.dataset.fpGroup);
      redraw(); return;
    }
    const lb = e.target.closest('[data-fp-less]');
    if (lb) {
      const d = draft, g = groupsOf(orderById(d.orderId)).find(isGroup); if (!g) return;
      const old = d.rows.map(x => x.h), auto = rowsKey(d) === filled, cut = lb.dataset.fpLess === '1';
      d.rows.forEach((x, i) => { x.h = cut ? less2(g.rows[i].h) : g.rows[i].h; }); if (auto) filled = rowsKey(d); redraw();
      h.toast(cut ? 'ירדו 2 ס״מ מכל אורך' : 'האורך חזר למה שכתוב בהזמנה', () => { d.rows.forEach((x, i) => { if (i < old.length) x.h = old[i]; }); if (auto) filled = rowsKey(d); redraw(); }); return;
    }
    const pick = e.target.closest('[data-fp-pick]');
    if (pick) {
      const g = pick.dataset.fpPick;
      draft[g] = draft[g] === pick.dataset.v ? '' : pick.dataset.v;
      pick.parentElement.querySelectorAll('[data-fp-pick]').forEach(b => b.classList.toggle('on', b.dataset.v === draft[g]));
      return;
    }
    const half = e.target.closest('[data-fp-half]');
    if (half) {
      const r = draft.rows[+half.dataset.fpHalf];
      r.half = r.half === half.dataset.v ? '' : half.dataset.v;
      half.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === r.half));
      return;
    }
    if (e.target.closest('[data-fp-addrow]')) { draft.rows.push({ room: '', half: '', h: '', w: '' }); h.render(); setTimeout(() => { const ins = app.querySelectorAll('[data-fp="room"]'); ins[ins.length - 1]?.focus(); }, 0); return; }
    const btn = e.target.closest('[data-fp-save],[data-fp-send],[data-fp-pdf]');
    if (!btn) return;
    btn.disabled = true;
    try {
      await savePhone();
      if (btn.matches('[data-fp-save]')) { await save(); h.toast('הדף נשמר'); location.hash = '#/x/fadi'; return; }
      await save();
      if (btn.matches('[data-fp-pdf]')) { await download(); return; }
      await send();
    } catch (err) { h.toast(err.message || 'משהו לא הצליח'); }
    finally { btn.disabled = false; }
  });

  // לפקודות בדיבור: הדף שפתוח עכשיו (גם אם עוד לא נשמר), ושמירה של דף שמולא בדיבור
  const copy = x => JSON.parse(JSON.stringify(x));
  window.ViPad = {
    groupsOf, less2, MAX_ROWS, blank: () => blank(''), pleats: PLEATS.map(p => p.v), steifs: STEIFS, toSewing,
    current: () => (onPad() ? copy(draft) : null),
    // שומר ומחזיר פעולת ביטול
    async put(d) {
      const before = pages().find(p => p.id === d.id), old = before && copy(before), prev = draft && draft.id === d.id ? copy(draft) : null, key = draftKey;
      const row = copy(d);
      if (!row.num) row.num = String(nextNum());
      if (old && old.cost != null) row.cost = old.cost;
      if (old) row.received = old.received || '';
      await h.save(TABLE, copy(row));
      draft = row;
      return async () => {
        if (old) await h.save(TABLE, { ...old });
        else { await h.remove(TABLE, row.id); const tr = (h.rows._trash || []).find(x => x.row && x.row.id === row.id); if (tr) await h.remove('_trash', tr.id); }
        const here = location.hash.startsWith('#/x/fadi?id=' + row.id);
        draft = prev; draftKey = key;
        if (here && !old) history.replaceState(null, '', prev ? '#/x/fadi?new=1' + (prev.orderId ? '&order=' + prev.orderId : '') : '#/x/fadi');
      };
    }
  };
  async function savePhone() {
    const el = document.querySelector('[data-fp-phone]');
    const f = fadi();
    if (el && f && el.value.trim()) await h.save('suppliers', { ...f, phone: el.value.trim() });
  }
  async function save(extra) {
    if (!draft.num) draft.num = String(nextNum());
    draft.rows = draft.rows.filter((r, i) => i === 0 || r.h || r.w || r.half || r.room);
    Object.assign(draft, extra || {});
    // המחיר נרשם במסך הכסף, אז לא דורסים אותו בשמירה של הדף
    const cur = pages().find(p => p.id === draft.id);
    if (cur && cur.cost != null) draft.cost = cur.cost;
    if (cur) { draft.readyAt = cur.readyAt || ''; draft.received = cur.received || ''; }
    await h.save(TABLE, JSON.parse(JSON.stringify(draft))); draftKey = draft.id; // אחרת "דף חדש" יפתח שוב את הדף שנשמר
    const q = '#/x/fadi?id=' + draft.id;
    if (location.hash !== q) history.replaceState(null, '', q);
  }

  // ---------- הודעת הטקסט שמצורפת לקובץ ----------
  function message(d) {
    const L = [`*הזמנת עבודה מס׳ ${d.num}* · וי וילונות`];
    if (d.customer) L.push(`לקוח: ${d.customer}`);
    if (d.date) L.push(`תאריך: ${fmtDate(d.date)}`);
    if (d.extra) L.push(d.extra);
    if (d.pleat) L.push(`קפל: ${d.pleat}`);
    if (d.steif) L.push(`שטייף: ${d.steif}`);
    const rows = d.rows.filter(r => r.h || r.w || r.room);
    if (rows.length) { L.push(''); rows.forEach((r, i) => L.push(`${i + 1}. ${r.room ? r.room + ': ' : ''}גובה ${r.h || '-'} · רוחב ${r.w || '-'}${r.half ? ` · חצי: ${r.half}` : ''}`)); }
    const pm = [d.p && `פי ${d.p}`, d.s && `סיכה ${d.s}`, d.m && `מכפלת ${d.m}`].filter(Boolean).join(' · ');
    if (pm) { L.push(''); L.push(pm); }
    if (d.qty) L.push(`כמות הבד: ${d.qty}`);
    if (d.fabricType) L.push(`סוג הבד: ${d.fabricType}`);
    return L.join('\n');
  }

  // ---------- ה-PDF: הדף של הפנקס, עם מה שמילאת בכחול ----------
  async function renderPage(d) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const S = 1240 / 630; // הדף בנוי במידות 630 על 892, ומוגדל לאיכות הדפסה
    const cv = document.createElement('canvas'); cv.width = 1240; cv.height = Math.round(892 * S);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.scale(S, S);
    ctx.direction = 'rtl';
    const F = (size, weight) => { ctx.font = `${weight || 400} ${size}px ${font}`; };
    const T = (s, x, y, align, color) => { ctx.fillStyle = color || '#111'; ctx.textAlign = align || 'right'; ctx.fillText(String(s), x, y); };
    const line = (x1, x2, y, wdt) => { ctx.strokeStyle = '#111'; ctx.lineWidth = wdt || 1; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const fill = (s, x1, x2, y, size) => { if (!s) return; const keep = ctx.font; F(size || 18, 600); T(s, (x1 + x2) / 2, y - 5, 'center', BLUE); ctx.font = keep; };
    const ring = (cx, cy, rx, ry) => { ctx.strokeStyle = BLUE; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke(); };

    // כותרת
    F(25, 800); const t1 = 'הזמנת עבודה מלקוח '; T(t1, 592, 70);
    const w1 = ctx.measureText(t1).width; F(17); const t2 = 'מס׳ '; T(t2, 592 - w1, 70);
    const w2 = ctx.measureText(t2).width; F(25, 800); T(d.num, 592 - w1 - w2, 70, 'right', '#111');
    F(12); T('וי וילונות', 48, 58, 'left', '#555');
    F(17); T('אבקש להזמין את הפריטים הבאים:', 592, 98);

    // לקוח ותאריך
    F(17); T('שם הלקוח', 592, 158); line(300, 508, 160); fill(d.customer, 300, 508, 160);
    T('תאריך', 282, 158); line(48, 226, 160); fill(fmtDate(d.date), 48, 226, 160);
    line(48, 592, 192); fill(d.extra || (['כיווץ', 'פרוס'].includes(d.pleat) ? `סוג הקפל: ${d.pleat}` : ''), 48, 592, 192);

    // סוגי הקפל
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    F(11); T('אמריקאי', 533, 232, 'center');
    ctx.beginPath(); ctx.moveTo(505, 241); ctx.lineTo(505, 258); ctx.lineTo(560, 258); ctx.lineTo(560, 241); ctx.moveTo(532, 241); ctx.lineTo(532, 252); ctx.moveTo(518, 241); ctx.lineTo(518, 252); ctx.moveTo(546, 241); ctx.lineTo(546, 252); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(342, 220); ctx.bezierCurveTo(352, 238, 342, 254, 312, 260); ctx.bezierCurveTo(332, 250, 340, 236, 336, 222); ctx.closePath(); ctx.fillStyle = '#111'; ctx.fill();
    F(11); T('שטוח', 120, 228, 'center');
    ctx.beginPath(); ctx.moveTo(80, 258); ctx.lineTo(108, 258); ctx.lineTo(108, 236); ctx.lineTo(133, 236); ctx.lineTo(133, 258); ctx.lineTo(160, 258); ctx.stroke();
    if (d.pleat === 'אמריקאי') ring(533, 244, 44, 26);
    if (d.pleat === 'בננה' || d.pleat === 'גלי') ring(330, 240, 34, 28);
    if (d.pleat === 'שטוח') ring(120, 244, 52, 26);
    line(48, 592, 268);

    // שטייף
    F(15, 800); ctx.direction = 'ltr'; ctx.textAlign = 'left';
    let x = 48; const parts = [];
    STEIFS.forEach((s, i) => { ctx.fillStyle = '#111'; ctx.fillText(s, x, 293); const w = ctx.measureText(s).width; parts.push({ s, x, w }); x += w; if (i < STEIFS.length - 1) { ctx.fillText('/', x, 293); x += ctx.measureText('/').width; } });
    ctx.direction = 'rtl'; T('שטייף', x + 6 + ctx.measureText('שטייף').width, 293);
    const sp = parts.find(p => p.s === d.steif); if (sp) ring(sp.x + sp.w / 2, 288, sp.w / 2 + 6, 12);

    // טבלת המידות
    F(17); T('חצי', 567, 330); T('גובה', 340, 330, 'center'); T('רוחב', 135, 330, 'center'); line(80, 567, 342, 1.5);
    for (let i = 0; i < MAX_ROWS; i++) {
      const y = 392 + i * 44, r = d.rows[i] || {};
      // כמו בפנקס: "כן" מימין, "לא" משמאל
      F(17);
      const wKen = ctx.measureText('כן').width, wSl = ctx.measureText('/').width, wLo = ctx.measureText('לא').width;
      T('כן', 557, y); T('/', 557 - wKen, y); T('לא', 557 - wKen - wSl, y);
      if (r.half === 'כן') ring(557 - wKen / 2, y - 6, wKen / 2 + 6, 12);
      if (r.half === 'לא') ring(557 - wKen - wSl - wLo / 2, y - 6, wLo / 2 + 6, 12);
      if (r.room) { const keep = ctx.font; F(16, 600); ctx.fillStyle = BLUE; ctx.textAlign = 'right'; ctx.fillText(r.room, 500, y, 112); ctx.font = keep; }
      F(15); T('h', 265, y, 'right'); line(278, 376, y + 3); fill(r.h, 278, 376, y + 3);
      T('w', 72, y, 'right'); line(85, 183, y + 3); fill(r.w, 85, 183, y + 3);
    }

    // פי, סיכה, מכפלת
    F(17, 800); T('פי', 555, 722); T('סיכה', 322, 722, 'center'); T('מכפלת', 125, 722, 'center');
    F(15); T('p', 458, 760, 'right'); line(468, 558, 762); fill(d.p, 468, 558, 762);
    T('s', 272, 760, 'right'); line(282, 372, 762); fill(d.s, 282, 372, 762);
    T('m', 78, 760, 'right'); line(88, 178, 762); fill(d.m, 88, 178, 762);

    // הבד
    F(17); T('כמות הבד', 592, 800); line(48, 502, 804); fill(d.qty, 48, 502, 804);
    T('סוג הבד', 592, 836); line(48, 515, 840); fill(d.fabricType, 48, 515, 840);
    return cv;
  }

  async function makeFile(d) {
    const blob = await ViQuote.canvasToPdf(await renderPage(d));
    const name = `הזמנת עבודה ${d.num}${d.customer ? ' - ' + d.customer : ''}.pdf`.replace(/[\\/:*?"<>|]/g, '');
    return { blob, file: new File([blob], name, { type: 'application/pdf' }), name };
  }
  async function download() {
    const { blob, name } = await makeFile(draft);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    h.toast('הקובץ ירד');
  }
  const waNum = p => { let n = String(p || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '972' + n.slice(1); return n; };

  async function send() {
    const d = draft, f = fadi();
    const { file } = await makeFile(d);
    const text = message(d);
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare && navigator.canShare({ files: [file] })) {
      // בטלפון: נפתח חלון השיתוף עם הדף. בוחרים וואטסאפ ואת פאדי.
      try { await navigator.share({ files: [file], text }); }
      catch (err) { if (err && err.name === 'AbortError') return; throw err; }
    } else {
      // במחשב: הקובץ יורד, והוואטסאפ נפתח ישר בשיחה עם פאדי עם ההודעה מוכנה. גוררים את הקובץ לשיחה.
      await download();
      const n = f && waNum(f.phone);
      window.open(`https://wa.me/${n || ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      h.toast('הקובץ ירד. בוואטסאפ שנפתח, גרור אותו לשיחה עם פאדי.');
    }
    await save({ sentAt: new Date().toISOString() });
    let moved = null; try { moved = await toSewing(d); } catch (_) { h.render(); h.toast('הדף נשלח, אבל השלב של ההזמנה לא התעדכן'); return; }
    h.render();
    if (moved) h.toast(`ההזמנה של ${moved.name} עברה ל"בתפירה"`, moved.undo);
  }

  // פאדי הוא המתפרה: הזמנה שהדף שלה נשלח אליו עוברת ל"בתפירה". הזמנה שכבר התקדמה מעבר לזה לא חוזרת אחורה
  const EARLY = ['לקוח חדש', 'ביקור מדידה', 'הצעת מחיר'];
  const plain = s => String(s || '').replace(/[()]/g, ' ').trim().replace(/\s+/g, ' ');
  function orderOfPad(d) {
    const orders = h.rows.orders || [];
    if (d.orderId) return orders.find(o => o.id === d.orderId) || null;
    // דף שלא נפתח מתוך הזמנה: רק אם יש ללקוח בדיוק הזמנה אחת שמחכה
    const mine = plain(d.customer) ? orders.filter(o => plain(custName(o.customer)) === plain(d.customer) && EARLY.concat('בתפירה').includes(o.status)) : [];
    return mine.length === 1 ? mine[0] : null;
  }
  async function toSewing(d) {
    const o = orderOfPad(d); if (!o || !EARLY.includes(o.status)) return null;
    const was = o.status; await h.save('orders', { ...o, status: 'בתפירה' });
    return { name: plain(custName(o.customer)) || 'הלקוח', undo: async () => { const c = (h.rows.orders || []).find(x => x.id === o.id); if (c && c.status === 'בתפירה') { await h.save('orders', { ...c, status: was }); h.render(); } } };
  }

  // ---------- כניסות למסך: דף הבית, ההזמנה, והספק פאדי ----------
  function decorate() {
    const root = app.querySelector('.app');
    if (!root) return;
    const hash = location.hash || '#/';
    const quick = root.querySelector('.quick');
    if (quick && !quick.querySelector('[data-fp-home]') && (hash === '#/' || hash === '#' || hash === '')) {
      quick.insertAdjacentHTML('afterbegin', `<a class="chip-btn on" data-fp-home href="#/x/fadi?new=1">${h.icon('file')}דף לפאדי</a>`);
    }
    const m = hash.match(/^#\/t\/orders\/([^/?]+)$/);
    if (m && m[1] !== 'new' && !root.querySelector('.vi-fadi-card')) {
      const anchor = root.querySelector('dl.fields');
      if (anchor) {
        const sent = pages().filter(p => p.orderId === m[1]);
        const sec = document.createElement('section'); sec.className = 'card set vi-fadi-card';
        sec.innerHTML = `<h3>דף עבודה לפאדי</h3>${sent.length ? `<div class="list" style="margin:0 0 10px">${sent.map(p => `<a class="item" href="#/x/fadi?id=${esc(p.id)}"><span class="item__main"><b>מס׳ ${esc(p.num)}</b><small>${esc(fmtDate(p.date))} · ${p.sentAt ? 'נשלח' : 'טיוטה'}</small></span></a>`).join('')}</div>` : ''}
          <a class="btn btn--${groupsOf(orderById(m[1])).length && !sent.length ? 'primary' : 'ghost'} btn--sm" href="#/x/fadi?new=1&order=${esc(m[1])}">${h.icon('plus')}${groupsOf(orderById(m[1])).length ? 'דף חדש לפאדי, עם המידות מההזמנה' : 'דף חדש לפאדי על ההזמנה הזו'}</a>`;
        anchor.after(sec);
      }
    }
    const s = hash.match(/^#\/t\/suppliers\/([^/?]+)$/);
    const f = fadi();
    if (s && f && s[1] === f.id && !root.querySelector('.vi-fadi-card')) {
      // בדף של פאדי הפנקס עומד למעלה, מעל הכפתורים של התקשרות ווואטסאפ
      const anchor = root.querySelector('.actions') || root.querySelector('dl.fields');
      if (anchor) {
        const sec = document.createElement('section'); sec.className = 'card set vi-fadi-card';
        sec.innerHTML = `<h3>פנקס ההזמנות של פאדי</h3><p class="muted" style="margin:0 0 10px">${pages().length} דפים · הבא: מס׳ ${nextNum()}</p>
          <div class="btn-row" style="margin:0;flex-wrap:wrap"><a class="btn btn--primary btn--sm" href="#/x/fadi?new=1">${h.icon('plus')}דף חדש</a><a class="btn btn--ghost btn--sm" href="#/x/fadi">כל הדפים</a></div>`;
        if (anchor.matches('.actions')) anchor.before(sec); else anchor.after(sec);
      }
    }
  }
  new MutationObserver(decorate).observe(app, { childList: true });
  LazyApp.view('fadi', fadiView);
  decorate();
})();
