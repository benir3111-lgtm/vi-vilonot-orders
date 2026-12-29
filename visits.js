// לו״ז להצעת מחיר: רושמים לכל יום רק את שמות המשפחה. לחיצה על משפחה פותחת הזמנה חדשה על השם שלה,
// ואחרי הביקור מסמנים בוצע או לא בוצע.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const T = 'visits', esc = h.esc;
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const rows = t => h.rows[t] || [];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const norm = s => String(s || '').trim().replace(/\s+/g, ' ');
  const custOf = o => rows('customers').find(c => c.id === o.customer) || {};
  const orderOf = v => (v.order && rows('orders').find(o => o.id === v.order)) || null;
  const byId = id => rows(T).find(v => v.id === id);

  // הביקורים של היום: מה שנרשם כאן, ועוד הזמנות שכבר נקבע להן ביקור מדידה לאותו יום
  function visitsOf(day) {
    const mine = rows(T).filter(v => v.date === day).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || (a.n || 0) - (b.n || 0));
    const linked = new Set(mine.map(v => v.order).filter(Boolean));
    const fromOrders = rows('orders').filter(o => o.visit && o.status !== 'לא רלוונטי' && !linked.has(o.id) && ymd(new Date(o.visit)) === day)
      .map(o => ({ id: o.id, fromOrder: true, order: o.id, name: custOf(o).name || 'לקוח', pos: o.visitPos, state: o.visitState || '', time: new Date(o.visit).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) }));
    const list = fromOrders.concat(mine).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    // סדר שנקבע ביד קודם לשעות, ומי שנוסף אחר כך נכנס בסוף. הסדר נשמר עם התאריך, כך שביקור שעבר יום לא גורר מקום ישן
    const at = v => { const m = String(v.pos || '').split('#'); return m[0] === day && m[1] ? +m[1] : 1e6; };
    return list.map((v, i) => [at(v), i, v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  }

  const css = document.createElement('style');
  css.textContent = `
  .vs{padding:0}
  .vs-days{display:flex;gap:8px;overflow-x:auto;margin:12px -16px 0;padding:2px 16px 6px;scrollbar-width:none}
  .vs-days::-webkit-scrollbar{display:none}
  .vs-days a{flex:none;display:grid;justify-items:center;gap:2px;min-width:64px;padding:8px 10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--text);text-decoration:none;font-weight:700;font-size:14px}
  .vs-days a.on{background:var(--accent);color:var(--on-accent);border-color:transparent}
  .vs-days a i{font-style:normal;font-size:12px;opacity:.75}
  .vs-days label{flex:none;display:grid;place-items:center;min-width:64px;padding:0 10px;border:1px dashed var(--line);border-radius:14px;font-size:13px;color:var(--muted);position:relative;cursor:pointer}
  .vs-days label input{position:absolute;inset:0;opacity:0;cursor:pointer}
  .vs-add{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:14px}
  .vs-add input{width:100%;min-width:0;min-height:52px;padding:8px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--surface);color:inherit;font:inherit;font-size:18px}
  .vs-add input:focus{border-color:var(--accent);outline:none}
  .vs-card{display:block;padding:14px 16px;margin:12px 0 0}
  .vs-head{display:flex;gap:12px;align-items:center}
  .vs-head>span{flex:none;width:34px;height:34px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-weight:800}
  .vs-head b{flex:1;min-width:0;font-size:20px;overflow-wrap:anywhere}
  .vs-head b small{display:block;font-size:15px;font-weight:500;color:var(--muted)}
  .vs-rm{flex:none;width:44px;height:44px;border:0;background:none;color:var(--muted);display:grid;place-items:center;cursor:pointer}
  .vs-rm .i{width:20px;height:20px}
  .vs-open{width:100%;margin-top:12px;justify-content:center}
  .vs-mark{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
  .vs-mark button{min-height:48px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px;font-weight:700;color:var(--muted);cursor:pointer}
  .vs-mark button.on{background:#15803D;border-color:#15803D;color:#fff}.vs-mark button.no.on{background:#D11A2A;border-color:#D11A2A}
  .vs-info{display:block;margin-top:8px;font-size:16px;color:var(--muted)}
  .vs-acts{display:flex;gap:8px;margin-top:10px}.vs-acts .btn{flex:1 1 0;min-width:0;justify-content:center}
  .vs-more{margin-top:10px;padding-top:4px;border-top:1px solid var(--line)}.vs-more summary{padding:10px 0;font-size:15px;font-weight:700;color:var(--muted);cursor:pointer}
  .vs-more input{width:100%;min-height:48px;margin-bottom:8px;padding:8px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:inherit;font:inherit;font-size:16px}
  .vs-move{margin-top:10px;padding:12px;border-radius:12px;background:var(--surface-2,#F4F2EE)}.vs-move b{display:block;margin-bottom:8px;font-size:16px}
  .vs-move>div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
  .vs-move button,.vs-move label{position:relative;display:grid;align-content:center;justify-items:center;min-height:52px;padding:4px 2px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-size:15px;font-weight:700;line-height:1.2;text-align:center;cursor:pointer}
  .vs-move i{font-style:normal;font-size:13px;font-weight:500;color:var(--muted)}
  .vs-move input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
  .vs-pbtn{width:100%;margin-top:10px;justify-content:center}
  .vs-paste{display:block;margin:12px 0 0;padding:16px}.vs-paste h3{margin:0 0 8px;font-size:19px}.vs-paste p{margin:0 0 10px;font-size:16px;color:var(--muted)}
  .vs-paste textarea,.vs-paste input{width:100%;min-width:0;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:inherit;font:inherit;font-size:16px}
  .vs-paste textarea{min-height:130px;line-height:1.5;resize:vertical}
  .vs-paste textarea:focus,.vs-paste input:focus{border-color:var(--accent);outline:none}
  .vs-pr{display:grid;gap:6px;padding:12px 0;border-top:1px solid var(--line)}
  .vs-pr>div{display:grid;grid-template-columns:72px minmax(0,1fr);align-items:center;gap:8px;font-size:15px;font-weight:700;color:var(--muted)}
  .vs-pr>div.vs-pt{grid-template-columns:minmax(0,1fr) 44px;color:var(--text);font-size:17px}
  .vs-pr .vs-bad input{border-color:#D11A2A}.vs-pr em{font-style:normal;font-size:15px;font-weight:700;color:#D11A2A}
  .vs-pacts{display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:10px}.vs-pacts .btn{justify-content:center}
  .vs-note1{display:block;margin-top:8px;padding:10px 12px;border-radius:12px;background:var(--surface-2,#F4F2EE);font-size:16px;white-space:pre-wrap;overflow-wrap:anywhere}
  .vs-obtn{width:100%;margin-top:10px;justify-content:center}
  .vs-order{display:block;margin:12px 0 0;padding:16px}.vs-order h3{margin:0 0 4px;font-size:19px}.vs-order>p{margin:0 0 12px;font-size:16px;color:var(--muted)}
  .vs-order ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}
  .vs-order li{display:flex;align-items:center;gap:10px;min-height:64px;padding:6px 10px;border:1.5px solid var(--line);border-radius:16px;background:var(--surface);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;position:relative}
  .vs-order li.drag{z-index:5;border-color:var(--accent);box-shadow:0 10px 24px rgba(0,0,0,.18);cursor:grabbing}
  .vs-order li>span{flex:none;width:32px;height:32px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-weight:800}
  .vs-order li b{flex:1;min-width:0;font-size:18px;overflow-wrap:anywhere;line-height:1.25}.vs-order li small{display:block;font-size:14px;font-weight:500;color:var(--muted)}
  .vs-order li button{flex:none;width:44px;height:44px;padding:0;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);display:grid;place-items:center;cursor:pointer}
  .vs-order li button:disabled{opacity:.3}.vs-order li svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
  .vs-order li .vs-grip{flex:none;color:var(--muted)}
  .vs-empty{margin:18px 0;text-align:center;color:var(--muted)}
  .vs-note{margin:8px 0 0;padding:10px 12px;border-radius:12px;background:var(--surface-2,#F4F2EE);font-size:15px}
  `;
  document.head.append(css);

  const newHref = v => `#/t/orders/new?status=${encodeURIComponent('הצעת מחיר')}&visitId=${encodeURIComponent(v.id)}`;
  // לא בוצע: בוחרים יום חדש, והביקור עובר אליו כמו שהוא
  function moveHtml(v) {
    const from = v.date || (v.fromOrder && ymd(new Date((orderOf(v) || {}).visit))), ref = `data-id="${esc(v.id)}" ${v.fromOrder ? 'data-o' : ''}`, out = [];
    for (let i = 1; out.length < 3; i++) {
      const x = today(); x.setDate(x.getDate() + i);
      if (x.getDay() !== 6 && ymd(x) !== from) out.push(`<button type="button" data-vs-to="${ymd(x)}" ${ref}>${i === 1 ? 'מחר' : DAYS[x.getDay()]}<i>${x.getDate()}.${x.getMonth() + 1}</i></button>`);
    }
    return `<div class="vs-move"><b>להעביר ליום אחר?</b><div>${out.join('')}<label>יום אחר<input type="date" data-vs-todate ${ref} aria-label="העברה ליום אחר"></label></div></div>`;
  }
  async function move(el, day) {
    const isOrder = el.hasAttribute('data-o'), r = isOrder ? rows('orders').find(o => o.id === el.dataset.id) : byId(el.dataset.id), to = parse(day);
    if (!r || !to) return;
    const table = isOrder ? 'orders' : T; let ch;
    if (isOrder) { const d = new Date(r.visit); d.setFullYear(to.getFullYear(), to.getMonth(), to.getDate()); ch = { visit: d.toISOString(), visitState: '' }; }
    else ch = { date: day, state: '', movedFrom: r.date };
    const back = {}; Object.keys(ch).forEach(k => { back[k] = r[k] === undefined ? '' : r[k]; });
    const name = isOrder ? custOf(r).name || 'הביקור' : r.name;
    const put = async x => { await h.save(table, { ...((isOrder ? rows('orders').find(o => o.id === r.id) : byId(r.id)) || r), ...x }); const y = window.scrollY; h.render(); window.scrollTo(0, y); };
    try { await put(ch); h.toast(`${name} עבר ליום ${DAYS[to.getDay()]} ${to.getDate()}.${to.getMonth() + 1}`, async () => { try { await put(back); } catch (_) { h.toast(FAIL); } }); }
    catch (_) { h.toast(FAIL); }
  }
  const markHtml = v => `<div class="vs-mark">
      <button type="button" class="${v.state === 'yes' ? 'on' : ''}" aria-pressed="${v.state === 'yes'}" data-vs-mark="yes" data-id="${esc(v.id)}" ${v.fromOrder ? 'data-o' : ''}>בוצע</button>
      <button type="button" class="no ${v.state === 'no' ? 'on' : ''}" aria-pressed="${v.state === 'no'}" data-vs-mark="no" data-id="${esc(v.id)}" ${v.fromOrder ? 'data-o' : ''}>לא בוצע</button>
    </div>${v.state === 'no' ? moveHtml(v) : ''}`;

  // הכתובת והטלפון: מה שנרשם כאן, ואם לא נרשם, מהלקוח של ההזמנה
  function contact(v) {
    const o = orderOf(v), c = o ? custOf(o) : {};
    return { address: v.address || [c.address, c.area].filter(Boolean).join(', '), phone: v.phone || c.phone || '' };
  }
  // לניווט: רחוב, מספר ועיר, בלי קומה ודירה
  const navOf = a => { try { const p = window.ViRoute && ViRoute.parse({ address: a, name: '', city: '' }); return p && p.street ? [[p.street, p.num].filter(Boolean).join(' '), p.city].filter(Boolean).join(', ') : a; } catch (_) { return a; } };

  // ---------- הדבקה מוואטסאפ ----------
  let paste = null; // { text, list: [{name,address,phone,note,time,date}] | null }
  const dayTxt = s => { const x = parse(s); return x ? `יום ${DAYS[x.getDay()]} ${x.getDate()}.${x.getMonth() + 1}` : ''; };
  const isDup = (r, day) => rows(T).some(v => v.date === (r.date || day) && norm(v.name) === norm(r.name));
  function arrange(text) {
    let list = []; try { list = window.ViVisitsParse ? ViVisitsParse.parse(text) : []; } catch (_) {}
    paste = { text, list, none: !list.length && Boolean(norm(text)) };
  }
  function pasteHtml(day) {
    if (!paste) return `<button type="button" class="btn btn--ghost vs-pbtn" data-vs-popen>${h.icon('chat')}הדבקה מוואטסאפ</button>`;
    const L = paste.list && paste.list.length ? paste.list : null;
    const row = (r, i, k, label, attr) => `<div class="${k === 'name' && !norm(r.name) ? 'vs-bad' : ''}"><label for="vp-${k}-${i}">${label}</label><input id="vp-${k}-${i}" data-vs-p="${k}" data-i="${i}" value="${esc(r[k] || '')}" ${attr || 'type="text"'}></div>`;
    return `<section class="card set vs-paste">${L ? `<h3>${L.length === 1 ? 'מצאתי לקוח אחד' : `מצאתי ${L.length} לקוחות`}</h3><p>בודקים שהכל במקום, ואפשר לתקן לפני השמירה.</p>
        ${L.map((r, i) => `<div class="vs-pr"><div class="vs-pt"><span>${i + 1}. ${esc(dayTxt(r.date || day))}</span><button type="button" class="vs-rm" data-vs-prm="${i}" aria-label="הורדה מהרשימה">${h.icon('trash')}</button></div>
          ${row(r, i, 'name', 'משפחה')}${row(r, i, 'address', 'כתובת')}${row(r, i, 'phone', 'טלפון', 'type="tel" inputmode="tel" dir="ltr" style="text-align:right"')}${r.time ? row(r, i, 'time', 'שעה', 'type="time"') : ''}${r.note ? row(r, i, 'note', 'הערה') : ''}
          ${!norm(r.name) ? '<em>חסר שם משפחה</em>' : isDup(r, day) ? '<em>המשפחה הזאת כבר רשומה ביום הזה</em>' : ''}</div>`).join('')}
        <div class="vs-pacts"><button type="button" class="btn btn--primary" data-vs-psave="${esc(day)}">${h.icon('check')}${L.length === 1 ? 'שמירה בלו״ז' : `שמירת ${L.length} בלו״ז`}</button><button type="button" class="btn btn--ghost" data-vs-pagain>מחדש</button></div>`
      : `<h3>הדבקה מוואטסאפ</h3><p>${paste.none ? 'לא מצאתי כאן לקוחות. בודקים שההודעה הועתקה, ומדביקים שוב.' : 'לחיצה ארוכה בתוך השדה, ואז "הדבקה". אפשר להדביק כמה לקוחות יחד.'}</p>
        <textarea id="vs-ptext" aria-label="הטקסט מוואטסאפ" placeholder="כאן מדביקים">${esc(paste.text)}</textarea>
        <div class="vs-pacts"><button type="button" class="btn btn--primary" data-vs-pgo>${h.icon('check')}סידור</button><button type="button" class="btn btn--ghost" data-vs-pclose>ביטול</button></div>`}</section>`;
  }
  const again = () => { const y = window.scrollY; h.render(); window.scrollTo(0, y); };
  document.addEventListener('paste', e => {
    const el = e.target.closest && e.target.closest('#vs-ptext, #vs-name'); if (!el) return;
    const t = (e.clipboardData && e.clipboardData.getData('text')) || '';
    // בשדה של שם המשפחה: רק טקסט של הודעה נפתח להדבקה, שם רגיל נכנס כרגיל
    if (!norm(t) || (el.id === 'vs-name' && !/\n/.test(t.trim()) && !/\d{6,}|\d-\d{3}/.test(t))) return;
    if (el.id === 'vs-ptext' && el.value.trim()) return; // כבר יש טקסט: מוסיפים אליו, ואז "סידור"
    e.preventDefault(); el.blur(); arrange(t); again();
  });
  document.addEventListener('input', e => {
    const p = e.target.closest && e.target.closest('[data-vs-p]');
    if (p && paste && paste.list && paste.list[+p.dataset.i]) { paste.list[+p.dataset.i][p.dataset.vsP] = p.value; return; }
    if (e.target.id === 'vs-ptext' && paste) paste.text = e.target.value;
  });
  document.addEventListener('click', async e => {
    const t = e.target; if (!t.closest || !t.closest('.vs')) return;
    if (t.closest('[data-vs-popen]')) { paste = { text: '', list: null }; again(); const a = document.getElementById('vs-ptext'); if (a) a.focus(); return; }
    if (!paste) return;
    if (t.closest('[data-vs-pclose]')) { paste = null; again(); return; }
    if (t.closest('[data-vs-pagain]')) { paste = { text: paste.text, list: null }; again(); return; }
    if (t.closest('[data-vs-pgo]')) { arrange(document.getElementById('vs-ptext').value); again(); return; }
    const rm = t.closest('[data-vs-prm]');
    if (rm) { paste.list.splice(+rm.dataset.vsPrm, 1); if (!paste.list.length) paste = null; again(); return; }
    const sv = t.closest('[data-vs-psave]');
    if (!sv || sv.disabled) return;
    if (paste.list.some(r => !norm(r.name))) { again(); const b = document.querySelector('.vs-bad input'); if (b) { b.focus(); b.scrollIntoView({ block: 'center' }); } h.toast('חסר שם משפחה'); return; }
    sv.disabled = true;
    const day = sv.dataset.vsPsave, ids = [], days = new Set(); let n = 0;
    try {
      while (paste.list.length) {
        const r = paste.list[0], id = uuid(), date = r.date || day;
        await h.save(T, { id, date, name: norm(r.name), address: norm(r.address), phone: norm(r.phone), note: String(r.note || '').trim(), time: r.time || '', n: n++, order: '', state: '' });
        ids.push(id); days.add(date); paste.list.shift();
      }
    } catch (_) { again(); h.toast(ids.length ? `${ids.length} נשמרו, והשאר לא. בדוק את הקליטה ונסה שוב` : FAIL); return; }
    paste = null;
    const undo = async () => { try { for (const id of ids) await h.remove(T, id); h.render(); } catch (_) { h.toast(FAIL); } };
    const done = () => { h.render(); h.toast(ids.length === 1 ? 'הלקוח נכנס ללו״ז' : `${ids.length} לקוחות נכנסו ללו״ז`, undo); };
    const go = days.has(day) ? day : [...days].sort()[0];
    if (go !== shownDay) { window.addEventListener('hashchange', () => setTimeout(done, 0), { once: true }); location.hash = '#/x/visits?d=' + go; } else done();
  });

  // ---------- שינוי סדר הלקוחות ----------
  let ord = null; // { day, ids } כל עוד מסדרים
  const svg = (d, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"${c ? ` class="${c}"` : ''}><path d="${d}"/></svg>`;
  function orderHtml(day) {
    const list = visitsOf(day), by = {}; list.forEach(v => { by[v.id] = v; });
    ord.ids = ord.ids.filter(id => by[id]).concat(list.map(v => v.id).filter(id => !ord.ids.includes(id)));
    const n = ord.ids.length;
    // data-lz-form: כל עוד מסדרים, הרענון האוטומטי מחכה
    return `<section class="card set vs-order" data-lz-form="order"><h3>שינוי סדר</h3><p>גוררים משפחה למקום שרוצים, או לוחצים על החצים.</p>
      <ol>${ord.ids.map((id, i) => { const v = by[id], p = contact(v).address; return `<li data-id="${esc(id)}">${svg('M5 9h14M5 15h14', 'vs-grip')}<span>${i + 1}</span><b>${esc(v.name)}${v.time || p ? `<small>${v.time ? `<span class="ltr">${esc(v.time)}</span>${p ? ' · ' : ''}` : ''}${esc(p)}</small>` : ''}</b>
        <button type="button" data-vs-up aria-label="${esc(v.name)} למעלה" ${i ? '' : 'disabled'}>${svg('M6 15l6-6 6 6')}</button><button type="button" data-vs-down aria-label="${esc(v.name)} למטה" ${i < n - 1 ? '' : 'disabled'}>${svg('M6 9l6 6 6-6')}</button></li>`; }).join('')}</ol>
      <div class="vs-pacts"><button type="button" class="btn btn--primary" data-vs-osave>${h.icon('check')}שמירת הסדר</button><button type="button" class="btn btn--ghost" data-vs-oclose>ביטול</button></div></section>`;
  }
  // אחרי הזזה: מספרים וחצים לפי המקום החדש
  function renum(ol) {
    const li = [...ol.children]; if (ord) ord.ids = li.map(x => x.dataset.id);
    li.forEach((x, i) => { x.querySelector(':scope>span').textContent = i + 1; x.querySelector('[data-vs-up]').disabled = !i; x.querySelector('[data-vs-down]').disabled = i === li.length - 1; });
  }
  document.addEventListener('pointerdown', e => {
    const li = e.target.closest && e.target.closest('.vs-order li');
    if (!li || !ord || ord.busy || e.target.closest('button') || e.button || !e.isPrimary) return;
    e.preventDefault();
    const ol = li.parentNode, id = e.pointerId; let y = e.clientY, raf = 0;
    const grab = y - li.getBoundingClientRect().top; let shift = 0;
    li.classList.add('drag');
    // מזיזים את השכנים ולא את השורה שמחזיקים, כדי שהגרירה לא תיקטע
    const place = () => {
      const top = () => li.getBoundingClientRect().top - shift; // המקום האמיתי ברשימה
      for (let go = true; go;) {
        go = false; const t = y - grab, H = li.offsetHeight, p = li.previousElementSibling, n = li.nextElementSibling;
        if (p && t < top() - (p.offsetHeight + 8) / 2) { li.after(p); go = true; }
        else if (n && t > top() + (n.offsetHeight + 8) / 2) { li.before(n); go = true; }
        if (!H) return;
      }
      const s = y - grab - top(); shift = s; li.style.transform = `translateY(${s}px)`;
    };
    const tick = () => { // ליד הקצה המסך נגלל לבד
      const v = y < 90 ? -8 : y > window.innerHeight - 130 ? 8 : 0, b = window.scrollY;
      if (v) { const r = ol.getBoundingClientRect(); if (v < 0 ? r.top < 90 : r.bottom > window.innerHeight - 130) window.scrollBy(0, v); if (window.scrollY !== b) place(); }
      raf = requestAnimationFrame(tick);
    };
    const mv = x => { if (x.pointerId !== id) return; y = x.clientY; place(); };
    const end = x => {
      if (x.pointerId !== id) return;
      cancelAnimationFrame(raf); li.classList.remove('drag'); li.style.transform = '';
      ['pointermove', 'pointerup', 'pointercancel'].forEach((k, i) => window.removeEventListener(k, i ? end : mv));
      if (ol.isConnected) renum(ol);
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    raf = requestAnimationFrame(tick);
  });
  async function savePos(list) { // list: [{id, order, pos}]
    const out = await Promise.allSettled(list.map(x => {
      const t = x.order ? 'orders' : T, k = x.order ? 'visitPos' : 'pos', r = rows(t).find(q => q.id === x.id);
      return !r || (r[k] || '') === x.pos ? null : h.save(t, { ...r, [k]: x.pos });
    }));
    if (out.some(x => x.status === 'rejected')) throw new Error('order');
  }
  document.addEventListener('click', async e => {
    const t = e.target; if (!t.closest || !t.closest('.vs')) return;
    if (t.closest('[data-vs-oopen]')) { ord = { day: shownDay, ids: visitsOf(shownDay).map(v => v.id) }; paste = null; h.render(); const b = document.querySelector('.vs-order'); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView(); return; }
    if (!ord || ord.busy) return;
    if (t.closest('[data-vs-oclose]')) { ord = null; again(); return; }
    const a = t.closest('[data-vs-up],[data-vs-down]');
    if (a) {
      const li = a.closest('li'), up = a.hasAttribute('data-vs-up'), o = up ? li.previousElementSibling : li.nextElementSibling;
      if (o) { if (up) li.after(o); else li.before(o); renum(li.parentNode); if (!a.disabled) a.focus(); }
      return;
    }
    const sv = t.closest('[data-vs-osave]'); if (!sv) return;
    const { day, ids } = ord, was = visitsOf(day), now = ids.filter(id => was.some(v => v.id === id));
    if (now.join() === was.map(v => v.id).join()) { ord = null; again(); return; }
    ord.busy = true; sv.disabled = true;
    const before = was.map(v => ({ id: v.id, order: v.fromOrder, pos: v.pos || '' }));
    try { await savePos(now.map((id, i) => ({ id, order: was.find(v => v.id === id).fromOrder, pos: `${day}#${i + 1}` }))); }
    catch (_) { if (ord) ord.busy = false; sv.disabled = false; h.toast(FAIL); return; }
    ord = null; again();
    h.toast('הסדר החדש נשמר', async () => { try { await savePos(before); again(); } catch (_) { h.toast(FAIL); } });
  });

  function card(v, i) {
    const o = orderOf(v), p = contact(v);
    return `<section class="card set vs-card">
      <div class="vs-head"><span>${i + 1}</span><b>${esc(v.name)}${v.time ? `<small>בשעה <span class="ltr">${esc(v.time)}</span></small>` : ''}${v.movedFrom && parse(v.movedFrom) ? `<small>הועבר מ-${parse(v.movedFrom).getDate()}.${parse(v.movedFrom).getMonth() + 1}</small>` : ''}</b>
        ${v.fromOrder ? '' : `<button type="button" class="vs-rm" data-vs-rm="${esc(v.id)}" aria-label="הסרת ${esc(v.name)} מהלו״ז">${h.icon('trash')}</button>`}</div>
      ${p.address ? `<span class="vs-info">${esc(p.address)}</span>` : ''}${v.note ? `<span class="vs-note1">${esc(v.note)}</span>` : ''}
      ${p.address || p.phone ? `<div class="vs-acts">${p.address ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(navOf(p.address))}&navigate=yes">${h.icon('map')}ניווט</a>` : ''}${p.phone ? `<a class="btn btn--ghost btn--sm" href="tel:${esc(String(p.phone).replace(/[^\d+]/g, ''))}">${h.icon('phone')}חיוג</a>` : ''}</div>` : ''}
      ${o ? `<a class="btn btn--ghost vs-open" href="#/t/orders/${esc(o.id)}">${h.icon('file')}להזמנה${o.price ? ' · ' + esc(h.money(o.price)) : ''}</a>`
        : `<a class="btn btn--primary vs-open" href="${newHref(v)}">${h.icon('plus')}הגעתי, פתיחת הזמנה</a>`}
      ${markHtml(v)}
      ${v.fromOrder ? '' : `<details class="vs-more"><summary>${v.address || v.phone ? 'שינוי כתובת וטלפון' : 'הוספת כתובת וטלפון (לא חובה)'}</summary>
        <input type="text" data-vs-f="address" data-id="${esc(v.id)}" value="${esc(v.address || '')}" placeholder="כתובת ועיר" aria-label="כתובת">
        <input type="tel" inputmode="tel" dir="ltr" data-vs-f="phone" data-id="${esc(v.id)}" value="${esc(v.phone || '')}" placeholder="טלפון" aria-label="טלפון"></details>`}
    </section>`;
  }

  const svgSort = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/></svg>';
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/x/visits')) ord = null; });
  let shownDay = '';
  window.ViVisits = { day: () => shownDay };
  LazyApp.view('visits', params => {
    const now = today(), first = new Date(now);
    if (first.getDay() === 6) first.setDate(first.getDate() + 1); // בשבת מתחילים מיום ראשון
    const day = parse(params.get('d')) ? params.get('d') : ymd(first), d = parse(day);
    const next = [];
    for (let i = 0; next.length < 7; i++) { const x = new Date(now); x.setDate(x.getDate() + i); if (x.getDay() !== 6) next.push(x); }
    shownDay = day;
    if (ord && ord.day !== day) ord = null;
    const list = visitsOf(day), diff = Math.round((d - now) / 864e5);
    const label = (diff === 0 ? 'היום · ' : diff === 1 ? 'מחר · ' : '') + `יום ${DAYS[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}`;
    return `${h.top('לו״ז להצעת מחיר', label)}
      <div class="vs">
        <div class="vs-days">${next.map(x => { const k = ymd(x), n = visitsOf(k).length, df = Math.round((x - now) / 864e5); return `<a href="#/x/visits?d=${k}" class="${k === day ? 'on' : ''}">${df === 0 ? 'היום' : df === 1 ? 'מחר' : DAYS[x.getDay()]}<i>${n ? (n === 1 ? 'ביקור 1' : n + ' ביקורים') : `${x.getDate()}.${x.getMonth() + 1}`}</i></a>`; }).join('')}
          <label>תאריך אחר<input type="date" data-vs-pick value="${esc(day)}" aria-label="בחירת תאריך אחר"></label></div>
        <form class="vs-add" data-vs-add="${esc(day)}">
          <input id="vs-name" type="text" autocomplete="off" enterkeyhint="done" placeholder="שם משפחה" aria-label="שם משפחה">
          <button type="submit" class="btn btn--primary">${h.icon('plus')}הוספה</button>
        </form>
        ${ord ? '' : pasteHtml(day)}
        ${ord || paste || list.length < 2 ? '' : `<button type="button" class="btn btn--ghost vs-obtn" data-vs-oopen>${svgSort}שינוי סדר הלקוחות</button>`}
        ${ord ? orderHtml(day) : list.length ? list.map(card).join('') : paste ? '' : '<p class="vs-empty">עוד אין ביקורים ביום הזה. כותבים שם משפחה ולוחצים "הוספה".</p>'}
        <div style="height:24px"></div>
      </div>`;
  });

  const FAIL = 'לא נשמר. בדוק את הקליטה ונסה שוב';
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : undefined);

  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-vs-add]');
    if (!f) return;
    e.preventDefault();
    const inp = f.querySelector('input'), names = inp.value.split(/[,\n]/).map(norm).filter(Boolean);
    if (!names.length || f.dataset.busy) { inp.focus(); return; }
    f.dataset.busy = '1';
    let left = names.slice();
    try {
      for (const [n, name] of names.entries()) { await h.save(T, { id: uuid(), date: f.dataset.vsAdd, name, n, order: '', state: '' }); left = left.slice(1); }
    } catch (_) { h.toast(FAIL); }
    const still = left.join(', ');
    if (still && left.length === names.length) { delete f.dataset.busy; return; }
    h.render();
    const again = document.getElementById('vs-name'); if (again) { again.value = still; again.focus(); }
  });

  let saving = Promise.resolve();
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-vs-f]');
    if (el) {
      saving = saving.then(async () => {
        const v = byId(el.dataset.id); if (!v) return;
        try { await h.save(T, { ...v, [el.dataset.vsF]: norm(el.value) }); }
        catch (_) { h.toast(FAIL); return; }
        // מציירים שוב רק כשיוצאים מהשדות, כדי לא לסגור אותם באמצע
        setTimeout(() => { if (!location.hash.startsWith('#/x/visits') || (document.activeElement && document.activeElement.matches('input,textarea'))) return; const y = window.scrollY; h.render(); window.scrollTo(0, y); }, 150);
      });
      return;
    }
    const td = e.target.closest('[data-vs-todate]');
    if (td) { if (td.value) move(td, td.value); return; }
    const p = e.target.closest('[data-vs-pick]');
    if (p && p.value) location.hash = '#/x/visits?d=' + p.value;
  });

  document.addEventListener('click', async e => {
    const m = e.target.closest('[data-vs-mark]');
    if (m) {
      const isOrder = m.hasAttribute('data-o'), v = m.dataset.vsMark;
      const r = isOrder ? rows('orders').find(o => o.id === m.dataset.id) : byId(m.dataset.id);
      if (!r || m.disabled) return;
      m.disabled = true;
      const key = isOrder ? 'visitState' : 'state', to = r[key] === v ? '' : v;
      try { await h.save(isOrder ? 'orders' : T, { ...r, [key]: to }); const y = window.scrollY; h.render(); window.scrollTo(0, y);
        const mvb = to === 'no' && [...document.querySelectorAll('.vs-move [data-vs-to]')].find(b => b.dataset.id === r.id);
        if (mvb && mvb.getBoundingClientRect().bottom > window.innerHeight - 170) mvb.closest('.vs-move').scrollIntoView({ block: 'center' });
        if (to) h.toast(to === 'yes' ? 'סומן: בוצע' : 'סומן: לא בוצע'); }
      catch (_) { m.disabled = false; h.toast(FAIL); }
      return;
    }
    const mv = e.target.closest('[data-vs-to]');
    if (mv) { mv.closest('.vs-move').querySelectorAll('button').forEach(b => { b.disabled = true; }); await move(mv, mv.dataset.vsTo); return; }
    const rm = e.target.closest('[data-vs-rm]');
    if (rm) {
      const r = byId(rm.dataset.vsRm); if (!r) return;
      const copy = { ...r };
      try { await h.remove(T, r.id); h.render(); h.toast(`${copy.name} ירד מהלו״ז`, async () => { try { await h.save(T, copy); h.render(); } catch (_) { h.toast(FAIL); } }); }
      catch (_) { h.toast(FAIL); }
    }
  });

  // הטופס של ההזמנה החדשה נפתח עם שם המשפחה. אחרי השמירה ההזמנה נקשרת לביקור
  const visitIn = url => { const q = /#\/t\/orders\/new\?(.*)$/.exec(url || ''); return q ? new URLSearchParams(q[1]).get('visitId') : ''; };
  window.addEventListener('hashchange', async e => {
    const id = visitIn(e.oldURL), m = /#\/t\/orders\/([^/?]+)$/.exec(e.newURL || '');
    if (!id || !m || m[1] === 'new') return;
    const v = byId(id), o = rows('orders').find(x => x.id === m[1]);
    if (!v || !o || orderOf(v) || Date.now() - new Date(o.created_at || 0) > 60000) return; // רק הזמנה שנשמרה עכשיו
    try { await h.save(T, { ...v, order: o.id });
      const c = rows('customers').find(x => x.id === o.customer);
      if (c && (v.address && !c.address || v.phone && !c.phone)) await h.save('customers', { ...c, address: c.address || v.address || '', phone: c.phone || v.phone || '' });
      decorate(); } catch (_) { h.toast('ההזמנה נשמרה, אבל לא נקשרה ללו״ז'); }
  });

  function decorate() {
    const id = visitIn(location.hash), inp = id && document.getElementById('vi-cp-name');
    if (inp && !inp.dataset.vs) {
      inp.dataset.vs = '1';
      const v = byId(id);
      if (v) {
        if (!inp.value) { inp.value = v.name; inp.dispatchEvent(new Event('input', { bubbles: true })); }
        const ph = document.getElementById('vi-cp-phone'); if (ph && !ph.value) ph.value = v.phone || '';
        const nt = v.note && document.querySelector('form[data-form="orders"] textarea[name="notes"]'); if (nt && !nt.value) nt.value = v.note;
        const c = rows('customers').find(x => norm(x.name) === norm(inp.value));
        if (c) {
          const p = document.createElement('p'); p.className = 'vs-note';
          p.textContent = `כבר יש לקוח בשם ${c.name}${c.area ? ' · ' + c.area : ''}, וההזמנה תירשם עליו. אם זו משפחה אחרת, מוסיפים שם פרטי או עיר ליד השם.`;
          inp.closest('.vi-cp').append(p);
        }
      }
    }
    // בדף של ההזמנה: מסמנים בוצע או לא בוצע בלי לחזור ללו״ז
    const m = /^#\/t\/orders\/([^/?]+)$/.exec(location.hash);
    const v = m && rows(T).find(x => x.order === m[1]), host = document.querySelector('#app .app');
    if (v && host && !host.querySelector('.vs-on-order') && host.querySelector('dl.fields, .fields')) {
      const s = document.createElement('section'); s.className = 'card set vs-on-order';
      s.innerHTML = `<h3>הביקור להצעת מחיר</h3>${markHtml(v)}<a class="btn btn--ghost vs-open" style="margin-top:8px" href="#/x/visits?d=${esc(v.date)}">${h.icon('calendar')}חזרה ללו״ז</a>`;
      host.querySelector('.fields').before(s);
    }
  }
  new MutationObserver(decorate).observe(document.getElementById('app'), { childList: true, subtree: true });
  decorate();
})();
