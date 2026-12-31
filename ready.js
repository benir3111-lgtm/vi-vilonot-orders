// "מוכן": מצלמים את הדף של ההזמנה, והמערכת קוראת ממנו את מספר הדף ואת השם ומסמנת לבד שההזמנה מוכנה.
// הקריאה נעשית בתוך הטלפון. התמונה לא נשלחת ולא נשמרת בשום מקום.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const esc = h.esc, rows = t => h.rows[t] || [];
  const READY = 'מוכן להתקנה', BEFORE = ['לקוח חדש', 'ביקור מדידה', 'הצעת מחיר', 'בתפירה'];
  const LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/', SRI = 'sha256-qOKZGNCYsrBuEBK9rv+0rsBEXF1WVHCQI+C9H0QqgOg=';

  // ---------- מי בתמונה ----------
  const bare = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\([^)]*\)?/g, ' ');
  // המילים שמודפסות בכל דף, כדי שלא יתבלבלו עם שם של לקוח
  const FORM = new Set('הזמנת עבודה מלקוח וי וילונות אבקש להזמין את הפריטים הבאים שם הלקוח לקוח תאריך אמריקאי שטוח בננה כיווץ פרוס שטייף חצי גובה רוחב כן לא פי סיכה מכפלת כמות הבד סוג סלון חדר מטבח שינה ילדים הורים מטר קפל קרפ פשתן רומאי זברה גלילה דחוף מאוד משפחת משפ חתן בית של מתפרת ממע הזמנה האם לחלק לכמה חלקים אורך רך קשיח רומי הערות חתימה'.split(' '));
  const wordsOf = s => bare(s).replace(/["״'׳`]/g, '').split(/[^א-ת0-9]+/).filter(Boolean);
  const nameWords = n => wordsOf(n).filter(w => w.length > 1 && !FORM.has(w) && !/\d/.test(w));
  const openOrder = o => o && BEFORE.includes(o.status);
  const custName = o => { const c = rows('customers').find(x => x.id === o.customer); return bare(c ? c.name : 'לקוח').trim(); };

  // מחזיר { sure, order, page } כשאין ספק, או { list } עם ההצעות מהמתאימה ביותר
  function match(text, db) {
    db = db || { orders: rows('orders'), pads: rows('fadi_pad'), customers: rows('customers') };
    const words = wordsOf(text), have = new Set(words.filter(w => !FORM.has(w)));
    const nameOf = o => (db.customers.find(c => c.id === o.customer) || {}).name;
    const full = n => { const p = nameWords(n); return p.length > 0 && p.every(w => have.has(w)); };
    const orderOf = p => db.orders.find(o => o.id === p.orderId);
    // מספר הדף: ארבע ספרות שעומדות לבד
    const nums = new Set((String(text).match(/(?<!\d)\d{4}(?!\d)/g) || []));
    const byNum = db.pads.filter(p => nums.has(String(p.num)) && orderOf(p));
    const byName = db.orders.filter(o => o.status !== 'לא רלוונטי' && (full(nameOf(o)) || db.pads.some(p => p.orderId === o.id && full(p.customer))));
    const both = byNum.filter(p => byName.some(o => o.id === p.orderId));
    if (both.length === 1) return { sure: true, order: orderOf(both[0]), page: both[0] };
    const list = [], add = (o, page) => { if (o && !list.some(x => x.order.id === o.id && (!page || !x.page || x.page.id === page.id))) list.push({ order: o, page }); };
    const openNames = byName.filter(openOrder), mine = o => db.pads.filter(p => p.orderId === o.id && !p.readyAt);
    if (!byNum.length && openNames.length === 1 && new Set(byName.map(o => o.customer)).size === 1) {
      const o = openNames[0], pg = mine(o);
      // שם ברור בלי מספר: רק כשאין ללקוח כמה דפים, אחרת לא יודעים איזה מהם מוכן
      if (nameWords(nameOf(o)).join('').length >= 4 && pg.length < 2) return { sure: true, order: o, page: pg[0] };
    }
    byNum.forEach(p => add(orderOf(p), p));
    const each = o => { const pg = mine(o); if (pg.length) pg.forEach(p => add(o, p)); else add(o, null); };
    openNames.forEach(each);
    const P = window.ViVoiceParse, w = [...have].filter(x => x.length > 2 && !/\d/.test(x));
    if (P && w.length) {
      const near = P.findNames(db.orders.filter(openOrder).map(o => ({ o, name: nameWords(nameOf(o)).join(' ') })), w).filter(f => f.score >= 0.7);
      near.slice(0, 4).forEach(f => each(f.row.o));
    }
    return { list: list.slice(0, 4) };
  }

  // ---------- הסימון ----------
  const sentPages = o => rows('fadi_pad').filter(p => p.orderId === o.id && p.sentAt);
  // מסמן את הדף, ואת ההזמנה כשכל הדפים שלה מוכנים. מחזיר מה קרה ואיך מבטלים
  async function mark(orderId, pageId, all) {
    const o = rows('orders').find(x => x.id === orderId); if (!o) throw new Error('ההזמנה לא נמצאה');
    const at = new Date().toISOString(), undo = [];
    const pages = sentPages(o), own = rows('fadi_pad').find(p => p.id === pageId);
    const todo = (all || !own ? pages : [own]).filter(p => !p.readyAt);
    for (const p of todo) { await h.save('fadi_pad', { ...p, readyAt: at }); undo.push(() => { const c = rows('fadi_pad').find(x => x.id === p.id); return c && h.save('fadi_pad', { ...c, readyAt: '' }); }); }
    const left = sentPages(o).filter(p => !p.readyAt);
    const res = { orderId, name: custName(o), num: own ? own.num : '', left: left.map(p => p.num), state: 'done' };
    if (!BEFORE.includes(o.status)) res.state = 'already', res.status = o.status;
    else if (left.length) res.state = 'part';
    else {
      const was = o.status;
      await h.save('orders', { ...o, status: READY, readyAt: at });
      undo.push(() => { const c = rows('orders').find(x => x.id === orderId); return c && c.status === READY && h.save('orders', { ...c, status: was, readyAt: '' }); });
    }
    res.undo = undo.length ? async () => { for (const f of undo.slice().reverse()) await f(); } : null;
    return res;
  }

  // ---------- קריאת התמונה ----------
  let worker = null, idle = 0, onStep = () => {};
  const loadLib = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = LIB + 'tesseract.min.js'; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => { s.remove(); no(new Error('net')); }; document.head.append(s);
  });
  async function getWorker() {
    clearTimeout(idle);
    if (worker) return worker;
    await loadLib();
    worker = await Tesseract.createWorker('heb', 1, { workerPath: LIB + 'worker.min.js', logger: m => onStep(m), errorHandler: () => {} });
    await worker.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '200' });
    return worker;
  }
  const restLater = () => { clearTimeout(idle); idle = setTimeout(() => { if (worker) worker.terminate(); worker = null; }, 90000); };

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img')); i.src = src; });
  function draw(img, max, turn, crop) {
    const c = crop || [0, 0, 1, 1], sw = img.naturalWidth * c[2], sh = img.naturalHeight * c[3], k = Math.min(crop ? 3 : 2, max / Math.max(sw, sh));
    const w = Math.round(sw * k), ht = Math.round(sh * k), cv = document.createElement('canvas');
    const side = Math.abs(Math.round(turn / 90)) % 2; cv.width = side ? ht : w; cv.height = side ? w : ht;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    x.translate(cv.width / 2, cv.height / 2); x.rotate(turn * Math.PI / 180);
    x.drawImage(img, img.naturalWidth * c[0], img.naturalHeight * c[1], sw, sh, -w / 2, -ht / 2, w, ht);
    return cv;
  }
  // מוריד צל ותאורה לא אחידה: כל נקודה מושווית לבהירות הנייר שסביבה
  function clean(cv) {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, im = x.getImageData(0, 0, W, H), d = im.data, B = 24, bw = Math.ceil(W / B), bh = Math.ceil(H / B);
    const g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 151 + d[i * 4 + 2] * 28) >> 8;
    const bg = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      const v = []; for (let y = by * B; y < Math.min(H, by * B + B); y += 3) for (let q = bx * B; q < Math.min(W, bx * B + B); q += 3) v.push(g[y * W + q]);
      v.sort((a, b) => a - b); bg[by * bw + bx] = v[Math.floor(v.length * 0.85)] || 255;
    }
    const at = (a, b) => bg[Math.max(0, Math.min(bh - 1, b)) * bw + Math.max(0, Math.min(bw - 1, a))];
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
      const fx = q / B - 0.5, fy = y / B - 0.5, a = Math.floor(fx), b = Math.floor(fy), u = fx - a, t = fy - b;
      const p = (at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - t) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * t;
      const r = Math.max(0, Math.min(255, (g[y * W + q] / Math.max(40, p) - 0.35) * 392)), i = (y * W + q) * 4;
      d[i] = d[i + 1] = d[i + 2] = r;
    }
    x.putImageData(im, 0, 0); return cv;
  }
  // כמה הדף עקום: הזווית שבה שורות הטקסט הכי מסודרות
  function skew(img) {
    const cv = clean(draw(img, 700, 0)), W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, pts = [];
    for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) if (d[(y * W + x) * 4] < 110) pts.push(x - W / 2, y - H / 2);
    if (pts.length < 400) return 0;
    const R = Math.ceil(Math.hypot(W, H)), score = a => { const n = new Uint32Array(R + 2), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); for (let i = 0; i < pts.length; i += 2) n[Math.round(pts[i + 1] * c - pts[i] * s + R / 2)]++; let v = 0; for (let i = 1; i < n.length; i++) v += (n[i] - n[i - 1]) ** 2; return v; };
    let best = 0, top = score(0) * 1.05; for (let a = -14; a <= 14; a++) { const v = score(a); if (v > top) { top = v; best = a; } }
    return -best;
  }
  const legible = t => wordsOf(t).filter(w => FORM.has(w) && w.length > 2).length;
  // קוראים את כל הדף. אם לא זוהה בוודאות, מתקרבים לחלק העליון, ואז מנסים תמונה שצולמה על הצד
  async function read(src, step) {
    const img = await loadImg(src); onStep = m => { if (m.status === 'recognizing text') step(`קורא את הדף... ${Math.round(m.progress * 100)}%`); else if (/load|init/.test(m.status) && !worker) step('מתכונן לקריאה. בפעם הראשונה זה לוקח קצת יותר'); };
    const w = await getWorker(); let all = '', turn = 0, best = null; const tilt = skew(img);
    const go = async (max, t, crop) => { const r = await w.recognize(clean(draw(img, max, t + tilt, crop))); return r.data.text || ''; };
    try {
      let text = await go(2000, 0); all = text; best = match(text);
      if (!best.sure && legible(text) < 3) for (const t of [90, 270, 180]) {
        const x = await go(1500, t);
        if (legible(x) > legible(text)) { text = x; turn = t; }
        if (match(x).sure || legible(x) >= 5) break;
      }
      if (turn) { all = await go(2000, turn); best = match(all); if (!best.sure) { all = text + '\n' + all; best = match(all); } }
      if (!best.sure && !turn) { all += '\n' + await go(2200, 0, [0, 0, 1, 0.45]); best = match(all); }
      return { ...best, text: all };
    } finally { restLater(); }
  }

  // קריאת צילום מסך בשביל "העברות": השורות מהקריאה בעברית, והמספרים מקריאה באנגלית, שם הם מדויקים יותר
  let engW = null, engIdle = 0;
  // צילום ממסך כהה: הופכים לשחור על לבן
  function light(cv) {
    const x = cv.getContext('2d'), im = x.getImageData(0, 0, cv.width, cv.height), d = im.data; let n = 0, k = 0;
    for (let i = 0; i < d.length; i += 404) { n += d[i] + d[i + 1] + d[i + 2]; k += 3; }
    if (n / k < 110) { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } x.putImageData(im, 0, 0); }
    return cv;
  }
  async function plain(src, step) {
    const img = await loadImg(src); onStep = m => { if (m.status === 'recognizing text') step(`קורא את הצילום... ${Math.round(m.progress * 100)}%`); else if (/load|init/.test(m.status) && !worker) step('מתכונן לקריאה. בפעם הראשונה זה לוקח קצת יותר'); };
    const w = await getWorker(), box = (x, c) => ({ text: x.text, x0: x.bbox.x0 / c.width, x1: x.bbox.x1 / c.width, y0: x.bbox.y0 / c.height, y1: x.bbox.y1 / c.height });
    try {
      const c = clean(light(draw(img, 2000, 0))), lines = (await w.recognize(c)).data.lines.map(l => box(l, c));
      step('קורא את הסכום...'); clearTimeout(engIdle);
      if (!engW) engW = await Tesseract.createWorker('eng', 1, { workerPath: LIB + 'worker.min.js', errorHandler: () => {} });
      const k = light(draw(img, 1200, 0)), nums = (await engW.recognize(k)).data.words.filter(x => /\d/.test(x.text)).map(x => box(x, k));
      return { lines, nums };
    } finally { restLater(); clearTimeout(engIdle); engIdle = setTimeout(() => { if (engW) engW.terminate(); engW = null; }, 90000); }
  }

  // ---------- התור של התמונות ----------
  // עומד מחוץ למסך, כי המסך מתרענן לבד גם בזמן שהמצלמה פתוחה
  const inputs = ['camera', 'gallery'].map(k => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.hidden = true; i.dataset.rdFile = k; if (k === 'camera') i.capture = 'environment'; else i.multiple = true; document.body.append(i); i.addEventListener('change', () => { const f = [...i.files]; i.value = ''; add(f); }); return i; });
  let shots = [], busy = false, seq = 0;
  const onScreen = () => /^#\/x\/ready/.test(location.hash);
  const redraw = () => { if (onScreen() && !(document.activeElement && document.activeElement.matches('[data-rd-pick]'))) h.render(); };
  function add(files) {
    files.filter(f => !f.type || f.type.startsWith('image/')).forEach(f => shots.unshift({ id: ++seq, url: URL.createObjectURL(f), state: 'wait', note: 'מחכה בתור' }));
    redraw(); run();
  }
  async function run() {
    if (busy) return; busy = true;
    for (let s; (s = shots.slice().reverse().find(x => x.state === 'wait'));) {
      s.state = 'read'; s.note = 'פותח את התמונה...'; redraw();
      try {
        const r = await read(s.url, t => { s.note = t; const el = document.querySelector(`[data-rd-note="${s.id}"]`); if (el) el.textContent = t; });
        if (!shots.includes(s)) continue;
        if (r.sure) await finish(s, r.order.id, r.page && r.page.id); else { s.state = 'ask'; s.list = r.list.map(x => ({ order: x.order.id, page: x.page && x.page.id })); }
      } catch (e) { s.state = 'fail'; s.why = e && e.message === 'img' ? 'לא הצלחתי לפתוח את התמונה הזו.' : 'לא הצלחתי לקרוא את התמונה. אולי אין קליטה.'; }
      redraw();
    }
    busy = false;
  }
  async function finish(s, order, page, all) {
    try { s.res = await mark(order, page, all); s.state = 'done'; s.page = page; } catch (e) { s.state = 'ask'; s.list = [{ order, page }]; h.toast('השמירה נכשלה. אפשר לנסות שוב'); }
  }

  // ---------- המסך ----------
  const css = document.createElement('style');
  css.textContent = `.rd{padding:16px 16px 140px;display:grid;gap:14px}.rd .btn{justify-content:center}.rd__up{display:grid;gap:10px}.rd__up .btn--primary{min-height:60px;font-size:18px}
  .rd__shot{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;align-items:start}.rd__shot>img{width:72px;height:92px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
  .rd__shot b{display:block;font-size:17px}.rd__shot p{margin:2px 0 0;font-size:16px}.rd__acts{grid-column:1/-1;display:grid;gap:8px}.rd__acts:empty{display:none}
  .rd__ok{color:var(--c-green)}.rd__warn{color:var(--c-orange)}.rd__acts select{width:100%;min-height:48px;font:inherit;font-size:16px;padding:0 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:inherit}
  .rd h2{margin:10px 0 0;font-size:19px}.rd__row{display:flex;gap:10px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}.rd__row:first-child{border-top:0}.rd__row a{flex:1;min-width:0;color:inherit;text-decoration:none}.rd__row b{display:block}.rd__row small{font-size:14px;color:var(--muted)}.rd__row .btn{flex:none}`;
  document.head.append(css);

  const label = (o, page) => { const p = page && rows('fadi_pad').find(x => x.id === page); return [custName(o), p ? `דף ${p.num}` : '', o.fabric].filter(Boolean).join(' · '); };
  const openOnes = () => rows('orders').filter(openOrder).sort((a, b) => custName(a).localeCompare(custName(b), 'he'));
  function shotHtml(s) {
    let body = '', acts = '';
    const r = s.res, byId = id => rows('orders').find(o => o.id === id);
    if (s.state === 'wait' || s.state === 'read') body = `<b>בודק את התמונה</b><p class="muted" data-rd-note="${s.id}" role="status">${esc(s.note)}</p>`;
    if (s.state === 'done') {
      const pg = r.num ? `דף ${esc(r.num)}` : '';
      body = r.state === 'done' ? `<b class="rd__ok">${esc(r.name)}: מוכן</b><p>${pg ? pg + '. ' : ''}ההזמנה עודכנה למוכן להתקנה.</p>`
        : r.state === 'part' ? `<b class="rd__warn">${esc(r.name)}: ${pg ? pg + ' מוכן' : 'חלק מוכן'}</b><p>מחכים עוד ל${r.left.length > 1 ? 'דפים' : 'דף'} ${esc(r.left.join(', '))}.</p>`
          : `<b>${esc(r.name)}</b><p>ההזמנה כבר במצב "${esc(r.status)}", אז השלב לא השתנה.</p>`;
      acts = `${r.state === 'part' ? `<button type="button" class="btn btn--primary btn--sm" data-rd-all="${s.id}">כל ההזמנה מוכנה</button>` : ''}${r.undo ? `<button type="button" class="btn btn--ghost btn--sm" data-rd-undo="${s.id}">זה לא נכון, לבטל</button>` : ''}`;
    }
    if (s.state === 'ask' || s.state === 'fail') {
      const list = (s.list || []).filter(x => byId(x.order)), skip = list.map(x => x.order);
      body = `<b class="rd__warn">${s.state === 'fail' ? 'לא נקרא' : list.length ? 'לא בטוח של מי זה' : 'לא זיהיתי את ההזמנה'}</b><p>${s.state === 'fail' ? esc(s.why) : list.length ? 'לחיצה אחת על השם הנכון:' : 'אפשר לבחור מהרשימה, או לצלם שוב מקרוב.'}</p>`;
      acts = `${list.map(x => `<button type="button" class="btn btn--primary btn--sm" data-rd-yes="${s.id}" data-o="${esc(x.order)}" data-p="${esc(x.page || '')}">${esc(label(byId(x.order), x.page))}</button>`).join('')}
        <select data-rd-pick="${s.id}" aria-label="בחירת הזמנה"><option value="">${list.length ? 'הזמנה אחרת' : 'בחירת הזמנה'}</option>${openOnes().filter(o => !skip.includes(o.id)).map(o => `<option value="${esc(o.id)}">${esc(label(o))}</option>`).join('')}</select>
        ${s.state === 'fail' ? `<button type="button" class="btn btn--ghost btn--sm" data-rd-retry="${s.id}">לנסות שוב</button>` : ''}<button type="button" class="btn btn--ghost btn--sm" data-rd-rm="${s.id}">להוריד את התמונה</button>`;
    }
    return `<section class="card set rd__shot" style="margin:0"><img src="${esc(s.url)}" alt="התמונה שהועלתה"><div>${body}</div><div class="rd__acts">${acts}</div></section>`;
  }
  const dayTxt = v => { const d = new Date(v); return v && !isNaN(d) ? d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) : ''; };
  function screen() {
    const sewing = openOnes().filter(o => o.status === 'בתפירה' || sentPages(o).length), done = rows('orders').filter(o => o.status === READY).sort((a, b) => String(b.readyAt || '').localeCompare(String(a.readyAt || '')));
    const pagesTxt = o => { const p = sentPages(o); return p.length ? (p.length > 1 ? 'דפים ' : 'דף ') + p.map(x => x.num + (x.readyAt ? ' (מוכן)' : '')).join(', ') : ''; };
    return `${h.top('מוכן', 'מצלמים את ההזמנה, והיא מתעדכנת לבד')}
      <div class="rd">
        <div class="rd__up"><button type="button" class="btn btn--primary" data-rd-open="0">${h.icon('camera')}צילום הזמנה מוכנה</button>
          <button type="button" class="btn btn--ghost" data-rd-open="1">${h.icon('plus')}תמונות מהגלריה</button></div>
        ${shots.length ? shots.map(shotHtml).join('') : '<p class="muted" style="margin:0">מצלמים את הדף ישר ומקרוב, כך שרואים את מספר הדף ואת שם הלקוח. אפשר לבחור מהגלריה כמה תמונות יחד.</p>'}
        <h2>עוד לא מוכן (${sewing.length})</h2>
        <section class="card set" style="margin:0">${sewing.map(o => `<div class="rd__row"><a href="#/t/orders/${esc(o.id)}"><b>${esc(custName(o))}</b><small>${esc([o.fabric, pagesTxt(o)].filter(Boolean).join(' · ') || o.status)}</small></a><button type="button" class="btn btn--ghost btn--sm" data-rd-man="${esc(o.id)}">מוכן</button></div>`).join('') || '<p class="muted" style="margin:0">אין כרגע הזמנות בתפירה.</p>'}</section>
        <h2>מוכן להתקנה (${done.length})</h2>
        <section class="card set" style="margin:0">${done.map(o => `<div class="rd__row"><a href="#/t/orders/${esc(o.id)}"><b>${esc(custName(o))}</b><small>${esc([o.fabric, o.readyAt ? 'מוכן מ-' + dayTxt(o.readyAt) : '', o.install ? 'התקנה ' + dayTxt(o.install) : 'עוד אין תאריך התקנה'].filter(Boolean).join(' · '))}</small></a></div>`).join('') || '<p class="muted" style="margin:0">הזמנות שיסומנו מוכנות יופיעו כאן.</p>'}</section>
      </div>`;
  }

  const app = document.getElementById('app');
  const drop = s => { shots = shots.filter(x => x !== s); URL.revokeObjectURL(s.url); };
  app.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !onScreen()) return;
    const d = b.dataset, shot = id => shots.find(x => x.id === +id);
    if (d.rdOpen) return inputs[+d.rdOpen].click();
    if (d.rdRm) { drop(shot(d.rdRm)); return h.render(); }
    if (d.rdRetry) { const s = shot(d.rdRetry); s.state = 'wait'; s.note = 'מחכה בתור'; h.render(); return run(); }
    if (!(d.rdYes || d.rdAll || d.rdUndo || d.rdMan)) return;
    b.disabled = true;
    try {
      if (d.rdYes) await finish(shot(d.rdYes), d.o, d.p);
      if (d.rdAll) { const s = shot(d.rdAll), first = s.res.undo; await finish(s, s.res.orderId, s.page, true); const more = s.res.undo; s.res.undo = async () => { if (more) await more(); if (first) await first(); }; }
      if (d.rdUndo) { const s = shot(d.rdUndo); await s.res.undo(); s.state = 'ask'; s.list = []; h.toast('בוטל. אפשר לבחור את ההזמנה הנכונה'); }
      if (d.rdMan) { const r = await mark(d.rdMan, '', true); h.toast(`${r.name}: מוכן`, r.undo && (async () => { await r.undo(); h.render(); })); }
    } catch (_) { h.toast('השמירה נכשלה. אפשר לנסות שוב'); }
    h.render();
  });
  app.addEventListener('change', async e => {
    const p = e.target.closest('[data-rd-pick]'); if (!p || !p.value) return;
    const s = shots.find(x => x.id === +p.dataset.rdPick), o = p.value; p.disabled = true;
    const pg = rows('fadi_pad').filter(x => x.orderId === o && x.sentAt && !x.readyAt);
    await finish(s, o, pg.length === 1 ? pg[0].id : ''); p.blur(); h.render();
  });

  window.ViReady = { match, mark, add, read, plain };
  LazyApp.view('ready', screen);
})();
