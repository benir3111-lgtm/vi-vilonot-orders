// "העברות": מעלים צילום מסך של העברה בנקאית, המערכת קוראת סכום, שם ואסמכתא, מציעה של איזה לקוח זה,
// ואחרי לחיצה רושמת את הכסף בהזמנה. הקריאה בתוך הטלפון. תמונת ההעברה ומספר החשבון לא נשמרים.
(function (root) {
  'use strict';

  // ---------- הבנת הטקסט (בלי מסך, כדי שאפשר יהיה לבדוק) ----------
  const LABEL = /אסמכת|חשבון|סניף|בנק\s*:|תאריך|שעה|טלפון|נייד|ת\.?ז/;
  const PAYER = /(?:שם\s*ה?מעביר|שם\s*ה?שולח|שם\s*ה?משלם|התקבלה?\s*מ(?:את)?|העברה\s*מ(?:את)?|מאת)\s*[:\-–]?\s+(.+)/;
  const MEMO = /(?:מהות\s*ה?העברה|סיבת\s*ה?העברה|מטרת\s*ה?העברה|פרטי\s*ה?העברה|הערה|תיאור)\s*[:\-–]\s*(.+)/;
  const toNum = s => { const m = /\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?/.exec(String(s || '')); return m ? +m[0].replace(/,/g, '') : 0; };
  const tidyName = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s*ו\s*\/\s*או\s*$/, '').replace(/[|_*•]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:.\-–]+|[\s:.\-–]+$/g, '');
  function dateOf(text, now) {
    const m = /(?<!\d)(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})(?!\d)/.exec(text); if (!m) return '';
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(y, m[2] - 1, +m[1]);
    if (d.getMonth() !== m[2] - 1 || d > new Date(+now + 864e5) || y < now.getFullYear() - 2) return '';
    return `${y}-${String(+m[2]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
  }
  // lines: [{text, y0, y1}] · nums: [{text, x0, x1, y0, y1}] (המספרים מקריאה נפרדת, כי הם מדויקים יותר). הגבהים כחלק מהתמונה
  function parse(lines, nums, now) {
    now = now || new Date(); lines = lines.map(l => ({ ...l, text: String(l.text).trim() })).filter(l => l.text);
    let heads = lines.map((l, i) => (/^\W*זיכוי/.test(l.text) ? i : -1)).filter(i => i >= 0);
    if (heads.length < 2) {
      const pay = lines.map((l, i) => (/שם\s*ה?מעביר/.test(l.text) ? i : -1)).filter(i => i >= 0);
      heads = pay.length < 2 ? [0] : pay.map((p, k) => { for (let i = p; i > (k ? pay[k - 1] : -1); i--) if (/₪/.test(lines[i].text)) return i; return k ? p : 0; });
    }
    const blocks = heads.map((s, k) => lines.slice(k ? s : 0, heads[k + 1] === undefined ? undefined : heads[k + 1]));
    return blocks.map(b => {
      const t = { amount: 0, payer: '', memo: '', ref: '', date: dateOf(b.map(l => l.text).join('\n'), now) };
      for (const l of b) {
        let m; if (!t.payer && (m = PAYER.exec(l.text))) t.payer = tidyName(m[1]);
        if (!t.memo && (m = MEMO.exec(l.text))) t.memo = tidyName(m[1]);
      }
      const all = b.map(l => l.text).join('\n');
      t.ref = (/אסמכת[אה]\s*מס[בכ]\s*:?\s*(\d{3,})/.exec(all) || /אסמכת[אה][^\d\n]*(\d{3,})/.exec(all) || [])[1] || '';
      const over = (n, l) => Math.min(n.y1, l.y1) - Math.max(n.y0, l.y0) > 0.4 * Math.min(n.y1 - n.y0, l.y1 - l.y0);
      const good = nums.filter(n => toNum(n.text) >= 1 && toNum(n.text) < 1e6 && !/\d[:/]\d|\d\.\d+\.\d|\d-\d/.test(n.text));
      const inB = b.length ? good.filter(n => n.y0 >= b[0].y0 - 0.02 && n.y1 <= b[b.length - 1].y1 + 0.02) : [];
      const tall = (a, z) => (z.y1 - z.y0) - (a.y1 - a.y0);
      const money = b.filter(l => (/₪|ש["״]ח|סכום|זיכוי/.test(l.text)) && !LABEL.test(l.text));
      let pick = null;
      for (const l of money) { pick = inB.filter(n => over(n, l)).sort(tall)[0]; if (pick) break; }
      if (!pick) { const bad = b.filter(l => LABEL.test(l.text)); pick = inB.filter(n => /,\d{3}|\.\d\d$/.test(n.text) && !bad.some(l => over(n, l))).sort(tall)[0]; }
      t.amount = pick ? toNum(pick.text) : 0;
      return t;
    }).filter(t => t.amount || t.payer);
  }
  const key = t => (t.ref ? `${t.ref}|${+t.amount || 0}` : '');

  // ---------- של מי ההעברה ----------
  const SKIP = new Set('משפחת משפחה משפ בעמ חברה חברת או של בית עם ומר מר גב הרב רחלי העברה'.split(' '));
  const wordsOf = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\([^)]*\)?/g, ' ').replace(/["״'׳`]/g, '').split(/[^א-ת]+/).filter(w => w.length > 2 && !SKIP.has(w));
  const leftOf = o => (o.status === 'שולם' ? 0 : Math.max(0, (+o.price || 0) - (+o.paid || 0)));
  function suggest(t, db) {
    const mine = new Set(wordsOf(t.payer).concat(wordsOf(t.memo))), amt = +t.amount || 0, flat = s => wordsOf(s).slice().sort().join(' ');
    const known = new Set(), who = flat(t.payer);
    if (who) db.transfers.filter(x => x.id !== t.id && flat(x.payer) === who).forEach(x => (x.parts || []).forEach(p => { const o = db.orders.find(q => q.id === p.o); if (o) known.add(o.customer); }));
    return db.orders.filter(o => o.status !== 'לא רלוונטי').map(o => {
      const c = db.customers.find(x => x.id === o.customer), w = wordsOf(c && c.name), hit = w.filter(x => mine.has(x)).length, left = leftOf(o);
      const same = amt > 0 && (left === amt || (left > 0 && +o.price === amt));
      const name = known.has(o.customer) || hit > 0;
      const score = !name && !same ? 0 : (known.has(o.customer) ? 60 : 0) + (hit ? 50 + (hit === w.length ? 10 : 0) : 0) + (same ? 25 : 0) + (left > 0 || !+o.price ? 15 : 0);
      return { o, score, name, same };
    }).filter(x => x.score).sort((a, b) => b.score - a.score || String(b.o.orderDate || b.o.created_at || '').localeCompare(String(a.o.orderDate || a.o.created_at || ''))).slice(0, 4);
  }
  // כמה נכנס לכל הזמנה: קודם זו שנבחרה, והעודף להזמנות פתוחות אחרות של אותו לקוח
  function split(amount, o, orders) {
    const amt = Math.round(amount * 100) / 100;
    if (!+o.price || amt <= leftOf(o)) return { parts: [{ o: o.id, a: amt }], extra: 0 };
    const more = orders.filter(x => x.id !== o.id && x.customer === o.customer && leftOf(x) > 0 && x.status !== 'לא רלוונטי' && x.status !== 'הצעת מחיר'), parts = [];
    let rest = amt;
    for (const x of [o, ...more]) { const a = Math.min(rest, leftOf(x)); if (a > 0) { parts.push({ o: x.id, a }); rest = Math.round((rest - a) * 100) / 100; } }
    if (rest > 0) { const p = parts.find(q => q.o === o.id); if (p) p.a += rest; else parts.unshift({ o: o.id, a: rest }); }
    return { parts, extra: rest };
  }
  const api = { parse, suggest, split, key };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- המסך ----------
  const h = root.LazyApp && LazyApp.helpers;
  if (!h) return;
  const TB = 'transfers', esc = h.esc, rows = t => h.rows[t] || [], m$ = n => h.money(+n || 0);
  const by = id => rows(TB).find(x => x.id === id), order = id => rows('orders').find(x => x.id === id);
  const custName = o => { const c = o && rows('customers').find(x => x.id === o.customer); return (c ? c.name : 'לקוח שנמחק').replace(/[\u200e\u200f\u202a-\u202e]/g, ''); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)));
  const onScreen = () => /^#\/x\/transfers/.test(location.hash);
  const redraw = () => { if (!onScreen() || (document.activeElement && document.activeElement.closest('.tr input,.tr select'))) return; const y = window.scrollY; h.render(); window.scrollTo(0, y); };
  const paint = () => { const y = window.scrollY; h.render(); window.scrollTo(0, y); };

  // רושם את הכסף בהזמנות. link = הכסף כבר רשום, רק מקשרים
  async function book(id, orderId, link) {
    const t = by(id), o = order(orderId); if (!t || !o || t.state === 'booked') return;
    const parts = link ? [{ o: o.id, a: 0 }] : split(+t.amount, o, rows('orders')).parts, done = [];
    try {
      for (const p of parts) {
        if (!p.a) continue;
        const x = order(p.o), paid = Math.round(((+x.paid || 0) + p.a) * 100) / 100, full = +x.price > 0 && paid >= +x.price;
        p.was = { status: x.status, payMethod: x.payMethod || '', paid: x.paid == null ? '' : x.paid };
        await h.save('orders', { ...x, paid, payMethod: x.payMethod || 'העברה', ...(full && (x.installDone || x.status === 'הותקן, מחכה לתשלום') ? { status: 'שולם' } : {}) });
        done.push(p);
      }
      await h.save(TB, { ...by(id), state: 'booked', parts });
    } catch (e) { for (const p of done) await back(p).catch(() => {}); throw e; }
  }
  async function back(p) {
    const x = order(p.o); if (!x || !p.a) return;
    const paid = Math.max(0, Math.round(((+x.paid || 0) - p.a) * 100) / 100), w = p.was || {};
    await h.save('orders', { ...x, paid: paid || (w.paid === 0 ? 0 : ''), ...(paid ? {} : { payMethod: w.payMethod || '' }), ...(x.status === 'שולם' && w.status && w.status !== 'שולם' && paid < +x.price ? { status: w.status } : {}) });
  }
  async function unbook(id) {
    const t = by(id); if (!t) return;
    // קודם ההעברה חוזרת להמתנה, כדי שתקלה באמצע לא תוריד את הכסף פעמיים
    const parts = t.parts || []; await h.save(TB, { ...t, state: 'new', parts: [] });
    for (const p of parts) await back(p);
  }

  // ---------- קריאת הצילומים ----------
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; input.hidden = true; input.dataset.trFile = '1'; document.body.append(input);
  input.addEventListener('change', () => { const f = [...input.files]; input.value = ''; add(f); });
  // קבלה על ההעברה: סימון שיצאה, וצירוף הקבלה עצמה (תמונה או PDF)
  const rcIn = document.createElement('input'); rcIn.type = 'file'; rcIn.accept = 'image/*,application/pdf'; rcIn.hidden = true; rcIn.dataset.trRcFile = '1'; document.body.append(rcIn);
  let rcFor = '', onlyNo = false; const sending = {};
  rcIn.addEventListener('change', () => { const f = rcIn.files[0], id = rcFor; rcIn.value = ''; if (f && id) attach(id, f); });
  const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
  async function attach(id, f) {
    if (sending[id]) return;
    const pdf = isPdf(f); if (!pdf && f.type && !f.type.startsWith('image/')) return h.toast('אפשר לצרף רק תמונה או קובץ PDF');
    sending[id] = 1; let msg = ''; redraw();
    try {
      const url = await h.upload(pdf ? new File([f], 'receipt.pdf', { type: 'application/pdf' }) : f), t = by(id); if (!t) return;
      await h.save(TB, { ...t, receipt: true, receiptAt: t.receiptAt || today(), receiptUrl: url, receiptPdf: pdf });
      msg = 'הקבלה צורפה להעברה';
    } catch (_) { msg = 'הקבלה לא עלתה. בדוק את הקליטה ונסה שוב'; } finally { delete sending[id]; redraw(); if (msg) h.toast(msg); }
  }
  let shots = [], seq = 0, busy = false; const pics = {}, ask = {}, armed = {}; let open = '';
  function add(files) {
    files.filter(f => !f.type || f.type.startsWith('image/')).forEach(f => shots.push({ id: ++seq, url: URL.createObjectURL(f), state: 'wait', note: 'מחכה בתור' }));
    redraw(); return run();
  }
  async function run() {
    if (busy) return; busy = true;
    for (let s; (s = shots.find(x => x.state === 'wait'));) {
      s.state = 'read'; s.note = 'פותח את הצילום...'; redraw();
      try {
        const r = await ViReady.plain(s.url, t => { s.note = t; const el = document.querySelector(`[data-tr-note="${s.id}"]`); if (el) el.textContent = t; });
        const found = parse(r.lines, r.nums), dup = []; let n = 0;
        for (const t of found) {
          const same = key(t) && rows(TB).find(x => key(x) === key(t)); if (same) { dup.push(same); continue; }
          const id = newId(); await h.save(TB, { id, ...t, amount: t.amount || '', date: t.date || today(), state: 'new', parts: [], addedAt: new Date().toISOString() }); pics[id] = s.url; n++;
        }
        if (n && !dup.length) shots = shots.filter(x => x !== s);
        else if (dup.length) { s.state = 'dup'; s.dup = dup.map(x => x.id); } else s.state = 'none';
      } catch (e) { s.state = 'fail'; s.bad = e && e.message === 'img'; s.why = e && e.message === 'img' ? 'לא הצלחתי לפתוח את התמונה הזאת.' : 'לא הצלחתי לקרוא או לשמור. אולי אין קליטה.'; }
      redraw();
    }
    busy = false;
  }

  const css = document.createElement('style');
  css.textContent = `.tr{padding:16px 16px 150px;display:grid;gap:14px;max-width:900px;margin-inline:auto}.tr .btn{justify-content:center}.tr h2{margin:10px 0 0;font-size:19px}.tr__up{display:grid;gap:10px}.tr__up .btn--primary{min-height:60px;font-size:18px}
  .tr__card{margin:0!important;display:grid;gap:12px}.tr__top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px}.tr__top img{width:64px;height:78px;object-fit:cover;border-radius:10px;border:1px solid var(--line);cursor:zoom-in}
  .tr label{display:grid;gap:4px;font-size:15px;color:var(--muted);min-width:0}.tr input,.tr select{width:100%;min-width:0;min-height:48px;font:inherit;font-size:17px;padding:0 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text)}
  .tr__two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tr .tr__amt{font-size:24px;font-weight:800}.tr .tr__amt.bad{border-color:#D11A2A}.tr p{margin:0;font-size:16px}.tr__warn{color:#D11A2A;font-weight:700}
  .tr__pick{display:grid;gap:8px}.tr__pick>b{font-size:17px}.tr__o{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:58px;padding:8px 14px;border:0;border-radius:14px;background:#1A1A1F;color:#fff;font:inherit;text-align:start;cursor:pointer}.tr__o span{display:grid;min-width:0}.tr__o b{font-size:17px;overflow-wrap:anywhere}.tr__o small{font-size:14px;opacity:.85}.tr__o.alt{background:var(--surface);color:var(--text);border:1.5px solid var(--line)}.tr__o .i{flex:none;width:22px;height:22px}
  .tr__rc{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tr__row .tr__rc{padding:0 0 12px}.tr__rb{display:flex;align-items:center;justify-content:center;gap:7px;min-width:0;min-height:48px;padding:4px 8px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-size:16px;font-weight:600;line-height:1.2;text-align:center;text-decoration:none;cursor:pointer}.tr__rb.on{background:#15803D;border-color:#15803D;color:#fff}.tr .tr__rb small{display:block;font-size:14px;font-weight:400;color:inherit}.tr__rb i{flex:none;width:20px;height:20px;border:2px solid currentColor;border-radius:6px;opacity:.6}.tr__rb .i{flex:none;width:20px;height:20px}.tr__rb img{flex:none;width:30px;height:38px;object-fit:cover;border-radius:5px;border:1px solid var(--line)}
  .tr__no{min-height:48px;padding:8px 14px;border:1.5px solid #D11A2A;border-radius:12px;background:var(--surface);color:#D11A2A;font:inherit;font-size:17px;font-weight:700;cursor:pointer}
  .tr__acts{display:flex;flex-wrap:wrap;gap:8px}.tr__acts .btn{flex:1 1 auto}.tr__row{border-top:1px solid var(--line)}.tr__row:first-of-type{border-top:0}.tr__row>button{display:flex;gap:10px;align-items:center;width:100%;padding:12px 0;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer}.tr__row>button>span{flex:1;min-width:0;display:grid}.tr__row b{font-size:17px;overflow-wrap:anywhere}.tr__row small{font-size:14px;color:var(--muted);overflow-wrap:anywhere}.tr__row .sum{flex:none;font-weight:800;font-size:17px;color:#15803D}.tr__row .tr__acts{padding:0 0 12px}`;
  document.head.append(css);

  const optTxt = o => [custName(o), o.fabric, leftOf(o) ? `נשאר ${m$(leftOf(o))}` : +o.price ? 'שולם' : 'בלי מחיר'].filter(Boolean).join(' · ');
  function pickHtml(t) {
    const amt = +t.amount || 0;
    if (ask[t.id] && order(ask[t.id])) {
      const o = order(ask[t.id]);
      return `<div class="tr__pick"><b class="tr__warn">רגע, לבדוק</b><p>בהזמנה של ${esc(custName(o))} כבר רשום ששולם ${esc(m$(o.paid))}${+o.price ? ` מתוך ${esc(m$(o.price))}` : ''}. ההעברה הזאת כבר בפנים?</p>
        <button type="button" class="tr__o" data-tr-link="${esc(t.id)}"><span><b>כן, כבר רשום</b><small>רק לקשר ללקוח, בלי להוסיף כסף</small></span></button>
        <button type="button" class="tr__o alt" data-tr-more="${esc(t.id)}"><span><b>לא, להוסיף עוד ${esc(m$(amt))}</b><small>סך הכול ישולם ${esc(m$((+o.paid || 0) + amt))}</small></span></button>
        <button type="button" class="btn btn--ghost btn--sm" data-tr-back="${esc(t.id)}">חזרה</button></div>`;
    }
    const list = suggest(t, { orders: rows('orders'), customers: rows('customers'), transfers: rows(TB) }), ids = list.map(x => x.o.id);
    const others = rows('orders').filter(o => !ids.includes(o.id) && o.status !== 'לא רלוונטי').sort((a, b) => custName(a).localeCompare(custName(b), 'he')), opt = o => `<option value="${esc(o.id)}">${esc(optTxt(o))}</option>`;
    const owe = others.filter(o => leftOf(o) > 0), rest = others.filter(o => !leftOf(o));
    const sub = x => { const l = leftOf(x.o); return `${x.name ? '' : 'לפי הסכום בלבד · '}${!+x.o.price ? 'עוד אין מחיר בהזמנה' : !l ? 'ההזמנה כבר שולמה' : amt >= l ? `נשאר ${m$(l)}, ויהיה שולם הכול` : `נשאר ${m$(l)}, ויישארו ${m$(l - amt)}`}`; };
    return `<div class="tr__pick"><b>${list.length ? 'של מי ההעברה? לחיצה רושמת בהזמנה:' : 'של מי ההעברה?'}</b>
      ${list.map((x, i) => `<button type="button" class="tr__o ${i || !x.name ? 'alt' : ''}" data-tr-book="${esc(t.id)}" data-o="${esc(x.o.id)}"><span><b>${esc([custName(x.o), x.o.fabric].filter(Boolean).join(' · '))}</b><small>${esc(sub(x))}</small></span>${h.icon('check')}</button>`).join('')}
      <select data-tr-sel="${esc(t.id)}" aria-label="בחירת לקוח"><option value="">${list.length ? 'לקוח אחר' : 'בחירת לקוח'}</option>${owe.length ? `<optgroup label="עוד חייבים">${owe.map(opt).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="כל השאר">${rest.map(opt).join('')}</optgroup>` : ''}</select></div>`;
  }
  const killBtn = t => `<button type="button" class="btn btn--ghost btn--sm" data-tr-del="${esc(t.id)}">${h.icon('trash')}${armed[t.id] ? 'בטוח? לחיצה נוספת מוחקת' : 'מחיקה'}</button>`;
  function rcHtml(t, edit) {
    const id = esc(t.id), on = !!t.receipt, up = sending[t.id];
    const file = up ? '<span class="tr__rb" role="status">מעלה את הקבלה...</span>'
      : !t.receiptUrl ? `<button type="button" class="tr__rb" data-tr-rc-add="${id}">${h.icon('camera')}צירוף הקבלה</button>`
        : t.receiptPdf ? `<a class="tr__rb" href="${esc(t.receiptUrl)}" target="_blank" rel="noopener">${h.icon('download')}פתיחת הקבלה</a>`
          : `<button type="button" class="tr__rb" data-tr-rc-show="${id}"><img src="${esc(t.receiptUrl)}" alt="">פתיחת הקבלה</button>`;
    return `<div class="tr__rc"><button type="button" class="tr__rb ${on ? 'on' : ''}" data-tr-rc="${id}" aria-pressed="${on}">${on ? h.icon('check') : '<i></i>'}${on ? `<span>יצאה קבלה${t.receiptAt ? `<small>${esc(dayTxt(t.receiptAt))}</small>` : ''}</span>` : 'הוצאתי קבלה'}</button>${file}
      ${edit && t.receiptUrl && !up ? `<button type="button" class="btn btn--ghost btn--sm" data-tr-rc-add="${id}">החלפת הקבלה</button><button type="button" class="btn btn--ghost btn--sm" data-tr-rc-rm="${id}">${armed['r' + t.id] ? 'בטוח? לחיצה נוספת מסירה' : 'הסרת הקבלה'}</button>` : ''}</div>`;
  }
  function waitHtml(t) {
    const f = (k, l, type, extra) => `<label><span>${l}</span><input data-tr-f="${k}" data-id="${esc(t.id)}" type="${type}" value="${esc(t[k] || '')}" ${extra || ''}></label>`;
    return `<section class="card set tr__card" data-tr-card="${esc(t.id)}"><div class="tr__two">${f('amount', 'סכום ב-₪', 'text', `inputmode="decimal" dir="ltr" class="tr__amt ${+t.amount ? '' : 'bad'}" autocomplete="off"`)}${f('date', 'תאריך', 'date')}</div>
      <div class="tr__top" style="align-items:end;${pics[t.id] ? '' : 'grid-template-columns:1fr'}">${f('payer', 'מי העביר', 'text', 'autocomplete="off"')}${pics[t.id] ? `<img src="${esc(pics[t.id])}" alt="הצילום של ההעברה" data-tr-pic>` : ''}</div>
      ${+t.amount ? '' : '<p class="tr__warn">לא הצלחתי לקרוא את הסכום. צריך לכתוב אותו.</p>'}
      ${t.memo || t.ref ? `<p class="muted">${esc([t.memo, t.ref && 'אסמכתא ' + t.ref].filter(Boolean).join(' · '))}</p>` : ''}
      <div data-tr-pickbox="${esc(t.id)}">${pickHtml(t)}</div>
      ${rcHtml(t, true)}
      <div class="tr__acts"><button type="button" class="btn btn--ghost btn--sm" data-tr-other="${esc(t.id)}">לא קשור להזמנה</button>${killBtn(t)}</div></section>`;
  }
  function shotHtml(s) {
    const dup = (s.dup || []).map(by).filter(Boolean);
    const body = s.state === 'dup' ? `<b>${dup.length > 1 ? 'העברות שכבר קיימות' : 'ההעברה הזאת כבר קיימת'}</b><p>${dup.map(t => esc(`${t.payer || 'בלי שם'} ${m$(t.amount)}`)).join('<br>')}<br>לא הוספתי אותה שוב.</p>`
      : s.state === 'none' ? '<b class="tr__warn">לא מצאתי כאן העברה</b><p>אפשר לשלוח צילום ברור יותר, או להוסיף ביד.</p>'
        : s.state === 'fail' ? `<b class="tr__warn">לא נקרא</b><p>${esc(s.why)}</p>` : `<b>קורא את ההעברה</b><p class="muted" data-tr-note="${s.id}" role="status">${esc(s.note)}</p>`;
    const end = ['dup', 'none', 'fail'].includes(s.state);
    return `<section class="card set tr__card"><div class="tr__top"><div>${body}</div>${s.bad ? '' : `<img src="${esc(s.url)}" alt="הצילום שהועלה" data-tr-pic>`}</div>${end ? `<div class="tr__acts">${s.state === 'fail' ? `<button type="button" class="btn btn--primary btn--sm" data-tr-retry="${s.id}">לנסות שוב</button>` : ''}<button type="button" class="btn btn--ghost btn--sm" data-tr-rm="${s.id}">הבנתי</button></div>` : ''}</section>`;
  }
  const dayTxt = v => { const d = new Date(v + 'T12:00'); return isNaN(d) ? '' : d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }); };
  const monTxt = k => { const d = new Date(k + '-01T12:00'); return isNaN(d) ? 'בלי תאריך' : d.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }); };
  function doneHtml(t) {
    const os = (t.parts || []).map(p => order(p.o)), names = [...new Set(os.map(o => (o ? custName(o) : 'הזמנה שנמחקה')))].join(', ');
    const sub = [t.state === 'other' ? 'לא קשור להזמנה' : t.payer && t.payer !== names ? 'העביר: ' + t.payer : '', dayTxt(t.date), t.ref && 'אסמכתא ' + t.ref].filter(Boolean).join(' · ');
    return `<div class="tr__row" data-tr-find="${esc([names, t.payer, t.amount, t.ref, t.memo].join(' '))}"><button type="button" data-tr-open="${esc(t.id)}" aria-expanded="${open === t.id}"><span><b>${esc(t.state === 'other' ? t.payer || 'בלי שם' : names)}</b><small>${esc(sub)}</small></span><span class="sum ltr">${esc(m$(t.amount))}</span></button>
      ${rcHtml(t, open === t.id)}
      ${open === t.id ? `<div class="tr__acts">${os[0] ? `<a class="btn btn--ghost btn--sm" href="#/t/orders/${esc(os[0].id)}">להזמנה</a>` : ''}<button type="button" class="btn btn--ghost btn--sm" data-tr-undo="${esc(t.id)}">שינוי לקוח או סכום</button>${killBtn(t)}</div>` : ''}</div>`;
  }
  function screen() {
    const all = rows(TB).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.addedAt).localeCompare(String(a.addedAt)));
    const wait = all.filter(t => t.state === 'new'), done0 = all.filter(t => t.state !== 'new'), noRc = done0.filter(t => !t.receipt), mon = {};
    if (!noRc.length) onlyNo = false;
    const done = onlyNo ? noRc : done0;
    done.forEach(t => { const k = String(t.date || '').slice(0, 7); (mon[k] || (mon[k] = [])).push(t); });
    return `${h.top('העברות', 'שולחים צילום של ההעברה, והיא נרשמת אצל הלקוח')}
      <div class="tr"><div class="tr__up"><button type="button" class="btn btn--primary" data-tr-add>${h.icon('plus')}העלאת צילומים של העברות</button><button type="button" class="btn btn--ghost" data-tr-new>${h.icon('edit')}הוספה ביד</button></div>
      ${all.length || shots.length ? '' : '<p class="muted">מצלמים מסך של ההעברה ומעלים. אפשר כמה תמונות יחד, וגם כמה העברות בתמונה אחת. התמונה ומספר החשבון של הלקוח לא נשמרים.</p>'}
      ${shots.map(shotHtml).join('')}
      ${wait.length ? `<h2>מחכות לאישור שלך (${wait.length})</h2>${wait.map(waitHtml).join('')}` : ''}
      ${noRc.length ? `<button type="button" class="tr__no" data-tr-only aria-pressed="${onlyNo}">${onlyNo ? 'להציג את כל ההעברות' : noRc.length === 1 ? 'העברה אחת עוד בלי קבלה' : `${noRc.length} העברות עוד בלי קבלה`}</button>` : ''}
      ${done.length > 5 ? '<input type="search" data-tr-q placeholder="חיפוש לפי שם או סכום" aria-label="חיפוש העברה">' : ''}
      ${Object.keys(mon).sort().reverse().map(k => `<h2>${esc(monTxt(k))} · <span class="ltr">${esc(m$(mon[k].reduce((n, t) => n + (+t.amount || 0), 0)))}</span></h2><section class="card set" style="margin:0">${mon[k].map(doneHtml).join('')}</section>`).join('')}</div>`;
  }

  // ---------- לחיצות ----------
  const app = document.getElementById('app');
  const read = id => { const o = {}; app.querySelectorAll(`[data-tr-f][data-id="${CSS.escape(id)}"]`).forEach(i => { o[i.dataset.trF] = i.dataset.trF === 'amount' ? toNum(i.value) || '' : i.value.trim(); }); return o; };
  const differs = (t, v) => Object.keys(v).some(k => String(t[k] || '') !== String(v[k] || ''));
  async function keep(id) { const t = by(id), v = read(id); if (t && differs(t, v)) await h.save(TB, { ...t, ...v }); return by(id); }
  async function choose(id, oid) {
    const t = await keep(id), o = order(oid); if (!t || !o) return;
    if (!(+t.amount > 0)) { paint(); return h.toast('קודם כותבים את הסכום'); }
    if (+o.paid > 0 && (+o.paid === +t.amount || (+o.price > 0 && split(+t.amount, o, rows('orders')).extra > 0))) { ask[id] = oid; return paint(); }
    await finish(id, oid, false);
  }
  async function finish(id, oid, link) {
    await book(id, oid, link); delete ask[id]; const n = custName(order(oid)); paint();
    h.toast(link ? `קושר ל${n}` : `${m$(by(id).amount)} נרשמו אצל ${n}`, async () => { try { await unbook(id); } catch (_) { h.toast('לא נשמר. נסה שוב'); } paint(); });
  }
  let working = false;
  function big(src, alt) { const lb = document.createElement('div'); lb.className = 'vi-lb'; lb.innerHTML = `<button type="button" aria-label="סגירה">×</button><img alt="${alt}" src="${esc(src)}">`; lb.addEventListener('click', () => lb.remove()); document.body.append(lb); }
  app.addEventListener('click', async e => {
    if (!onScreen()) return;
    if (e.target.matches('[data-tr-pic]')) {
      return big(e.target.src, 'הצילום של ההעברה');
    }
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('trAdd' in d) return input.click();
    if (d.trRm) { shots = shots.filter(x => x.id !== +d.trRm); return paint(); }
    if (d.trRetry) { const s = shots.find(x => x.id === +d.trRetry); s.state = 'wait'; s.note = 'מחכה בתור'; paint(); return run(); }
    if (d.trOpen) { open = open === d.trOpen ? '' : d.trOpen; return paint(); }
    if (d.trRcShow) return big(by(d.trRcShow).receiptUrl, 'הקבלה');
    if (d.trRcAdd) { rcFor = d.trRcAdd; return rcIn.click(); }
    if ('trOnly' in d) { onlyNo = !onlyNo; return paint(); }
    if (d.trRcRm && !armed['r' + d.trRcRm]) { const k = 'r' + d.trRcRm; await keep(d.trRcRm).catch(() => {}); armed[k] = 1; setTimeout(() => { if (armed[k]) { delete armed[k]; redraw(); } }, 5000); return paint(); }
    if (d.trBack) { delete ask[d.trBack]; return paint(); }
    if (d.trDel && !armed[d.trDel]) { await keep(d.trDel).catch(() => {}); armed[d.trDel] = 1; setTimeout(() => { if (armed[d.trDel]) { delete armed[d.trDel]; redraw(); } }, 5000); return paint(); }
    if (working || !Object.keys(d).some(k => /^tr/.test(k))) return; working = true;
    try {
      if ('trNew' in d) { const id = newId(); await h.save(TB, { id, amount: '', payer: '', memo: '', ref: '', date: today(), state: 'new', parts: [], addedAt: new Date().toISOString(), hand: true }); paint(); const i = app.querySelector(`[data-tr-f="amount"][data-id="${id}"]`); if (i) i.focus(); }
      if (d.trRc) {
        const id = d.trRc, t = await keep(id);
        if (t.receipt && t.receiptUrl) h.toast('מצורפת כאן קבלה. כדי לבטל, קודם מסירים אותה');
        else { const was = { receipt: !!t.receipt, receiptAt: t.receiptAt || '' }; await h.save(TB, { ...t, receipt: !t.receipt, receiptAt: t.receipt ? '' : today() }); paint(); h.toast(t.receipt ? 'הסימון של הקבלה בוטל' : 'סומן שיצאה קבלה', async () => { try { await h.save(TB, { ...by(id), ...was }); } catch (_) { h.toast('לא נשמר. נסה שוב'); } paint(); }); }
      }
      if (d.trRcRm) {
        const id = d.trRcRm, t = await keep(id), was = { receiptUrl: t.receiptUrl, receiptPdf: !!t.receiptPdf }; delete armed['r' + id]; await h.save(TB, { ...t, receiptUrl: '', receiptPdf: false }); paint();
        h.toast('הקבלה הוסרה', async () => { try { await h.save(TB, { ...by(id), ...was }); } catch (_) { h.toast('לא נשמר. נסה שוב'); } paint(); });
      }
      if (d.trBook) await choose(d.trBook, d.o);
      if (d.trLink) await finish(d.trLink, ask[d.trLink], true);
      if (d.trMore) await finish(d.trMore, ask[d.trMore], false);
      if (d.trOther) { const t = await keep(d.trOther); if (!(+t.amount > 0)) h.toast('קודם כותבים את הסכום'); else { await h.save(TB, { ...t, state: 'other', parts: [] }); paint(); h.toast('נשמר בלי הזמנה', async () => { await h.save(TB, { ...by(d.trOther), state: 'new' }); paint(); }); } }
      if (d.trUndo) { await unbook(d.trUndo); open = ''; paint(); window.scrollTo(0, 0); h.toast('הכסף ירד מההזמנה. אפשר לתקן ולבחור שוב'); }
      if (d.trDel) {
        const id = d.trDel, t = { ...by(id) }; delete armed[id]; if (t.state === 'booked') await unbook(id); await h.remove(TB, id); open = ''; paint();
        h.toast('ההעברה נמחקה', async () => { try { await h.save(TB, { ...t, state: t.state === 'booked' ? 'new' : t.state, parts: [] }); } catch (_) { h.toast('לא נשמר. נסה שוב'); } paint(); });
      }
    } catch (_) { h.toast('השמירה נכשלה. בדוק את הקליטה ונסה שוב'); } finally { working = false; }
  });
  app.addEventListener('change', async e => {
    if (!onScreen()) return; const s = e.target;
    if (s.matches('[data-tr-sel]') && s.value) { const v = s.value; s.blur(); try { await choose(s.dataset.trSel, v); } catch (_) { h.toast('השמירה נכשלה. בדוק את הקליטה ונסה שוב'); paint(); } return; }
    if (s.matches('[data-tr-f]')) {
      const id = s.dataset.id;
      try { await keep(id); } catch (_) { return h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); }
      setTimeout(() => { const box = app.querySelector(`[data-tr-pickbox="${CSS.escape(id)}"]`), t = by(id); if (box && t && t.state === 'new' && !box.contains(document.activeElement)) box.innerHTML = pickHtml(t); s.classList.toggle('bad', s.dataset.trF === 'amount' && !toNum(s.value)); }, 350);
    }
  });
  app.addEventListener('input', e => { if (!e.target.matches('[data-tr-q]')) return; const q = e.target.value.trim().replace(/,/g, ''); app.querySelectorAll('[data-tr-find]').forEach(r => { r.hidden = !r.dataset.trFind.includes(q); }); });

  root.ViTransfers = { ...api, add, attach, book, unbook };
  LazyApp.view('transfers', screen);
})(typeof window !== 'undefined' ? window : globalThis);
