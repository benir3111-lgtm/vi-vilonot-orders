// שליטה בדיבור: כפתור מיקרופון בכל מסך. מדברים, רואים מה הובן, מתקנים אם צריך, ומאשרים.
// שום דבר לא נשמר בלי אישור. ההבנה של המשפט נמצאת ב-voice-parse.js.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers, P = window.ViVoiceParse;
  if (!h || !P || new URLSearchParams(location.search).has('preview')) return;
  const esc = h.esc;
  const rows = id => h.rows[id] || [];
  const num = v => parseFloat(String(v == null ? '' : v).replace(/[^\d.-]/g, '')) || 0;
  const m$ = n => h.money(n) || '₪0';
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const by = (t, id) => rows(t).find(x => x.id === id);
  const custName = o => ((o && by('customers', o.customer)) || {}).name || 'לקוח';
  const left = o => Math.max(0, num(o.price) - num(o.paid));
  const dayTxt = v => { const d = new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? v + 'T00:00:00' : v); return isNaN(d) ? '' : d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }); };
  const timeTxt = v => new Date(v).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const iso = (d, t) => new Date(`${d}T${t}:00`).toISOString();
  const MIC = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/></svg>';

  // ---------- רשימות לבחירה ----------
  const orderOpts = () => rows('orders').slice().sort((a, b) => custName(a).localeCompare(custName(b), 'he')).map(o => [o.id, [custName(o).trim(), o.fabric, num(o.price) ? m$(o.price) : '', o.status].filter(Boolean).join(' · ')]);
  const nameOpts = t => rows(t).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'he')).map(c => [c.id, c.name]);
  const pageOpts = () => rows('fadi_pad').slice().sort((a, b) => num(b.num) - num(a.num)).map(p => [p.id, `דף ${p.num} · ${p.customer || 'בלי שם'}${num(p.cost) ? ' · ' + m$(p.cost) : ''}`]);
  const listOf = (t, f) => { const x = h.field(h.table(t), f); return ((x && x.options) || []).map(o => [o.v || o, o.v || o]); };
  function removeLabel(key) {
    const [t, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (t === 'install') { const o = by('orders', id); return o ? `ביטול תאריך ההתקנה של ${custName(o)} · ${dayTxt(o.install)}` : ''; }
    const r = by(t, id); if (!r) return '';
    if (t === 'rail_prep') return `מסילה · ${r.who || 'בלי שם'} · ${r.len || '?'} מטר · ${dayTxt(r.date)}`;
    if (t === 'install_jobs') return `משימה בלו״ז · ${r.name || r.task || ''} · ${dayTxt(r.date)}`;
    if (t === 'orders') return `הזמנה · ${custName(r)} · ${m$(r.price)}`;
    if (t === 'purchases') return `קנייה · ${(by('suppliers', r.supplier) || {}).name || ''} · ${r.what || ''} · ${m$(r.amount)} · ${custName(by('orders', r.order))}`;
    if (t === 'supplierPayments') return `תשלום ל${(by('suppliers', r.supplier) || {}).name || ''} · ${m$(r.amount)} · ${dayTxt(r.date)}`;
    return '';
  }

  // ---------- סוגי הפעולות: כותרת, שדות, הסבר, ושמירה ----------
  const ORDER = ['order', 'של מי', 'select', orderOpts, true], AMOUNT = ['amount', 'סכום', 'money', null, true], DATE = ['date', 'תאריך', 'date', null, true];
  // קורא את השורה העדכנית מהענן לפני שמשנים סכום, כדי לא לדרוס שינוי ממכשיר אחר
  async function fresh(table, id) {
    const local = by(table, id);
    if (!local) throw new Error('הרשומה כבר לא קיימת');
    if (!h.sb) return { ...local };
    const { data, error } = await h.sb.from('records').select('data').eq('id', id).maybeSingle();
    if (error) throw new Error('אין חיבור לענן. בדוק את הקליטה ונסה שוב');
    if (!data) throw new Error('הרשומה נמחקה במכשיר אחר');
    return { ...local, ...data.data, id };
  }
  // שינוי ברשומה קיימת. מחזיר פעולה שמחזירה רק את מה ששונה
  async function patch(table, id, fn) {
    const cur = await fresh(table, id), ch = fn(cur);
    await h.save(table, { ...cur, ...ch });
    const back = {}; Object.keys(ch).forEach(k => { back[k] = cur[k] === undefined ? '' : cur[k]; });
    return async () => { await h.save(table, { ...(await fresh(table, id)), ...back }); };
  }
  async function add(table, row) {
    const id = uuid();
    await h.save(table, { id, ...row });
    return async () => {
      await h.remove(table, id);
      const tr = rows('_trash').find(x => x.row && x.row.id === id); if (tr) await h.remove('_trash', tr.id);
    };
  }
  const today = () => P.ymd(new Date());
  const KINDS = {
    payment: {
      title: v => (num(v.amount) < 0 ? 'הורדה מהתשלום של הלקוח' : 'הלקוח שילם'), icon: 'wallet', fields: [ORDER, AMOUNT, ['method', 'איך שילם', 'select', () => listOf('orders', 'payMethod')]],
      hint: v => { const o = by('orders', v.order); if (!o) return ''; const p = num(o.paid) + num(v.amount), l = num(o.price) - p; return `שילם עד עכשיו ${m$(o.paid)}, ויהיה ${m$(p)}. ${!num(o.price) ? 'עוד אין מחיר להזמנה' : l > 0 ? `נשאר ${m$(l)}` : l < 0 ? `זה ${m$(-l)} יותר מהמחיר` : 'הכל שולם'}`; },
      check: v => { const o = by('orders', v.order); return !num(v.amount) ? 'חסר סכום' : o && num(o.paid) + num(v.amount) < 0 ? 'אי אפשר להוריד יותר ממה ששולם' : ''; },
      run: v => patch('orders', v.order, o => {
        const paid = num(o.paid) + num(v.amount), full = num(o.price) > 0 && paid >= num(o.price);
        const status = full && o.status === 'הותקן, מחכה לתשלום' ? 'שולם' : !full && o.status === 'שולם' && num(v.amount) < 0 ? 'הותקן, מחכה לתשלום' : o.status;
        return { paid, ...(v.method ? { payMethod: v.method } : {}), ...(status !== o.status ? { status } : {}) };
      })
    },
    supplierPay: { title: () => 'שילמת לספק', icon: 'wallet', fields: [['supplier', 'לאיזה ספק', 'select', () => nameOpts('suppliers'), true], AMOUNT, ['method', 'איך שילמת', 'select', () => listOf('supplierPayments', 'method')], ['what', 'על מה', 'text', null, true], DATE],
      hint: v => { const s = by('suppliers', v.supplier); if (!s || !window.ViOrder) return ''; const d = ViOrder.supplierDebt(s).owe, a = d - num(v.amount); return `אתה חייב לו ${m$(Math.max(0, d))}. אחרי התשלום ${a >= 0 ? `יישאר ${m$(a)}` : `תהיה לך יתרה אצלו של ${m$(-a)}`}`; },
      check: v => (num(v.amount) > 0 ? '' : 'חסר סכום'),
      run: v => add('supplierPayments', { supplier: v.supplier, what: v.what, amount: num(v.amount), date: v.date, method: v.method || '' }) },
    purchase: { title: () => 'קנייה מספק', icon: 'box', fields: [['supplier', 'מאיזה ספק', 'select', () => nameOpts('suppliers'), true], ['order', 'להזמנה של', 'select', orderOpts, true], ['what', 'מה קנית', 'text', null, true], AMOUNT, DATE],
      check: v => (num(v.amount) > 0 ? '' : 'חסר סכום'),
      run: v => add('purchases', { order: v.order, supplier: v.supplier, what: v.what, amount: num(v.amount), date: v.date }) },
    pageCost: { title: () => 'מחיר דף במתפרה', icon: 'file', fields: [['page', 'איזה דף', 'select', pageOpts, true], ['cost', 'כמה עלה', 'money', null, true]],
      hint: v => { const p = by('fadi_pad', v.page); return p && num(p.cost) ? `כרגע רשום ${m$(p.cost)}. המחיר יוחלף` : ''; }, check: v => (num(v.cost) > 0 ? '' : 'חסר סכום'),
      run: v => patch('fadi_pad', v.page, () => ({ cost: num(v.cost) })) },
    rail: { title: () => 'מסילה להכין', icon: 'wrench', fields: [['who', 'שם', 'text', null, true], ['len', 'אורך (מטר)', 'money', null, true], DATE],
      run: v => add('rail_prep', { date: v.date, len: String(v.len).trim(), qty: '1', who: v.who, done: false, order: Date.now() }) },
    install: { title: v => (v.order ? 'קביעת התקנה' : 'משימה בלו״ז'), icon: 'calendar', fields: [['order', 'הזמנה', 'select', () => [['', 'בלי הזמנה, רק משימה בלו״ז']].concat(orderOpts())], ['name', 'מי / איפה', 'text', null, v => !v.order, v => !v.order], DATE, ['time', 'שעה', 'time', null, v => Boolean(v.order)], ['task', 'מה לעשות', 'text', null, false, v => !v.order]],
      hint: v => { const o = by('orders', v.order); return o && o.install ? `כרגע קבוע ל${dayTxt(o.install)} ${timeTxt(o.install)}. זה יוחלף` : ''; },
      run: v => {
        if (v.order) return patch('orders', v.order, () => ({ install: iso(v.date, v.time), installDone: false }));
        const c = rows('customers').find(x => (x.name || '').trim() === String(v.name).trim()) || {};
        return add('install_jobs', { date: v.date, done: false, order: Date.now(), name: v.name, address: c.address || '', city: v.city || c.area || '', phone: c.phone || '', time: v.time || '', task: v.task || '' });
      } },
    visit: { title: () => 'ביקור מדידה', icon: 'calendar', fields: [ORDER, DATE, ['time', 'שעה', 'time', null, true]],
      hint: v => { const o = by('orders', v.order); return o && o.visit ? `כרגע קבוע ל${dayTxt(o.visit)} ${timeTxt(o.visit)}. זה יוחלף` : ''; },
      run: v => patch('orders', v.order, o => ({ visit: iso(v.date, v.time), ...(o.status === 'לקוח חדש' ? { status: 'ביקור מדידה' } : {}) })) },
    newCustomer: { title: () => 'לקוח חדש', icon: 'users', fields: [['name', 'שם', 'text', null, true], ['phone', 'טלפון', 'tel'], ['area', 'עיר', 'text'], ['address', 'כתובת', 'text'], ['withOrder', 'לפתוח גם הזמנה', 'select', () => [['כן', 'כן'], ['לא', 'לא']], true], ['fabric', 'סוג בד', 'select', () => listOf('orders', 'fabric'), false, v => v.withOrder === 'כן'], ['price', 'מחיר', 'money', null, false, v => v.withOrder === 'כן'], ['paid', 'שילם', 'money', null, false, v => v.withOrder === 'כן']],
      run: async v => {
        const id = uuid();
        await h.save('customers', { id, name: v.name, phone: v.phone || '', area: v.area || '', address: v.address || '' });
        const undoC = async () => { await h.remove('customers', id); const tr = rows('_trash').find(x => x.row && x.row.id === id); if (tr) await h.remove('_trash', tr.id); };
        if (v.withOrder !== 'כן') return undoC;
        try { const u2 = await newOrder({ ...v, customer: id, date: today() }); return async () => { await u2(); await undoC(); }; }
        catch (e) { await undoC().catch(() => {}); throw e; }
      } },
    newOrder: { title: () => 'הזמנה חדשה', icon: 'file', fields: [['customer', 'לקוח', 'select', () => nameOpts('customers'), true], ['fabric', 'סוג בד', 'select', () => listOf('orders', 'fabric')], ['price', 'מחיר', 'money'], ['paid', 'שילם', 'money'], ['method', 'איך שילם', 'select', () => listOf('orders', 'payMethod')], DATE], run: v => newOrder(v) },
    price: { title: () => 'מחיר ללקוח', icon: 'file', fields: [ORDER, ['price', 'מחיר', 'money', null, true]], check: v => (num(v.price) > 0 ? '' : 'חסר סכום'),
      hint: v => { const o = by('orders', v.order); return o && num(o.price) ? `כרגע רשום ${m$(o.price)}. המחיר יוחלף` : ''; }, run: v => patch('orders', v.order, () => ({ price: num(v.price) })) },
    status: { title: () => 'שינוי שלב', icon: 'check', fields: [ORDER, ['status', 'השלב החדש', 'select', () => listOf('orders', 'status'), true]],
      hint: v => { const o = by('orders', v.order); return o ? `עכשיו: ${o.status}` : ''; },
      run: v => patch('orders', v.order, () => ({ status: v.status, ...(v.status === 'הותקן, מחכה לתשלום' ? { installDone: true } : {}) })) },
    note: { title: () => 'הערה להזמנה', icon: 'edit', fields: [ORDER, ['note', 'ההערה', 'text', null, true]], run: v => patch('orders', v.order, o => ({ notes: [o.notes, v.note].filter(Boolean).join('\n') })) },
    contact: { title: () => 'עדכון פרטי לקוח', icon: 'phone', fields: [['customer', 'לקוח', 'select', () => nameOpts('customers'), true], ['phone', 'טלפון', 'tel'], ['address', 'כתובת', 'text'], ['area', 'עיר', 'text']],
      check: v => (v.phone || v.address || v.area ? '' : 'חסר מה לעדכן'), hint: v => { const c = by('customers', v.customer); const old = c && [v.phone && c.phone, v.address && c.address].filter(Boolean).join(', '); return old ? `כרגע רשום: ${old}. זה יוחלף` : ''; },
      run: v => patch('customers', v.customer, () => { const o = {}; ['phone', 'address', 'area'].forEach(k => { if (v[k]) o[k] = v[k]; }); return o; }) },
    remove: { title: () => 'מחיקה', icon: 'trash', red: true, fields: [['target', 'מה למחוק', 'select', a => a.options.map(k => [k, removeLabel(k)]).filter(x => x[1]), true]],
      hint: v => (/^orders:/.test(v.target) ? 'ההזמנה תעבור לסל המחזור, ואפשר להחזיר אותה משם' : ''),
      run: async v => {
        const t = v.target.slice(0, v.target.indexOf(':')), id = v.target.slice(t.length + 1);
        if (t === 'install') return patch('orders', id, () => ({ install: '' }));
        const row = { ...by(t, id) };
        await h.remove(t, id);
        return async () => { await h.save(t, row); const tr = rows('_trash').find(x => x.row && x.row.id === id); if (tr) await h.remove('_trash', tr.id); };
      } }
  };
  function newOrder(v) {
    const paid = num(v.paid);
    return add('orders', { customer: v.customer, fabric: v.fabric || '', status: 'לקוח חדש', orderDate: v.date, price: num(v.price) || '', paid: paid || '', payMethod: paid ? v.method || '' : '' });
  }

  // ---------- תשובות לשאלות ----------
  function answer(v) {
    const L = [];
    const c = by('customers', v.customer), mine = rows('orders').filter(o => o.customer === v.customer && o.status !== 'לא רלוונטי').sort((a, b) => String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
    const nm = c ? c.name.trim() : '';
    if (v.q === 'left') {
      const all = mine.reduce((a, o) => a + left(o), 0);
      if (!mine.length) L.push(`אין הזמנות ל${nm}`);
      else { L.push(all ? `${nm} חייב ${m$(all)}` : `${nm} לא חייב כלום`); mine.forEach(o => L.push(num(o.price) ? `${o.fabric || 'הזמנה'}: מחיר ${m$(o.price)}, שולם ${m$(o.paid)}${o.payMethod ? ` (${o.payMethod})` : ''}` : `${o.fabric || 'הזמנה'}: עוד לא רשום מחיר`)); }
    } else if (v.q === 'state' || v.q === 'when') {
      if (!mine.length) L.push(`אין הזמנות ל${nm}`);
      mine.slice(0, 3).forEach(o => { L.push(`${nm}: ${o.status}`); if (o.visit && new Date(o.visit) > Date.now() - 864e5) L.push(`ביקור מדידה: ${dayTxt(o.visit)} ${timeTxt(o.visit)}`); L.push(o.install ? `התקנה: ${dayTxt(o.install)} ${timeTxt(o.install)}` : 'עוד לא נקבעה התקנה'); if (v.q === 'state' && num(o.price)) L.push(`מחיר ${m$(o.price)}, נשאר ${m$(left(o))}`); });
    } else if (v.q === 'contact') L.push(nm, c.phone ? `טלפון: ${c.phone}` : 'אין טלפון רשום', [c.address, c.area].filter(Boolean).join(', ') || 'אין כתובת רשומה');
    else if (v.q === 'supplier' || v.q === 'suppliers') {
      const list = rows('suppliers').filter(s => v.q === 'suppliers' || s.id === v.supplier).map(s => ({ s, d: ViOrder.supplierDebt(s).owe })).sort((a, b) => b.d - a.d);
      if (v.q === 'suppliers') L.push(`לשלם לספקים: ${m$(list.reduce((a, x) => a + Math.max(0, x.d), 0))}`);
      list.filter(x => v.q === 'supplier' || x.d).forEach(x => L.push(x.d >= 0 ? `ל${x.s.name}: ${m$(x.d)}` : `אצל ${x.s.name} יש לך יתרה של ${m$(-x.d)}`));
      const miss = rows('fadi_pad').filter(p => !num(p.cost)).length;
      if (miss && list.some(x => /פאדי/.test(x.s.name))) L.push(miss === 1 ? 'יש דף אחד של המתפרה בלי מחיר, והוא לא נספר' : `יש ${miss} דפים של המתפרה בלי מחיר, והם לא נספרו`);
    } else if (v.q === 'debtors') {
      const list = rows('orders').filter(o => ViOrder.confirmed(o) && left(o) > 0).sort((a, b) => left(b) - left(a));
      L.push(list.length ? `נשאר לגבות ${m$(list.reduce((a, o) => a + left(o), 0))}, מ-${list.length} הזמנות` : 'אף אחד לא חייב'); list.slice(0, 12).forEach(o => L.push(`${custName(o).trim()}: ${m$(left(o))}`)); if (list.length > 12) L.push(`ועוד ${list.length - 12}`);
    } else if (v.q === 'month') {
      const d = new Date(); d.setDate(1);
      if (v.month !== null) { if (v.month > d.getMonth()) d.setFullYear(d.getFullYear() - 1); d.setMonth(v.month); } else if (v.lastMonth) d.setMonth(d.getMonth() - 1);
      const s = ViOrder.monthStats(d.getFullYear(), d.getMonth());
      L.push(`${d.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}: רווח ${m$(s.profit)}`, `מכירות: ${m$(s.sales)}`, `קניות ותפירה: ${m$(s.cost)}`);
    } else {
      L.push(dayTxt(v.date));
      const on = x => x && P.ymd(new Date(x)) === v.date;
      const ev = rows('orders').filter(o => o.status !== 'לא רלוונטי').flatMap(o => [on(o.visit) && [timeTxt(o.visit), `מדידה אצל ${custName(o).trim()}`], on(o.install) && [timeTxt(o.install), `התקנה אצל ${custName(o).trim()}`]].filter(Boolean)).concat(rows('install_jobs').filter(j => j.date === v.date).map(j => [j.time || '', j.name || j.task || 'משימה'])).sort((a, b) => a[0].localeCompare(b[0]));
      ev.forEach(e => L.push(e.filter(Boolean).join(' · ')));
      const rl = rows('rail_prep').filter(r => r.date === v.date && r.len);
      rl.forEach(r => L.push(`מסילה: ${r.who || ''} ${r.len} מטר`));
      if (!ev.length && !rl.length) L.push('אין כלום ביום הזה');
    }
    return L;
  }

  // ---------- המסך ----------
  const css = document.createElement('style');
  css.textContent = `
  .vx-btn{display:none;position:fixed;z-index:32;right:16px;bottom:calc(92px + env(safe-area-inset-bottom));width:60px;height:60px;border:0;border-radius:50%;background:#1A1A1F;color:#fff;place-items:center;cursor:pointer;box-shadow:0 10px 26px rgb(0 0 0 / .32)}
  .vx-btn .i{width:28px;height:28px}
  body:has(#app .nav) .vx-btn{display:grid}
  body:has(.wa-compose-wrap) .vx-btn,body.vx-on .vx-btn{display:none}
  @media(min-width:900px){.vx-btn{bottom:28px;right:auto;left:32px}body:has(.fab) .vx-btn{bottom:100px}}
  .vx{position:fixed;inset:0;z-index:800;display:flex;align-items:flex-end;justify-content:center;background:rgb(10 10 12 / .55)}
  .vx-box{width:100%;max-width:560px;max-height:92dvh;overflow:auto;overscroll-behavior:contain;background:var(--bg,#fff);color:var(--text);border-radius:24px 24px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));display:grid;gap:14px}
  @media(min-width:900px){.vx{align-items:center}.vx-box{border-radius:24px}}
  .vx-head{display:flex;align-items:center;justify-content:space-between}
  .vx-head h2{margin:0;font-size:22px}
  .vx-x{width:44px;height:44px;border:0;border-radius:50%;background:var(--surface);color:var(--muted);font-size:26px;line-height:1;cursor:pointer}
  .vx-mic{justify-self:center;width:92px;height:92px;border:0;border-radius:50%;background:#1A1A1F;color:#fff;display:grid;place-items:center;cursor:pointer}
  .vx-mic .i{width:42px;height:42px}
  .vx-mic.live{background:var(--c-red,#dc2626);animation:vxp 1.4s ease-in-out infinite}
  @keyframes vxp{50%{box-shadow:0 0 0 16px rgb(220 38 38 / .18)}}
  @media(prefers-reduced-motion:reduce){.vx-mic.live{animation:none}}
  .vx-state{text-align:center;margin:0;font-weight:700;font-size:17px}
  .vx textarea{width:100%;min-height:76px;padding:12px 14px;border:1.5px solid var(--line);border-radius:16px;background:var(--surface);color:var(--text);font:inherit;font-size:18px;line-height:1.5;resize:vertical}
  .vx-card{border:1.5px solid var(--line);border-radius:18px;background:var(--surface);padding:14px;display:grid;gap:10px}
  .vx-card.red{border-color:var(--c-red,#dc2626)}
  .vx-card header{display:flex;align-items:center;gap:8px;font-weight:800;font-size:18px}
  .vx-card header .i{width:22px;height:22px;color:var(--accent)}
  .vx-card.red header .i{color:var(--c-red,#dc2626)}
  .vx-card header button{margin-inline-start:auto;width:40px;height:40px;border:0;background:none;color:var(--muted);font-size:24px;cursor:pointer}
  .vx-row{display:grid;grid-template-columns:92px minmax(0,1fr);align-items:center;gap:8px;font-size:16px}
  .vx-row>span{color:var(--muted);font-weight:700}
  .vx-row input,.vx-row select{width:100%;min-width:0;min-height:46px;padding:8px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--text);font:inherit;font-size:17px;font-weight:700}
  .vx-row.bad input,.vx-row.bad select{border-color:var(--c-red,#dc2626)}
  .vx-warn{margin:0;padding:10px 12px;border-radius:12px;background:#FEF3C7;color:#78350F;font-weight:700;font-size:16px}
  .vx-hint{margin:0;color:var(--muted);font-size:16px}
  .vx-err{margin:0;color:var(--c-red,#dc2626);font-weight:700;font-size:16px}
  .vx-ans{display:grid;gap:4px;font-size:17px;line-height:1.5}.vx-ans b{font-size:20px}
  .vx-ex{margin:0;padding:0 18px 0 0;display:grid;gap:5px;color:var(--muted);font-size:16px}
  .vx-acts{display:flex;gap:10px;position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom));margin-bottom:calc(-16px - env(safe-area-inset-bottom));background:var(--bg);padding:8px 0 calc(16px + env(safe-area-inset-bottom))}.vx-acts .btn{flex:1;padding-inline:10px}`;
  document.head.append(css);
  const fab = document.createElement('button');
  fab.type = 'button'; fab.className = 'vx-btn'; fab.innerHTML = MIC; fab.setAttribute('aria-label', 'פקודה בדיבור');
  document.body.append(fab);

  let box = null, text = '', base = '', acts = [], missed = [], live = false, rec = null, state = '', busy = false, bad = {};
  const EX = ['יהל שילם 500 במזומן', 'תוסיף מסילה ליהל 3.55', 'קניתי מאלי בד קרפ ליהל ב-762', 'שילמתי לפאדי 2,000 בהעברה', 'לקוח חדש רותי כהן, טלפון, עיר ומחיר', 'התקנה ליהל מחר בשעה 10', 'תמחק את המסילה של יהל', 'כמה יהל חייב?'];
  const db = () => ({ customers: rows('customers'), orders: rows('orders'), suppliers: rows('suppliers'), rails: rows('rail_prep'), jobs: rows('install_jobs'), pads: rows('fadi_pad'), purchases: rows('purchases'), supplierPayments: rows('supplierPayments') });

  function understand() {
    bad = {};
    if (!text.trim()) { acts = []; missed = []; return; }
    const r = P.parse(text, db()); acts = r.actions; missed = r.missed;
  }
  const val = (x, v) => (typeof x === 'function' ? x(v) : x);
  const shown = a => KINDS[a.kind].fields.filter(f => !f[5] || f[5](a.v));
  function fieldHtml(a, i, f) {
    const [k, label, type, opts] = f, v = a.v[k] == null ? '' : a.v[k], attr = `data-vx="${i}" data-k="${k}" aria-label="${esc(label)}"`;
    let inp;
    if (type === 'select') {
      const list = opts(a), blank = !list.some(o => o[0] === '') && (!v || !list.some(o => String(o[0]) === String(v)));
      inp = `<select ${attr}>${blank ? '<option value="">לבחור</option>' : ''}${list.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(v) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
    } else inp = `<input ${attr} type="${type === 'money' ? 'text' : type}" ${type === 'money' ? 'inputmode="decimal" dir="ltr" style="text-align:right"' : ''} value="${esc(v)}">`;
    return `<label class="vx-row ${bad[i + k] ? 'bad' : ''}"><span>${esc(label)}</span>${inp}</label>`;
  }
  function cardHtml(a, i) {
    if (a.kind === 'ask') { let L; try { L = answer(a.v); } catch (_) { L = ['לא הצלחתי לחשב את זה']; } return `<section class="vx-card"><div class="vx-ans">${L.map((x, n) => (n ? `<span>${esc(x)}</span>` : `<b>${esc(x)}</b>`)).join('')}</div>${a.warn ? `<p class="vx-warn">${esc(a.warn)}</p>` : ''}</section>`; }
    const K = KINDS[a.kind], hint = K.hint && K.hint(a.v);
    return `<section class="vx-card ${K.red ? 'red' : ''}"><header>${h.icon(K.icon)}${esc(K.title(a.v))}<button type="button" data-vx-rm="${i}" aria-label="להוריד את הפעולה הזאת">×</button></header>
      ${a.warn ? `<p class="vx-warn">${esc(a.warn)}</p>` : ''}${shown(a).map(f => fieldHtml(a, i, f)).join('')}
      <p class="vx-hint" data-vx-hint="${i}">${esc(hint || '')}</p>${bad['e' + i] ? `<p class="vx-err" role="alert">${esc(bad['e' + i])}</p>` : ''}</section>`;
  }
  function draw() {
    if (!box) return;
    const doing = acts.filter(a => a.kind !== 'ask');
    const y = box.firstElementChild ? box.firstElementChild.scrollTop : 0;
    box.innerHTML = `<div class="vx-box" role="dialog" aria-modal="true" aria-label="פקודה בדיבור">
      <div class="vx-head"><h2>${acts.length && !live ? (doing.length ? 'זה מה שהבנתי' : 'התשובה') : 'מה לרשום?'}</h2><button type="button" class="vx-x" data-vx-close aria-label="סגירה">×</button></div>
      ${acts.length && !live ? '' : `<button type="button" class="vx-mic ${live ? 'live' : ''}" data-vx-mic aria-label="${live ? 'סיימתי לדבר' : 'להתחיל לדבר'}">${MIC}</button><p class="vx-state" role="status">${esc(live ? 'מקשיב... לחיצה כשסיימת' : state || 'לחיצה ומדברים')}</p>`}
      <textarea data-vx-text aria-label="מה ששמעתי" placeholder="כאן יופיע מה שאמרת. אפשר גם לתקן או לכתוב" ${live ? 'readonly' : ''}>${esc(text)}</textarea>
      ${!live && missed.length ? `<p class="vx-warn">לא הבנתי: "${esc(missed.join('", "'))}". אפשר לתקן את הטקסט למעלה או להגיד שוב.</p>` : ''}
      ${live ? '' : acts.map(cardHtml).join('')}
      ${!text && !live ? `<ul class="vx-ex">${EX.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${live || !text ? '' : `<div class="vx-acts">${doing.length ? `<button type="button" class="btn btn--primary" data-vx-ok ${busy ? 'disabled' : ''}>${busy ? 'שומר...' : doing.length > 1 ? `אישור, לשמור ${doing.length}` : 'אישור ושמירה'}</button>` : ''}<button type="button" class="btn btn--ghost" data-vx-again ${busy ? 'disabled' : ''}>${doing.length ? 'להקליט שוב' : 'עוד פקודה'}</button></div>`}
    </div>`;
    box.firstElementChild.scrollTop = y;
  }
  function open() {
    if (box) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    box = document.createElement('div'); box.className = 'vx'; document.body.append(box); document.body.classList.add('vx-on');
    text = ''; acts = []; missed = []; state = ''; bad = {}; busy = false;
    listen();
  }
  function close() { stop(true); if (box) box.remove(); box = null; document.body.classList.remove('vx-on'); }
  function stop(drop) { if (!rec) return; const r = rec; if (drop) { rec = null; live = false; try { r.abort(); } catch (_) {} } else { try { r.stop(); } catch (_) {} } }

  const ERR = { 'not-allowed': 'המיקרופון חסום. בהגדרות של הדפדפן מאשרים מיקרופון לאתר הזה', 'service-not-allowed': 'הדפדפן הזה לא מאפשר זיהוי דיבור. אפשר להקליט עם המיקרופון של המקלדת', 'no-speech': 'לא שמעתי כלום. לחיצה ומנסים שוב', 'audio-capture': 'לא נמצא מיקרופון', network: 'אין קליטה מספיק טובה לזיהוי הדיבור. לחיצה ומנסים שוב', 'language-not-supported': 'הדפדפן הזה לא מזהה עברית. אפשר להקליט עם המיקרופון של המקלדת' };
  function listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { state = 'הדפדפן הזה לא מזהה דיבור. לחיצה על השדה למטה, ואז על המיקרופון של המקלדת'; draw(); return; }
    stop(true);
    const r = rec = new SR(); base = text.trim(); state = '';
    r.lang = 'he-IL'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    r.onresult = e => {
      if (rec !== r) return;
      // באנדרואיד אותו משפט חוזר לפעמים כמה פעמים וגדל, אז לא מחברים כפול
      let said = '';
      for (let i = 0; i < e.results.length; i++) { const t = e.results[i][0].transcript.trim(); if (t.startsWith(said)) said = t; else said += ' ' + t; }
      text = [base, said].filter(Boolean).join(', ');
      const ta = box && box.querySelector('[data-vx-text]'); if (ta) ta.value = text;
    };
    r.onerror = e => { if (rec === r) state = ERR[e.error] || (e.error === 'aborted' ? '' : 'ההקלטה נעצרה. לחיצה ומנסים שוב'); };
    r.onend = () => { if (rec !== r) return; rec = null; live = false; understand(); act(); draw(); };
    try { r.start(); live = true; } catch (_) { rec = null; live = false; state = 'ההקלטה לא התחילה. לחיצה ומנסים שוב'; }
    draw();
  }
  // "תפתח את יהל": עוברים ישר למסך
  function act() { const o = acts.length === 1 && acts[0].kind === 'open' && acts[0]; if (o) { close(); location.hash = o.v.hash; } else acts = acts.filter(a => a.kind !== 'open'); }

  async function saveAll() {
    if (busy) return;
    bad = {};
    acts.forEach((a, i) => {
      if (a.kind === 'ask') return;
      shown(a).forEach(f => { if (val(f[4], a.v) && !String(a.v[f[0]] == null ? '' : a.v[f[0]]).trim()) { bad[i + f[0]] = 1; bad['e' + i] = bad['e' + i] || `חסר: ${f[1]}`; } });
      const c = !bad['e' + i] && KINDS[a.kind].check && KINDS[a.kind].check(a.v); if (c) bad['e' + i] = c;
    });
    if (Object.keys(bad).length) { draw(); const el = box.querySelector('.vx-err'); if (el) el.scrollIntoView({ block: 'center' }); return; }
    busy = true; draw();
    const undo = []; let n = 0, err = '';
    for (const a of acts.filter(x => x.kind !== 'ask')) {
      try { undo.unshift(await KINDS[a.kind].run(a.v)); n++; acts.splice(acts.indexOf(a), 1); } catch (e) { err = e.message || 'השמירה נכשלה'; break; }
    }
    busy = false;
    h.render();
    if (err) { const i = acts.findIndex(a => a.kind !== 'ask'); bad = { ['e' + i]: `${n ? `${n} כבר נשמרו. זאת לא נשמרה: ` : 'לא נשמר: '}${err}` }; draw(); return; }
    close();
    h.toast(n > 1 ? `${n} פעולות נשמרו` : 'נשמר', async () => { try { for (const u of undo) await u(); h.render(); h.toast('בוטל'); } catch (e) { h.render(); h.toast('הביטול לא הושלם. ' + (e.message || '')); } });
  }

  fab.addEventListener('click', open);
  document.addEventListener('click', e => {
    if (!box || !box.contains(e.target)) return;
    const t = e.target;
    if (t.closest('[data-vx-close]') || (t === box && !text)) { if (!busy) close(); return; }
    if (t.closest('[data-vx-mic]')) { if (live) stop(); else listen(); return; }
    if (t.closest('[data-vx-again]')) { text = ''; acts = []; missed = []; listen(); return; }
    const rm = t.closest('[data-vx-rm]'); if (rm && !busy) { acts.splice(+rm.dataset.vxRm, 1); bad = {}; if (!acts.length) { text = ''; state = ''; missed = []; } draw(); return; }
    if (t.closest('[data-vx-ok]')) saveAll();
  });
  document.addEventListener('input', e => {
    const el = e.target.closest && e.target.closest('.vx [data-vx]'); if (!el) return;
    const a = acts[+el.dataset.vx]; a.v[el.dataset.k] = el.value; a.warn = '';
    if (el.tagName === 'SELECT') { bad = {}; draw(); return; }
    const hint = box.querySelector(`[data-vx-hint="${el.dataset.vx}"]`), K = KINDS[a.kind]; if (hint) hint.textContent = (K.hint && K.hint(a.v)) || '';
  });
  document.addEventListener('change', e => { if (e.target.closest && e.target.closest('.vx [data-vx-text]')) { text = e.target.value; understand(); act(); draw(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && box && !busy) close(); });
  // נעילה או יציאה מהאפליקציה עוצרות את ההקלטה
  document.addEventListener('visibilitychange', () => { if (document.hidden && live) stop(); });
  window.ViVoice = { open, say: s => { if (!box) open(); stop(true); text = s; understand(); act(); draw(); return acts; } };
})();
