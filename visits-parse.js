// הדבקה מוואטסאפ ללו״ז להצעת מחיר: מקבל טקסט חופשי ומחזיר משפחה, כתובת, טלפון והערה לכל לקוח.
// הכל קורה בטלפון. שום דבר לא נשלח החוצה.
(function (root) {
  'use strict';
  if (!root.ViRoute && typeof require !== 'undefined') require('./route.js');
  const R = root.ViRoute;
  const CITY = ((R && R.CITIES) || []).concat('מודעין עלית', 'מודיעין עלית', 'מודעין עילית', 'מודעין', 'קריית ספר', 'ב"ב', 'ת"א', 'פ"ת', 'ר"ג', 'ראשל"צ').sort((a, b) => b.length - a.length);
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[ -]+').replace(/^קרית/, 'קרי?ית');
  const CITYRE = new RegExp(`(?:^|[\\s,.])[במ]?(?:${CITY.map(reEsc).join('|')})(?=$|[\\s,.])`);
  const STREET = /(?:^|[\s,.])(?:יחד|ברחוב|רחוב|רח['.]?|שבטי|שבט|שדרות|שד['.]|סמטת|סמטה|דרך|כיכר|מבצע|שכונת|רמות|רמת|גבעת|הרב|רבי|קומת|קומה|דירה)(?=\s)/;
  const FAM = /(?:^|[^א-ת])(?:ל?משפחת|ל?משפחה|משפ['.]?|מש['.]|גב['.]|גברת|מר)\s+(?=[א-ת])/;
  const JOIN = /^(?:בן|בר|בת|אבו|אבן|דה|די|הר|אל|משה|יוסף|יוסי|דוד|אברהם|יצחק|יעקב|חיים|שלמה|שמעון|אהרן|אליהו|מרדכי|מנחם|ישראל|שרה|רבקה|רחל|לאה|רותי|רות|אסתר|מרים|חנה|יהודית|מיכל|מלכי|שרי|רחלי|שירה|נחמה|דבורה|ציפי|גיטי|נועה|תמר|אפרת|יעל|הדס)$/;
  const NOTE = /(?:^|[\s,.;(-])(?:הערה|הערות|להביא|לחזק|לשים|לתקן|להרחיב|להחליף|למדוד|לבדוק|להתקשר|לתאם|לעלות|להיכנס|מדידות|מדידה|קוד|רוצה|רוצים|צריך|צריכה|צריכים|מעונ(?:י?ין|יינ[א-ת]+|יינים)|מתעניינ[א-ת]*|מחפש[א-ת]*|וילון|וילונות|הצעת מחיר|הצעה|חלונות|סלון|מטבח|חדר|חדרים|אחרי|לפני|רק|דחוף|בקומה|תודה)(?=$|[\s,.:;)-])/;
  const LABEL = [['name', /^(?:שם(?: ה?משפחה| ה?לקוחה?| מלא)?|משפחה|ה?לקוחה?)\s*[:=–-]\s*/], ['address', /^(?:ה?כתובת|רחוב|מיקום)\s*[:=–-]\s*/], ['city', /^(?:ה?עיר|יישוב)\s*[:=–-]\s*/], ['phone', /^(?:ה?טלפון|טל['.]?|נייד|פלאפון|מספר(?: טלפון)?)\s*[:=–-]?\s*(?=[+\d])/], ['note', /^(?:הערות?|פרטים)\s*[:=–-]\s*/], ['extra', /^(?=(?:קומה|דירה|כניסה|קוד)\s*[:=–-]?\s*\d)/]];
  const PHONE = /(?:\+?972[\s-]?|0)(?:5\d|7\d|[23489])[\s-]?\d{3}[\s-]?\d{4}(?!\d)|(?<![\d-])5\d-\d{3}-?\d{4}(?!\d)|(?<!\d)\+\d{10,14}(?!\d)/g;
  const tidy = s => String(s || '').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/^[\s,.;:–()-]+|[\s,;:–(-]+$/g, '').trim();
  const fixPhone = p => { let d = p.replace(/\D/g, ''); if (p.trim()[0] === '+' && !d.startsWith('972')) return '+' + d; if (d.startsWith('972')) d = '0' + d.slice(3).replace(/^0/, ''); else if (d[0] !== '0') d = '0' + d; return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 2) + '-' + d.slice(2); };

  // ---------- תאריך בשורת כותרת ("לו״ז ליום רביעי 30.12") ----------
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function headDate(line, now) {
    let rest = line, date = '';
    const plus = n => { const x = new Date(now); x.setDate(x.getDate() + n); return x; };
    const m = /(?:^|\D)(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?!\d)/.exec(line);
    if (m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) {
      const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : now.getFullYear(), d = new Date(y, m[2] - 1, +m[1]);
      if (!m[3] && (d - now) / 864e5 < -60) d.setFullYear(y + 1);
      date = ymd(d); rest = rest.replace(m[0], ' ');
    }
    const w = new RegExp(`(?:^|\\s)[לב]?יום\\s+(${DAYS.join('|')}|[אבגדהו]['׳]?)(?=$|[\\s,.:])`).exec(rest);
    if (w) { rest = rest.replace(w[0], ' '); if (!date) { const k = w[1].length > 2 ? DAYS.indexOf(w[1]) : 'אבגדהו'.indexOf(w[1][0]); date = ymd(plus((k - now.getDay() + 7) % 7 || 7)); } }
    rest = rest.replace(/(?:^|\s)[לב]?(היום|מחרתיים|מחר)(?=$|[\s,.:])/, (x, k) => { if (!date) date = ymd(plus({ 'היום': 0, 'מחר': 1, 'מחרתיים': 2 }[k])); return ' '; });
    rest = rest.replace(/[^א-ת\s]/g, ' ').replace(/(?:^|\s)[הלבו]*(?:לוז|לו ז|הצעות|הצעת|מחיר|ביקורים|ביקור|מדידות|מדידה|פגישות|לקוחות|רשימה|רשימת|של|יום|תאריך|זה|הנה)(?=$|\s)/g, ' ').replace(/(?:^|\s)[הלבו]*(?:הצעות|הצעת|מחיר|ביקורים|מדידות|לוז)(?=$|\s)/g, ' ');
    return date && !rest.trim() ? date : '';
  }
  const isHead = line => !line.replace(/[^א-ת\s]/g, '').replace(/(?:^|\s)[הלבו]*(?:לוז|לו ז|הצעות|הצעת|ביקורים|ביקור|מדידות|לקוחות|רשימה|רשימת|של)(?=$|\s)/g, ' ').replace(/(?:^|\s)[הלבו]*(?:מחיר|הצעות|הצעת|ביקורים|מדידות)(?=$|\s)/g, ' ').trim() && /[א-ת]/.test(line);

  // ---------- שורה אחת: שם, כתובת, הערה ----------
  function split(line, needName) {
    let s = line, note = '', name = '', time = '';
    s = s.replace(/(?:^|\s)(?:בשעה|ב-?)?\s?([01]?\d|2[0-3]):([0-5]\d)(?=$|[\s,.])/, (x, a, b) => { time = a.padStart(2, '0') + ':' + b; return ' '; });
    if (!time) s = s.replace(/(?:^|\s)בשעה\s+(\d{1,2})(?=$|[\s,.])/, (x, a) => { let n = +a; if (n < 7) n += 12; if (n > 23) return x; time = String(n).padStart(2, '0') + ':00'; return ' '; });
    const f = FAM.exec(s);
    let before = '', rest = s;
    if (f) { before = s.slice(0, f.index + (/^[^א-ת]/.test(f[0]) ? 1 : 0)); rest = s.slice(f.index + f[0].length).replace(/^(?:משפחת|משפחה)\s+/, ''); }
    const takeNote = t => { const m = NOTE.exec(t); if (!m) return t; note = tidy(t.slice(m.index)); return t.slice(0, m.index); };
    if (f || needName) {
      // המילים של השם: עד פסיק, מספר, רווח כפול, מילת רחוב או עיר
      const stops = [/[,\n;:]|\s[–-]\s|\d|\s{2,}|\(/, STREET, CITYRE, NOTE].map(re => { const m = re.exec(rest); return m && (m.index > 0 || re === STREET || re === CITYRE) ? m.index : 1e9; });
      const at = Math.min(...stops), chunk = rest.slice(0, at === 1e9 ? rest.length : at);
      const words = chunk.trim().split(/\s+/).filter(Boolean);
      const digit = stops[0] === at && /\d/.test(rest[at] || ''); // "פלד צבי מסליאנסקי 26": הרחוב מתחיל לפני המספר, אז השם הוא רק המילה הראשונה
      let n = words.length;
      if (digit || n > 3) { n = 1; while (JOIN.test(words[n - 1]) && n < words.length - (digit ? 1 : 0)) n++; }
      if (digit && words.length < 2) n = f ? words.length : 0; // "רמבם 8" זו כתובת, לא שם
      if (n && !(words.length === 1 && /^(?:קומה|דירה|רחוב)$/.test(words[0]))) {
        name = words.slice(0, n).join(' ');
        let p = 0; for (let i = 0; i < n; i++) p = rest.indexOf(words[i], p) + words[i].length;
        rest = rest.slice(p);
      }
    }
    if (!name && f) { before = ''; }
    let addr = takeNote(before + ' ' + rest);
    // הערה שנכתבה באמצע, ואחריה כתובת: "וילון לסלון רחוב הדקל 5"
    if (!/\d/.test(addr) && !CITYRE.test(addr) && /\d/.test(note)) { const m = STREET.exec(note); if (m) { addr += ' ' + note.slice(m.index); note = tidy(note.slice(0, m.index)); } }
    addr = tidy(addr.replace(/(?:^|\s)(?:יחד|טלפון|טל'?|נייד|פלאפון|הכתובת|כתובת|גרים ב|גרה ב|גר ב)(?=$|[\s:.,]):?/g, ' ').replace(/^\W*ברחוב\s/, 'רחוב '));
    if (addr && !/\d/.test(addr) && !STREET.test(addr) && !CITYRE.test(addr)) { note = tidy([addr, note].filter(Boolean).join(', ')); addr = ''; }
    return { name: tidy(name), address: addr, note, time };
  }

  // ---------- כל הטקסט ----------
  function parse(text, today) {
    const now = today ? new Date(today) : new Date(); now.setHours(0, 0, 0, 0);
    const lines = [];
    String(text || '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/[״”“]/g, '"').replace(/[׳’`]/g, "'").replace(/[‐‑‒]/g, '-').split(/\r?\n/).forEach(l => {
      let brk = false;
      // כותרת של הודעה שהועתקה: "[29.12, 10:32] שם:" או "29.12.2026, 10:32 - שם:"
      l = l.replace(/^\s*(?:\[[^\]]*\d{1,2}:\d\d[^\]]*\]|\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d\d(?::\d\d)?\s+-)\s*[^:]{1,45}:\s*/, () => { brk = true; return ''; });
      l = l.replace(/[*_~]/g, ' ').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u20E3]/gu, ' ').replace(/\t/g, ' , ');
      l = l.replace(/^\s*(?:[•·▪●-]|\d{1,2}[.)](?!\d))\s+/, () => { brk = true; return ''; });
      if (brk) lines.push(null);
      lines.push(l.trim() ? l.trim() : '');
    });
    const out = []; let cur = null, date = '';
    const blank = () => ({ name: '', address: '', phone: '', note: '', time: '', date });
    const start = () => { cur = blank(); out.push(cur); return cur; };
    const add = (k, v) => { if (v) cur[k] = cur[k] ? cur[k] + (k === 'name' ? ' ' : ', ') + v : v; };
    for (let li = 0; li < lines.length; li++) {
      const raw = lines[li];
      if (raw === null) { cur = null; continue; }
      if (!raw) { if (cur && cur.name && (cur.address || cur.phone)) cur = null; continue; }
      const phones = (raw.match(PHONE) || []).map(fixPhone);
      let l = raw.replace(PHONE, '  ').trim();
      if (!phones.length) {
        const hd = headDate(l, now); if (hd) { date = hd; cur = null; continue; }
        if (isHead(l)) { cur = null; continue; }
      }
      const lab = LABEL.find(x => x[1].test(phones.length && x[0] === 'phone' ? raw : l));
      const setPhones = () => phones.forEach(p => { if (!cur.phone) cur.phone = p; else if (cur.phone !== p) add('note', 'טלפון נוסף ' + p); });
      if (lab && !(lab[0] === 'phone' && FAM.test(raw))) {
        const k = lab[0], v = tidy(l.replace(lab[1], ''));
        if (!cur || (k === 'name' && (cur.name || cur.address)) || (k === 'address' && cur.address) || (k === 'phone' && cur.phone && cur.name && phones[0] !== cur.phone && !cur.address)) start();
        if (k === 'name') cur.name = tidy(v.replace(/^(?:ל?משפחת|משפ'?)\s+/, '')); else if (k === 'city' || k === 'extra') add('address', v || tidy(l)); else if (k !== 'phone') add(k, v);
        setPhones(); continue;
      }
      l = l.replace(/(?:^|\s)(?:טלפון|טל'?|נייד|פלאפון)\s*[:.]?\s*(?=$|\s{2})/g, ' ');
      if (!/[א-ת\d]/.test(l)) { // רק טלפון בשורה
        if (!phones.length) continue;
        if (!cur || (cur.phone && cur.name && (cur.address || lines.slice(li + 1).find(x => x) !== undefined && cur.phone !== phones[0]))) start();
        setPhones(); continue;
      }
      const fam = FAM.test(' ' + l), full = cur && cur.name && (cur.address || cur.phone);
      const looksAddr = (/\d/.test(l) || CITYRE.test(l) || STREET.test(' ' + l + ' ')) && !fam;
      let needName = !cur || !cur.name || fam;
      // שורה שלישית ואילך: כתובת ללקוח שעוד אין לו כתובת, הערה, או לקוח חדש
      if (cur && cur.name && !fam) {
        if (looksAddr && (!cur.address || (/^(?:קומה|דירה|כניסה|ב?קוד)/.test(l) || (CITYRE.test(l) && !/\d/.test(l) && !CITYRE.test(cur.address))))) needName = false;
        else if (NOTE.test(l) && NOTE.exec(l).index === 0) { add('note', tidy(l)); setPhones(); continue; }
        else if (full || phones.length || looksAddr) needName = true;
        else { start(); needName = true; } // רשימת שמות, שם בכל שורה
      }
      if (needName && cur && (cur.name || (cur.address && fam)) ) start();
      if (!cur) start();
      const p = split(l, needName);
      if (needName) { if (p.name) add('name', p.name); }
      if (p.address) add('address', p.address);
      if (p.note) add('note', p.note);
      if (p.time) cur.time = p.time;
      setPhones();
    }
    return out.filter(x => x.name || x.address || x.phone);
  }
  root.ViVisitsParse = { parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ViVisitsParse;
})(typeof window !== 'undefined' ? window : globalThis);
