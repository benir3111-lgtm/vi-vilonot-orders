// הכללים של הסוכן: עובר על כל נתוני העסק ומחזיר רשימת דברים שצריך לטפל בהם, מהדחוף לפחות דחוף.
// בלי מסך ובלי רשת. אותו קוד רץ באפליקציה וגם בענן (supabase/agent-morning.ts), כדי שההתראה והמסך יגידו אותו דבר.
(function (root) {
  'use strict';
  const FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });
  const ymd = v => { if (!v) return ''; if (/^\d{4}-\d\d-\d\d$/.test(v)) return v; const d = new Date(v); return isNaN(d) ? '' : FMT.format(d); };
  const gap = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5); // כמה ימים מ-a עד b
  const plus = (day, n) => new Date(Date.parse(day + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
  const dm = d => `${+d.slice(8)}.${+d.slice(5, 7)}`;
  const num = v => +v || 0;
  const m$ = n => `${num(n).toLocaleString('he-IL')} ₪`;
  const ago = n => (n <= 0 ? 'היום' : n === 1 ? 'אתמול' : n === 2 ? 'לפני יומיים' : `לפני ${n} ימים`);
  const clean = s => String(s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();
  function mobile(p) { const m = /(?:972|0)5\d{8}/.exec(String(p || '').replace(/[^\d/,;]/g, '')); return m ? m[0].replace(/^0/, '972') : ''; }
  const SIGN = '\nוי וילונות';

  // db: { orders, customers, visits, install_jobs, transfers, agent_notes, agent_marks } · today: 'YYYY-MM-DD'
  function tasks(db, today) {
    const T = t => db[t] || [], out = [];
    const cust = o => T('customers').find(c => c.id === o.customer) || {};
    const add = (rule, id, level, group, t) => out.push({ key: `${rule}:${id}`, rule, level, group, ...t });
    const inst = o => ymd(o.install), left = o => Math.max(0, num(o.price) - num(o.paid));

    // תזכורות שנכתבו ביד
    T('agent_notes').filter(n => !n.done && ymd(n.date) && ymd(n.date) <= today).forEach(n => { const late = gap(ymd(n.date), today); add('note', n.id, 0, 'day', { title: clean(n.text), sub: late ? `תזכורת שלך מ-${dm(ymd(n.date))}` : 'תזכורת שלך להיום', note: n.id }); });

    // כסף שנכנס
    const wait = T('transfers').filter(t => t.state === 'new');
    if (wait.length) add('transfers', wait.map(t => t.id).sort().join(','), 1, 'money', { title: wait.length === 1 ? 'העברה אחת מחכה לאישור שלך' : `${wait.length} העברות מחכות לאישור שלך`, sub: wait.slice(0, 3).map(t => `${clean(t.payer) || 'בלי שם'} ${num(t.amount) ? m$(t.amount) : ''}`.trim()).join(' · '), href: '#/x/transfers', open: 'לאישור ההעברות' });
    const noRc = T('transfers').filter(t => t.state !== 'new' && !t.receipt);
    if (noRc.length) add('receipts', noRc.map(t => t.id).sort().join(','), 2, 'money', { title: noRc.length === 1 ? 'להוציא קבלה על העברה אחת' : `להוציא קבלות על ${noRc.length} העברות`, sub: noRc.slice(0, 3).map(t => `${clean(t.payer) || 'בלי שם'} ${m$(t.amount)}`).join(' · '), href: '#/x/transfers', open: 'להעברות' });

    for (const o of T('orders')) {
      const c = cust(o), raw = clean(c.name), name = raw || 'לקוח בלי שם';
      if (['שולם', 'לא רלוונטי'].includes(o.status)) continue;
      if (/\(\s*רחלי/.test(raw)) continue; // סניף הצפון: רחלי מטפלת לבד
      const started = ymd(o.orderDate) || ymd(o.created_at) || today, age = gap(started, today);
      const base = { name, order: o.id, customer: o.customer, href: `#/t/orders/${o.id}`, open: 'להזמנה', phone: mobile(c.phone), hi: `שלום ${raw || ''}`.trim() };
      const due = inst(o), passed = due && due < today, done = o.installDone || o.status === 'הותקן, מחכה לתשלום';

      if (done) {
        const days = due && due <= today ? gap(due, today) : 0;
        if (left(o) > 0 && days >= 1) add('debt', o.id, days >= 7 ? 1 : 2, 'money', { ...base, title: `${name} עוד חייב ${m$(left(o))}`, sub: `הותקן ${ago(days)}${num(o.paid) ? ` · שולם ${m$(o.paid)} מתוך ${m$(o.price)}` : ''}`, msg: `${base.hi},\nשמחנו להתקין אצלכם את הווילונות.\nנשאר לתשלום: ${m$(left(o))}.\nתודה רבה!${SIGN}` });
      } else if (['בתפירה', 'מוכן להתקנה'].includes(o.status)) {
        if (passed) { const d = gap(due, today); add('unmarked', o.id, 1, 'day', { ...base, title: `ההתקנה של ${name} הסתיימה?`, sub: `נקבעה ל-${dm(due)} ועוד לא סומנה`, href: `#/x/install?d=${due}`, open: 'לסימון בלו״ז', days: d }); }
        else if (!due && o.status === 'מוכן להתקנה') add('ready', o.id, 1, 'orders', { ...base, title: `${name}: מוכן, צריך לקבוע התקנה`, sub: `הוזמן ${ago(age)}`, msg: `${base.hi},\nהווילונות שלכם מוכנים!\nמתי נוח לכם שנבוא להתקין?${SIGN}` });
        else if (!due && age > 21) add('late', o.id, 1, 'orders', { ...base, title: `${name}: עברו ${age} ימים מההזמנה`, sub: `הבטחת עד 21 ימים, והשלב עוד "${o.status}"`, msg: `${base.hi},\nרצינו לעדכן שההזמנה שלכם בעבודה, ונחזור אליכם בקרוב עם מועד להתקנה.\nתודה על הסבלנות!${SIGN}` });
      } else if (o.status === 'הצעת מחיר') {
        const from = [started, ymd(o.visit)].filter(d => d && d <= today).sort().pop() || started, d = gap(from, today);
        if (d >= 3) add('quote', o.id, d <= 14 ? 1 : 2, 'sales', { ...base, title: `${name} עוד לא ענה על הצעת המחיר`, sub: `${ago(d)}${num(o.price) ? ` · ${m$(o.price)}` : ''}`, msg: `${base.hi},\nרצינו לשאול אם הספקתם לעבור על הצעת המחיר לווילונות.\nנשמח לענות על כל שאלה.${SIGN}` });
      } else if (!(ymd(o.visit) >= today) && age >= 1) {
        add('lead', o.id, age <= 14 ? 1 : 2, 'sales', { ...base, title: o.status === 'ביקור מדידה' ? `${name}: להכין הצעת מחיר` : `${name}: לקוח חדש שמחכה לתשובה`, sub: `נרשם ${ago(age)}`, msg: o.status === 'ביקור מדידה' ? '' : `${base.hi},\nתודה שפניתם אלינו.\nמתי נוח לכם שנבוא למדוד ולתת הצעת מחיר?${SIGN}` });
      }
      if (['בתפירה', 'מוכן להתקנה', 'הותקן, מחכה לתשלום'].includes(o.status) && !num(o.price)) add('price', o.id, 2, 'orders', { ...base, title: `${name}: חסר מחיר בהזמנה`, sub: 'בלי מחיר אי אפשר לדעת כמה נשאר לגבות', href: `#/t/orders/${o.id}/edit`, open: 'להשלמת המחיר' });
    }

    // מיילים שמחכים לתשובה (מגיעים מ-mail-script.txt)
    // חשבונית מס של ספק (עם מספר, ולא בתוך התכתבות) לא מחכה לתשובה
    const invoice = s => !/^(re|fwd?|השב|הועבר)\s*:/i.test(s) && /חשבונית\s*מס.*\d{4,}/.test(s);
    T('agent_mail').forEach(b => (b.items || []).filter(x => !invoice(clean(x.subject))).forEach(x => { const d = Math.max(0, gap(ymd(x.at) || today, today)); add('mail', `${x.id}|${x.at}`, 1, 'mail', { title: `${clean(x.from)}: ${clean(x.subject) || 'בלי נושא'}`, sub: [ago(d), clean(x.text)].filter(Boolean).join(' · '), href: `https://mail.google.com/mail/?authuser=${encodeURIComponent(b.account || '')}#all/${encodeURIComponent(x.id)}`, out: true, open: 'לפתוח ולענות' }); }));

    // הודעות וואטסאפ שעוד לא נפתחו (מגיעות מהטלפון, supabase/wa-note.sql)
    T('agent_wa').forEach(x => {
      const d = Math.max(0, gap(ymd(x.at) || today, today)); if (d > 14) return;
      const num1 = mobile(x.name), c = T('customers').find(c => (num1 && mobile(c.phone) === num1) || clean(c.name) === clean(x.name)) || {}, p = num1 || mobile(c.phone);
      add('wa', `${x.id}|${x.at}`, 1, 'wa', { title: `${num1 ? clean(c.name) || num1.replace(/^972(\d\d)(\d{3})(\d{4})$/, '0$1-$2-$3') : clean(x.name)} מחכה לתשובה בוואטסאפ`, sub: [ago(d), clean(x.text)].filter(Boolean).join(' · '), href: p ? `https://wa.me/${p}` : '', out: true, open: 'לענות', ans: true });
    });

    // ביקורים שעברו ולא סומנו
    T('visits').filter(v => ymd(v.date) && ymd(v.date) < today && gap(ymd(v.date), today) <= 30 && !v.state && !v.order).forEach(v => add('visit', v.id, 1, 'day', { title: `הביקור אצל ${clean(v.name) || 'לקוח'} בוצע?`, sub: `נקבע ל-${dm(ymd(v.date))} ועוד לא סומן`, href: `#/x/visits?d=${ymd(v.date)}`, open: 'לסימון בלו״ז' }));

    // התקנות של היום ומחר בלי כתובת או טלפון
    [today, plus(today, 1)].forEach((d, i) => jobs(db, d).filter(j => !j.done && (!j.address || !j.phone)).forEach(j => add('missing', `${j.id}|${d}`, 0, 'day', { title: `${j.name}: ${!j.address && !j.phone ? 'חסרים כתובת וטלפון' : !j.address ? 'חסרה כתובת' : 'חסר טלפון'}`, sub: `ההתקנה ${i ? 'מחר' : 'היום'}`, href: `#/x/install?d=${d}`, open: 'להשלמה בלו״ז' })));

    const until = {}; T('agent_marks').forEach(m => { if (!until[m.key] || m.until > until[m.key]) until[m.key] = m.until; });
    out.forEach(t => { t.off = until[t.key] > today ? until[t.key] : ''; });
    return out.sort((a, b) => a.level - b.level);
  }
  function jobs(db, day) {
    const T = t => db[t] || [];
    return T('orders').filter(o => o.status !== 'לא רלוונטי' && ymd(o.install) === day).map(o => { const c = T('customers').find(x => x.id === o.customer) || {}; return { id: o.id, name: clean(c.name) || 'לקוח', address: clean(c.address), phone: clean(c.phone), done: Boolean(o.installDone) || ['שולם', 'הותקן, מחכה לתשלום'].includes(o.status) }; })
      .concat(T('install_jobs').filter(j => j.date === day).map(j => ({ id: j.id, name: clean(j.name) || 'לקוח', address: clean(j.address), phone: clean(j.phone), done: Boolean(j.done) })));
  }
  function visits(db, day) {
    const T = t => db[t] || [], mine = T('visits').filter(v => ymd(v.date) === day), linked = new Set(mine.map(v => v.order).filter(Boolean));
    return mine.concat(T('orders').filter(o => o.status !== 'לא רלוונטי' && !linked.has(o.id) && ymd(o.visit) === day));
  }
  // משפט אחד על היום
  function dayLine(db, day) {
    const j = jobs(db, day).length, v = visits(db, day).length;
    return [j && (j === 1 ? 'התקנה אחת' : `${j} התקנות`), v && (v === 1 ? 'ביקור אחד להצעת מחיר' : `${v} ביקורים להצעת מחיר`)].filter(Boolean).join(' ו-');
  }
  // שבת וחג: לא שולחים התראה
  function restDay(day) {
    const d = new Date(day + 'T12:00Z'); if (d.getUTCDay() === 6) return true;
    const p = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', day: 'numeric', month: 'long' }).formatToParts(d), g = t => (p.find(x => x.type === t) || {}).value;
    return ['Tishri 1', 'Tishri 2', 'Tishri 10', 'Tishri 15', 'Tishri 22', 'Nisan 15', 'Nisan 21', 'Sivan 6'].includes(`${g('month')} ${g('day')}`);
  }
  function brief(db, today) {
    const open = tasks(db, today).filter(t => !t.off), line = dayLine(db, today);
    if (!open.length && !line) return null;
    const title = open.length ? `בוקר טוב · ${open.length === 1 ? 'דבר אחד' : `${open.length} דברים`} לטפל היום` : 'בוקר טוב · הכול מטופל';
    return { title, body: [line && `היום: ${line}`, ...open.slice(0, 3).map(t => `• ${t.title}`), open.length > 3 && `ועוד ${open.length - 3}`].filter(Boolean).join('\n'), url: './#/x/agent', tag: 'agent' };
  }
  const api = { tasks, jobs, visits, dayLine, brief, restDay, ymd, plus, gap, dm, mobile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ViAgentRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
