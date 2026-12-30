// אביזרים למסילות: רשימה קבועה של אביזר, חברה ומחיר. כותבים כמה צריך, שולחים הזמנה לחברה בוואטסאפ,
// ואחרי "הוזמן" העלות נרשמת בקניות: נכנסת לחוב לספק ולרווח של החודש.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const T = 'rail_parts', esc = h.esc;
  const rows = id => h.rows[id] || [];
  const num = v => { const n = parseFloat(String(v || '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
  const m$ = n => h.money(Math.round(n * 100) / 100) || '₪0';
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const same = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e"״'׳]/g, '').replace(/\s+/g, ' ').trim();
  const list = () => rows(T).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const find = id => rows(T).find(x => x.id === id);
  const supplierOf = firm => rows('suppliers').find(s => same(s.name) === same(firm));
  const waNum = p => { const n = String(p || '').replace(/\D/g, ''); return n.startsWith('0') ? '972' + n.slice(1) : n; };

  // ---------- שמירה: מה שהוקלד בזמן ששמירה קודמת בדרך לא נדרס ----------
  const edits = {}, queue = {};
  function edit(x, patch) { Object.assign(x, patch); edits[x.id] = { ...edits[x.id], ...patch }; }
  function save(id) {
    return queue[id] = (queue[id] || Promise.resolve()).then(async () => {
      const x = find(id), sent = { ...edits[id] };
      if (!x || !Object.keys(sent).length) return;
      try {
        await h.save(T, { ...x, ...sent });
        Object.keys(sent).forEach(k => { if (edits[id][k] === sent[k]) delete edits[id][k]; });
        const now = find(id); if (now) Object.assign(now, edits[id]);
      } catch (_) { h.toast('האביזר לא נשמר. בדוק את הקליטה ונסה שוב'); }
    });
  }
  async function supplierFor(firm, patch) {
    const s = supplierOf(firm);
    if (s) return patch ? h.save('suppliers', { ...s, ...patch }) : s;
    return h.save('suppliers', { id: uuid(), name: same(firm), phone: '', supplies: 'אביזרים למסילות', notes: '', ...patch });
  }

  // ---------- כמה צריך, וכמה נשאר ----------
  const tick = v => { const t = Date.parse(String(v || '').replace(/^(\S+) (\S+)$/, '$1T$2').replace(/([+-]\d\d)$/, '$1:00')); return isNaN(t) ? 0 : t; };
  const rails = () => (window.ViInstall && ViInstall.rails ? ViInstall.rails() : rows('rail_prep'));
  const lensOf = r => (String(r.len || '').match(/\d+(?:[.,]\d+)?/g) || []).map(num).filter(Boolean);
  const auto = x => num(x.perM) > 0 || num(x.perRail) > 0 || num(x.minRail) > 0;
  // לכל מסילה בנפרד, מעוגל למעלה: 3.42 מטר, 10 למטר = 35
  const forRail = (x, r) => lensOf(r).reduce((a, l) => a + Math.max(num(x.minRail), Math.ceil(l * num(x.perM) - 1e-6)) + num(x.perRail), 0);
  const needOf = (x, list) => list.reduce((a, r) => a + forRail(x, r), 0);
  const tracked = x => String(x.stock == null ? '' : x.stock) !== '';
  // המלאי = הספירה האחרונה, פחות מה שהלך למסילות שסומנו מוכנות מאז. ככה גם סימון של המתקין נספר, ופעם אחת בלבד
  function stockOf(x) {
    if (!tracked(x)) return null;
    const from = tick(x.stockAt);
    return num(x.stock) - needOf(x, rails().filter(r => r.done && tick(r.doneAt) > from));
  }
  const recount = (x, n) => ({ stock: String(Math.round(n * 100) / 100), stockAt: new Date().toISOString() });
  // לפני שינוי שישפיע על מה שכבר נוצל (כמה למטר, מחיקת מסילה מוכנה) מקבעים את המלאי כמו שהוא
  const freeze = x => (tracked(x) ? recount(x, stockOf(x)) : {});
  function plan(x) {
    const open = rails().filter(r => !r.done && r.date >= today()), stock = stockOf(x), coming = num(x.coming);
    const need = needOf(x, open), have = Math.max(0, stock || 0);
    const miss = stock == null ? 0 : Math.max(0, need - have - coming);
    const low = stock != null && num(x.min) > 0 && have + coming < num(x.min);
    return { need, stock, have, coming, miss, low, order: stock == null ? 0 : Math.max(0, Math.ceil(need + num(x.min) - have - coming)) };
  }
  function infoHtml(x) {
    const P = plan(x), L = [];
    if (auto(x)) { const n = needOf(x, rails().filter(r => r.date === today())); if (n) L.push(`<span>למסילות של היום: <b>${n}</b></span>`); L.push(`<span>לכל המסילות שעוד לא מוכנות: <b>${P.need}</b></span>`); }
    if (P.stock != null) L.push(`<span>במלאי: <b>${P.have}</b></span>`);
    if (P.coming) L.push(`<span>הוזמנו ועוד לא הגיעו: <b>${P.coming}</b> <button type="button" class="chip-btn" data-part-came>הגיעו</button></span>`);
    if (P.stock < 0) L.push('<span class="bad">לפי החישוב נוצלו יותר ממה שנספר. כדאי לספור מחדש</span>');
    if (P.miss) L.push(`<span class="bad"><b>חסרים ${P.miss}</b></span>`); else if (P.low) L.push('<span class="bad"><b>המלאי נמוך</b></span>');
    if ((P.miss || P.low) && P.order && num(x.qty) < P.order) L.push(`<button type="button" class="chip-btn" data-part-fill="${P.order}">להוסיף ${P.order} להזמנה</button>`);
    return L.join('');
  }
  const opened = new Set();

  // ---------- תמונה לכל אביזר: צילום שלך, ועד שיש כזה איור לפי השם ----------
  const drawn = x => (window.ViPartPics ? ViPartPics.of(x.what) : '');
  const picOf = x => same(x.photo) || drawn(x);
  function picHtml(x) {
    const u = picOf(x);
    return `${u ? `<button type="button" class="part__pic" data-part-view aria-label="פתיחת התמונה של ${esc(nameOf(x))}"><img src="${esc(u)}" alt=""></button>`
      : `<label class="part__pic is-empty">${h.icon('camera')}<input type="file" accept="image/*" data-part-photo aria-label="צילום של ${esc(nameOf(x))}"></label>`}
      <div class="part__picb"><label class="chip-btn">${h.icon('camera')}${x.photo ? 'להחליף צילום' : 'צילום שלי'}<input type="file" accept="image/*" data-part-photo></label>
      ${u ? `<button type="button" class="chip-btn" data-part-share>${h.icon('chat')}לשלוח לספק</button>` : ''}
      ${x.photo ? '<button type="button" class="chip-btn" data-part-nophoto>להסיר</button>' : u ? '<small>איור להמחשה</small>' : ''}</div>`;
  }
  // התמונה בגדול. כפתור "חזור" של הטלפון סוגר אותה ולא יוצא מהמסך
  function view(x) {
    const u = picOf(x); if (!u || document.querySelector('.pv')) return;
    const el = document.createElement('div'), from = document.activeElement;
    el.className = 'pv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', nameOf(x));
    el.innerHTML = `<style>.pv{position:fixed;inset:0;z-index:500;background:rgb(10 10 12/.94);display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:12px;padding:calc(14px + env(safe-area-inset-top)) 14px calc(16px + env(safe-area-inset-bottom))}
      .pv header{display:flex;justify-content:space-between;align-items:center;gap:12px;color:#fff;font-size:20px;font-weight:800}.pv header button{flex:none;min-height:46px;padding:0 18px;border:1.5px solid #fff;border-radius:99px;background:none;color:#fff;font:inherit;font-size:17px;cursor:pointer}
      .pv>div{min-height:0;display:grid;place-items:center}.pv img{max-width:100%;max-height:100%;min-height:0;object-fit:contain;border-radius:12px;background:#fff}.pv .btn{width:100%;max-width:460px;margin:0 auto}</style>
      <header><span>${esc(nameOf(x))}</span><button type="button" data-pv-x>סגירה</button></header><div><img src="${esc(u)}" alt="${esc(nameOf(x))}"></div>
      <button type="button" class="btn btn--primary" data-pv-send>${h.icon('chat')}לשלוח לספק</button>`;
    const key = e => { if (e.key === 'Escape') history.back(); };
    const gone = () => { window.removeEventListener('popstate', gone); document.removeEventListener('keydown', key); el.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-pv-send]')) { const now = find(x.id); if (now) sendOne(now); }
      else if (e.target.closest('[data-pv-x]') || !e.target.closest('img,header')) history.back();
    });
    history.pushState({ pv: 1 }, ''); window.addEventListener('popstate', gone); document.addEventListener('keydown', key);
    document.body.append(el); el.querySelector('[data-pv-x]').focus();
  }
  function sendOne(x) {
    const s = same(x.firm) && supplierOf(x.firm);
    return sendPic([x], num(x.qty) ? message({ items: [x] }) : `שלום, כאן וי וילונות.\nמדובר באביזר הזה: ${nameOf(x)}`, (s && s.phone) || '');
  }
  function loadImg(u) {
    return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  }
  async function imgOf(x) {
    const u = picOf(x); if (!u) return null;
    if (!/^https?:/.test(u)) return loadImg(u);
    const o = URL.createObjectURL(await fetch(u).then(r => { if (!r.ok) throw new Error('photo'); return r.blob(); }));
    try { return await loadImg(o); } finally { setTimeout(() => URL.revokeObjectURL(o), 5000); }
  }
  // דף אחד לספק: תמונה, שם וכמות בכל שורה, כדי שיהיה ברור איזו כמות שייכת לאיזה אביזר
  async function sheet(items) {
    const imgs = await Promise.all(items.map(imgOf));
    if (document.fonts) await document.fonts.ready;
    const W = 1080, R = 270, top = 150, foot = 90, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = top + R * items.length + foot;
    const font = (w, n) => { g.font = `${w} ${n}px ${getComputedStyle(document.body).fontFamily}`; };
    const fit = (t, w, n, max) => { font(w, n); while (n > 30 && g.measureText(t).width > max) font(w, n -= 2); g.fillText(t, W - 330, g._y); };
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height);
    g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, W, 120); g.fillStyle = '#fff'; font(800, 50); g.fillText('הזמנת אביזרים · וי וילונות', W - 40, 62);
    items.forEach((x, i) => {
      const y = top + R * i, im = imgs[i], S = 230, bx = W - 40 - S;
      if (im) { const k = Math.min(S / im.width, S / im.height), w = im.width * k, ht = im.height * k; g.drawImage(im, bx + (S - w) / 2, y + (S - ht) / 2, w, ht); }
      g.strokeStyle = '#d8d3ca'; g.lineWidth = 3; g.strokeRect(bx, y, S, S);
      if (!im) { g.fillStyle = '#8a8378'; font(600, 28); g.textAlign = 'center'; g.fillText('אין תמונה', bx + S / 2, y + S / 2); g.textAlign = 'right'; }
      const q = num(x.qty);
      g.fillStyle = '#1c1c1c'; g._y = y + (q ? 75 : S / 2 - (im && !x.photo ? 18 : 0)); fit(nameOf(x), 800, 56, 700);
      if (q) { g.fillStyle = '#D11A2A'; g._y = y + 145; fit(`כמות: ${q}`, 800, 52, 700); }
      if (im && !x.photo) { g.fillStyle = '#6f695f'; font(500, 28); g.fillText('איור להמחשה', W - 330, y + (q ? 202 : S / 2 + 40)); }
    });
    g.fillStyle = '#6f695f'; font(600, 30); g.fillText('תודה, וי וילונות', W - 40, c.height - 48);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
    return new File([b], 'vi-accessories.jpg', { type: 'image/jpeg' });
  }
  const made = {};
  async function sendPic(items, text, phone) {
    const key = JSON.stringify(items.map(x => [x.id, x.what, x.qty, x.photo]));
    let file = made.key === key && made.file;
    if (!file) {
      h.toast('מכין את התמונה...');
      try { file = await sheet(items); } catch (_) { h.toast('התמונה לא נטענה. בדוק את הקליטה ונסה שוב'); return; }
      made.key = key; made.file = file;
    }
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); }
      catch (e) { if (e && e.name !== 'AbortError') h.toast('התמונה מוכנה. לחץ שוב כדי לשלוח'); }
      return;
    }
    const a = document.createElement('a'), u = URL.createObjectURL(file);
    a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    window.open(`https://wa.me/${waNum(phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    h.toast('התמונה ירדה. גרור אותה לשיחה שנפתחה בוואטסאפ');
  }

  // ---------- ההזמנה לכל חברה ----------
  function groups() {
    const g = {};
    list().filter(x => num(x.qty) > 0).forEach(x => { const k = same(x.firm); (g[k] = g[k] || []).push(x); });
    return Object.entries(g).map(([firm, items]) => ({ firm, items, total: items.reduce((a, x) => a + num(x.qty) * num(x.price), 0), noPrice: items.filter(x => !num(x.price)) }));
  }
  const nameOf = x => same(x.what) || 'אביזר בלי שם';
  const message = g => ['שלום, כאן וי וילונות.', 'אשמח להזמין:', ...g.items.map(x => `• ${nameOf(x)}: ${num(x.qty)}`), '', 'תודה!'].join('\n');
  function ordersHtml() {
    return groups().map(g => {
      const send = `<button type="button" class="btn btn--primary" data-po-pic>${h.icon('chat')}שליחת הזמנה עם תמונות</button>`;
      if (!g.firm) return `<div class="po" data-po=""><h4>הזמנה בלי שם חברה</h4>${g.items.map(x => `<div class="po__line"><span>${esc(nameOf(x))} × ${num(x.qty)}</span></div>`).join('')}${send}<p class="muted">כדי לרשום את ההזמנה בקניות, כותבים ליד האביזר מאיזו חברה.</p></div>`;
      const s = supplierOf(g.firm), phone = (s && s.phone) || '';
      return `<div class="po" data-po="${esc(g.firm)}"><h4>להזמין מ${esc(g.firm)}<span class="ltr">${esc(m$(g.total))}</span></h4>
        ${g.items.map(x => `<div class="po__line"><span>${esc(nameOf(x))} × ${num(x.qty)}</span><span class="ltr">${num(x.price) ? esc(m$(num(x.qty) * num(x.price))) : 'חסר מחיר'}</span></div>`).join('')}
        <label class="po__ph"><span>הטלפון של ${esc(g.firm)}</span><input type="tel" inputmode="tel" dir="ltr" data-po-phone value="${esc(phone)}" placeholder="05X-XXXXXXX"></label>
        ${send}<button type="button" class="btn btn--ghost" data-po-send>${h.icon('chat')}רק הודעה בכתב</button>
        <button type="button" class="btn btn--ghost" data-po-done>${h.icon('check')}הוזמן, לרשום בקניות</button></div>`;
    }).join('');
  }
  function drawOrders() {
    const el = document.querySelector('[data-part-orders]'); if (el) el.innerHTML = ordersHtml();
    document.querySelectorAll('[data-part-info]').forEach(b => { const x = partOf(b); if (x) b.innerHTML = infoHtml(x); });
    document.querySelectorAll('[data-part-pic]').forEach(b => { const x = partOf(b), k = x && picOf(x) + nameOf(x); if (x && b._k !== k) { b._k = k; b.innerHTML = picHtml(x); } });
  }
  // התראה במסך הבית
  function homeHtml() {
    const bad = list().map(x => ({ x, P: plan(x) })).filter(o => o.P.miss || o.P.low);
    return bad.length ? `<a class="card set" href="#/x/parts" style="display:block;text-decoration:none;color:inherit"><b style="color:var(--c-red)">אביזרים שצריך להזמין</b><br>${bad.map(o => `${esc(nameOf(o.x))}: ${o.P.miss ? `חסרים ${o.P.miss}` : `נשארו ${o.P.have}`}`).join('<br>')}</a>` : '';
  }

  function screen() {
    const ps = list();
    const firms = [...new Set(ps.map(x => same(x.firm)).concat(rows('suppliers').map(x => same(x.name))).filter(Boolean))];
    return `${h.top('אביזרים', 'אביזרים למסילות')}<style>
        .parts{padding:14px 12px;margin:12px 0 0}
        .part{border:1.5px solid var(--line);border-radius:14px;padding:10px;margin:0 0 10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:end}
        .part label,.part__q{min-width:0}.part label>span,.part__q>span,.po__ph span{display:block;font-size:14px;font-weight:700;color:var(--muted);margin:0 0 3px}
        .part input,.po input{width:100%;min-width:0;min-height:46px;padding:6px 10px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px}
        .part input:focus,.po input:focus{border-color:var(--accent);outline:none}
        .part__qty{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;gap:4px}.part__qty input{text-align:center;padding:6px 2px}
        .part__qty button{border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:22px;color:var(--text);cursor:pointer}
        .part__info{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:15px}.part__info:empty{display:none}.part__info .bad{color:var(--c-red,#dc2626)}.part__info .chip-btn{min-height:42px;font-size:15px}
.part__del{grid-column:1/-1;justify-self:end;min-height:44px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;border:1.5px solid currentColor;border-radius:99px;background:none;color:var(--c-red,#dc2626);font:inherit;font-size:15px;font-weight:700;cursor:pointer}.part__del svg{width:18px;height:18px}
        .part .part__pic{padding:0}.part__top{grid-column:1/-1;display:flex;gap:12px;align-items:center}.part__top>div{display:contents}
        .part .part__pic{flex:none;width:84px;height:84px;border:1.5px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;display:grid;place-items:center;cursor:pointer;color:var(--muted)}
        .part__pic.is-empty{border-style:dashed}.part__pic img{width:100%;height:100%;object-fit:cover;display:block}.part__pic svg{width:28px;height:28px}
        .part__top>div>.part__picb{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:6px;align-items:center}.part__picb .chip-btn{min-height:42px;font-size:15px;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
        .part__picb svg{width:18px;height:18px}.part__picb small{font-size:14px;color:var(--muted)}.part .part__top input[type=file]{position:absolute;width:1px;height:1px;min-height:0;padding:0;border:0;opacity:0}
        .part details{grid-column:1/-1}.part summary{font-weight:700;cursor:pointer;padding:8px 0;font-size:16px}.part__set{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .po{background:var(--surface-2,#F4F2EE);border-radius:14px;padding:14px;margin:12px 0 0}.po p{margin:4px 0 0}
        .po h4{display:flex;justify-content:space-between;gap:10px;margin:0 0 8px;font-size:17px}
        .po__line{display:flex;justify-content:space-between;gap:10px;padding:4px 0;font-size:16px}
        .po__ph{display:block;margin:10px 0}.po .btn{width:100%;margin:0 0 8px}
      </style><section class="card set parts">
      ${ps.length ? ps.map(x => `<div class="part" data-part="${esc(x.id)}">
        <div class="part__top"><div data-part-pic>${picHtml(x)}</div></div>
        <label><span>אביזר</span><input data-p="what" value="${esc(x.what || '')}" placeholder="גלגלים"></label>
        <label><span>מאיזו חברה</span><input data-p="firm" list="part-firms" value="${esc(x.firm || '')}" placeholder="שם החברה"></label>
        <label><span>מחיר ליחידה (₪)</span><input data-p="price" inputmode="decimal" dir="ltr" value="${esc(x.price || '')}" placeholder="0"></label>
        <div class="part__q"><span>כמה להזמין</span><div class="part__qty"><button type="button" data-part-step="1" aria-label="עוד אחד">+</button><input data-p="qty" inputmode="decimal" dir="ltr" value="${esc(x.qty || '')}" placeholder="0" aria-label="כמה להזמין"><button type="button" data-part-step="-1" aria-label="אחד פחות">−</button></div></div>
        <div class="part__info" data-part-info>${infoHtml(x)}</div>
        <details ${opened.has(x.id) ? 'open' : ''}><summary>מלאי וחישוב אוטומטי</summary><div class="part__set">
          <label><span>כמה לכל מטר</span><input data-p="perM" inputmode="decimal" dir="ltr" value="${esc(x.perM || '')}" placeholder="לגלגלים"></label>
          <label><span>כמה לכל מסילה</span><input data-p="perRail" inputmode="decimal" dir="ltr" value="${esc(x.perRail || '')}" placeholder="לסטופרים"></label>
          <label><span>מינימום למסילה</span><input data-p="minRail" inputmode="decimal" dir="ltr" value="${esc(x.minRail || '')}" placeholder="0"></label>
          <label><span>כמה יש עכשיו</span><input data-p="stock" inputmode="decimal" dir="ltr" value="${tracked(x) ? Math.max(0, stockOf(x)) : ''}" placeholder="ספירה"></label>
          <label><span>להתריע מתחת ל-</span><input data-p="min" inputmode="decimal" dir="ltr" value="${esc(x.min || '')}" placeholder="0"></label>
        </div></details>
        <button type="button" class="part__del" data-part-rm>${h.icon('trash')}מחיקת האביזר</button>
      </div>`).join('') + `<datalist id="part-firms">${firms.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : '<p class="muted" style="margin:0 0 10px">כותבים פעם אחת כל אביזר, מאיזו חברה ובכמה, וזה נשאר כאן קבוע. כשצריך להזמין, כותבים רק כמה.</p>'}
      <button type="button" class="btn btn--ghost btn--sm" data-part-add>${h.icon('plus')}עוד אביזר</button>
      <div data-part-orders>${ordersHtml()}</div>
    </section>`;
  }

  // ---------- פעולות ----------
  const app = document.getElementById('app');
  const on = () => location.hash.startsWith('#/x/parts');
  const partOf = el => find(el.closest('[data-part]').dataset.part);
  function redraw() { const y = window.scrollY; h.render(); window.scrollTo(0, y); }
  // שינוי ספירה או קצב משפיע גם על חישוב המלאי
  function patchOf(x, k, v) {
    if (k === 'stock') return v.trim() ? recount(x, num(v)) : { stock: '', stockAt: '' };
    if (['perM', 'perRail', 'minRail'].includes(k) && v !== String(x[k] || '')) return { ...freeze(x), [k]: v };
    return { [k]: v };
  }
  app.addEventListener('input', e => {
    const el = on() && e.target.closest('[data-part] [data-p]'), x = el && partOf(el);
    if (x) { edit(x, patchOf(x, el.dataset.p, el.value)); drawOrders(); }
  });
  app.addEventListener('toggle', e => {
    const box = e.target.matches && e.target.matches('details') && e.target.closest('[data-part]');
    if (box) opened[e.target.open ? 'add' : 'delete'](box.dataset.part);
  }, true);
  app.addEventListener('change', async e => {
    if (!on()) return;
    const el = e.target.closest('[data-part] [data-p]');
    if (el) { const x = partOf(el); if (x) { if (el.dataset.p !== 'stock') edit(x, patchOf(x, el.dataset.p, el.value.trim())); save(x.id); } return; }
    const file = e.target.closest('[data-part-photo]');
    if (file) {
      const x = partOf(file), f = file.files[0]; file.value = '';
      if (!x || !f) return;
      h.toast('מעלה את הצילום...');
      let u; try { u = await h.upload(f); } catch (_) { h.toast('הצילום לא עלה. בדוק את הקליטה ונסה שוב'); return; }
      const now = find(x.id); if (!now) return;
      edit(now, { photo: u }); drawOrders(); await save(x.id); h.toast(`הצילום של ${nameOf(now)} נשמר`); return;
    }
    const ph = e.target.closest('[data-po-phone]');
    if (ph) { try { await supplierFor(ph.closest('[data-po]').dataset.po, { phone: ph.value.trim() }); h.toast('הטלפון נשמר'); } catch (_) { h.toast('הטלפון לא נשמר. בדוק את הקליטה ונסה שוב'); } }
  });
  app.addEventListener('click', async e => {
    if (!on()) return;
    const t = e.target, step = t.closest('[data-part-step]');
    if (step) {
      e.preventDefault();
      const x = partOf(step); if (!x) return;
      const n = Math.max(0, num(x.qty) + +step.dataset.partStep), v = n ? String(n) : '';
      step.parentElement.querySelector('input').value = v; edit(x, { qty: v }); drawOrders(); save(x.id); return;
    }
    if (t.closest('[data-part-view]')) { const x = partOf(t); if (x) view(x); return; }
    const share = t.closest('[data-part-share]');
    if (share) {
      const x = partOf(share); if (x) sendOne(x); return;
    }
    if (t.closest('[data-part-nophoto]')) {
      const x = partOf(t), old = x && x.photo; if (!x) return;
      edit(x, { photo: '' }); save(x.id); drawOrders();
      h.toast('הצילום הוסר', () => { const y = find(x.id); if (y) { edit(y, { photo: old }); save(y.id); drawOrders(); } }); return;
    }
    const came = t.closest('[data-part-came]');
    if (came) {
      const x = partOf(came); if (!x || !num(x.coming)) return;
      const n = num(x.coming), had = Math.max(0, stockOf(x) || 0);
      edit(x, { ...recount(x, had + n), coming: '' }); save(x.id); redraw(); h.toast(`${n} נוספו למלאי של ${nameOf(x)}`); return;
    }
    const fill = t.closest('[data-part-fill]');
    if (fill) { const x = partOf(fill); if (x) { edit(x, { qty: fill.dataset.partFill }); save(x.id); redraw(); } return; }
    if (t.closest('[data-part-add]')) {
      try { await h.save(T, { id: uuid(), what: '', firm: '', price: '', qty: '', order: Date.now() }); } catch (_) { h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); return; }
      redraw(); [...document.querySelectorAll('[data-p="what"]')].pop()?.focus(); return;
    }
    const rm = t.closest('[data-part-rm]');
    if (rm) {
      const x = partOf(rm);
      if (!x || ((x.what || x.firm) && !confirm(`למחוק את ${x.what || x.firm} מהאביזרים?`))) return;
      rm.disabled = true;
      await queue[x.id]; // שמירה שעוד בדרך לא תחזיר את השורה
      const old = { ...(find(x.id) || x) };
      try { await h.remove(T, x.id); } catch (_) { h.toast('המחיקה נכשלה. בדוק את הקליטה ונסה שוב'); rm.disabled = false; return; }
      redraw();
      h.toast(same(old.what) ? `${nameOf(old)} נמחק` : 'השורה נמחקה', async () => { try { await h.save(T, old); redraw(); } catch (_) { h.toast('ההחזרה נכשלה'); } });
      return;
    }
    const po = t.closest('[data-po]'), g = po && groups().find(x => x.firm === po.dataset.po);
    if (!g) return;
    if (t.closest('[data-po-pic]')) { const tel = po.querySelector('[data-po-phone]'); sendPic(g.items, message(g), tel ? tel.value : ''); return; }
    if (t.closest('[data-po-send]')) {
      window.open(`https://wa.me/${waNum(po.querySelector('[data-po-phone]').value)}?text=${encodeURIComponent(message(g))}`, '_blank', 'noopener'); return;
    }
    const done = t.closest('[data-po-done]');
    if (!done || done.disabled) return;
    if (g.noPrice.length) { h.toast(`חסר מחיר ל${nameOf(g.noPrice[0])}. בלעדיו העלות לא תהיה נכונה`); return; }
    done.disabled = true;
    const was = g.items.map(x => [x.id, { qty: x.qty, coming: x.coming || '' }]);
    try {
      const s = await supplierFor(g.firm);
      const p = await h.save('purchases', { id: uuid(), order: '', supplier: s.id, what: 'אביזרים למסילות: ' + g.items.map(x => `${nameOf(x)} × ${num(x.qty)}`).join(', '), amount: Math.round(g.total * 100) / 100, date: today() });
      g.items.forEach(x => { edit(x, { qty: '', coming: String(num(x.coming) + num(x.qty)) }); save(x.id); });
      redraw();
      h.toast(`נרשמה קנייה של ${m$(g.total)} מ${g.firm}`, async () => {
        try {
          await h.remove('purchases', p.id);
          was.forEach(([id, old]) => { const x = find(id); if (x) { edit(x, old); save(id); } });
          redraw(); h.toast('הקנייה בוטלה');
        } catch (_) { h.toast('הביטול נכשל'); }
      });
    } catch (_) { h.toast('הקנייה לא נרשמה. בדוק את הקליטה ונסה שוב'); done.disabled = false; }
  });

  window.ViParts = {
    groups, message, plan, homeHtml, sheet,
    // לפני שמסילה מוכנה נמחקת: מה שנוצל בה נשאר מחוץ למלאי
    freeze: () => list().filter(x => tracked(x) && auto(x)).forEach(x => { edit(x, freeze(x)); save(x.id); })
  };
  // נרשם בסוף, כי המסך מצטייר מיד כשהוא נרשם
  LazyApp.view('parts', screen);
})();
