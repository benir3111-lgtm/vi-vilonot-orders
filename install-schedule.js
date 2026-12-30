// לו"ז למתקין: בוחרים יום, ממלאים משימות (מי, איפה, קומה, דירה, טלפונים, מה לעשות),
// וההתקנות מההזמנות של אותו יום נכנסות לבד. בלחיצה אחת כל הלו"ז של היום נשלח למתקין בוואטסאפ.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const JOBS = 'install_jobs';
  const SET = 'installer';
  const RAILS = 'rail_prep';
  // מה שהוקלד במסילות ועוד בדרך לענן. המסך וההודעה למתקין רואים אותו מיד, בלי לחכות לשמירה
  const drafts = {};
  let railQueue = Promise.resolve();
  function setRail(id, patch) {
    drafts[id] = { ...drafts[id], ...patch };
    railQueue = railQueue.then(async () => {
      const cur = rows(RAILS).find(x => x.id === id);
      const sent = { ...drafts[id] };
      if (!cur || !Object.keys(sent).length) return;
      try {
        await h.save(RAILS, { ...cur, ...sent });
        Object.keys(sent).forEach(k => { if (drafts[id] && drafts[id][k] === sent[k]) delete drafts[id][k]; });
      } catch (err) { h.toast('המסילה לא נשמרה. בדוק את הקליטה ונסה שוב'); }
    });
    return railQueue;
  }
  // אורך שהוקלד ביד כבר לא נחשב אוטומטי, ולא יוחלף
  const railEdit = el => (el.dataset.r === 'len' ? { len: el.value.trim(), auto: '' } : { who: el.value.trim() });
  // אוסף מהמסך כל שם ואורך שהוקלדו, גם אם עוד לא יצאו מהשדה
  function flushRails(day) {
    const list = railsOf(day);
    document.querySelectorAll('[data-rail] [data-r]').forEach(el => {
      const r = list.find(x => x.id === el.closest('[data-rail]').dataset.rail);
      if (r && el.value !== el.defaultValue && String(r[el.dataset.r] || '') !== el.value.trim()) setRail(r.id, railEdit(el));
    });
  }
  // כותבים שם, והאורך של כל המסילות של הלקוח נכנס לבד. מה שנכתב ביד לא משתנה
  const railAsk = {}; // לכל שורה: לקוחות לבחירה, או הסבר למה אין אורך
  const railDb = () => ({ customers: rows('customers'), orders: rows('orders'), pads: rows('fadi_pad') });
  // מה שמולא לבד נכתב גם בשדות שעל המסך, כדי ששמירת מה שמוקלד לא תחזיר את הישן
  function fillRow(id, patch) {
    ['who', 'len'].forEach(k => { const el = k in patch && document.querySelector(`[data-rail="${id}"] [data-r="${k}"]`); if (el) { el.value = patch[k]; el.defaultValue = patch[k]; } });
    return setRail(id, patch);
  }
  const railRow = id => { const r = rows(RAILS).find(x => x.id === id); return r && { ...r, ...drafts[id] }; };
  async function autoRail(id, chosen) {
    const R = window.ViRails, r = railRow(id);
    if (!R || !r || r.done || (r.len && !r.auto)) return;
    delete railAsk[id];
    const res = chosen ? { exact: chosen, options: [] } : R.lookup(r.who, r.date, railDb()), hit = res.exact;
    if (hit && r.auto && r.ord === hit.id) return; // אותו לקוח, רק נוספה הערה
    const same = railsOf(r.date).filter(x => x.id !== id);
    const mine = same.filter(x => x.grp === id && x.auto && !x.done);
    if (r.auto || mine.length) { // השם הוחלף: מה שמולא לפי השם הקודם יורד
      for (const x of mine) { delete drafts[x.id]; await h.remove(RAILS, x.id); }
      fillRow(id, { len: '', auto: '', ord: '' });
    }
    if (!hit) {
      if (res.options.length) railAsk[id] = { options: res.options };
      else if (res.none) railAsk[id] = { note: `בהזמנה של ${res.none} עוד לא רשום רוחב. כותבים כאן את האורך` };
      return;
    }
    const key = R.wordsOf(hit.name).join(' ');
    const have = same.filter(x => !mine.includes(x) && (x.ord === hit.id || (!x.ord && x.who && R.wordsOf(x.who).join(' ') === key))).map(x => x.len);
    const lens = R.missing(hit.lens, have);
    if (!lens.length) { railAsk[id] = { note: `כל המסילות של ${hit.name} כבר רשומות ביום הזה` }; return; }
    const who = chosen || /\d/.test(r.who || '') ? hit.name : r.who, tag = { who, auto: hit.src, pad: hit.src === 'p' ? hit.num : '', ord: hit.id };
    const first = fillRow(id, { ...tag, len: lens[0] });
    const { id: _i, created_at: _c, updated_at: _u, ...base } = r;
    // נכנסות לרשימה מיד, כדי שגם שליחה מהירה למתקין תכלול את כולן
    const more = lens.slice(1).map((len, n) => ({ ...base, ...tag, id: uuid(), grp: id, len, done: false, order: (+r.order || Date.now()) + (n + 1) / 100 }));
    h.rows[RAILS].push(...more);
    await Promise.all([first].concat(more.map(x => h.save(RAILS, x).catch(err => { h.rows[RAILS] = rows(RAILS).filter(y => y.id !== x.id); throw err; }))));
    h.toast(lens.length > 1 ? `נכנסו ${lens.length} מסילות של ${hit.name}` : `נכנסה המסילה של ${hit.name}: ${lens[0]}`);
  }
  // מצייר מחדש בלי לאבד את השדה שבו עומדים, ורק אחרי שהלחיצה הנוכחית הסתיימה
  let railDraw = 0;
  function redrawRails(day) {
    clearTimeout(railDraw);
    railDraw = setTimeout(() => {
      if (!onLz() || !document.querySelector('.rails')) return;
      const el = document.activeElement, box = el && el.closest('[data-rail]'), y = window.scrollY;
      if (el && el.closest('[data-rl-addr]')) { redrawRails(day); return; } // ממתינים שיסיים לכתוב כתובת
      if (el && el.closest('[data-lz-form]')) return; // באמצע מילוי טופס לא נוגעים במסך
      flushRails(day);
      const at = box && el.dataset.r && [box.dataset.rail, el.dataset.r, el.selectionStart];
      h.render(); window.scrollTo(0, y);
      const back = at && document.querySelector(`[data-rail="${at[0]}"] [data-r="${at[1]}"]`);
      if (back) { back.focus({ preventScroll: true }); try { back.setSelectionRange(at[2], at[2]); } catch (_) {} }
    }, 350);
  }
  const runAuto = (id, chosen) => {
    const r = railRow(id); if (!r) return null;
    return autoRail(id, chosen).catch(() => h.toast('המסילות לא נשמרו. בדוק את הקליטה ונסה שוב')).then(async () => {
      const now = railRow(id), ask = railAsk[id];
      if (!now || (ask && ask.options && !now.len)) return; // קודם בוחרים למי הכוונה
      // הטקסט המקורי, כי אולי נכתבה בו גם כתובת, והמילוי האוטומטי משאיר רק את השם
      const job = await toJobs(r.date, famKey(r.who) === famKey(now.who) ? r.who : now.who, now.ord, id);
      if (job) h.toast(`${famKey(job.name)}: נכנס גם להתקנות${noAddr(job) ? '. חסרה כתובת' : ', עם הכתובת'}`);
    }).catch(() => h.toast('המשפחה לא נכנסה להתקנות. בדוק את הקליטה ונסה שוב')).then(() => redrawRails(r.date));
  };
  // ---------- כל משפחה שנרשמה במסילות נכנסת לבד גם להתקנות של אותו יום, עם הכתובת ----------
  const clean = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const famKey = who => (window.ViRails ? ViRails.wordsOf(who).join(' ') : '');
  const street = j => (window.ViRoute ? ViRoute.parse(j).street : j.address);
  const sameFam = (key, name) => {
    const P = window.ViVoiceParse, a = key.split(' '), b = famKey(name).split(' ').filter(Boolean); if (!key || !b.length) return false;
    const f = P && P.findNames([{ name: key }], b)[0];
    return Boolean(f && f.score >= 0.72 && f.used.length >= Math.min(a.length, b.length));
  };
  const autoJob = (day, name) => rows(JOBS).find(j => j.date === day && j.auto && !j.done && sameFam(famKey(name), j.name));
  // הלקוח שמאחורי השם: לפי ההזמנה שממנה באו המסילות, ואם אין, לפי שם זהה. בספק לא מנחשים
  function railCust(key, ord) {
    const o = ord && rows('orders').find(x => x.id === ord); if (o) return custOf(o);
    const P = window.ViVoiceParse, w = key.split(' ');
    const hit = P ? P.findNames(rows('customers'), w).filter(f => f.sure && f.score >= 0.9 && f.used.length >= Math.min(w.length, P.nameParts(f.row.name).length)) : [];
    if (hit.length < 2) return hit.length ? hit[0].row : {};
    const live = hit.filter(f => rows('orders').some(x => x.customer === f.row.id && !x.installDone && !['שולם', 'לא רלוונטי'].includes(x.status)));
    return live.length === 1 ? live[0].row : {};
  }
  const isNorth = c => /\(\s*רחלי/.test(c.name || ''); // רחלי מתקינה לבד
  // אם אין כתובת אצל הלקוח: אולי כבר היינו שם. רק כשהשם זהה, הכתובת אחת, והעיר לא סותרת
  function pastJob(key, c) {
    const city = t => (window.ViRoute ? ViRoute.parse({ address: 'א 1', city: t }).city : t), seen = {};
    rows(JOBS).filter(j => famKey(j.name) === key && street(j)).forEach(j => {
      const p = ViRoute.parse(j); if (c.area && p.city && city(c.area) !== p.city) return;
      seen[p.street + p.num] = j;
    });
    const all = Object.values(seen); return all.length === 1 ? all[0] : null;
  }
  function jobData(key, ord, raw) {
    const c = railCust(key, ord), nm = clean(c.name).replace(/\([^)]*\)?/g, '').trim() || key;
    const d = { name: /^משפח/.test(nm) ? nm : 'משפחת ' + nm, address: clean(c.address), city: clean(c.area), phone: clean(c.phone), phone2: '', floor: '', apt: '', cust: c.id || '' };
    if (/רחוב|רח['׳]|שבט|שדרות|סמטת|קומה|דירה|0\d[\d-]{8,}/.test(raw) && street({ name: raw })) return { ...d, name: raw, address: '', city: ViRoute.parse({ name: raw }).city ? '' : d.city, phone: /0\d[\d-]{8,}/.test(raw) ? '' : d.phone }; // הכול נכתב בשורת השם
    const p = !d.address && pastJob(key, c);
    if (p) return { ...d, name: clean(p.name), address: clean(p.address), city: clean(p.city) || (ViRoute.parse(p).city ? '' : d.city), phone: clean(p.phone) || (/\d{7}|\d-\d{3}/.test(p.name) ? '' : d.phone), phone2: clean(p.phone2), floor: p.floor || '', apt: p.apt || '', cust: d.cust };
    return d;
  }
  let linkQueue = Promise.resolve();
  // מחזיר את המשימה שנוצרה, או null אם אין מה להוסיף
  function toJobs(day, who, ord, railId) {
    const work = async () => {
      const key = famKey(who), r = railId && railRow(railId);
      const old = r && r.job && rows(JOBS).find(j => j.id === r.job && j.auto && !j.done && j.fromRail !== key);
      const orphan = old && !railsOf(day).some(x => famKey(x.who) === old.fromRail) ? old : null; // השם במסילה הוחלף
      const c = key ? railCust(key, ord) : {};
      if (!key || day < ymd(new Date()) || isNorth(c) || baseJobs(day).some(j => j !== orphan && j.id !== (orphan || {}).id && sameFam(key, j.name))) {
        if (orphan) await h.remove(JOBS, orphan.id);
        // כבר בהתקנות בלי כתובת, ועכשיו היא נכתבה ליד השם
        const have = key && day >= ymd(new Date()) && rows(JOBS).find(j => j.date === day && j.auto && !j.done && j.fromRail === key), d = have && !street(have) && jobData(key, ord, clean(who));
        if (d && street(d)) { if (window.ViRoute) ViRoute.fresh = day; return h.save(JOBS, { ...have, ...d }); }
        return null;
      }
      const d = jobData(key, ord, clean(who));
      const row = orphan ? { ...orphan, ...d, ...(orphan.typed && !d.address ? { address: orphan.address } : {}), fromRail: key }
        : { id: uuid(), date: day, done: false, order: Date.now(), time: '', task: 'התקנה', auto: true, fromRail: key, ...d };
      const job = await h.save(JOBS, row);
      if (railId && railRow(railId)) await setRail(railId, { job: job.id });
      if (window.ViRoute) ViRoute.fresh = day;
      return job;
    };
    const p = linkQueue.then(work); linkQueue = p.catch(() => {}); return p;
  }
  // הכתובת נכתבת פעם אחת: נשמרת בהתקנה, וגם בכרטיס הלקוח לפעם הבאה
  async function setAddr(day, key, text) {
    let phone = ''; text = clean(text).replace(/(?:\+?972[- ]?|0)\d[\d -]{6,}\d/, m => { phone = m.trim(); return ' '; }).replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '');
    if (!text && !phone) return;
    const j = baseJobs(day).find(x => sameFam(key, x.name)); if (!j) return;
    const o = j.orderId && rows('orders').find(x => x.id === j.orderId), r = railsOf(day).find(x => famKey(x.who) === key && x.ord);
    const c = o ? custOf(o) : railCust(key, r && r.ord);
    if (j.kind === 'job') { const cur = rows(JOBS).find(x => x.id === j.id), own = window.ViRoute && ViRoute.parse({ address: text }).city; await h.save(JOBS, { ...cur, address: text || cur.address, typed: true, ...(own ? { city: '' } : {}), ...(phone && !cur.phone ? { phone } : {}) }); }
    if (c.id) await h.save('customers', { ...c, ...(text && !c.address ? { address: text } : {}), ...(phone && !c.phone ? { phone } : {}) });
    if (window.ViRoute) ViRoute.fresh = day;
  }
  // כל המשפחות שבמסילות של היום, ומה המצב שלהן בהתקנות
  function railFams(day) {
    const out = {};
    railsOf(day).forEach(r => { const k = famKey(r.who); if (k && !out[k]) out[k] = { key: k, id: r.id, who: r.who, ord: r.ord }; else if (k && r.ord) out[k].ord = out[k].ord || r.ord; });
    const jobs = baseJobs(day);
    return Object.values(out).filter(f => !isNorth(railCust(f.key, f.ord))).map(f => ({ ...f, job: jobs.find(j => sameFam(f.key, j.name)) }));
  }
  const noAddr = j => !street(j);
  function linkHtml(day) {
    const fams = railFams(day), past = day < ymd(new Date()), inn = fams.filter(f => f.job), out = past ? [] : fams.filter(f => !f.job);
    if (!inn.length && !out.length) return '';
    return `<div class="rl">${inn.length ? `<b>נכנסו גם להתקנות של היום הזה</b>${inn.map(f => (noAddr(f.job) && !f.job.done && !past
      ? `<label class="rl__f"><span>${esc(f.key)}: <i>חסרה כתובת${f.job.city ? ` ב${esc(f.job.city)}` : ''}</i></span><input data-rl-addr="${esc(f.key)}" data-day="${esc(day)}" placeholder="רחוב, מספר, קומה, דירה, טלפון" autocomplete="off"></label>`
      : `<div class="rl__ok">${h.icon('check')}<span>${esc(f.key)}${place(f.job) ? ' · ' + esc(place(f.job)) : ''}</span></div>`)).join('')}` : ''}
      ${out.length ? `<p>עוד לא בהתקנות: ${out.map(f => esc(f.key)).join(', ')}</p><button type="button" class="btn btn--primary" style="width:100%" data-rl-in="${esc(day)}">${h.icon('calendar')}להכניס גם להתקנות</button>` : ''}</div>`;
  }
  const railsOf = day => rows(RAILS).filter(r => r.date === day).map(r => ({ ...r, ...drafts[r.id] })).sort((a, b) => (a.order || 0) - (b.order || 0));
  const num = v => parseFloat(String(v || '').replace(',', '.')) || 0;
  const esc = h.esc;
  const RED = window.ViRed || { name: x => [[x, false]], task: x => [[x, false]], html: (a, e) => a.map(x => e(x[0])).join(''), wa: a => a.map(x => x[0]).join('') };
  const rows = id => h.rows[id] || [];
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const custOf = o => rows('customers').find(c => c.id === o.customer) || {};
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parseYmd = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const timeTxt = v => /T\d\d:\d\d|\s\d\d:\d\d/.test(String(v || '')) ? new Date(v).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
  const hebDate = d => (window.ViOrder && ViOrder.hebDate ? ViOrder.hebDate(d) : '');
  const waNum = p => { let n = String(p || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '972' + n.slice(1); return n; };
  const telHref = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
  const installer = () => rows(SET)[0] || {};
  // הקישור לקבוצה נשמר בענן בלבד. לא כותבים אותו בקוד: מי שמחזיק בו יכול להצטרף לקבוצה
  const cleanGroup = v => (/chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,})/.exec(String(v || '')) || [])[1] || '';
  const groupLink = () => { const c = cleanGroup(installer().group); return c ? 'https://chat.whatsapp.com/' + c : ''; };
  let grpEdit = false;
  // מוגדר כאן למעלה, כי המסך עשוי להצטייר מיד כשהוא נרשם (חזרה לאפליקציה כשהלו"ז פתוח)
  const SENT = 'vi-lz-sent';
  let sendTo = 'i';
  const sentAll = () => { try { return JSON.parse(localStorage.getItem(SENT)) || {}; } catch (_) { return {}; } };
  const mark = t => { let n = 0; for (let i = 0; i < t.length; i++) n = (n * 31 + t.charCodeAt(i)) | 0; return n; }; // אם הלקוח שונה אחרי השליחה, הוא חוזר להיות "לא נשלח"
  const wasSent = (day, to, p) => ((sentAll()[day] || {})[to] || {})[p.id] === mark(p.text);
  // העתקה מיידית, לפני שוואטסאפ נפתח והאפליקציה עוברת לרקע
  function copyNow(text) {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(ta); ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove();
    if (!ok && navigator.clipboard) { navigator.clipboard.writeText(text).catch(() => {}); ok = true; }
    return ok;
  }

  function dayLabel(d, short) {
    const diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
    const date = `${d.getDate()}.${d.getMonth() + 1}`;
    if (short) return diff === 0 ? 'היום' : diff === 1 ? 'מחר' : diff === -1 ? 'אתמול' : `${DAYS[d.getDay()].replace('יום ', '')} ${date}`;
    const name = `יום ${DAYS[d.getDay()]} ${date}`;
    return diff === 0 ? `היום · ${name}` : diff === 1 ? `מחר · ${name}` : diff === -1 ? `אתמול · ${name}` : name;
  }

  // כל המשימות של יום: משימות שמילאת + התקנות מההזמנות שנקבעו לאותו יום
  function jobsOf(day) {
    const R = window.ViRoute, list = baseJobs(day); if (!R) return list;
    const P = R.places(list); list.forEach(j => { j.nav = P[j.id].text; });
    return R.sort(list, R.ids(day), j => j.orderId || j.id);
  }
  // לפי שעה ולפי סדר ההכנסה. הסידור לפי המסלול נעשה מעל זה
  function baseJobs(day) {
    const manual = rows(JOBS).filter(j => j.date === day).map(j => ({ ...j, kind: 'job' }));
    const fromOrders = rows('orders').filter(o => o.status !== 'לא רלוונטי' && o.install && ymd(new Date(o.install)) === day).map(o => {
      const c = custOf(o);
      const sizes = String(o.sizes || '').split('\n').map(s => s.trim()).filter(Boolean);
      return { kind: 'order', id: 'o-' + o.id, orderId: o.id, time: timeTxt(o.install), name: c.name || 'לקוח', address: c.address || '', city: c.area || '', phone: c.phone || '', task: [`התקנה${o.fabric && o.fabric !== 'אחר' ? ' ' + o.fabric : ''}`].concat(sizes).join('\n'), status: o.status, done: Boolean(o.installDone), notDone: o.notDone, wayAt: o.wayAt, gotPaid: o.gotPaid, gotPaidAmt: o.gotPaidAmt, gotBooked: o.gotBooked };
    });
    return fromOrders.concat(manual).sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || (a.order || 0) - (b.order || 0));
  }
  const place = j => [j.address, j.city].filter(Boolean).join(', ');
  const nav = j => j.nav || place(j); // גם כשהכתובת כתובה בשורת השם
  const where = j => [place(j), j.floor && `קומה ${j.floor}`, j.apt && `דירה ${j.apt}`].filter(Boolean).join(' · ');

  // ---------- המסך ----------
  let editing = null; // מזהה משימה בעריכה, או 'new'
  const screen = params => {
    const today = startOfDay(new Date());
    // בשבת לא עובדים: אם היום שבת, מתחילים מיום ראשון
    const firstWork = new Date(today); if (firstWork.getDay() === 6) firstWork.setDate(firstWork.getDate() + 1);
    const day = params.get('d') || ymd(firstWork);
    const dayD = parseYmd(day) || today;
    const list = jobsOf(day);
    const next = [];
    for (let i = 0; next.length < 7; i++) { const d = new Date(today); d.setDate(d.getDate() + i); if (d.getDay() !== 6) next.push(d); }
    const inst = installer();
    const st = h.field(h.table('orders'), 'status');
    const colorOf = v => { const x = st && (st.options || []).find(y => y.v === v); return x ? x.color : 'gray'; };
    const waiting = rows('orders').filter(o => !(window.ViOrder && ViOrder.isRacheli(o)) && ['בתפירה', 'מוכן להתקנה'].includes(o.status) && !(o.install && new Date(o.install) >= today));
    const later = []; // ימים קרובים אחרי השבוע המוצג, שיש בהם משימות
    for (let i = 7; i < 60; i++) { const d = new Date(today); d.setDate(d.getDate() + i); const n = jobsOf(ymd(d)).length; if (n) later.push({ d, n }); }

    const back = []; // ימים שעברו ויש בהם משימות, מהחדש לישן
    for (let i = 1; i <= 60; i++) { const d = new Date(today); d.setDate(d.getDate() - i); const l = baseJobs(ymd(d)); if (l.length) back.push({ d, n: l.length, ok: l.filter(j => j.done).length, open: l.filter(j => !j.done).map(j => famKey(j.name) || j.name) }); }
    const prev = new Date(today); do prev.setDate(prev.getDate() - 1); while (prev.getDay() === 6); // יום העבודה הקודם, תמיד ראשון בשורה

    return `${h.top('לו״ז למתקין', dayLabel(dayD) + (hebDate(dayD) ? ' · ' + hebDate(dayD) : ''))}
      <style>
        .lz{padding:0 16px}
        .lz-days{display:flex;gap:8px;overflow-x:auto;margin:12px -16px 0;padding:2px 16px 6px;scrollbar-width:none}
        .lz-days::-webkit-scrollbar{display:none}
        .lz-days a{flex:none;display:grid;justify-items:center;gap:2px;min-width:64px;padding:8px 10px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--text);text-decoration:none;font-weight:700;font-size:14px}
        .lz-days a.on{background:var(--accent);color:var(--on-accent);border-color:transparent}
        .lz-days a i{font-style:normal;font-size:12px;opacity:.75}
        .lz-days label{flex:none;display:grid;place-items:center;min-width:64px;padding:0 10px;border:1px dashed var(--line);border-radius:14px;font-size:13px;color:var(--muted);position:relative;cursor:pointer}
        .lz-days label input{position:absolute;inset:0;opacity:0;cursor:pointer}
        .job{padding:14px 16px;margin:12px 0 0}
        .job.done .job__head,.job.done .job__acts{opacity:.55}
        .job__head{display:flex;gap:12px;align-items:flex-start}
        .job__n{flex:none;width:34px;height:34px;border-radius:50%;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-weight:800}
        .job__body{display:grid;gap:3px;min-width:0;flex:1}
        .job__body b{font-size:18px}
        .job__body small{color:var(--muted);font-size:15px}
        .job__task{white-space:pre-wrap;margin-top:6px;padding:10px 12px;border-radius:12px;background:var(--surface-2,#F4F2EE);font-size:16px;line-height:1.5}
        .lz .red{color:#D11A2A;font-weight:800}
        .lz .green{color:#12803C;font-weight:800}
        .job__done{flex:none;display:grid;justify-items:center;gap:2px;width:54px;padding:6px 0;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer}
        .job__done .i{width:20px;height:20px}
        .job__done.on{background:var(--c-green,#16a34a);border-color:transparent;color:#fff}
        .job{overflow:hidden}
        .job__cash{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.job__cash span{padding:8px 12px;border-radius:12px;background:var(--surface-2,#F4F2EE);font-size:14px;color:var(--muted)}.job__cash b{display:block;font-size:19px;color:#12803C}.job__cash .due b{color:#D11A2A}
        .job__nocash{display:block;margin-top:12px;font-size:14px;color:var(--muted)}
        .job__amt{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center;margin-top:8px;font-size:16px;font-weight:700}.job__amt input{width:100%;min-width:0;min-height:46px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:inherit;font:inherit;font-size:18px;text-align:center;direction:ltr}
        .job__pay{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
        .job__pay button{min-height:44px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px;font-weight:700;color:var(--muted);cursor:pointer}
        .job__pay button.on{background:#15803D;border-color:#15803D;color:#fff}.job__pay button.no.on{background:#D11A2A;border-color:#D11A2A}
        .job__book{width:100%;margin-top:8px;justify-content:center}
        .job__acts{display:flex;gap:6px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
        .job__acts .btn{flex:1 1 0;min-width:0;padding-inline:6px;gap:4px}
        .lz .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .lz .grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}
        .lz .f{margin:0 0 12px}
        .lz-send{margin-top:16px}
        .rails{padding:14px 12px;margin:12px 0 0}
        .rails h3{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 10px}
        .rails h3 small{font-size:14px;color:var(--muted);font-weight:600}
        .rail{display:grid;grid-template-columns:36px minmax(0,1fr) 84px 24px;gap:5px;align-items:center;padding:4px 0}
        .rail.head{font-size:13px;color:var(--muted);font-weight:700;text-align:center;padding:0}
        .rail input{width:100%;min-width:0;min-height:46px;padding:6px 6px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px;text-align:center}
        .rail input:focus{border-color:var(--accent);outline:none}
        .rail input[data-r="who"]{text-align:right;padding:6px 10px}
        .rail.ok input{text-decoration:line-through;opacity:.55}
        .rail__note{margin:0 41px 6px 0;font-size:14px;line-height:1.45;color:var(--muted)}
        .rail__note .chip-btn{margin:4px 0 0 6px;font-size:15px;min-height:42px}
        .rail__chk{width:36px;height:36px;border:1.5px solid var(--line);border-radius:50%;background:var(--surface);display:grid;place-items:center;cursor:pointer;color:transparent}
        .rail__chk .i{width:20px;height:20px}
        .rail.ok .rail__chk{background:var(--c-green,#16a34a);border-color:transparent;color:#fff}
        .rl{margin-top:14px;padding-top:12px;border-top:1px solid var(--line);display:grid;gap:8px;font-size:16px}.rl p{margin:0}.rl i{font-style:normal;color:#D11A2A;font-weight:700}
        .rl__ok{display:flex;gap:8px;align-items:flex-start}.rl__ok .i{flex:none;width:20px;height:20px;color:var(--c-green,#16a34a)}.rl__f span{display:block;margin:0 0 4px;font-weight:700}
        .rl__f input{width:100%;min-height:48px;padding:6px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);font:inherit;font-size:16px}.rl__f input:focus{border-color:var(--accent);outline:none}
        .rail__rm{width:24px;height:40px;border:0;background:none;color:var(--muted);font-size:22px;cursor:pointer}
      </style>
      <div class="lz">
        <div class="lz-days" role="tablist">
          ${[prev, ...next].map(d => { const k = ymd(d), n = jobsOf(k).length; return `<a href="#/x/install?d=${k}" class="${k === day ? 'on' : ''}">${esc(dayLabel(d, true))}<i>${n ? n + ' משימות' : '—'}</i></a>`; }).join('')}
          <label>תאריך אחר<input type="date" data-lz-pick value="${esc(day)}" aria-label="בחירת תאריך אחר"></label>
        </div>

        ${railsCard(day, list)}

        ${window.ViRoute && list.length > 1 && day >= ymd(today) ? ViRoute.card(day) : ''}

        ${list.length ? list.map((j, i) => editing === j.id && j.kind === 'job' ? formCard(j, day) : jobCard(j, i, colorOf)).join('') : `<div class="empty" style="margin:16px 0"><b>אין עדיין משימות ל${esc(dayLabel(dayD, true) === 'היום' ? 'היום' : 'יום הזה')}</b>מוסיפים משימה, וגם התקנות מההזמנות של היום הזה מופיעות כאן לבד.</div>`}

        ${editing === 'new' ? formCard({}, day) : `<button type="button" class="btn btn--ghost" style="width:100%;margin-top:14px" data-lz-new>${h.icon('plus')}התקנות היום</button>`}

        ${list.length || railsOf(day).length ? `<section class="card set lz-send">
          <h3>שליחת הלו״ז</h3>
          <div class="f"><label for="lz-ph">הטלפון של המתקין</label><input id="lz-ph" type="tel" inputmode="tel" data-lz-phone value="${esc(inst.phone || '')}" placeholder="05X-XXXXXXX"></div>
          <div data-lz-steps="${esc(day)}">${stepsHtml(day)}</div>
          ${groupLink() ? `<p class="muted" style="margin:8px 0 0;font-size:15px"><button type="button" data-lz-grpedit style="border:0;background:none;padding:6px;font:inherit;font-weight:700;color:var(--accent);text-decoration:underline;cursor:pointer">החלפת הקישור</button></p>` : ''}
          ${groupLink() && !grpEdit ? '' : `<div class="f" style="margin:12px 0 0"><label for="lz-grp">הקישור לקבוצה (מדביקים פעם אחת)</label><input id="lz-grp" type="url" dir="ltr" data-lz-grplink value="${esc(groupLink())}" placeholder="https://chat.whatsapp.com/..."></div>`}
          <details style="margin-top:14px"><summary style="font-weight:700;cursor:pointer;padding:8px 0">לשלוח את כל היום בהודעה אחת</summary><div style="padding-top:8px">
          ${window.ViRed ? `<button type="button" class="btn btn--ghost" style="width:100%" data-lz-pic="${esc(day)}">${h.icon('chat')}שליחה כתמונה, עם הצבעים</button>
          <p class="muted" style="margin:8px 0 14px;font-size:15px">נפתחת רשימה: בוחרים וואטסאפ, ואז את המתקין או את הקבוצה. בהודעת טקסט וואטסאפ לא מציג צבעים, אז שם יש עיגול אדום או ירוק ליד המילים.</p>` : ''}
          <button type="button" class="btn btn--ghost" style="width:100%" data-lz-send="${esc(day)}">${h.icon('chat')}הודעת טקסט למתקין</button>
          <button type="button" class="btn btn--ghost" style="width:100%;margin-top:10px" data-lz-group="${esc(day)}">${h.icon('users')}הודעת טקסט לקבוצת הוילונות</button>
          </div></details>
        </section>` : ''}

        ${later.length ? `<section class="section" style="margin-inline:-16px"><div class="section__head"><h2>בהמשך</h2></div><div class="list">${later.map(x => `<a class="item" href="#/x/install?d=${ymd(x.d)}"><span class="item__main"><b>${esc(dayLabel(x.d))}</b><small>${esc(hebDate(x.d))}</small></span><span class="item__end"><small>${x.n} משימות</small></span></a>`).join('')}</div></section>` : ''}

        ${back.length ? `<section class="section" style="margin-inline:-16px"><div class="section__head"><h2>ימים קודמים</h2></div><div class="list">${back.map(x => `<a class="item" href="#/x/install?d=${ymd(x.d)}"><span class="item__main"><b>${esc(dayLabel(x.d))}</b><small>${x.open.length ? `לא סומן שבוצע: ${esc(x.open.join(', '))}` : 'הכול בוצע'}</small></span><span class="item__end"><small style="font-weight:700;color:var(--c-${x.open.length ? 'red' : 'green'})">${x.ok} מתוך ${x.n} בוצעו</small></span></a>`).join('')}</div></section>` : ''}

        ${waiting.length ? `<section class="section" style="margin-inline:-16px"><div class="section__head"><h2>הזמנות שמחכות לתאריך התקנה</h2></div>
          <div class="list">${waiting.map(o => { const c = custOf(o); return `<a class="item" href="#/t/orders/${esc(o.id)}/edit">
            <span class="item__main"><b>${esc(c.name || 'לקוח')}</b><small>${[c.area, o.fabric].filter(Boolean).map(esc).join(' · ')}</small></span>
            <span class="item__end"><span class="status" style="--c:var(--c-${colorOf(o.status)})">${esc(o.status)}</span><small>לקבוע תאריך</small></span></a>`; }).join('')}</div></section>` : ''}
      </div>
      <div style="height:120px"></div>`;
  };

  function railNote(r) {
    const a = railAsk[r.id];
    if (a && a.options && !r.len) return `<div class="rail__note">${a.options.length > 1 ? 'למי הכוונה?' : 'זה הלקוח?'}<br>${a.options.map((o, i) => `<button type="button" class="chip-btn" data-rail-pick="${i}" data-id="${esc(r.id)}">${esc(o.name)} · ${esc(o.lens.join(' , '))}</button>`).join('')}</div>`;
    if (a && a.note && !r.len) return `<div class="rail__note">${esc(a.note)}</div>`;
    if (r.auto === 'p' && !r.done) return `<div class="rail__note">לפי ${r.pad ? `דף ${esc(r.pad)} ל${+r.pad < 2000 ? 'מרסל' : 'פאדי'}` : 'הדף למתפרה'}, כי בהזמנה אין מידות. כדאי לוודא</div>`;
    return '';
  }

  function railsCard(day, list) {
    const rs = railsOf(day);
    const pieces = rs.length;
    const meters = rs.reduce((a, r) => a + num(r.len), 0);
    const short = n => { const w = window.ViRails && /\d/.test(n) ? ViRails.wordsOf(n).join(' ') : ''; return w || n; };
    const open = rows('orders').filter(o => !['שולם', 'לא רלוונטי'].includes(o.status) && !o.installDone).map(o => custOf(o).name);
    const names = [...new Set(list.map(j => short(j.name || '')).concat(open).map(n => String(n || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim()).filter(Boolean))].map(n => `<option value="${esc(n)}">`).join('');
    return `<section class="card set rails">
      <h3>הכנת מסילות${rs.length ? `<small>${pieces} מסילות · ${Math.round(meters * 100) / 100} מטר</small>` : ''}</h3>
      ${rs.length ? `<div class="rail head"><span>מוכן</span><span>שם</span><span>אורך (מטר)</span><span></span></div>
      ${rs.map(r => `<div class="rail ${r.done ? 'ok' : ''}" data-rail="${esc(r.id)}">
        <button type="button" class="rail__chk" data-rail-ok aria-label="${r.done ? 'מוכן. לחיצה מבטלת' : 'סימון שהמסילה מוכנה'}">${h.icon('check')}</button>
        <input data-r="who" list="rail-names" value="${esc(r.who || '')}" placeholder="שם" aria-label="שם">
        <input data-r="len" inputmode="decimal" value="${esc(r.len || '')}" placeholder="2.30" aria-label="אורך במטר">
        <button type="button" class="rail__rm" data-rail-rm aria-label="מחיקת השורה">×</button>
      </div>${railNote(r)}`).join('')}<datalist id="rail-names">${names}</datalist>` : '<p class="muted" style="margin:0 0 10px">כותבים שם של לקוח, והמסילות שלו נכנסות לבד לפי הרוחב שבהזמנה.</p>'}
      <button type="button" class="btn btn--ghost btn--sm" style="margin-top:8px" data-rail-add="${esc(day)}">${h.icon('plus')}עוד מסילה</button>
      ${linkHtml(day)}
    </section>`;
  }

  // ---------- שולם / לא שולם: המתקין מסמן, ובני רושם את הכסף בהזמנה בלחיצה ----------
  const left = o => (o.status === 'שולם' ? 0 : Math.max(0, (+o.price || 0) - (+o.paid || 0)));
  const bareName = n => String(n || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069"״׳']|\([^)]*\)?/g, '').replace(/\+?\d[\d-]{6,}\d/g, ' ').replace(/\s+/g, ' ').trim().replace(/^((משפחת|משפ) )+/, '');
  // הלקוח של ההתקנה, באותו כלל כמו בדף של המתקין: שם זהה, או שם ואחריו כתובת. בספק לא מנחשים
  function jobCust(j) {
    if (j.kind === 'order') { const o = rows('orders').find(x => x.id === j.orderId); return o ? custOf(o) : {}; }
    const own = j.cust && rows('customers').find(c => c.id === j.cust); if (own) return own;
    const n = bareName(j.name), hit = rows('customers').filter(c => { const k = bareName(c.name); return k && (n === k || (n.startsWith(k + ' ') && /^(רחוב|רח|שבט|שבטי|שדרות|שד|סמטת|קומה|דירה|רמות|\d)/.test(n.slice(k.length + 1)))); });
    return hit.length === 1 ? hit[0] : {};
  }
  // כמה שולם וכמה נשאר: ההזמנות הפתוחות של הלקוח, ואם הכול שולם, האחרונה
  function payInfo(j) {
    const c = jobCust(j); if (!c.id) return null;
    const at = o => String(o.orderDate || o.created_at || ''), all = rows('orders').filter(o => o.customer === c.id && o.status !== 'לא רלוונטי' && +o.price > 0).sort((a, b) => (b.id === j.orderId) - (a.id === j.orderId) || at(a).localeCompare(at(b)));
    const open = all.filter(o => left(o) > 0), use = open.length ? open : all.slice().sort((a, b) => at(b).localeCompare(at(a))).slice(0, 1);
    if (!use.length) return null;
    const due = use.reduce((n, o) => n + left(o), 0), paid = use.reduce((n, o) => n + (+o.paid || 0), 0);
    // מה שסומן בהתקנה ועוד לא נרשם בהזמנה. סימון ישן בלי שדה סכום = כל מה שנשאר
    const now = j.gotPaid !== 'yes' || !due ? 0 : j.gotPaidAmt == null ? due : Math.max(0, +j.gotPaidAmt - (+j.gotBooked || 0));
    return { orders: use, name: c.name, paid: paid + now, due: Math.max(0, due - now), now };
  }
  function payHtml(j) {
    if (!j.kind) return '';
    const ref = `data-k="${j.kind}" data-id="${esc(j.orderId || j.id)}"`, p = payInfo(j);
    return `${p ? `<div class="job__cash"><span>שולם<b>${esc(h.money(p.paid))}</b></span><span class="${p.due ? 'due' : ''}">נשאר לשלם<b>${esc(h.money(p.due))}</b></span></div>` : '<small class="job__nocash">לא נמצאה הזמנה עם מחיר ללקוח הזה, אז המתקין לא רואה כמה נשאר לשלם</small>'}
      <div class="job__pay"><button type="button" class="${j.gotPaid === 'yes' ? 'on' : ''}" aria-pressed="${j.gotPaid === 'yes'}" data-lz-got="yes" ${ref}>שולם</button><button type="button" class="no ${j.gotPaid === 'no' ? 'on' : ''}" aria-pressed="${j.gotPaid === 'no'}" data-lz-got="no" ${ref}>לא שולם</button></div>
      ${j.gotPaid === 'yes' ? `<label class="job__amt"><span>כמה שולם בהתקנה?</span><input inputmode="decimal" data-lz-amt ${ref} value="${esc(j.gotPaidAmt || '')}" placeholder="סכום ב-₪" autocomplete="off"></label>` : ''}
      ${p && p.now ? `<button type="button" class="btn btn--primary btn--sm job__book" data-lz-book ${ref}>${h.icon('wallet')}לרשום בהזמנה ששולמו ${esc(h.money(p.now))}</button>` : ''}`;
  }
  const amtNum = v => (/^\d{1,6}(\.\d{1,2})?/.exec(String(v).replace(/[^\d.]/g, '')) || [''])[0];
  const payRow = el => rows(el.dataset.k === 'order' ? 'orders' : JOBS).find(x => x.id === el.dataset.id);
  const asJob = (el, r) => (el.dataset.k === 'order' ? { ...r, kind: 'order', orderId: r.id } : { ...r, kind: 'job' });
  // רושם את מה ששולם בהתקנה בהזמנות של הלקוח, מהישנה לחדשה, ומחזיר פעולת ביטול
  async function bookPay(el) {
    const T = el.dataset.k === 'order' ? 'orders' : JOBS; let r = payRow(el); if (!r) return null;
    const p = payInfo(asJob(el, r)); if (!p || !p.now) return null;
    const mark = { gotPaidAmt: r.gotPaidAmt, gotBooked: r.gotBooked }, undo = [], done = r.done || r.installDone; let rest = p.now;
    for (const [i, o] of p.orders.entries()) {
      const add = i === p.orders.length - 1 ? rest : Math.min(rest, left(o)); if (!add) continue; rest -= add;
      const was = { paid: o.paid == null ? '' : o.paid, status: o.status }, paid = (+o.paid || 0) + add, full = paid >= +o.price && (done || o.installDone || o.status === 'הותקן, מחכה לתשלום');
      await h.save('orders', { ...o, paid, ...(full ? { status: 'שולם' } : {}) });
      undo.push(() => h.save('orders', { ...rows('orders').find(x => x.id === o.id), ...was }));
    }
    const sum = String((+r.gotBooked || 0) + p.now); r = payRow(el);
    await h.save(T, { ...r, gotPaidAmt: r.gotPaidAmt || sum, gotBooked: sum });
    undo.push(() => h.save(T, { ...payRow(el), gotPaidAmt: mark.gotPaidAmt || '', gotBooked: mark.gotBooked || '' }));
    return async () => { for (const f of undo) await f(); h.render(); };
  }

  function jobCard(j, i, colorOf) {
    const pl = nav(j);
    return `<section class="card set job ${j.done ? 'done' : ''}">
      <div class="job__head"><span class="job__n">${i + 1}</span>
        <div class="job__body">
          <b>${j.name ? RED.html(RED.name(j.name), esc) : 'משימה'}${j.time ? ` <span class="ltr" style="color:var(--accent)">· ${esc(j.time)}</span>` : ''}</b>
          ${where(j) ? `<small>${esc(where(j))}</small>` : ''}
          ${[j.phone, j.phone2].filter(Boolean).length ? `<small class="ltr" style="text-align:right">${[j.phone, j.phone2].filter(Boolean).map(esc).join(' · ')}</small>` : ''}
          ${j.kind === 'order' && j.status ? `<span class="status" style="--c:var(--c-${colorOf(j.status)});justify-self:start">${esc(j.status)}</span>` : ''}
          ${j.notDone === 'yes' && !j.done ? '<span class="red">המתקין סימן: לא סיים</span>' : ''}
          ${j.task ? `<div class="job__task">${RED.html(RED.task(j.task, j.kind === 'order'), esc)}</div>` : ''}
        </div>
        ${j.kind ? `<button type="button" class="job__done ${j.done ? 'on' : ''}" ${j.kind === 'order' ? `data-lz-odone="${esc(j.orderId)}"` : `data-lz-done="${esc(j.id)}"`} aria-label="${j.done ? 'בוצע. לחיצה מבטלת' : 'סימון שבוצע'}">${h.icon('check')}<span>${j.done ? 'בוצע' : 'בוצע?'}</span></button>` : ''}
      </div>
      ${payHtml(j)}
      <div class="job__acts">
        ${pl ? `<a class="btn btn--ghost btn--sm" ${ViNav.attrs(pl)}>${h.icon('map')}ניווט</a>` : ''}
        ${j.phone ? `<a class="btn btn--ghost btn--sm" href="${esc(telHref(j.phone))}">${h.icon('phone')}חיוג</a>` : ''}
        ${j.kind === 'order'
          ? `<a class="btn btn--ghost btn--sm" href="#/t/orders/${esc(j.orderId)}">${h.icon('file')}ההזמנה</a>`
          : `<button type="button" class="btn btn--ghost btn--sm" data-lz-edit="${esc(j.id)}">${h.icon('edit')}עריכה</button>
`}
      </div>${pl ? ViNav.line(pl) : ''}
      ${j.kind && window.ViWay ? ViWay.html(j, `data-k="${j.kind}" data-id="${esc(j.orderId || j.id)}"`) : ''}
    </section>`;
  }

  // טופס התקנה. בהוספה אפשר למלא כמה לקוחות בטופס אחד ("עוד לקוח"), ובעריכה מתקנים לקוח אחד
  function custBlock(j, i, isNew) {
    const id = k => `lz-${k}-${i}`;
    return `<div class="lz-cust" data-i="${i}">
      ${isNew ? `<div class="lz-cust__head"><b>לקוח ${i + 1}</b>${i ? `<button type="button" class="lz-cust__rm" data-lz-rmcust aria-label="הסרת הלקוח">×</button>` : ''}</div>` : ''}
      <div class="f"><label for="${id('name')}">מי / איפה</label><input id="${id('name')}" data-k="name" list="lz-custs" value="${esc(j.name || '')}" placeholder="רותי גרינברג" autocomplete="off"></div>
      <div class="grid2">
        <div class="f"><label for="${id('addr')}">רחוב ומספר</label><input id="${id('addr')}" data-k="address" value="${esc(j.address || '')}" placeholder="דנגור 12"></div>
        <div class="f"><label for="${id('city')}">עיר</label><input id="${id('city')}" data-k="city" value="${esc(j.city || '')}" placeholder="בני ברק"></div>
      </div>
      <div class="grid3">
        <div class="f"><label for="${id('floor')}">קומה</label><input id="${id('floor')}" data-k="floor" inputmode="numeric" value="${esc(j.floor || '')}"></div>
        <div class="f"><label for="${id('apt')}">דירה</label><input id="${id('apt')}" data-k="apt" inputmode="numeric" value="${esc(j.apt || '')}"></div>
        <div class="f"><label for="${id('time')}">שעה</label><input id="${id('time')}" data-k="time" type="time" value="${esc(j.time || '')}"></div>
      </div>
      <div class="grid2">
        <div class="f"><label for="${id('ph1')}">טלפון</label><input id="${id('ph1')}" data-k="phone" type="tel" inputmode="tel" value="${esc(j.phone || '')}"></div>
        <div class="f"><label for="${id('ph2')}">טלפון נוסף</label><input id="${id('ph2')}" data-k="phone2" type="tel" inputmode="tel" value="${esc(j.phone2 || '')}"></div>
      </div>
      <div class="f"><label for="${id('task')}">מה לעשות</label><textarea id="${id('task')}" data-k="task" rows="3" placeholder="להתקין מסילות 2.30 ו-3.90">${esc(j.task || '')}</textarea></div>
    </div>`;
  }

  function formCard(j, day) {
    const custOpts = rows('customers').map(c => `<option value="${esc(c.name || '')}">`).join('');
    const isNew = !j.id;
    return `<section class="card set job" data-lz-form="${esc(j.id || 'new')}">
      <style>.lz-cust+.lz-cust{border-top:2px dashed var(--line);margin-top:14px;padding-top:14px}.lz-cust__head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;color:var(--accent);font-size:17px}.lz-cust__rm{width:36px;height:36px;border:1.5px solid var(--line);border-radius:50%;background:var(--surface);color:var(--muted);font-size:20px;cursor:pointer}</style>
      <h3 style="margin:0 0 12px">${isNew ? 'התקנות חדשות' : 'עריכת משימה'}</h3>
      <datalist id="lz-custs">${custOpts}</datalist>
      <div class="lz-custs">${custBlock(j, 0, isNew)}</div>
      ${isNew ? `<button type="button" class="btn btn--ghost" style="width:100%;margin:12px 0 4px" data-lz-more>${h.icon('plus')}עוד לקוח</button>` : ''}
      <div class="grid2" style="margin-top:10px">
        <button type="button" class="btn btn--primary" data-lz-save="${esc(day)}">${h.icon('check')}שמירה</button>
        <button type="button" class="btn btn--ghost" data-lz-cancel>ביטול</button>
      </div>
      ${j.id ? `<button type="button" class="btn btn--ghost btn--sm" style="margin-top:10px;color:var(--c-red)" data-lz-del="${esc(j.id)}">${h.icon('trash')}מחיקת המשימה</button>` : ''}
    </section>`;
  }

  // קישור לדף המתקין: רואה רק את משימות היום ומסמן מה סיים (בלי כניסה ובלי מחירים)
  function installerLink(day) {
    const tok = h.settings && h.settings.installerToken;
    if (!tok || !/^https?:/.test(location.protocol)) return '';
    return location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '') + `installer.html?t=${encodeURIComponent(tok)}&d=${day}`;
  }

  // ---------- הודעת הוואטסאפ למתקין ----------
  function jobLines(j, n) {
    const L = [`🔴 *${n ? n + '. ' : ''}${j.name || 'משימה'}*${j.time ? ` · ${j.time}` : ''}`];
    if (where(j)) L.push(where(j));
    const ph = [j.phone, j.phone2].filter(Boolean); if (ph.length) L.push(ph.join(' · '));
    if (j.task) L.push(RED.wa(RED.task(j.task, j.kind === 'order')));
    return L;
  }
  function message(day) {
    const d = parseYmd(day);
    const list = jobsOf(day).filter(j => !j.done);
    const L = [`*לו״ז ל${dayLabel(d).replace(/^היום · |^מחר · /, '')}*`];
    list.forEach((j, i) => L.push('', ...jobLines(j, i + 1)));
    const rl = railLines(day); if (rl.length) L.push('', ...rl);
    const dl = dayLink(day); if (dl.length) L.push('', ...dl);
    return L.join('\n');
  }

  // קישור אחד לכל היום: דף המתקין, ובו המסלול בגוגל מאפ, ניווט לכל לקוח וסימון וי.
  // בלי דף מתקין שולחים את המסלול עצמו, בלי נקודת יציאה, כדי שגוגל יתחיל מהמקום שבו המתקין נמצא
  function dayLink(day) {
    const link = installerLink(day); if (link) return ['מסלול, ניווט וסימון וי:', link];
    const R = window.ViRoute, to = jobsOf(day).map(nav).filter(Boolean);
    return R && R.ids(day) && to.length > 1 ? ['המסלול בגוגל מאפ:', ...R.mapsUrls(to)] : [];
  }
  function railLines(day) {
    const rs = railsOf(day).filter(r => r.len || r.who);
    return rs.length ? ['*מסילות להכין:*', ...rs.map(r => `• ${[r.who, r.len ? `${r.len} מטר` : 'חסר אורך'].filter(Boolean).join(' · ')}`)] : [];
  }

  // ---------- הודעה נפרדת לכל לקוח, כדי שאפשר יהיה לסמן וי על כל אחד ----------
  // וואטסאפ פותח הודעה מוכנה אחת בכל פעם, לכן יש כפתור לכל לקוח והבא בתור מודגש
  function parts(day) {
    // כל משפחה נטו: שם, כתובת, טלפון ומה עושים. הקישור לכל היום נשלח פעם אחת, בהודעה משלו
    const all = jobsOf(day), dl = dayLink(day), rl = railLines(day);
    const out = all.map((j, i) => ({ id: j.id, done: j.done, label: j.name || 'משימה', html: `${i + 1}. ${j.name ? RED.html(RED.name(j.name), esc) : 'משימה'}${j.auto && noAddr(j) ? ' <span class="red">(חסרה כתובת)</span>' : ''}`, text: jobLines(j).join('\n') })).filter(x => !x.done);
    if (dl.length && out.length) out.unshift({ id: 'route', label: 'קישור למסלול ולסימון וי', html: 'קישור למסלול ולסימון וי', text: [`*לו״ז ל${dayLabel(parseYmd(day)).replace(/^היום · |^מחר · /, '')}*`, ...dl].join('\n') });
    if (rl.length) out.push({ id: 'rails', label: 'מסילות להכין', html: 'מסילות להכין', text: rl.join('\n') });
    return out;
  }
  function setSent(day, to, p) {
    const all = sentAll(), today = ymd(new Date()), keep = {};
    Object.keys(all).forEach(k => { if (k >= today || k === day) keep[k] = all[k]; });
    const d = keep[day] || (keep[day] = {}); (d[to] || (d[to] = {}))[p.id] = mark(p.text);
    try { localStorage.setItem(SENT, JSON.stringify(keep)); } catch (_) {}
  }
  function stepsHtml(day) {
    const ps = parts(day), next = ps.find(p => !wasSent(day, sendTo, p)), n = ps.filter(p => wasSent(day, sendTo, p)).length;
    return `<style>.lz-to{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 10px}.lz-to button{min-height:46px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-weight:700;cursor:pointer}.lz-to button[aria-pressed=true]{background:var(--text);color:var(--surface);border-color:transparent}
      .lz-st{display:grid;grid-template-columns:minmax(0,1fr) 104px;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.lz-st>span{overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:16px}.lz-st .red{color:#D11A2A;font-weight:800}.lz-st .btn{min-width:0;padding-inline:6px}.lz-st.ok .btn{color:var(--c-green)}</style>
      <div class="lz-to" role="group" aria-label="למי שולחים"><button type="button" data-lz-to="i" aria-pressed="${sendTo === 'i'}">למתקין</button><button type="button" data-lz-to="g" aria-pressed="${sendTo === 'g'}">לקבוצה</button></div>
      <p class="muted" style="margin:0 0 8px;font-size:15px">${n ? `<b>נשלחו ${n} מתוך ${ps.length}.</b> ` : ''}${n === ps.length ? 'הכול נשלח.' : sendTo === 'g' && groupLink() ? 'כל לחיצה מעתיקה הודעה אחת ופותחת את הקבוצה: הדבקה, שליחה, וחוזרים לכאן ללקוח הבא.' : 'כל לחיצה פותחת הודעה של לקוח אחד: שולחים, וחוזרים לכאן ללקוח הבא.'}</p>
      ${ps.map(p => { const ok = wasSent(day, sendTo, p); return `<div class="lz-st ${ok ? 'ok' : ''}"><span>${p.html}</span><button type="button" class="btn ${p === next ? 'btn--primary' : 'btn--ghost'} btn--sm" data-lz-one="${esc(p.id)}" aria-label="${ok ? 'שליחה שוב' : 'שליחה'}: ${esc(p.label)}">${ok ? h.icon('check') + 'שוב' : 'שליחה'}</button></div>`; }).join('')}`;
  }
  document.addEventListener('click', e => {
    const box = e.target.closest('[data-lz-steps]'); if (!box) return;
    const day = box.dataset.lzSteps, to = e.target.closest('[data-lz-to]'), one = e.target.closest('[data-lz-one]');
    if (to) { sendTo = to.dataset.lzTo; box.innerHTML = stepsHtml(day); return; }
    if (!one) return;
    flushRails(day);
    const p = parts(day).find(x => x.id === one.dataset.lzOne); if (!p) return;
    const ph = document.querySelector('[data-lz-phone]'), phone = ph ? ph.value.trim() : installer().phone || '';
    const enc = encodeURIComponent(p.text);
    let url = sendTo === 'g' ? `https://wa.me/?text=${enc}` : `https://wa.me/${waNum(phone)}?text=${enc}`;
    if (sendTo === 'g' && groupLink()) { copyNow(p.text); url = groupLink(); h.toast('ההודעה הועתקה. בקבוצה: הדבקה ושליחה'); }
    window.open(url, '_blank', 'noopener');
    setSent(day, sendTo, p); box.innerHTML = stepsHtml(day);
    if (sendTo === 'i' && phone && phone !== installer().phone) h.save(SET, { ...(installer().id ? installer() : { id: uuid() }), phone }).catch(() => {});
  });

  // ---------- הלו"ז כתמונה: בוואטסאפ אין צבע לטקסט, ובתמונה האדום הוא אדום ----------
  const canShare = () => { try { return Boolean(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (_) { return false; } };
  async function sendPicture(day) {
    const title = `לו״ז ל${dayLabel(parseYmd(day)).replace(/^היום · |^מחר · /, '')}`, link = installerLink(day);
    const cv = ViRed.picture({
      title,
      jobs: jobsOf(day).filter(j => !j.done).map(j => ({ name: j.name || 'משימה', time: j.time, where: where(j), phones: [j.phone, j.phone2].filter(Boolean), task: j.task, order: j.kind === 'order' })),
      rails: railsOf(day).filter(r => r.len || r.who).map(r => `• ${[r.who, r.len ? `${r.len} מטר` : 'חסר אורך'].filter(Boolean).join(' · ')}`)
    });
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const file = new File([blob], `luz-${day}.png`, { type: 'image/png' });
    if (canShare()) {
      try { await navigator.share({ files: [file], text: link ? `*${title}*\nניווט, חיוג וסימון וי:\n${link}` : `*${title}*` }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    h.toast('התמונה ירדה למכשיר. מצרפים אותה בוואטסאפ');
  }

  // לפקודות בדיבור: מה יישלח למתקין ביום הזה, ולאיזה מספר
  window.ViInstall = {
    // לסידור המסלול (route.js)
    base: baseJobs, flush: flushRails, rails: () => rows(RAILS).map(r => ({ ...r, ...drafts[r.id] })), installer, editing: () => Boolean(editing),
    saveInstaller: patch => h.save(SET, { ...(installer().id ? installer() : { id: uuid() }), ...patch }),
    anySent: day => Object.values(sentAll()[day] || {}).some(x => Object.keys(x).length),
    toJobs, autoJob,
    has: day => jobsOf(day).some(j => !j.done) || railsOf(day).some(r => r.len || r.who),
    steps: (day, to) => { if (to) sendTo = to; return `<div data-lz-steps="${esc(day)}">${stepsHtml(day)}</div>`; },
    message, phone: () => installer().phone || '',
    // וואטסאפ לא מאפשר לפתוח קבוצה מסוימת עם טקסט, אז נפתחת רשימת הצ'אטים עם ההודעה המוכנה
    groupLink, groupUrl: day => groupLink() || `https://wa.me/?text=${encodeURIComponent(message(day))}`,
    // לפני פתיחת הקבוצה מעתיקים את ההודעה, כי קישור לקבוצה לא יכול לשאת טקסט
    copyForGroup: day => Boolean(groupLink()) && copyNow(message(day)),
    url: day => `https://wa.me/${waNum(installer().phone)}?text=${encodeURIComponent(message(day))}`
  };

  // ---------- פעולות ----------
  const app = document.getElementById('app');
  const onLz = () => location.hash.startsWith('#/x/install');
  app.addEventListener('change', async e => {
    if (!onLz()) return;
    const rin = e.target.closest('[data-rail] [data-r]');
    if (rin) {
      const rid = rin.closest('[data-rail]').dataset.rail;
      setRail(rid, railEdit(rin));
      if (rin.dataset.r === 'who') runAuto(rid);
      return;
    }
    const ad = e.target.closest('[data-rl-addr]');
    if (ad) {
      if (!ad.value.trim()) return;
      try { await setAddr(ad.dataset.day, ad.dataset.rlAddr, ad.value); h.toast(`הכתובת של ${ad.dataset.rlAddr} נשמרה`); if (document.activeElement === ad) ad.blur(); redrawRails(ad.dataset.day); }
      catch (_) { h.toast('הכתובת לא נשמרה. בדוק את הקליטה ונסה שוב'); }
      return;
    }
    const gl = e.target.closest('[data-lz-grplink]');
    if (gl) {
      const c = cleanGroup(gl.value);
      if (gl.value.trim() && !c) { h.toast('זה לא קישור לקבוצה. הוא מתחיל ב-chat.whatsapp.com'); return; }
      try { await h.save(SET, { ...(installer().id ? installer() : { id: uuid() }), group: c ? 'https://chat.whatsapp.com/' + c : '' }); grpEdit = false; const y = window.scrollY; h.render(); window.scrollTo(0, y); h.toast(c ? 'הקישור לקבוצה נשמר' : 'הקישור הוסר'); } catch (_) { h.toast('הקישור לא נשמר. בדוק את הקליטה ונסה שוב'); }
      return;
    }
    const pick = e.target.closest('[data-lz-pick]');
    if (pick && pick.value) location.hash = '#/x/install?d=' + pick.value;
    // בחירת לקוח קיים ממלאת לבד כתובת, עיר וטלפון
    const nm = e.target.closest('[data-lz-form] [data-k="name"]');
    if (nm) {
      const c = rows('customers').find(x => (x.name || '').trim() === nm.value.trim());
      const form = nm.closest('.lz-cust') || nm.closest('[data-lz-form]');
      if (c) [['address', c.address], ['city', c.area], ['phone', c.phone]].forEach(([k, v]) => { const el = form.querySelector(`[data-k="${k}"]`); if (el && !el.value && v) el.value = v; });
    }
  });
  let amtSaving = Promise.resolve();
  app.addEventListener('change', e => {
    const el = e.target.closest('[data-lz-amt]'); if (!el || !onLz()) return;
    const r = payRow(el), v = amtNum(el.value); if (!r) return; el.value = v;
    amtSaving = h.save(el.dataset.k === 'order' ? 'orders' : JOBS, { ...r, gotPaid: 'yes', gotPaidAmt: v, gotPaidAt: new Date().toISOString() }).catch(() => h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'));
    amtSaving.then(() => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('input')) h.render(); }, 300)); // נותנים ללחיצה על כפתור להסתיים
  });
  app.addEventListener('click', async e => {
    if (!onLz()) return;
    const t = e.target;
    const radd = t.closest('[data-rail-add]');
    if (radd) {
      flushRails(radd.dataset.railAdd);
      await h.save(RAILS, { id: uuid(), date: radd.dataset.railAdd, len: '', qty: '1', who: '', done: false, order: Date.now() });
      h.render(); setTimeout(() => { const ins = document.querySelectorAll('[data-r="who"]'); ins[ins.length - 1]?.focus(); }, 0);
      return;
    }
    const rin = t.closest('[data-rl-in]');
    if (rin) {
      const day = rin.dataset.rlIn; flushRails(day); rin.disabled = true; let n = 0;
      try { for (const f of railFams(day).filter(x => !x.job)) if (await toJobs(day, f.who, f.ord, f.id)) n++; h.toast(n === 1 ? 'משפחה אחת נכנסה להתקנות' : `${n} משפחות נכנסו להתקנות`); }
      catch (_) { h.toast('לא הכול נשמר. בדוק את הקליטה ונסה שוב'); }
      const y = window.scrollY; h.render(); window.scrollTo(0, y); return;
    }
    // "בדרך": הקישור פותח וואטסאפ ללקוח, וכאן נשמרת השעה
    const way = t.closest('[data-way]');
    if (way) {
      const r = payRow(way); if (!r) return;
      setTimeout(async () => { try { await h.save(way.dataset.k === 'order' ? 'orders' : JOBS, { ...payRow(way), wayAt: new Date().toISOString() }); } catch (_) { h.toast('השעה לא נשמרה. בדוק את הקליטה'); } const y = window.scrollY; h.render(); window.scrollTo(0, y); }, 300);
      return;
    }
    const got = t.closest('[data-lz-got]');
    if (got) {
      const T = got.dataset.k === 'order' ? 'orders' : JOBS, r = payRow(got), v = got.dataset.lzGot;
      if (r) {
        const to = r.gotPaid === v ? '' : v, p = to === 'yes' && payInfo(asJob(got, { ...r, gotPaid: '' }));
        try { await h.save(T, { ...r, gotPaid: to, gotPaidAmt: p && p.due ? String(p.due + (+r.gotBooked || 0)) : '', gotPaidAt: new Date().toISOString() }); } catch (_) { h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); }
        h.render();
      }
      return;
    }
    const bk = t.closest('[data-lz-book]');
    if (bk) {
      bk.disabled = true;
      try { await amtSaving; const undo = await bookPay(bk); h.render(); if (undo) h.toast('התשלום נרשם בהזמנה', undo); }
      catch (_) { h.render(); h.toast('לא נשמר. בדוק את הקליטה ונסה שוב'); }
      return;
    }
    const od = t.closest('[data-lz-odone]');
    if (od) {
      const o = rows('orders').find(x => x.id === od.dataset.lzOdone);
      if (o) {
        const to = !o.installDone;
        const early = ['לקוח חדש', 'ביקור מדידה', 'הצעת מחיר', 'בתפירה', 'מוכן להתקנה'].includes(o.status);
        await h.save('orders', { ...o, installDone: to, notDone: '', status: to && early ? 'הותקן, מחכה לתשלום' : o.status });
        h.render(); if (to && early) h.toast('ההזמנה עברה ל"הותקן, מחכה לתשלום"');
      }
      return;
    }
    const rp = t.closest('[data-rail-pick]');
    if (rp) { const a = railAsk[rp.dataset.id], o = a && a.options && a.options[+rp.dataset.railPick]; if (o) await runAuto(rp.dataset.id, o); return; }
    const rok = t.closest('[data-rail-ok]');
    if (rok) { const r = rows(RAILS).find(x => x.id === rok.closest('[data-rail]').dataset.rail); if (r) { flushRails(r.date); const to = !({ ...r, ...drafts[r.id] }).done; await setRail(r.id, { done: to, doneAt: to ? new Date().toISOString() : '' }); h.render(); } return; }
    const rrm = t.closest('[data-rail-rm]');
    if (rrm) { const id = rrm.closest('[data-rail]').dataset.rail, gone = railRow(id); if (gone && gone.done && window.ViParts) ViParts.freeze();
      const k = gone && famKey(gone.who), j = k && !railsOf(gone.date).some(x => x.id !== id && famKey(x.who) === k) && rows(JOBS).find(x => x.date === gone.date && x.auto && !x.done && x.fromRail === k);
      delete drafts[id]; await h.remove(RAILS, id);
      if (j && confirm(`להוריד את ${k} גם מההתקנות של היום הזה?`)) await h.remove(JOBS, j.id);
      h.render(); return; }
    if (t.closest('[data-lz-new]')) { editing = 'new'; h.render(); setTimeout(() => document.getElementById('lz-name-0')?.focus(), 0); return; }
    if (t.closest('[data-lz-cancel]')) { editing = null; h.render(); return; }
    const ed = t.closest('[data-lz-edit]');
    if (ed) { editing = ed.dataset.lzEdit; h.render(); return; }
    const dn = t.closest('[data-lz-done]');
    if (dn) { const j = rows(JOBS).find(x => x.id === dn.dataset.lzDone); if (j) { await h.save(JOBS, { ...j, done: !j.done, notDone: '' }); h.render(); } return; }
    const del = t.closest('[data-lz-del]');
    if (del) {
      const j = rows(JOBS).find(x => x.id === del.dataset.lzDel);
      if (j && confirm('למחוק את המשימה?')) { editing = null; await h.remove(JOBS, j.id); h.render(); }
      return;
    }
    const more = t.closest('[data-lz-more]');
    if (more) {
      const wrap = more.closest('[data-lz-form]').querySelector('.lz-custs');
      const i = wrap.querySelectorAll('.lz-cust').length;
      wrap.insertAdjacentHTML('beforeend', custBlock({}, i, true));
      const name = document.getElementById(`lz-name-${i}`);
      if (name) { name.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => name.focus(), 250); }
      return;
    }
    const rmc = t.closest('[data-lz-rmcust]');
    if (rmc) {
      const wrap = rmc.closest('.lz-custs');
      rmc.closest('.lz-cust').remove();
      wrap.querySelectorAll('.lz-cust__head b').forEach((b, n) => { b.textContent = `לקוח ${n + 1}`; });
      return;
    }
    const sv = t.closest('[data-lz-save]');
    if (sv) {
      const form = sv.closest('[data-lz-form]');
      const list = [...form.querySelectorAll('.lz-cust')].map(blk => {
        const data = {};
        blk.querySelectorAll('[data-k]').forEach(el => { data[el.dataset.k] = el.value.trim(); });
        return data;
      }).filter(d => Object.values(d).some(Boolean));
      if (!list.length || list.some(d => !d.name && !d.task)) { h.toast('בכל לקוח כתוב לפחות מי או מה לעשות'); return; }
      const old = form.dataset.lzForm !== 'new' && rows(JOBS).find(x => x.id === form.dataset.lzForm);
      sv.disabled = true;
      try {
        const custId = name => jobCust({ kind: 'job', name }).id || '';
        if (old) await h.save(JOBS, { ...old, ...list[0], auto: '', cust: old.cust && old.name === list[0].name ? old.cust : custId(list[0].name) });
        else { const base = Date.now(); for (let n = 0; n < list.length; n++) {
          // משפחה שכבר נכנסה לבד מהמסילות: מעדכנים אותה, ולא מוסיפים פעם שנייה
          const was = autoJob(sv.dataset.lzSave, list[n].name), filled = Object.fromEntries(Object.entries(list[n]).filter(x => x[1]));
          await h.save(JOBS, was ? { ...was, ...filled, auto: '' } : { id: uuid(), date: sv.dataset.lzSave, done: false, order: base + n, ...list[n], cust: custId(list[n].name) });
        } }
        if (window.ViRoute) ViRoute.fresh = sv.dataset.lzSave;
        editing = null; h.render(); h.toast(list.length > 1 ? `${list.length} התקנות נשמרו` : 'המשימה נשמרה');
      } catch (err) { h.toast(err.message || 'השמירה נכשלה'); sv.disabled = false; }
      return;
    }
    if (t.closest('[data-lz-grpedit]')) { grpEdit = true; h.render(); setTimeout(() => document.getElementById('lz-grp')?.focus(), 0); return; }
    const grp = t.closest('[data-lz-group]');
    if (grp) { flushRails(grp.dataset.lzGroup); if (ViInstall.copyForGroup(grp.dataset.lzGroup)) h.toast('ההודעה הועתקה. בקבוצה: הדבקה ושליחה'); window.open(ViInstall.groupUrl(grp.dataset.lzGroup), '_blank', 'noopener'); return; }
    const pic = t.closest('[data-lz-pic]');
    if (pic) { flushRails(pic.dataset.lzPic); pic.disabled = true; try { await sendPicture(pic.dataset.lzPic); } catch (_) { h.toast('התמונה לא נוצרה. אפשר לשלוח כהודעת טקסט'); } pic.disabled = false; return; }
    const send = t.closest('[data-lz-send]');
    if (send) {
      const ph = document.querySelector('[data-lz-phone]');
      const phone = ph ? ph.value.trim() : '';
      flushRails(send.dataset.lzSend);
      window.open(`https://wa.me/${waNum(phone)}?text=${encodeURIComponent(message(send.dataset.lzSend))}`, '_blank', 'noopener');
      if (phone && phone !== installer().phone) { try { await h.save(SET, { ...(installer().id ? installer() : { id: uuid() }), phone }); } catch (_) {} }
    }
  });
  // נרשם בסוף, כי המסך מצטייר מיד כשהוא נרשם (חזרה לאפליקציה כשהלו"ז פתוח)
  LazyApp.view('install', screen);
})();
