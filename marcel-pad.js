// פנקס ההזמנות של מרסל (מתפרת מ.מ.ע וילונות): מתפרה נפרדת מפאדי, עם מספרים, דפים וחשבון משלה.
// ממלאים במסך, והדף יוצא בדיוק כמו הדף בפנקס שלו (marcel-page.png), ונשלח אליו בוואטסאפ. כל דף הוא וילון אחד.
// הדפים נשמרים ליד הדפים של פאדי, עם הסימון maker: 'marcel'.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TABLE = 'fadi_pad', MAKER = 'marcel', BLUE = '#1E40AF', esc = h.esc;
  const PLEATS = ['בננה', 'שטוח', 'כיווץ'], ROMAN = ['רך', 'קשיח'];
  const pages = () => (h.rows[TABLE] || []).filter(p => p.maker === MAKER).sort((a, b) => (+b.num || 0) - (+a.num || 0));
  const pad4 = n => String(n).padStart(4, '0');
  const nextNum = () => pad4(Math.max(0, ...pages().map(p => +p.num || 0)) + 1);
  const marcel = () => (h.rows.suppliers || []).find(s => /מרסל/.test(s.name || ''));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad4(d.getMonth() + 1).slice(2)}-${pad4(d.getDate()).slice(2)}`; };
  const fmtDate = v => { const d = new Date(v); return v && !isNaN(d) ? d.toLocaleDateString('he-IL') : ''; };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const copy = x => JSON.parse(JSON.stringify(x));
  const row = d => (d.rows && d.rows[0]) || {};
  const fabrics = () => { const f = h.field && h.field(h.table('orders'), 'fabric'); return ((f && f.options) || []).filter(x => x !== 'אחר'); };

  let draft = null, draftKey = '';
  function blank(orderId) {
    const o = orderId && (h.rows.orders || []).find(x => x.id === orderId), c = o && (h.rows.customers || []).find(x => x.id === o.customer);
    return { id: uuid(), maker: MAKER, num: '', customer: c ? c.name : '', orderNo: o && o.num ? String(o.num) : '', date: today(), fabricType: o && o.fabric && o.fabric !== 'אחר' ? o.fabric : '', rows: [{ room: '', h: '', w: '' }], split: '', parts: '', m: '', pleat: '', roman: '', notes: '', sign: '', orderId: o ? o.id : '', sentAt: '' };
  }
  // עוד דפים של אותו לקוח שמולאו ועוד לא נשלחו
  const waiting = d => pages().filter(p => p.id !== d.id && !p.sentAt && (d.orderId ? p.orderId === d.orderId : !p.orderId && d.customer.trim() && String(p.customer || '').trim() === d.customer.trim()));

  // ---------- המסכים ----------
  const marcelView = params => {
    const id = params.get('id'), isNew = params.has('new');
    if (!id && !isNew) { draft = null; return listView(); }
    const key = id || 'new:' + (params.get('order') || '');
    if (!draft || (id ? draft.id !== id : draftKey !== key)) {
      const saved = id && pages().find(p => p.id === id);
      if (id && !saved) { draft = null; return listView(); }
      draft = saved ? copy(saved) : blank(params.get('order')); draftKey = key;
      if (!draft.rows || !draft.rows.length) draft.rows = [{ room: '', h: '', w: '' }];
    }
    page(); // טוענים את הדף מראש, כדי שהשליחה תהיה מיידית
    return formView();
  };
  const sizeTxt = p => (row(p).w || row(p).h ? `רוחב ${row(p).w || '-'} · אורך ${row(p).h || '-'}` : '');
  function listView() {
    const list = pages(), del = window.ViTrash ? ViTrash.of(TABLE).filter(e => e.row && e.row.maker === MAKER) : [];
    return `<style>.fp-prev{display:flex;align-items:stretch;gap:6px}.fp-prev .item{flex:1;min-width:0}.fp-prev__rm{flex:none;width:48px;border:1.5px solid var(--line);border-radius:14px;background:var(--surface);color:var(--muted);display:grid;place-items:center;cursor:pointer}.fp-prev__rm svg{width:20px;height:20px}</style>${h.top('פנקס למרסל', 'מתפרת מ.מ.ע וילונות', '#/')}
      <div style="padding:16px 16px 0"><a class="btn btn--primary" style="width:100%" href="#/x/marcel?new=1">${h.icon('plus')}דף חדש למרסל</a></div>
      <section class="section"><div class="section__head"><h2>דפים קודמים</h2></div>
        <div class="list">${list.length ? list.map(p => `<div class="fp-prev"><a class="item" href="#/x/marcel?id=${esc(p.id)}">
          <span class="item__av" style="font-size:13px;font-weight:800">${esc(p.num)}</span>
          <span class="item__main"><b>${esc(p.customer || 'בלי שם לקוח')}</b><small>${esc([row(p).room, p.fabricType, sizeTxt(p), fmtDate(p.date)].filter(Boolean).join(' · '))}</small></span>
          <span class="item__end"><small style="color:var(--${p.sentAt ? 'c-green' : 'muted'})">${p.sentAt ? 'נשלח' : 'טיוטה'}</small></span></a><button type="button" class="fp-prev__rm" data-mp-rm="${esc(p.id)}" aria-label="מחיקת דף ${esc(p.num)}">${h.icon('trash')}</button></div>`).join('') : '<div class="empty"><b>עוד אין דפים</b>לוחצים על "דף חדש למרסל" כדי למלא את הדף הראשון.</div>'}</div></section>
      ${del.length ? `<section class="section"><div class="section__head"><h2>דפים שנמחקו (${del.length})</h2></div><div style="padding:0 16px">${del.map(ViTrash.card).join('')}</div></section>` : ''}
      <div style="height:120px"></div>`;
  }

  const inp = (key, label, val, extra) => `<div class="f"><label for="mp-${key}">${label}</label><input id="mp-${key}" data-mp="${key}" value="${esc(val || '')}" autocomplete="off" ${extra || ''}></div>`;
  const opts = (group, list, val) => `<div class="mp-opts" role="group">${list.map(v => `<button type="button" class="chip-btn ${val === v ? 'on' : ''}" aria-pressed="${val === v}" data-mp-pick="${group}" data-v="${v}">${v}</button>`).join('')}</div>`;
  function formView() {
    const d = draft, s = marcel(), r = row(d), more = waiting(d).length;
    return `${h.top(`דף למרסל · מס׳ ${d.num || nextNum()}`, 'מתפרת מ.מ.ע וילונות', '#/x/marcel')}
      <style>
        .mp{padding:0 16px 140px}.mp .card{margin:14px 0 0}.mp h3{margin:16px 0 10px;font-size:18px}.mp h3:first-child{margin-top:0}
        .mp .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.mp .f{margin:0 0 12px;min-width:0}.mp .f:last-child{margin-bottom:0}.mp .two .f{margin-bottom:12px}
        .mp-opts{display:flex;gap:8px}.mp-opts .chip-btn{flex:1 1 0;min-width:0;justify-content:center;min-height:52px;font-size:17px}
        .mp input{width:100%;min-width:0;box-sizing:border-box}.mp input[type=date]{padding-inline:10px;font-size:16px}
        .mp textarea{min-height:110px}.mp .actions{display:flex;flex-direction:column;gap:10px;margin-top:18px}.mp .actions .btn{justify-content:center}
      </style>
      <div class="mp">
        <section class="card set">
          ${inp('customer', 'שם הלקוח', d.customer, 'list="mp-custs"')}<datalist id="mp-custs">${(h.rows.customers || []).map(c => `<option value="${esc(c.name || '')}">`).join('')}</datalist>
          <div class="two">${inp('orderNo', 'מספר הזמנה', d.orderNo, 'inputmode="numeric"')}${inp('date', 'תאריך', d.date, 'type="date"')}</div>
        </section>
        <section class="card set">
          ${inp('fabricType', 'סוג הבד', d.fabricType, 'list="mp-fabs" placeholder="למשל: פשתן"')}<datalist id="mp-fabs">${fabrics().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
          <div class="two">${inp('w', 'רוחב (ס״מ)', r.w, 'inputmode="decimal"')}${inp('h', 'אורך (ס״מ)', r.h, 'inputmode="decimal"')}</div>
          <div class="two">${inp('room', 'חדר', r.room, 'placeholder="סלון"')}${inp('m', 'מכפלת', d.m)}</div>
          <h3>האם לחלק?</h3>${opts('split', ['כן', 'לא'], d.split)}
          <div data-mp-parts style="margin-top:12px" ${d.split === 'כן' ? '' : 'hidden'}>${inp('parts', 'לכמה חלקים', d.parts, 'inputmode="numeric" placeholder="2"')}</div>
        </section>
        <section class="card set"><h3>סוג הקפל</h3>${opts('pleat', PLEATS, d.pleat)}<h3>רומי</h3>${opts('roman', ROMAN, d.roman)}</section>
        <section class="card set">
          <div class="f"><label for="mp-notes">הערות</label><textarea id="mp-notes" data-mp="notes" rows="3">${esc(d.notes || '')}</textarea></div>
          ${inp('sign', 'חתימה (לא חובה)', d.sign, 'placeholder="השם שלך"')}
        </section>
        ${s && !s.phone ? `<section class="card set"><div class="f"><label for="mp-ph">הטלפון של מרסל (פעם אחת, כדי שהשליחה תגיע ישר אליו)</label><input id="mp-ph" type="tel" inputmode="tel" data-mp-phone placeholder="05X-XXXXXXX"></div></section>` : ''}
        <div class="actions">
          ${more ? `<button type="button" class="btn btn--primary" data-mp-do="sendAll">${h.icon('chat')}שליחת כל ${more + 1} הדפים של הלקוח</button>` : ''}
          <button type="button" class="btn btn--${more ? 'ghost' : 'primary'}" data-mp-do="send">${h.icon('chat')}${more ? 'שליחת הדף הזה בלבד' : d.sentAt ? 'שליחה שוב למרסל' : 'שליחה למרסל בוואטסאפ'}</button>
          <button type="button" class="btn btn--ghost" data-mp-do="next">${h.icon('plus')}שמירה, ועוד וילון לאותו לקוח</button>
          <div class="two"><button type="button" class="btn btn--ghost" data-mp-do="save">${h.icon('check')}שמירה</button><button type="button" class="btn btn--ghost" data-mp-do="pdf">${h.icon('download')}קובץ PDF</button></div>
          ${d.sentAt ? `<p class="muted" style="text-align:center;margin:0">נשלח למרסל ב-${esc(fmtDate(d.sentAt))}</p>` : ''}
        </div>
      </div>`;
  }

  // ---------- עדכון הטיוטה ושמירה ----------
  const app = document.getElementById('app');
  const onPad = () => location.hash.startsWith('#/x/marcel?') && draft;
  app.addEventListener('input', e => {
    const el = e.target.closest('[data-mp]'); if (!el || !onPad()) return;
    const k = el.dataset.mp;
    if (['w', 'h', 'room'].includes(k)) draft.rows[0][k] = el.value; else draft[k] = el.value;
  });
  app.addEventListener('click', async e => {
    const rm = e.target.closest('[data-mp-rm]');
    if (rm) {
      const p = pages().find(x => x.id === rm.dataset.mpRm);
      if (!p || !confirm(`למחוק את דף מס׳ ${p.num} של מרסל? הוא יעבור ל"דפים שנמחקו" ואפשר יהיה לשחזר אותו.`)) return;
      try { await h.remove(TABLE, p.id); h.toast('הדף נמחק. אפשר לשחזר אותו למטה'); h.render(); } catch (_) { h.toast('המחיקה נכשלה'); }
      return;
    }
    if (!onPad()) return;
    const pick = e.target.closest('[data-mp-pick]');
    if (pick) {
      const g = pick.dataset.mpPick; draft[g] = draft[g] === pick.dataset.v ? '' : pick.dataset.v;
      pick.parentElement.querySelectorAll('button').forEach(b => { const on = b.dataset.v === draft[g]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      if (g === 'split') { const box = app.querySelector('[data-mp-parts]'); box.hidden = draft.split !== 'כן'; if (box.hidden) { draft.parts = ''; box.querySelector('input').value = ''; } }
      return;
    }
    const btn = e.target.closest('[data-mp-do]'); if (!btn || btn.disabled) return;
    const what = btn.dataset.mpDo; btn.disabled = true;
    try {
      const ph = app.querySelector('[data-mp-phone]'), s = marcel();
      if (ph && s && ph.value.trim()) await h.save('suppliers', { ...s, phone: ph.value.trim() });
      if (what === 'next' && !draft.customer.trim()) { h.toast('קודם כותבים את שם הלקוח'); return; }
      await save();
      if (what === 'save') { h.toast('הדף נשמר'); location.hash = '#/x/marcel'; }
      if (what === 'pdf') { download(await makeFile(draft)); h.toast('הקובץ ירד'); }
      if (what === 'next') {
        const o = draft;
        draft = { ...blank(''), customer: o.customer, orderNo: o.orderNo, orderId: o.orderId, date: o.date, fabricType: o.fabricType, m: o.m, pleat: o.pleat, roman: o.roman, sign: o.sign };
        draftKey = 'new:' + (o.orderId || '');
        location.hash = '#/x/marcel?new=1' + (o.orderId ? '&order=' + o.orderId : ''); window.scrollTo(0, 0);
        h.toast(`דף ${o.num} נשמר. ממלאים את הווילון הבא`);
      }
      if (what === 'send') await send([draft]);
      if (what === 'sendAll') await send([...waiting(draft), draft].sort((a, b) => +a.num - +b.num));
    } catch (err) { h.toast(err.message || 'משהו לא הצליח'); }
    finally { btn.disabled = false; }
  });
  async function put(d, extra) {
    // המחיר והסימונים נרשמים במסכים אחרים, אז לא דורסים אותם
    const cur = pages().find(p => p.id === d.id); Object.assign(d, extra || {});
    if (cur) { if (cur.cost != null) d.cost = cur.cost; d.readyAt = cur.readyAt || ''; d.received = cur.received || ''; }
    await h.save(TABLE, copy(d));
  }
  async function save() {
    if (!draft.num) draft.num = nextNum();
    await put(draft); draftKey = draft.id;
    const q = '#/x/marcel?id=' + draft.id; if (location.hash !== q) history.replaceState(null, '', q);
  }

  // ---------- הדף עצמו: הדף הריק של הפנקס, ועליו מה שמולא בכחול ----------
  let bg = null;
  const page = () => bg || (bg = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { bg = null; no(new Error('הדף של מרסל לא נטען. בודקים את הקליטה ומנסים שוב')); }; im.src = 'marcel-page.png?v=94'; }));
  page().catch(() => {});
  function wrap(ctx, text, widths) {
    const out = [];
    for (const para of String(text).split('\n').map(x => x.trim()).filter(Boolean)) {
      let cur = '';
      for (const w of para.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > (widths[out.length] || widths[widths.length - 1])) { out.push(cur); cur = w; } else cur = t; }
      out.push(cur);
    }
    return out;
  }
  async function renderPage(d) {
    const im = await page(); if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif', r = row(d);
    const cv = document.createElement('canvas'); cv.width = 1240; cv.height = 1760;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 1240, 1760); ctx.drawImage(im, 0, 0);
    const F = (size, w) => { ctx.font = `${w || 600} ${size}px ${font}`; };
    // המספר באדום, באותו מקום כמו בפנקס
    ctx.fillStyle = '#B5191C'; ctx.textAlign = 'center'; ctx.direction = 'ltr'; F(60, 600);
    [...pad4(d.num)].forEach((c, i) => ctx.fillText(c, 262 + i * 41, 436));
    ctx.direction = 'rtl'; ctx.fillStyle = BLUE;
    const put = (s, x1, x2, y) => { if (!s) return; let z = 40; F(z); while (z > 20 && ctx.measureText(String(s)).width > x2 - x1 - 12) F(--z); ctx.fillText(String(s), (x1 + x2) / 2, y - 10, x2 - x1); };
    put(fmtDate(d.date), 738, 1060, 468);
    put(d.customer, 545, 978, 642); put(d.orderNo, 90, 412, 642);
    put(d.fabricType, 71, 1040, 796);
    put(r.w, 644, 1065, 890); put(r.h, 71, 528, 890);
    put(d.parts, 71, 406, 984); put(d.m, 71, 1030, 1078);
    const tick = (x, y) => { ctx.strokeStyle = BLUE; ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - 15, y - 2); ctx.lineTo(x - 3, y + 13); ctx.lineTo(x + 22, y - 22); ctx.stroke(); };
    if (d.split) tick(d.split === 'כן' ? 944 : 823, 967);
    const px = { 'בננה': 985, 'שטוח': 817, 'כיווץ': 641 }[d.pleat]; if (px) tick(px, 1155);
    const rx = { 'רך': 1044, 'קשיח': 915 }[d.roman]; if (rx) tick(rx, 1249);
    // הערות: ארבע שורות. אם יש הרבה טקסט, הכתב קטן, ואם גם זה לא מספיק נכנסות שתי שורות בכל רווח
    const notes = [r.room && 'חדר: ' + r.room, d.notes].filter(Boolean).join('\n');
    if (notes) {
      const Y = [1360, 1437, 1514, 1591], W = [940, 1070, 1070, 1070];
      let z = 38, lines; do { F(z); lines = wrap(ctx, notes, W); } while (lines.length > 4 && --z > 27);
      ctx.textAlign = 'right';
      if (lines.length <= 4) lines.forEach((t, i) => ctx.fillText(t, i ? 1155 : 1026, Y[i] - 10, W[i]));
      else { const W2 = [940, 940, 1070]; z = 28; do { F(z); lines = wrap(ctx, notes, W2); } while (lines.length > 8 && --z > 14); lines.forEach((t, i) => ctx.fillText(t, i < 2 ? 1026 : 1155, Y[0] - 40 + Math.round(i * Math.min(38, 266 / Math.max(1, lines.length - 1))), i < 2 ? 940 : 1070)); }
      ctx.textAlign = 'center';
    }
    put(d.sign, 108, 342, 1712);
    return cv;
  }

  // ---------- שליחה ----------
  function message(d) {
    const r = row(d), L = [`*הזמנה מס׳ ${d.num}* · וי וילונות`];
    if (d.customer) L.push(`לקוח: ${d.customer}${r.room ? ` (${r.room})` : ''}`);
    if (d.fabricType) L.push(`סוג בד: ${d.fabricType}`);
    if (r.w || r.h) L.push(`רוחב ${r.w || '-'} · אורך ${r.h || '-'}`);
    if (d.split) L.push(d.split === 'כן' ? `לחלק${d.parts ? ` ל-${d.parts} חלקים` : ''}` : 'לא לחלק');
    if (d.m) L.push(`מכפלת: ${d.m}`);
    if (d.pleat) L.push(`קפל: ${d.pleat}`);
    if (d.roman) L.push(`רומי: ${d.roman}`);
    if (d.notes) L.push(`הערות: ${d.notes}`);
    return L.join('\n');
  }
  async function makeFile(d) {
    const blob = await ViQuote.canvasToPdf(await renderPage(d));
    return new File([blob], `הזמנה למרסל ${d.num}${d.customer ? ' - ' + d.customer : ''}.pdf`.replace(/[\\/:*?"<>|]/g, ''), { type: 'application/pdf' });
  }
  function download(file) {
    const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function send(list) {
    const files = await Promise.all(list.map(makeFile)), text = list.map(message).join('\n\n'), s = marcel();
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, text }); } catch (err) { if (err && err.name === 'AbortError') return; throw err; }
    } else {
      files.forEach(download);
      let n = String((s && s.phone) || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '972' + n.slice(1);
      window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      h.toast(files.length > 1 ? 'הקבצים ירדו. בוואטסאפ שנפתח, גרור אותם לשיחה עם מרסל.' : 'הקובץ ירד. בוואטסאפ שנפתח, גרור אותו לשיחה עם מרסל.');
    }
    const at = new Date().toISOString();
    for (const d of list) await put(d === draft ? d : copy(d), { sentAt: at });
    let moved = null; try { moved = window.ViPad && await ViPad.toSewing(list[0]); } catch (_) { h.render(); h.toast('הדף נשלח, אבל השלב של ההזמנה לא התעדכן'); return; }
    h.render();
    if (moved) h.toast(`ההזמנה של ${moved.name} עברה ל"בתפירה"`, moved.undo);
  }

  // ---------- כניסות: דף הבית, ההזמנה, והספק מרסל ----------
  function decorate() {
    const root = app.querySelector('.app'); if (!root) return;
    const hash = location.hash || '#/', quick = root.querySelector('.quick');
    if (quick && !quick.querySelector('[data-mp-home]') && (hash === '#/' || hash === '#')) {
      const html = `<a class="chip-btn on" data-mp-home href="#/x/marcel?new=1">${h.icon('file')}דף למרסל</a>`, f = quick.querySelector('[data-fp-home]');
      if (f) f.insertAdjacentHTML('afterend', html); else quick.insertAdjacentHTML('afterbegin', html);
    }
    if (root.querySelector('.vi-marcel-card')) return;
    const add = (html, el, where) => { const sec = document.createElement('section'); sec.className = 'card set vi-marcel-card'; sec.innerHTML = html; el[where](sec); };
    const m = hash.match(/^#\/t\/orders\/([^/?]+)$/), anchor = root.querySelector('.vi-fadi-card') || root.querySelector('dl.fields');
    if (m && m[1] !== 'new' && anchor) {
      const mine = pages().filter(p => p.orderId === m[1]);
      add(`<h3>דף עבודה למרסל</h3>${mine.length ? `<div class="list" style="margin:0 0 10px">${mine.map(p => `<a class="item" href="#/x/marcel?id=${esc(p.id)}"><span class="item__main"><b>מס׳ ${esc(p.num)}</b><small>${esc([row(p).room, sizeTxt(p), p.sentAt ? 'נשלח' : 'טיוטה'].filter(Boolean).join(' · '))}</small></span></a>`).join('')}</div>` : ''}
        <a class="btn btn--ghost btn--sm" href="#/x/marcel?new=1&order=${esc(m[1])}">${h.icon('plus')}דף חדש למרסל על ההזמנה הזו</a>`, anchor, 'after');
    }
    const s = hash.match(/^#\/t\/suppliers\/([^/?]+)$/), me = marcel(), top = root.querySelector('.actions') || root.querySelector('dl.fields');
    if (s && me && s[1] === me.id && top) add(`<h3>פנקס ההזמנות של מרסל</h3><p class="muted" style="margin:0 0 10px">${pages().length} דפים · הבא: מס׳ ${nextNum()}</p>
      <div class="btn-row" style="margin:0;flex-wrap:wrap"><a class="btn btn--primary btn--sm" href="#/x/marcel?new=1">${h.icon('plus')}דף חדש</a><a class="btn btn--ghost btn--sm" href="#/x/marcel">כל הדפים</a></div>`, top, top.matches('.actions') ? 'before' : 'after');
  }
  new MutationObserver(decorate).observe(app, { childList: true });
  window.ViMarcel = { renderPage, blank };
  LazyApp.view('marcel', marcelView); // בסוף: אם הדף כבר פתוח, הוא מצויר מיד
  decorate();
})();
