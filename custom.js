// התוספות של וי וילונות: שליחת הצעת מחיר ואישור הזמנה ללקוח, רווח לכל הזמנה, חוב לכל ספק, סיכום חודשי, התראת 21 יום והודעת וואטסאפ עם יתרה.
(function () {
  'use strict';
  const h = LazyApp.helpers;
  const CONFIRMED = ['בתפירה', 'מוכן להתקנה', 'הותקן, מחכה לתשלום', 'שולם'];
  const LATE_DAYS = 21;
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  // חודש עברי: חודש לועזי נופל על שני חודשים עבריים, למשל "כסלו–טבת"
  const hebFmt = o => new Intl.DateTimeFormat('he-IL-u-ca-hebrew', o);
  function hebMonths(y, m) {
    const a = hebFmt({ month: 'long' }).format(new Date(y, m, 1));
    const b = hebFmt({ month: 'long' }).format(new Date(y, m + 1, 0));
    return a === b ? a : `${a}–${b}`;
  }
  function hebNum(n) {
    if (n === 15) return 'ט״ו';
    if (n === 16) return 'ט״ז';
    const tens = ['', 'י', 'כ', 'ל'][Math.floor(n / 10)], ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'][n % 10];
    const s = tens + ones;
    return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
  }
  function hebDate(d) {
    const day = +hebFmt({ day: 'numeric' }).format(d).replace(/\D/g, '');
    return `${hebNum(day)} ב${hebFmt({ month: 'long' }).format(d)}`;
  }

  const rows = id => h.rows[id] || [];
  const num = v => +v || 0;
  const sum = (list, f) => list.reduce((a, r) => a + num(typeof f === 'function' ? f(r) : r[f]), 0);
  const when = (r, f) => new Date(r[f] || r.created_at);
  const sameMonth = (d, y, m) => d.getFullYear() === y && d.getMonth() === m;
  const daysAgo = d => Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  const intl = s => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };
  const m$ = n => h.money(n) || '₪0';

  // כל דף שנשלח לפאדי הוא חוב למתפרה, לפי המחיר שנרשם עליו במסך הכסף
  const isFadi = s => /פאדי/.test((s && s.name) || '');
  // בטבלת הדפים יש שתי מתפרות נפרדות: פאדי, ומרסל (maker: 'marcel'). כל דף נספר רק אצל המתפרה שלו
  const isMarcel = s => /מרסל/.test((s && s.name) || '');
  const makerPages = s => (s && (rows('suppliers').find(isFadi) || {}).id === s.id ? fadiPages().filter(p => !p.maker) : s && (rows('suppliers').find(isMarcel) || {}).id === s.id ? fadiPages().filter(p => p.maker === 'marcel') : []);
  const fadiPages = () => rows('fadi_pad').slice().sort((a, b) => num(b.num) - num(a.num));
  const costOf = o => sum(rows('purchases').filter(p => p.order === o.id), 'amount') + sum(fadiPages().filter(p => p.orderId === o.id), 'cost');
  const leftOf = o => Math.max(0, num(o.price) - num(o.paid));
  // מכירה: הזמנה שהגיעה לתפירה, או שהלקוח כבר שילם עליה מקדמה
  const confirmed = o => CONFIRMED.includes(o.status) || num(o.paid) > 0;
  // כשהסטטוס עובר ל"שולם", גם הסכום ששולם מתעדכן למחיר המלא
  // קנייה בלי הזמנה היא הוצאה כללית, ונספרת ברווח לפי התאריך שלה. קניות ישנות נשארות כמו שהיו
  if (window.BLUEPRINT) BLUEPRINT.beforeSave = (table, row, old) => table === 'supplierPayments' && !row.date ? { ...row, date: isoToday() } : table === 'purchases' ? { ...row, general: !row.order && (old ? Boolean(old.general) : row.general !== false) } : table === 'orders' && row.status === 'שולם' && old && old.status !== 'שולם' && num(row.price) > num(row.paid) ? { ...row, paid: num(row.price) } : row;
  const custOf = o => rows('customers').find(c => c.id === o.customer);
  // רחלי: סניף הצפון. היא מוכרת ומתקינה לבד, והכסף עובר דרכנו. מזוהה לפי "(רחלי)" בשם הלקוח
  const isRacheli = o => /\(\s*רחלי/.test((custOf(o) || {}).name || '');
  // מה כבר קיבלנו מהספק: ההזמנה מוכנה או אחרי זה, הדף סומן "מוכן", קנייה בלי הזמנה, או שסומן ביד "התקבל"
  const GOT = ['מוכן להתקנה', 'הותקן, מחכה לתשלום', 'שולם', 'לא רלוונטי'];
  const gotAlone = (orderId, readyAt, isPage) => { const o = orderId && rows('orders').find(x => x.id === orderId); return Boolean(readyAt) || (o ? GOT.includes(o.status) : !isPage); };
  function supplierItems(s) {
    const nameOf = id => { const o = rows('orders').find(x => x.id === id), c = o && custOf(o); return c ? c.name : ''; };
    return rows('purchases').filter(p => p.supplier === s.id).map(p => ({ table: 'purchases', id: p.id, amount: num(p.amount), name: nameOf(p.order) || p.what || 'קנייה', sub: p.what || '', auto: gotAlone(p.order, ''), hand: p.received === 'yes' }))
      .concat(makerPages(s).map(p => ({ table: 'fadi_pad', id: p.id, amount: num(p.cost), name: nameOf(p.orderId) || p.customer || 'בלי שם', sub: `דף ${p.num || ''}`, auto: gotAlone(p.orderId, p.readyAt, true), hand: p.received === 'yes' })));
  }
  // owe: כל החוב. now: על מה שכבר התקבל. next: על הזמנות חדשות שעוד לא התקבלו. תשלום מכסה קודם את מה שהתקבל
  function supplierDebt(s) {
    const items = supplierItems(s), bought = sum(items, 'amount'), got = sum(items.filter(i => i.auto || i.hand), 'amount');
    const paid = sum(rows('supplierPayments').filter(p => p.supplier === s.id), 'amount');
    const owe = bought - paid, now = Math.max(0, got - paid);
    return { bought, paid, owe, now, next: Math.max(0, owe - now) };
  }
  // תשלומים לספק, מהחדש לישן, ותמיד עם התאריך ליד. היתרה מהגיליון היא לא תשלום של יום מסוים
  const payDay = v => { const d = v ? new Date(String(v).slice(0, 10) + 'T12:00') : null; return d && !isNaN(d) ? `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}` : 'בלי תאריך'; };
  const isOpening = p => /^יתר/.test(String(p.what || '').trim());
  const paysOf = s => rows('supplierPayments').filter(p => p.supplier === s.id).sort((a, b) => isOpening(a) - isOpening(b) || String(b.date || '').localeCompare(String(a.date || '')));
  const lastPay = s => { const p = paysOf(s).find(x => !isOpening(x)); return p ? `<br>תשלום אחרון: <span class="ltr">${h.esc(m$(p.amount))}</span> · ${payDay(p.date)}` : ''; };
  const payList = s => { const l = paysOf(s); return l.length ? `<h3 style="margin:18px 0 8px">מה שילמת, ומתי</h3><div class="list" style="margin:0;padding:0">${l.map(p => `<a class="item" href="#/t/supplierPayments/${h.esc(p.id)}"><span class="item__main"><b>${isOpening(p) ? 'יתרה קודמת' : (p.date ? 'שולם ב-' + payDay(p.date) : 'שולם, בלי תאריך')}</b><small>${h.esc([p.method, p.what].filter(Boolean).join(' · '))}</small></span><span class="item__end"><span class="money ltr">${h.esc(m$(p.amount))}</span></span></a>`).join('')}</div>` : ''; };
  const isoToday = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const two = (now, next) => `<span class="vi-two"><span class="now"><b class="ltr">${h.esc(m$(now))}</b><small>התקבל</small></span><span><b class="ltr">${h.esc(m$(next))}</b><small>הזמנות חדשות</small></span></span>`;
  // חודש של שנה שנסגרה: הסכומים מהגיליון שמורים בענן (טבלת year_close), כי ההזמנות עצמן לא באפליקציה
  const closedYear = y => rows('year_close').find(c => +c.year === y);
  function monthStats(y, m) {
    const c = ((closedYear(y) || {}).months || [])[m];
    if (c) return { orders: [], count: c[0], sales: c[1], cost: c[2], general: 0, profit: c[1] - c[2], closed: true };
    const orders = rows('orders').filter(o => confirmed(o) && sameMonth(when(o, 'orderDate'), y, m));
    const sales = sum(orders, 'price');
    // דפים לפאדי שלא מחוברים למכירה נספרים לפי התאריך של הדף
    const sold = id => rows('orders').some(o => o.id === id && confirmed(o));
    const cost = sum(orders, costOf) + sum(fadiPages().filter(p => !sold(p.orderId) && sameMonth(when(p, 'date'), y, m)), 'cost');
    const general = sum(rows('purchases').filter(p => p.general && !p.order && sameMonth(when(p, 'date'), y, m)), 'amount');
    return { orders, count: orders.length, sales, cost: cost + general, general, profit: sales - cost - general };
  }
  const late = () => rows('orders').filter(o => !isRacheli(o) && ['בתפירה', 'מוכן להתקנה'].includes(o.status) && daysAgo(when(o, 'orderDate')) > LATE_DAYS);

  // ---------- מחירים מהמתפרה ----------
  function fadiCosts() { return pageCosts('פאדי', fadiPages().filter(p => !p.maker)) + pageCosts('מרסל', fadiPages().filter(p => p.maker === 'marcel')); }
  function pageCosts(who, list) {
    if (!list.length) return '';
    const missing = list.filter(p => !num(p.cost)).length;
    return `<style>.vi-cost{display:flex;align-items:center;gap:12px;cursor:default}.vi-cost .money-in{flex:none;width:124px;position:relative}.vi-cost .money-in input{width:100%;box-sizing:border-box;height:48px;padding:0 12px 0 34px;font:600 17px Heebo,sans-serif;color:var(--text);background:var(--bg);border:1.5px solid var(--line);border-radius:12px;text-align:right}.vi-cost .money-in b{position:absolute;left:13px;top:12px;color:var(--muted)}</style>
      <section class="section" data-vi-costs><div class="section__head"><h2>כמה עולה כל דף אצל ${who}</h2></div>
        <p class="muted" style="padding:0 20px;margin:0 0 10px">${missing ? `חסר מחיר ב-${missing} דפים. רושמים את הסכום ליד כל דף, והחוב מתעדכן לבד.` : 'לכל הדפים יש מחיר.'}</p>
        <div class="list">${list.map(p => { const d = new Date(p.date); return `<label class="item vi-cost">
          <span class="item__main"><b>${h.esc(p.customer || 'בלי שם לקוח')}</b><small>דף ${h.esc(p.num || '')}${p.date && !isNaN(d) ? ' · ' + d.toLocaleDateString('he-IL') : ''}${p.sentAt ? '' : ' · טיוטה'}</small></span>
          <span class="money-in"><input type="text" inputmode="decimal" dir="ltr" data-vi-cost="${h.esc(p.id)}" value="${h.esc(p.cost || '')}" placeholder="0" aria-label="מחיר לדף ${h.esc(p.num || '')}"><b>₪</b></span></label>`; }).join('')}</div></section>`;
  }
  let costDirty = false;
  // מציירים מחדש רק כשלא מקלידים במחיר אחר, כדי לא לסגור את המקלדת
  const costRefresh = () => setTimeout(() => {
    const a = document.activeElement;
    if (!costDirty || (a && a.matches && a.matches('[data-vi-cost]')) || !location.hash.startsWith('#/x/money')) return;
    costDirty = false;
    const top = window.scrollY; h.render(); window.scrollTo(0, top);
  }, 60);
  document.addEventListener('change', async e => {
    const el = e.target.closest && e.target.closest('[data-vi-cost]');
    if (!el) return;
    const p = rows('fadi_pad').find(x => x.id === el.dataset.viCost);
    if (!p) return;
    const v = el.value.replace(/[^\d.]/g, '');
    try { await h.save('fadi_pad', { ...p, cost: v ? num(v) : '' }); costDirty = true; h.toast('המחיר נשמר'); costRefresh(); }
    catch (err) { h.toast(err.message || 'השמירה נכשלה, נסה שוב'); }
  });
  document.addEventListener('focusout', e => { if (e.target.matches && e.target.matches('[data-vi-cost]')) costRefresh(); });

  // ---------- סימון "התקבל" בכרטיס הספק ----------
  function gotList(s) {
    const list = supplierItems(s).filter(i => !i.auto && i.amount > 0); if (!list.length) return '';
    return `<h3 style="margin-top:20px">הזמנות חדשות</h3><p class="muted" style="margin:0 0 6px">כשהזמנה עוברת ל"מוכן להתקנה" היא נחשבת לבד שהתקבלה. אפשר גם לסמן כאן.</p>
      ${list.map(i => `<div class="vi-got"><span><b>${h.esc(i.name)}</b><small>${h.esc(i.sub && i.sub !== i.name ? i.sub + ' · ' : '')}<span class="ltr">${h.esc(m$(i.amount))}</span></small></span>
        <button type="button" class="${i.hand ? 'on' : ''}" aria-pressed="${i.hand}" data-vi-got="${i.table}" data-id="${h.esc(i.id)}">${i.hand ? h.icon('check') : ''}התקבל</button></div>`).join('')}`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-vi-got]'); if (!b || b.disabled) return;
    const t = b.dataset.viGot, get = () => rows(t).find(x => x.id === b.dataset.id), r = get(); if (!r) return;
    const was = r.received || '', y = window.scrollY; b.disabled = true;
    const put = async v => { await h.save(t, { ...(get() || r), received: v }); h.render(); window.scrollTo(0, y); };
    try { await put(was === 'yes' ? '' : 'yes'); h.toast(was === 'yes' ? 'הסימון ירד' : 'סומן שהתקבל', async () => { try { await put(was); } catch (_) { h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); } }); }
    catch (_) { b.disabled = false; h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); }
  });
  const oweCss = document.createElement('style');
  oweCss.textContent = `.vi-two{display:flex;gap:14px;text-align:center}.vi-two>span{display:grid;gap:1px}.vi-two b{font-size:17px;white-space:nowrap}.vi-two small{font-size:13px;color:var(--muted);white-space:nowrap}.vi-two .now b,.vi-two .now small{color:#D11A2A}
    .vi-owe{padding:16px;margin:0 0 10px}.vi-owe .vi-two>span{flex:1}.vi-owe .vi-two b{font-size:26px}.vi-owe .vi-two small{font-size:15px}.vi-owe p{margin:10px 0 0;font-size:15px;text-align:center}
    .vi-got{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.vi-got>span{flex:1;min-width:0;display:grid}.vi-got b{font-size:17px;overflow-wrap:anywhere}.vi-got small{font-size:15px;color:var(--muted)}
    .vi-got button{flex:none;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-size:16px;font-weight:700;cursor:pointer}.vi-got button.on{background:#15803D;border-color:#15803D;color:#fff}.vi-got button .i{width:18px;height:18px}`;
  document.head.append(oweCss);

  // ---------- מסך הכסף ----------
  LazyApp.view('money', params => {
    const off = Math.min(0, parseInt(params.get('m') || '0', 10) || 0);
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + off);
    const y = base.getFullYear(), m = base.getMonth();
    const s = monthStats(y, m);
    const allOwed = rows('orders').filter(o => confirmed(o) && leftOf(o) > 0).sort((a, b) => leftOf(b) - leftOf(a));
    const owed = allOwed.filter(o => !isRacheli(o)), owedR = allOwed.filter(isRacheli);
    const monthR = s.orders.filter(isRacheli);
    const owedItem = o => { const c = custOf(o); return `<a class="item" href="#/t/orders/${h.esc(o.id)}">
          <span class="item__main"><b>${h.esc(c ? c.name : '')}</b><small>${o.fabric ? h.esc(o.fabric) + ' · ' : ''}${h.esc(o.status)}</small></span>
          <span class="item__end"><span class="money ltr">${h.esc(m$(leftOf(o)))}</span><small>מתוך <span class="ltr">${h.esc(m$(o.price))}</span></small></span></a>`; };
    const sups = rows('suppliers').map(x => ({ x, ...supplierDebt(x) })).sort((a, b) => b.owe - a.owe);
    const history = Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return { d, ...monthStats(d.getFullYear(), d.getMonth()) }; });

    return `${h.top('כסף', 'רווחים, מי חייב לך ולמי אתה חייב')}
      <div class="chips" style="align-items:center">
        <a class="chip-btn" href="#/x/money?m=${off - 1}" aria-label="חודש קודם">${h.icon('back')}</a>
        <b style="flex:1;text-align:center;font-size:18px">${MONTHS[m]} ${y}<br><small class="muted" style="font-size:15px;font-weight:500">${hebMonths(y, m)}</small></b>
        ${off < 0 ? `<a class="chip-btn" href="#/x/money?m=${off + 1}" aria-label="חודש הבא" style="transform:scaleX(-1)">${h.icon('back')}</a>` : '<span style="width:48px"></span>'}
      </div>
      <div style="padding:0 20px 14px"><a class="btn btn--ghost btn--sm" style="width:100%;max-width:420px;margin:0 auto;display:flex" href="#/x/year?y=${y}">סיכום שנת ${y}</a></div>
      <div class="kpis">
        <div class="kpi"><b class="ltr">${m$(s.profit)}</b><span>רווח החודש</span></div>
        <div class="kpi"><b class="ltr" style="font-size:18px">${m$(s.sales)}</b><span>מכירות</span></div>
        <div class="kpi"><b class="ltr" style="font-size:18px">${m$(s.cost)}</b><span>קניות מספקים</span></div>
        <div class="kpi"><b style="font-size:18px">${s.count}</b><span>הזמנות שנסגרו</span></div>
      </div>

      <section class="section"><div class="section__head"><h2>לקוחות שעוד חייבים לך · <span class="ltr">${m$(sum(owed, leftOf))}</span></h2></div>
        <div class="list">${owed.length ? owed.map(owedItem).join('') : '<div class="empty"><b>כולם שילמו</b>אין לקוח שחייב לך כסף.</div>'}</div></section>
      ${owedR.length || monthR.length ? `<section class="section" id="vi-racheli"><div class="section__head"><h2>רחלי, סניף הצפון · <span class="ltr">${m$(sum(owedR, leftOf))}</span></h2></div>
        <p class="muted" style="padding:0 20px;margin:0 0 10px">הסכום שנשאר לקבל דרך רחלי. החודש: ${monthR.length} הזמנות, מכירות <span class="ltr">${m$(sum(monthR, 'price'))}</span>, קניות <span class="ltr">${m$(sum(monthR, costOf))}</span>.</p>
        <div class="list">${owedR.map(owedItem).join('')}</div></section>` : ''}

      <section class="section"><div class="section__head"><h2>לשלם למתפרה ולספקים</h2><a href="#/t/supplierPayments/new">+ תשלום</a></div>
        ${sups.length ? `<div class="card vi-owe">${two(sum(sups, 'now'), sum(sups, 'next'))}<p class="muted">באדום: על הזמנות שכבר קיבלת. לידו: על הזמנות שעוד לא הגיעו.</p></div>` : ''}
        <div class="list">${sups.length ? sups.map(x => `<a class="item" href="#/t/suppliers/${h.esc(x.x.id)}">
          <span class="item__main"><b>${h.esc(x.x.name)}</b><small>קנית <span class="ltr">${h.esc(m$(x.bought))}</span> · שילמת <span class="ltr">${h.esc(m$(x.paid))}</span>${lastPay(x.x)}</small></span>
          <span class="item__end">${x.owe > 0 ? two(x.now, x.next) : `<span class="money ltr" style="color:var(--c-green)">${h.esc(x.owe < 0 ? 'זכות ' + m$(-x.owe) : 'מאוזן')}</span>`}</span></a>`).join('') : '<div class="empty"><b>עוד אין ספקים</b>הוסף ספק כדי לעקוב אחרי מה שאתה חייב לו.</div>'}</div></section>
      ${fadiCosts()}

      <section class="section"><div class="section__head"><h2>12 החודשים האחרונים</h2></div>
        <div class="list">${history.map(r => `<a class="item" href="#/x/money?m=${-history.indexOf(r)}">
          <span class="item__main"><b>${MONTHS[r.d.getMonth()]} ${r.d.getFullYear()} · ${hebMonths(r.d.getFullYear(), r.d.getMonth())}</b><small>${r.count} הזמנות · מכירות <span class="ltr">${h.esc(m$(r.sales))}</span></small></span>
          <span class="item__end"><span class="money ltr">${h.esc(m$(r.profit))}</span><small>רווח</small></span></a>`).join('')}</div></section>
      <p class="muted" style="padding:0 20px 120px">${s.closed ? 'הסכומים של החודש הזה הם מהגיליון, אחרי סגירת השנה. ' : ''}החודש נקבע לפי תאריך ההזמנה. נספרות הזמנות שהלקוח שילם עליהן מקדמה, או שהגיעו לתפירה. הרווח הוא המכירות פחות הקניות מספקים והמחירים של הדפים מהמתפרה.${s.general ? ` החודש נכללות גם הוצאות כלליות, כמו אביזרים: <span class="ltr">${m$(s.general)}</span>.` : ''}</p>`;
  });

  // ---------- סיכום שנה ----------
  LazyApp.view('year', params => {
    const now = new Date(), FIRST = 2026, y = Math.min(now.getFullYear(), Math.max(FIRST, parseInt(params.get('y'), 10) || now.getFullYear()));
    const last = y === now.getFullYear() ? now.getMonth() : 11, shut = y < now.getFullYear();
    const list = Array.from({ length: last + 1 }, (_, m) => ({ m, ...monthStats(y, m) }));
    const t = k => sum(list, k), top = Math.max(1, ...list.map(x => x.sales)), best = list.slice().sort((a, b) => b.profit - a.profit)[0];
    const open = rows('orders').filter(o => confirmed(o) && leftOf(o) > 0 && when(o, 'orderDate').getFullYear() === y).sort((a, b) => leftOf(b) - leftOf(a));
    const back = m => (y - now.getFullYear()) * 12 + m - now.getMonth();
    return `<style>.vi-bar{display:block;height:8px;border-radius:4px;background:var(--line);margin-top:8px;overflow:hidden}.vi-bar i{display:block;height:100%;background:var(--accent);border-radius:4px}</style>
      ${h.top('סיכום שנה', shut ? 'השנה נסגרה' : 'השנה הנוכחית')}
      <div class="chips" style="align-items:center">
        ${y > FIRST ? `<a class="chip-btn" href="#/x/year?y=${y - 1}" aria-label="שנה קודמת">${h.icon('back')}</a>` : '<span style="width:48px"></span>'}
        <b style="flex:1;text-align:center;font-size:22px">${y}</b>
        ${shut ? `<a class="chip-btn" href="#/x/year?y=${y + 1}" aria-label="שנה הבאה" style="transform:scaleX(-1)">${h.icon('back')}</a>` : '<span style="width:48px"></span>'}
      </div>
      <div class="kpis">
        <div class="kpi"><b class="ltr" style="font-size:24px">${m$(t('profit'))}</b><span>רווח השנה</span></div>
        <div class="kpi"><b class="ltr" style="font-size:18px">${m$(t('sales'))}</b><span>מכירות</span></div>
        <div class="kpi"><b class="ltr" style="font-size:18px">${m$(t('cost'))}</b><span>קניות מספקים</span></div>
        <div class="kpi"><b style="font-size:18px">${t('count')}</b><span>הזמנות</span></div>
      </div>
      ${best && best.profit > 0 ? `<p class="muted" style="padding:12px 20px 0">החודש הכי חזק: <b>${MONTHS[best.m]}</b>, רווח <span class="ltr">${m$(best.profit)}</span><br>ממוצע להזמנה: <span class="ltr">${m$(Math.round(t('sales') / Math.max(1, t('count'))))}</span></p>` : '<p class="muted" style="padding:12px 20px 0">השנה רק התחילה. הסכומים יתמלאו לבד עם ההזמנות הראשונות.</p>'}
      <section class="section"><div class="section__head"><h2>חודש אחרי חודש</h2></div>
        <div class="list">${list.map(x => `<a class="item" href="#/x/money?m=${back(x.m)}"><span class="item__main"><b>${MONTHS[x.m]}</b><small>${x.count} הזמנות · מכירות <span class="ltr">${h.esc(m$(x.sales))}</span></small><span class="vi-bar"><i style="width:${Math.round(x.sales / top * 100)}%"></i></span></span>
          <span class="item__end"><span class="money ltr">${h.esc(m$(x.profit))}</span><small>רווח</small></span></a>`).join('')}</div></section>
      <section class="section"><div class="section__head"><h2>עוד לא שולם על הזמנות ${y} · <span class="ltr">${m$(sum(open, leftOf))}</span></h2></div>
        <div class="list">${open.length ? open.map(o => `<a class="item" href="#/t/orders/${h.esc(o.id)}"><span class="item__main"><b>${h.esc((custOf(o) || {}).name || '')}</b><small>${h.esc(o.status)}</small></span><span class="item__end"><span class="money ltr">${h.esc(m$(leftOf(o)))}</span></span></a>`).join('') : '<div class="empty"><b>אין חובות פתוחים</b>אין הזמנה מהשנה הזאת שמחכה לתשלום.</div>'}</div></section>
      <p class="muted" style="padding:0 20px 120px">${closedYear(y) ? `ינואר עד ${MONTHS[closedYear(y).months.length - 1]}: הסכומים מהגיליון. ${MONTHS[closedYear(y).months.length] || ''} מתעדכן לפי ההזמנות באפליקציה. חובות ישנים יותר מופיעים בגיליון, בלשונית "סיכום ${y}". ` : ''}הזמנה נספרת בשנה שבה היא נרשמה, גם אם התשלום הגיע אחר כך.</p>`;
  });

  // ---------- תוספות למסכים של המנוע ----------
  function card(html, cls) { const d = document.createElement('section'); d.className = 'card set vi-extra ' + (cls || ''); d.innerHTML = html; return d; }
  const line = (label, value, style) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0"><span>${label}</span><b class="ltr" style="${style || ''}">${value}</b></div>`;

  // הודעה מסודרת ללקוח: הצעת מחיר או אישור הזמנה, בוואטסאפ או במייל
  const fmtDay = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }); };
  const fmtTime = v => /T\d\d:\d\d|\s\d\d:\d\d/.test(String(v || '')) ? ' בשעה ' + new Date(v).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
  const sizeLines = o => String(o.sizes || '').split('\n').map(s => s.trim()).filter(Boolean);
  // מספר רץ לכל הזמנה (גם להצעת המחיר), החל מ-1001. נקבע בפעם הראשונה שפותחים את ההזמנה
  const numTxt = o => (o.num ? ` מס׳ ${o.num}` : '');
  function ensureNum(o) {
    if (o.num) return;
    o.num = Math.max(1000, ...rows('orders').map(x => num(x.num))) + 1;
    h.save('orders', { ...o }).catch(() => { delete o.num; });
  }
  function customerMsg(kind, o, c) {
    const L = [`שלום ${c && c.name ? c.name : ''},`.replace(' ,', ','), 'כאן וי וילונות.'];
    const price = num(o.price), paid = num(o.paid), left = leftOf(o);
    const sizes = sizeLines(o).map(s => `• ${s}`);
    const terms = window.ViQuote ? ViQuote.termLines() : [];
    if (kind === 'quote') {
      L.push('תודה שפנית אלינו. הנה הצעת המחיר שלך:', '', `*הצעת מחיר${numTxt(o)}*`);
      if (o.fabric) L.push(`סוג בד: ${o.fabric}`);
      if (sizes.length) L.push('מידות:', ...sizes);
      if (price) { L.push(`מחיר: ${m$(price)}`); if (paid) L.push(`שולם: ${m$(paid)}${o.payMethod ? ` (${o.payMethod})` : ''}`, `נשאר לתשלום: ${m$(left)}`); }
      if (terms.length) L.push('', '*תנאים*', ...terms);
      L.push('', 'כדי לאשר את ההזמנה, אפשר פשוט להשיב להודעה הזו.');
    } else {
      L.push('ההזמנה שלך התקבלה. תודה שבחרת בנו!', '', `*אישור הזמנה${numTxt(o)}*`);
      if (o.fabric) L.push(`סוג בד: ${o.fabric}`);
      if (sizes.length) L.push('מידות:', ...sizes);
      if (o.orderDate) L.push(`תאריך ההזמנה: ${fmtDay(o.orderDate)}`);
      L.push(o.install ? `התקנה: ${fmtDay(o.install)}${fmtTime(o.install)}` : 'מועד ההתקנה: נתאם איתך בהמשך');
      if (price) { L.push('', `סה״כ: ${m$(price)}`); if (paid) L.push(`שולם: ${m$(paid)}${o.payMethod ? ` (${o.payMethod})` : ''}`); L.push(`נשאר לתשלום: ${m$(left)}`); }
    }
    L.push('', 'לכל שאלה, אנחנו כאן.', 'וי וילונות');
    return L.join('\n');
  }
  const waLink = (c, text) => `https://wa.me/${c && c.phone ? intl(c.phone) : ''}?text=${encodeURIComponent(text)}`;
  const mailLink = (c, kind, o, text) => `mailto:${c && c.email ? encodeURIComponent(c.email) : ''}?subject=${encodeURIComponent((kind === 'quote' ? 'הצעת מחיר' : 'אישור הזמנה') + numTxt(o) + ' – וי וילונות')}&body=${encodeURIComponent(text.replace(/\*/g, '').replace(/\n/g, '\r\n'))}`;
  function sendCard(o, c) {
    const kind = confirmed(o) || o.status === 'שולם' ? 'order' : 'quote';
    const el = card('', 'vi-send');
    el.dataset.order = o.id;
    paintSend(el, o, c, kind);
    return el;
  }
  function paintSend(el, o, c, kind) {
    const text = customerMsg(kind, o, c);
    const tab = (k, label) => `<button type="button" class="chip-btn" data-vi-kind="${k}" aria-pressed="${k === kind}" style="${k === kind ? 'background:var(--accent);color:#fff;border-color:var(--accent)' : ''}">${label}</button>`;
    const warn = [];
    if (kind === 'quote' && !num(o.price)) warn.push('עוד לא הכנסת מחיר להזמנה.');
    if (!c || !c.phone) warn.push('ללקוח אין טלפון. וואטסאפ ייפתח, ותבחר לבד למי לשלוח.');
    if (!c || !c.email) warn.push('ללקוח אין מייל. אפשר להוסיף אותו בכרטיס הלקוח.');
    const after = String(o.photoAfter || '').split('\n').filter(Boolean).length;
    const signed = o.signature ? `נחתם ${new Date(o.signedAt || Date.now()).toLocaleDateString('he-IL')}` : '';
    el.innerHTML = `<h3>שליחה ללקוח${o.num ? ` <span class="muted" style="font-weight:600;font-size:15px">· הזמנה מס׳ ${o.num}</span>` : ''}</h3>
      <div class="btn-row" style="margin:0 0 10px;flex-wrap:wrap">${tab('quote', 'הצעת מחיר')}${tab('order', 'אישור הזמנה')}</div>
      <div style="white-space:pre-wrap;background:var(--surface-2,#F4F2EE);border-radius:12px;padding:12px 14px;font-size:15px;line-height:1.6">${h.esc(text).replace(/\*(.+?)\*/g, '<b>$1</b>')}</div>
      ${warn.length ? `<p class="muted" style="margin:8px 0 0;font-size:14px">${warn.map(h.esc).join('<br>')}</p>` : ''}
      <div class="btn-row" style="margin:12px 0 0;flex-wrap:wrap">
        <a class="btn btn--primary btn--sm" target="_blank" rel="noopener" href="${h.esc(waLink(c, text))}">${h.icon('chat')}שליחה בוואטסאפ</a>
        <a class="btn btn--ghost btn--sm" href="${h.esc(mailLink(c, kind, o, text))}">${h.icon('mail')}שליחה במייל</a>
        ${window.ViQuote ? `<button type="button" class="btn btn--ghost btn--sm" data-vi-pdf="${kind}">${h.icon('download')}קובץ PDF עם הלוגו</button>` : ''}
      </div>
      <div class="btn-row" style="margin:10px 0 0;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--line)">
        ${window.ViSign ? `<button type="button" class="btn btn--ghost btn--sm" data-vi-sign>${h.icon('edit')}${signed ? `${signed} · חתימה מחדש` : 'חתימת הלקוח על ההזמנה'}</button>` : ''}
        ${after ? `<button type="button" class="btn btn--ghost btn--sm" data-vi-after>${h.icon('camera')}שליחת ${after > 1 ? after + ' תמונות' : 'התמונה'} אחרי ההתקנה</button>` : ''}
      </div>`;
  }

  // שליחת התמונות של "אחרי ההתקנה" ללקוח, עם הודעת תודה.
  // בטלפון: נפתח תפריט השיתוף עם התמונות עצמן (בוחרים וואטסאפ ואת הלקוח). במחשב: וואטסאפ עם קישורים לתמונות.
  async function sendAfterPhotos(o, c) {
    const urls = String(o.photoAfter || '').split('\n').map(s => s.trim()).filter(Boolean);
    const text = [`שלום ${c && c.name ? c.name : ''},`.replace(' ,', ','), 'כאן וי וילונות.', 'ההתקנה הסתיימה, והנה התמונות של הבית שלך.', 'תודה שבחרת בנו! נשמח לשמוע שאתם נהנים, ונשמח גם להמלצה לחברים.', '', 'וי וילונות · מלבישים לך בית'].join('\n');
    const phone = matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare) {
      h.toast('מכין את התמונות...');
      const files = await Promise.all(urls.map(async (u, i) => {
        const b = await (await fetch(u)).blob();
        return new File([b], `וי-וילונות-${i + 1}.jpg`, { type: b.type || 'image/jpeg' });
      }));
      if (navigator.canShare({ files })) {
        // בוואטסאפ הטקסט נשלח רק עם חלק מהטלפונים, לכן מעתיקים אותו גם ללוח
        try { await navigator.clipboard.writeText(text); } catch { /* לא חובה */ }
        await navigator.share({ files, text });
        return;
      }
    }
    const withLinks = text + '\n\n' + urls.filter(u => /^https?:/.test(u)).join('\n');
    window.open(`https://wa.me/${c && c.phone ? intl(c.phone) : ''}?text=${encodeURIComponent(withLinks)}`, '_blank', 'noopener');
  }
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-vi-after]'), s = e.target.closest('[data-vi-sign]');
    if (!a && !s) return;
    const el = (a || s).closest('.vi-send');
    const o = rows('orders').find(x => x.id === el.dataset.order);
    if (!o) return;
    if (s) { ViSign.open(o, custOf(o)); return; }
    a.disabled = true;
    try { await sendAfterPhotos(o, custOf(o)); }
    catch (err) { if (err && err.name !== 'AbortError') h.toast('לא הצלחתי לשלוח את התמונות'); }
    finally { a.disabled = false; }
  });
  // לשימוש בקובץ ה-PDF
  window.ViOrder = { supplierDebt, monthStats, confirmed, sizeLines, fmtDay, fmtTime, hebDate, leftOf, custOf, isRacheli, money: m$ };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-vi-pdf]');
    if (!b || !window.ViQuote) return;
    const o = rows('orders').find(x => x.id === b.closest('.vi-send').dataset.order);
    if (!o) return;
    b.disabled = true;
    try { await ViQuote.sendPdf(b.dataset.viPdf, o, custOf(o)); }
    catch (err) { if (err && err.name !== 'AbortError') h.toast('לא הצלחתי ליצור את הקובץ'); }
    finally { b.disabled = false; }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vi-kind]');
    if (!b) return;
    const el = b.closest('.vi-send');
    const o = rows('orders').find(x => x.id === el.dataset.order);
    if (o) paintSend(el, o, custOf(o), b.dataset.viKind);
  });

  function enhance() {
    const app = document.querySelector('#app .app');
    if (!app || app.querySelector('.vi-extra')) return;
    const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
    const anchor = app.querySelector('.actions');
    // תשלום חדש לספק: התאריך של היום כבר כתוב, ואפשר לשנות
    if (parts[1] === 'supplierPayments' && parts[2] === 'new') { const d = app.querySelector('input[name="date"]'); if (d && !d.value) d.value = isoToday(); }

    // כרטיס הזמנה: רווח, יתרה, וואטסאפ עם הסכום, וכפתור "שילם הכל"
    if (parts[0] === 't' && parts[1] === 'orders' && parts[2] && !parts[3] && anchor) {
      const o = rows('orders').find(x => x.id === parts[2]);
      if (!o) return;
      ensureNum(o);
      const cost = costOf(o), profit = num(o.price) - cost, left = leftOf(o);
      const c = custOf(o);
      const msg = `שלום ${c ? c.name : ''}, כאן וי וילונות.\nסה״כ: ${m$(o.price)}\nשולם: ${m$(o.paid)}${o.payMethod ? ` (${o.payMethod})` : ''}\nנשאר לתשלום: ${m$(left)}\nתודה!`;
      const lateBy = !isRacheli(o) && ['בתפירה', 'מוכן להתקנה'].includes(o.status) ? daysAgo(when(o, 'orderDate')) : 0;
      const moneyCard = card(`<h3>הכסף בהזמנה</h3>
        ${line('מחיר ללקוח', m$(o.price))}
        ${line('קניות מספקים', m$(cost))}
        ${line('רווח', m$(profit), `color:var(--c-${profit >= 0 ? 'green' : 'red'});font-size:20px`)}
        ${num(o.price) ? line('נשאר לגבות', m$(left), left > 0 ? 'color:var(--c-red)' : '') : ''}
        ${lateBy > LATE_DAYS ? `<p style="color:var(--c-red);margin:8px 0 0"><b>עברו ${lateBy} ימים מההזמנה.</b> הבטחת עד ${LATE_DAYS} ימי הספקה.</p>` : ''}
        <div class="btn-row" style="margin:12px 0 0;flex-wrap:wrap">
          <a class="btn btn--ghost btn--sm" href="#/t/purchases/new?order=${encodeURIComponent(o.id)}">${h.icon('plus')}קנייה מספק</a>
          ${confirmed(o) && left > 0 && c && c.phone ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/${intl(c.phone)}?text=${encodeURIComponent(msg)}">${h.icon('chat')}שליחת יתרה בוואטסאפ</a>` : ''}
          ${confirmed(o) && left > 0 ? `<button class="btn btn--primary btn--sm" data-vi-paid="${h.esc(o.id)}">${h.icon('check')}הלקוח שילם הכל</button>` : ''}
        </div>`);
      anchor.after(moneyCard);
      anchor.after(sendCard(o, c));
    }

    // כרטיס ספק: כמה קנית, כמה שילמת, כמה נשאר
    if (parts[0] === 't' && parts[1] === 'suppliers' && parts[2] && !parts[3] && anchor) {
      const s = rows('suppliers').find(x => x.id === parts[2]);
      if (!s) return;
      const d = supplierDebt(s);
      anchor.after(card(`<h3>החשבון עם ${h.esc(s.name)}</h3>
        ${line('סך כל הקניות', m$(d.bought))}
        ${line('שילמת לו', m$(d.paid))}
        ${d.owe > 0 ? line('לשלם על מה שהתקבל', m$(d.now), 'color:#D11A2A;font-size:20px') + line('על הזמנות חדשות, עוד לא התקבלו', m$(d.next), 'font-size:20px') + line('סך הכל', m$(d.owe))
          : line(d.owe ? 'יש לך אצלו זכות' : 'אתה חייב לו', m$(Math.abs(d.owe)), 'color:var(--c-green);font-size:20px')}
        <div class="btn-row" style="margin:12px 0 0"><a class="btn btn--primary btn--sm" href="#/t/supplierPayments/new?supplier=${encodeURIComponent(s.id)}">${h.icon('plus')}רישום תשלום</a></div>${payList(s)}${gotList(s)}`));
    }

    // כרטיס לקוח: כמה קנה בסך הכל וכמה עוד חייב
    if (parts[0] === 't' && parts[1] === 'customers' && parts[2] && !parts[3] && anchor) {
      const list = rows('orders').filter(o => o.customer === parts[2] && confirmed(o));
      if (!list.length) return;
      const left = sum(list, leftOf);
      anchor.after(card(`<h3>הלקוח במספרים</h3>${line('קנה בסך הכל', m$(sum(list, 'price')))}${line('עוד חייב', m$(left), left > 0 ? 'color:var(--c-red)' : 'color:var(--c-green)')}`));
    }

    // מסך הבית: התראה על הזמנות שעוברות 21 יום, ורווח החודש
    if (!parts.length) {
      const gp = app.querySelector('.greet p');
      if (gp && !gp.dataset.heb) { gp.dataset.heb = '1'; gp.textContent += ' · ' + hebDate(new Date()); }
      const kpis = app.querySelector('.kpis');
      if (!kpis) return;
      const now = new Date(); const s = monthStats(now.getFullYear(), now.getMonth());
      const lateList = late();
      const wrap = document.createElement('div'); wrap.className = 'vi-extra';
      wrap.innerHTML = `<a class="card set" href="#/x/money" style="display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit">
          <span><small class="muted">רווח החודש</small><br><b class="ltr" style="font-size:28px;color:var(--accent)">${m$(s.profit)}</b></span>
          <span class="muted" style="text-align:left">מכירות <span class="ltr">${m$(s.sales)}</span><br>לגבות <span class="ltr">${m$(sum(rows('orders').filter(confirmed), leftOf))}</span><br>לשלם לספקים <b class="ltr" style="color:#D11A2A">${m$(sum(rows('suppliers'), s => supplierDebt(s).now))}</b><br>על הזמנות חדשות <span class="ltr">${m$(sum(rows('suppliers'), s => supplierDebt(s).next))}</span></span></a>
        ${window.ViParts ? ViParts.homeHtml() : ''}
        ${lateList.length ? `<section class="section"><div class="section__head"><h2 style="color:var(--c-red)">עברו ${LATE_DAYS} יום ועוד לא הותקנו</h2></div><div class="list">${lateList.map(o => h.itemHtml(h.table('orders'), o)).join('')}</div></section>` : ''}`;
      kpis.after(wrap);
      // בענן, בכניסה הראשונה: מוסיפים לבד את שמות הספקים (פאדי, אלי, מרסל)
      const C = window.APP_CONFIG || {};
      if (C.supabaseUrl && window.IMPORT_DATA && !rows('suppliers').length && !seeding) {
        seeding = true;
        Promise.all((window.IMPORT_DATA.rows.suppliers || []).map(s => h.save('suppliers', { ...s }).catch(() => null))).then(() => h.render());
      }
    }
  }
  let seeding = false;

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-vi-paid]');
    if (!b) return;
    const o = rows('orders').find(x => x.id === b.dataset.viPaid);
    if (!o) return;
    const before = { ...o };
    try {
      await h.save('orders', { ...o, paid: num(o.price), status: 'שולם' });
      h.render();
      h.toast('סומן ששולם הכל', async () => { await h.save('orders', before); h.render(); });
    } catch (err) { h.toast(err.message || 'העדכון נכשל'); }
  });

  // לחיצה על תמונה בכרטיס פותחת אותה במסך מלא
  const lbCss = document.createElement('style');
  lbCss.textContent = `dl.fields img{cursor:zoom-in}
  .vi-lb{position:fixed;inset:0;z-index:900;background:rgba(10,10,12,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out}
  .vi-lb img{max-width:100%;max-height:100%;border-radius:12px;object-fit:contain}
  .vi-lb button{position:absolute;top:calc(14px + env(safe-area-inset-top));left:14px;width:48px;height:48px;border-radius:50%;border:0;background:#fff;color:#1A1A1F;font-size:26px;line-height:1;cursor:pointer}`;
  document.head.append(lbCss);
  document.addEventListener('click', e => {
    const img = e.target.closest('dl.fields img');
    if (!img) return;
    const lb = document.createElement('div');
    lb.className = 'vi-lb';
    lb.innerHTML = `<button type="button" aria-label="סגירה">×</button><img alt="" src="${h.esc(img.src)}">`;
    const close = () => { lb.remove(); document.removeEventListener('keydown', esc); };
    const esc = k => { if (k.key === 'Escape') close(); };
    lb.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    document.body.append(lb);
  });

  new MutationObserver(enhance).observe(document.getElementById('app'), { childList: true });
  enhance();
})();
