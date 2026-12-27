// הבנת דיבור: מקבל משפט בעברית ואת הנתונים, ומחזיר רשימת פעולות מוכנות לאישור.
// לא שומר כלום ולא מצייר כלום. הכל קורה בטלפון, בלי שירות בתשלום.
(function (root) {
  'use strict';

  // ---------- מספרים במילים ----------
  const U = { 'אפס': 0, 'אחת': 1, 'אחד': 1, 'שתיים': 2, 'שתים': 2, 'שתי': 2, 'שניים': 2, 'שנים': 2, 'שלוש': 3, 'שלושה': 3, 'שלושת': 3, 'ארבע': 4, 'ארבעה': 4, 'ארבעת': 4, 'חמש': 5, 'חמישה': 5, 'חמשה': 5, 'חמשת': 5, 'שש': 6, 'שישה': 6, 'ששה': 6, 'ששת': 6, 'שבע': 7, 'שבעה': 7, 'שבעת': 7, 'שמונה': 8, 'שמונת': 8, 'תשע': 9, 'תשעה': 9, 'תשעת': 9 };
  const TEN = { 'עשר': 10, 'עשרה': 10, 'עשרת': 10 };
  const TENS = { 'עשרים': 20, 'שלושים': 30, 'ארבעים': 40, 'חמישים': 50, 'שישים': 60, 'ששים': 60, 'שבעים': 70, 'שמונים': 80, 'תשעים': 90 };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isDigits = w => /^\d+(\.\d+)?$/.test(w || '');
  const numWord = w => has(U, w) || has(TEN, w) || has(TENS, w) || ['מאה', 'מאתיים', 'אלף', 'אלפיים'].includes(w);

  // קורא מספר אחד שמתחיל במקום i. מחזיר [ערך, כמה מילים] או null
  function readNumber(w, i) {
    let total = 0, last = 9, n = 0;
    const at = k => { const x = w[i + k] || ''; return n && /^ו/.test(x) && (numWord(x.slice(1)) || isDigits(x.slice(1))) ? x.slice(1) : x; };
    for (;;) {
      const a = at(n), b = w[i + n + 1] || '';
      let v, mag, used = 1;
      const small = has(U, a) ? U[a] : has(TEN, a) ? 10 : isDigits(a) && !n ? +a : null;
      if (a === 'אלפיים') { v = 2000; mag = 4; }
      else if (small !== null && (b === 'אלפים' || (b === 'אלף' && isDigits(a)))) { v = small * 1000; mag = 4; used = 2; }
      else if (a === 'אלף') { v = 1000; mag = 4; }
      else if (a === 'מאתיים') { v = 200; mag = 3; }
      else if (small !== null && b === 'מאות') { v = small * 100; mag = 3; used = 2; }
      else if (a === 'מאה') { v = 100; mag = 3; }
      else if (has(TENS, a)) { v = TENS[a]; mag = 2; }
      else if (has(U, a) && U[a] && has(TEN, b)) { v = U[a] + 10; mag = 1; used = 2; }
      else if (has(U, a)) { v = U[a]; mag = 1; }
      else if (has(TEN, a)) { v = 10; mag = 1; }
      else if (isDigits(a) && !n) { v = +a; mag = 1; }
      else break;
      if (mag >= last) break;
      total += v; last = mag; n += used;
    }
    if (!n) return null;
    const nx = w[i + n];
    if (nx === 'וחצי') { total += last === 4 ? 500 : 0.5; n++; }
    else if (nx === 'ורבע') { total += last === 4 ? 250 : 0.25; n++; }
    else if (nx === 'נקודה' && Number.isInteger(total)) {
      let k = i + n + 1, zeros = '';
      while (w[k] === 'אפס') { zeros += '0'; k++; }
      const f = readNumber(w, k);
      if (f && Number.isInteger(f[0])) { total = parseFloat(`${total}.${zeros}${f[0]}`); n = k - i + f[1]; }
    }
    return [Math.round(total * 100) / 100, n];
  }

  function toDigits(text) {
    const w = text.split(' ').filter(Boolean), out = [];
    for (let i = 0; i < w.length;) {
      let pre = '', word = w[i];
      if (!numWord(word) && !isDigits(word)) {
        const m = /^([בלוכ])[-־]?(.+)$/.exec(word);
        if (m && (numWord(m[2]) || isDigits(m[2]))) { pre = m[1]; word = m[2]; }
      }
      if (numWord(word) || isDigits(word)) {
        const copy = w.slice(); copy[i] = word;
        const r = readNumber(copy, i);
        if (r) { if (pre) out.push(pre); out.push(r[1] === 1 && isDigits(word) ? word : String(r[0])); i += r[1]; continue; }
      }
      out.push(w[i]); i++;
    }
    return out.join(' ');
  }

  // ---------- ניקוי ----------
  function clean(s) {
    return (' ' + String(s || '') + ' ')
      .replace(/[\u0591-\u05C7\u200e\u200f]/g, '')
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
      .replace(/\sצ[׳'’]?ק(?=[\s.,])|\sשיק(?=[\s.,])|\sהמחאה(?=[\s.,])/g, ' צק').replace(/\sבצ[׳'’]?ק(?=[\s.,])|\sבשיק(?=[\s.,])/g, ' בצק')
      .replace(/ש["״”]?ח(?=[\s.,]|$)|שקלים|שקל|₪/g, ' ₪ ')
      .replace(/["״”“'׳’`]/g, '')
      .replace(/[?!;:](?!\d)/g, ' ').replace(/[־–—-]/g, ' ')
      .replace(/באר שבע/g, 'באר_שבע').replace(/קרי?ית ארבע/g, 'קרית_ארבע')
      .replace(/([א-ת])(\d)/g, '$1 $2').replace(/(\d)([א-ת])/g, '$1 $2')
      .replace(/[ \t]+/g, ' ');
  }

  // ---------- שמות ----------
  const FINAL = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ', 'ט': 'ת', 'ק': 'כ', 'ע': 'א', 'ס': 'ש' };
  const phon = s => String(s || '').replace(/[^א-תa-z]/gi, '').replace(/[םןץףךטקעס]/g, c => FINAL[c]).replace(/יי+/g, 'י').replace(/וו+/g, 'ו');
  const bones = s => s[0] + s.slice(1).replace(/[ויאה]/g, '');
  function dist(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  }
  const STOP = new Set(('של את עם על אל לי לך לו לה לנו היום מחר אתמול מחרתיים שלשום יום בשעה שעה בבוקר בערב בצהריים הצהריים אחר תוסיף תוסיפי תרשום תרשמי תכניס תמחק מחק תוריד תבטל תסיר הסר תפתח פתח תראה תקבע קבע שילם שילמה שילמו שילמתי שילמנו קיבלתי קיבלנו קיבל קיבלה העביר העבירה העברתי נתן נתנה נתתי קניתי קנינו קנייה קניה הזמנתי הזמנה ההזמנה הזמנות לקוח לקוחה הלקוח חדש חדשה מסילה מסילות המסילה המסילות התקנה התקנות ההתקנה להתקין להתקנה ביקור מדידה מדידות מחיר המחיר סכום הסכום תשלום התשלום מקדמה הערה מזומן במזומן בהעברה העברה בנקאית ביט בביט אשראי באשראי צק בצק מטר מטרים כמה מה מי מתי איפה חייב חייבת חייבים נשאר טלפון הטלפון כתובת הכתובת רחוב ברחוב עולה עלה דף הדף תפירה בתפירה בד ספק הספק ספקים לספקים מוכן מוכנה הותקן התקנו סיימנו עוד גם וגם אחרי לפני הכל כל זה בסך סך שולם חודש החודש רווח מכירות קרפ פשתן רומאי זברה גלילה וניציאני עבור בשביל בקומה קומה דירה צריך צריכה רוצה יש לתאריך בתאריך תאריך').split(' '));

  function wordScore(name, w) {
    const one = (x, strip) => {
      if (STOP.has(w) && x !== name) return 0;
      if (x === name) return 1 - strip;
      const a = phon(name), b = phon(x);
      if (a.length < 2 || b.length < 2) return 0;
      if (a === b) return 0.95 - strip;
      if (STOP.has(w) || a[0] !== b[0]) return 0;
      if (a.length >= 4 && b.length >= 3 && bones(a).length >= 3 && bones(a) === bones(b)) return 0.82 - strip;
      const d = dist(a, b), len = Math.min(a.length, b.length);
      if (d === 1 && len >= 4) return 0.75 - strip;
      if (d === 2 && len >= 6) return 0.64 - strip;
      return 0;
    };
    let best = one(w, 0);
    if (/^[לבמוהש]..+/.test(w)) best = Math.max(best, one(w.slice(1), 0.04));
    if (/^ו[לבמהש]..+/.test(w)) best = Math.max(best, one(w.slice(2), 0.05));
    return best;
  }
  const nameParts = n => String(n || '').replace(/\([^)]*\)?/g, ' ').replace(/["״'׳]/g, '').split(/[\s\-,]+/).filter(x => x.length > 1 && !['משפחת', 'משפ', 'חתן', 'בית', 'של'].includes(x));
  // מוצא ברשימה את מי שהשם שלו נאמר. מחזיר מהמתאים ביותר והלאה
  function findNames(list, words, skip) {
    const out = [];
    for (const row of list) {
      const parts = nameParts(row.name);
      if (!parts.length) continue;
      let sum = 0, hits = 0, best = 0; const used = [];
      for (const p of parts) {
        let b = 0, at = -1;
        words.forEach((w, i) => { if ((skip && skip.has(i)) || used.includes(i) || /^\d/.test(w)) return; const s = wordScore(p, w); if (s > b) { b = s; at = i; } });
        if (b >= 0.58) { hits++; sum += b; used.push(at); best = Math.max(best, b); }
      }
      if (hits) out.push({ row, used, score: best + 0.3 * (hits - 1) - 0.02 * (parts.length - hits), sure: sum / hits >= 0.8 });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  // ---------- תאריך ושעה ----------
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = (d, n) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
  // past: פעולה שכבר קרתה ("שילם ביום ראשון"), אז הולכים אחורה ולא קדימה
  function takeDate(t, now, past, dots) {
    let date = '';
    const cut = (re, fn) => { if (date) return; const m = re.exec(t); if (!m) return; const d = fn(m); if (d && !isNaN(d)) { date = ymd(d); t = t.replace(m[0], ' '); } };
    const dm = (d, m, y) => {
      if (m < 1 || m > 12 || d < 1 || d > 31) return null;
      const x = new Date(y ? (y < 100 ? 2000 + y : y) : now.getFullYear(), m - 1, d);
      if (!y) { const diff = (x - now) / 864e5; if (!past && diff < -60) x.setFullYear(x.getFullYear() + 1); if (past && diff > 60) x.setFullYear(x.getFullYear() - 1); }
      return x;
    };
    cut(/ [לבמ]?מחרתיים(?= )/, () => plus(now, 2));
    cut(/ [לבמ]?מחר(?= )/, () => plus(now, 1));
    cut(/ [לבמ]?היום(?= )/, () => plus(now, 0));
    cut(/ [מ]?אתמול(?= )/, () => plus(now, -1));
    cut(/ [מ]?שלשום(?= )/, () => plus(now, -2));
    cut(new RegExp(` (?:[לב] )?(\\d{1,2}) [בל]?(${MONTHS.join('|')})(?: (20\\d\\d))?(?= )`), m => dm(+m[1], MONTHS.indexOf(m[2]) + 1, +m[3] || 0));
    cut(/ (?:[לב]?תאריך )?(?:[לב] )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?= )/, m => dm(+m[1], +m[2], +m[3] || 0));
    cut(dots ? / (?:[לב]?תאריך )?(?:[לב] )?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?= )/ : / [לב]?תאריך (?:[לב] )?(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?(?= )/, m => dm(+m[1], +m[2], +m[3] || 0));
    cut(new RegExp(` [לב]?יום (${DAYS.join('|')})(?: ה?(בא|קרוב))?(?= )`), m => {
      const diff = (DAYS.indexOf(m[1]) - now.getDay() + 7) % 7;
      return past ? plus(now, diff ? diff - 7 : 0) : plus(now, diff || 7);
    });
    return [date, t];
  }
  function takeTime(t, bare) {
    let time = '';
    const part = / (?:אחר הצהריים|אחרי הצהריים|אחהצ|בצהריים|בערב|בלילה)(?= )/.exec(t), morning = / בבוקר(?= )/.exec(t);
    const set = (h, m) => {
      if (h > 23 || m > 59) return false;
      if (h < 12 && !morning && (part || h < 7) && !(h === 0)) h += 12;
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; return true;
    };
    const tries = [/ (?:[בל] ?)?(?:[בל]?שעה )?(\d{1,2}):(\d\d)(?= )/, / [בל]?שעה (\d{1,2}) (\d\d)(?= )/, / [בל]?שעה (\d{1,2})(\.5|\.25|\.[0-5]\d)?(?= )/];
    if (part || morning) tries.push(/ (?:ב )?(\d{1,2})(\.5|\.25)?(?= (?:אחר|אחהצ|בצהריים|בערב|בלילה|בבוקר))/);
    if (bare) tries.push(/ ב (\d{1,2})(\.5|\.25)?(?= )(?! (?:₪|מטר))/);
    for (const re of tries) {
      const m = re.exec(t);
      if (!m) continue;
      const mm = !m[2] ? 0 : m[2] === '.5' ? 30 : m[2] === '.25' ? 15 : +m[2].replace('.', '');
      if (set(+m[1], mm)) { t = t.replace(m[0], ' '); break; }
    }
    if (time) t = t.replace(/ (?:אחר הצהריים|אחרי הצהריים|אחהצ|בצהריים|בערב|בלילה|בבוקר)(?= )/, ' ');
    return [time, t];
  }
  function takePhone(t) {
    const m = / (?:(\+?972)|0)(?: ?\d){8,9}(?= )/.exec(t);
    if (!m) {
      const w = / אפס(?: (?:אפס|אחת|שתיים|שתים|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע)){8,9}(?= )/.exec(t);
      return w ? [w[0].trim().split(' ').map(x => U[x]).join(''), t.replace(w[0], ' ')] : ['', t];
    }
    let d = m[0].replace(/\D/g, ''); if (d.startsWith('972')) d = '0' + d.slice(3);
    return [d, t.replace(m[0], ' ')];
  }

  const METHODS = [['מזומן', / ב?מזומן(?= )/], ['העברה', / ב?העברה(?: בנקאית)?(?= )/], ['ביט', / ב?ביט(?= )/], ['צ׳ק', / ב?צק(?= )/], ['אשראי', / ב?(?:כרטיס )?אשראי(?= )/]];
  const takeMethod = t => { for (const [v, re] of METHODS) if (re.test(t)) return [v, t.replace(re, ' ')]; return ['', t]; };
  const FABRICS = ['קרפ', 'פשתן', 'רומאי', 'זברה', 'גלילה', 'וניציאני'];
  const fabricOf = t => FABRICS.find(f => new RegExp(` [בהומ]?${f}(?= )`).test(t)) || (/ קרפ?ה(?= )/.test(t) ? 'קרפ' : '');
  const CITIES = ['ירושלים', 'בני ברק', 'תל אביב', 'פתח תקווה', 'פתח תקוה', 'ביתר עילית', 'ביתר', 'בית שמש', 'מודיעין עילית', 'מודיעין', 'קרית ספר', 'אלעד', 'אשדוד', 'אשקלון', 'נתניה', 'חיפה', 'רכסים', 'צפת', 'טבריה', 'רחובות', 'רמת גן', 'גבעתיים', 'חולון', 'בת ים', 'ראשון לציון', 'לוד', 'רמלה', 'באר_שבע', 'נתיבות', 'אופקים', 'הרצליה', 'רעננה', 'כפר סבא', 'הוד השרון', 'כפר חבד', 'עפולה', 'חדרה', 'גבעת שמואל', 'רמת השרון', 'קרית גת', 'קרית מלאכי', 'יבנה', 'נס ציונה', 'עמנואל', 'חריש', 'כרמיאל', 'נהריה', 'עכו', 'אריאל', 'מירון', 'תפרח', 'קוממיות', 'קרית_ארבע', 'גבעת זאב', 'טלז סטון', 'מגדל העמק', 'בני עיש'];
  function takeCity(t) {
    for (const c of CITIES) { const m = new RegExp(` (?:העיר |עיר )?[מבל]?${c}(?= )`).exec(t); if (m) return [c.replace('_', ' '), t.replace(m[0], ' ')]; }
    return ['', t];
  }
  // הסכום במשפט: קודם מה שלידו "שקל", אחר כך מה שאחרי ב-, ואחר כך הגדול ביותר. לא מטרים ולא חלונות
  function amountOf(t) {
    t = t.replace(/ ו?(?:נשאר|נשארו|יישאר|מתוך|עוד חייב|חייב)(?= ).*$/, ' ');
    const all = [...t.matchAll(/ (ב |של )?(\d+(?:\.\d+)?)(?= (₪)?)(?! (?:מטר|מטרים|חלונות|יחידות|וילונות|מסילות))/g)].map(m => ({ b: Boolean(m[1]), v: +m[2], s: Boolean(m[3]) }));
    const pick = all.find(x => x.s) || all.filter(x => x.b).pop() || all.slice().sort((a, b) => b.v - a.v)[0];
    return pick ? pick.v : '';
  }

  // ---------- מה רצו לעשות ----------
  const RE = {
    ask: /^ (?:ו?(?:כמה|מה|מי|מתי|איפה|איזה|אילו|האם)|תגיד לי|תגידי לי)(?= )/,
    del: / ו?(?:תמחק|תמחקי|מחק|למחוק|תוריד|תורידי|להוריד|תבטל|תבטלי|לבטל|תסיר|תסירי|הסר|תוציא|תוציאי)(?= )/,
    newCust: / ל?לקוח(?:ה)? חדש(?:ה)?(?= )/,
    newOrder: / ל?הזמנה חדשה(?= )| (?:תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תפתח|תפתחי)(?: לי)? הזמנה(?= )/,
    open: / (?:תפתח|תפתחי|פתח|תראה|תראי|תציג|תעבור|תיכנס|תכנס)(?= )/,
    note: / (?:הערה|תעיר)(?= )/,
    buy: / ו?ה?(?:קניתי|קנינו|קנייה|קניה|הזמנתי|לקחתי|חשבונית|תפר|תפרה|תפרו)(?= )/,
    iPaid: / ו?(?:שילמתי|שילמנו|העברתי|העברנו|נתתי|נתנו)(?= )/,
    theyPaid: / ו?(?:שילם|שילמה|שילמו|שלם|קיבלתי|קיבלנו|העביר|העבירה|העבירו|נתן|נתנה|מקדמה|תשלום|התשלום|מהתשלום|לתשלום)(?= )/,
    rail: / ו?[הלב]?(?:מסילה|מסילות|מסילת)(?= )/,
    install: / ו?[הלב]?(?:התקנה|התקנות|התקין|תתקין|מתקינים)(?= )/,
    visit: / ו?[הלב]?(?:ביקור|פגישה|מדידה|מדידות|למדוד|מודדים)(?= )/,
    price: / ו?[הלב]?(?:מחיר|מכירה|מכרתי|מכרנו)(?= )/,
    page: / ו?[הל]?(?:דף|מתפרה|תפירה)(?= )/,
    phone: / ה?(?:טלפון|נייד|מספר)(?= )/,
    address: / ו?ה?(?:כתובת|גר|גרה|גרים)(?= )/
  };
  const statusOf = t => {
    if (/ (?:הותקן|הותקנה|התקנו|התקנתי|סיימנו|סיימתי|הותקנו)(?= )/.test(t)) return 'הותקן, מחכה לתשלום';
    if (/ מוכנ?ן?(?:ה|ים)?(?: להתקנה)?(?= )/.test(t)) return 'מוכן להתקנה';
    if (/ (?:בתפירה|לתפירה)(?= )/.test(t)) return 'בתפירה';
    if (/ ל?הצעת מחיר(?= )/.test(t)) return 'הצעת מחיר';
    if (/ לא רלוונטי(?:ת)?(?= )/.test(t)) return 'לא רלוונטי';
    return '';
  };

  function parseOne(raw, db, now, ctx) {
    let t = ' ' + raw.trim() + ' ';
    let phone; [phone, t] = takePhone(t);
    t = ' ' + toDigits(t) + ' ';
    const kind0 = k => RE[k].test(t);
    const words = () => t.trim().split(' ').filter(Boolean);
    const sup = () => findNames((db.suppliers || []).concat((db.suppliers || []).filter(s => /פאדי/.test(s.name)).map(s => ({ ...s, name: 'המתפרה' })), (db.suppliers || []).filter(s => /פאדי/.test(s.name)).map(s => ({ ...s, name: 'למתפרה' }))), words()).filter(x => x.score >= 0.75);
    const cust = skip => {
      const f = findNames(db.customers || [], words(), skip);
      const top = f[0];
      return { id: top ? top.row.id : '', row: top && top.row, sure: Boolean(top && top.sure), many: f.filter(x => top && top.score - x.score < 0.03).length > 1, ids: f.slice(0, 6).map(x => x.row.id) };
    };
    // ההזמנה של הלקוח: קודם פתוחות, ומתוכן החדשה ביותר
    const ordersFor = (ids, good) => {
      const rank = o => (good(o) ? 0 : 1);
      return (db.orders || []).filter(o => ids.includes(o.customer) && o.status !== 'לא רלוונטי')
        .sort((a, b) => ids.indexOf(a.customer) - ids.indexOf(b.customer) || rank(a) - rank(b) || String(b.orderDate || b.created_at || '').localeCompare(String(a.orderDate || a.created_at || '')));
    };
    const left = o => Math.max(0, (+o.price || 0) - (+o.paid || 0));
    const openO = o => !['שולם', 'לא רלוונטי'].includes(o.status);
    const pickOrder = (good, skip) => {
      const c = cust(skip); const list = ordersFor(c.ids, good || openO);
      const mine = list.filter(o => o.customer === c.id);
      return { order: mine[0] || null, c, warn: !c.id ? 'לא מצאתי את הלקוח. תבחר מהרשימה' : !mine.length ? `אין הזמנה פתוחה ל${c.row.name}` : c.many ? 'יש כמה לקוחות עם שם דומה. תבדוק שזה הנכון' : !c.sure ? 'לא בטוח ששמעתי את השם נכון. תבדוק' : mine.filter(good || openO).length > 1 ? 'ללקוח הזה יש כמה הזמנות. תבדוק שזאת הנכונה' : '' };
    };

    // שאלות
    if (RE.ask.test(t) || / כמה $/.test(t) || / לא (?:שילם|שילמה|שילמו|נתן|נתנה|העביר|העבירה)(?= )/.test(t)) {
      const s = sup()[0], c = cust(s && new Set(s.used));
      let day; [day] = takeDate(t, now, false, true);
      const mon = MONTHS.findIndex(m => new RegExp(` [בל]?${m}(?= )`).test(t));
      const q = / (?:רווח|הרווחתי|הרווחנו|מכרתי|מכרנו|מכירות|ההכנסות|הכנסות|הרווח)(?= )/.test(t) ? 'month'
        : /^ ו?מי /.test(t) && / (?:חייב|חייבים|שילם|שילמו)(?= )/.test(t) ? 'debtors'
        : / מתי /.test(t) && c.id ? 'when'
        : / ה?טלפון(?= )/.test(t) && c.id ? 'contact' : / ה?כתובת(?= )| גר | גרה /.test(t) && c.id ? 'contact'
        : / (?:חייב|חייבת|חייבים|נשאר|לשלם|לגבות|שילם|שילמה)(?= )/.test(t) ? (s && (!c.id || s.score >= 0.9) ? 'supplier' : c.id ? 'left' : / (?:אני|אנחנו|ספקים|לספקים|למתפרה)(?= )/.test(t) ? 'suppliers' : 'debtors')
        : c.id ? 'state' : 'day';
      return [{ kind: 'ask', v: { q, customer: ['month', 'debtors', 'suppliers', 'day'].includes(q) ? '' : c.id, supplier: s ? s.row.id : '', date: day || ymd(now), month: mon >= 0 ? mon : null, lastMonth: / (?:חודש שעבר|בחודש שעבר|חודש הקודם)(?= )/.test(t) }, warn: c.id && !c.sure && ['when', 'contact', 'left', 'state'].includes(q) ? 'לא בטוח ששמעתי את השם נכון' : '' }];
    }

    const isNewC = kind0('newCust'), isNewO = kind0('newOrder');
    if (isNewC || isNewO) {
      let method, city, date, address = '', name = '', paid = '';
      [method, t] = takeMethod(t); [city, t] = takeCity(t); [date, t] = takeDate(t, now, true, false);
      const pm = / ו?(?:שילם|שילמה|שילמו|מקדמה|נתן|נתנה)(?: מקדמה)?(?: של)? (\d+(?:\.\d+)?)(?: ₪)?(?= )/.exec(t);
      if (pm) { paid = +pm[1]; t = t.replace(pm[0], ' '); }
      const am = / (?:ב?רחוב|ב?כתובת|גר ב|גרה ב|גר|גרה) ((?:(?!טלפון|מחיר|קרפ|פשתן|זברה|רומאי|גלילה|וניציאני)[^\s]+ ){1,4}?\d{1,3}|(?:(?!טלפון|מחיר|קרפ|פשתן)[^\s\d]+ ?){1,3})(?= |$)/.exec(t);
      if (am) { address = am[1].trim(); t = t.replace(am[0], ' '); }
      const price = amountOf(t), fabric = fabricOf(t);
      const c = isNewC ? { id: '' } : cust();
      if (!c.id) {
        const rest = isNewC ? t.slice(RE.newCust.exec(t).index + RE.newCust.exec(t)[0].length) + ' ' : t.slice(RE.newOrder.exec(t).index + RE.newOrder.exec(t)[0].length) + ' ';
        name = (' ' + rest).split(/ (?:ה?טלפון|ה?נייד|ה?מספר|ב?מחיר|ב?סכום|ב|\d[\d.]*|₪|וה?טלפון|סוג|בד)(?= )/)[0]
          .replace(new RegExp(` [בהו]?(?:${FABRICS.join('|')})(?= |$)`, 'g'), ' ').replace(/ (?:בשם|שם|שקוראים לו|שקוראים לה|קוראים לו|קוראים לה|של|עבור|את|וילונות|וילון)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
        if (!isNewC) name = name.replace(/^ל/, '');
        name = name.replace(/_/g, ' ');
        const same = name && findNames(db.customers || [], name.split(' ')).find(x => x.score >= 0.95 && nameParts(x.row.name).length === name.split(' ').length);
        return [{ kind: 'newCustomer', v: { name, phone, area: city, address, withOrder: 'כן', fabric, price, paid, method }, warn: same ? `שים לב: כבר יש לקוח בשם ${same.row.name}` : '' }];
      }
      return [{ kind: 'newOrder', v: { customer: c.id, fabric, price, paid, method, date: date || ymd(now) }, warn: c.many ? 'יש כמה לקוחות עם שם דומה. תבדוק שזה הנכון' : c.sure ? '' : 'לא בטוח ששמעתי את השם נכון. תבדוק' }];
    }

    // הערה: כל מה שאחרי שם הלקוח
    if (kind0('note')) {
      const o = pickOrder();
      const w = words(), hit = findNames(db.customers || [], w)[0];
      const from = hit ? Math.max(...hit.used) + 1 : w.findIndex(x => /הערה|תעיר/.test(x)) + 1;
      return [{ kind: 'note', v: { order: o.order ? o.order.id : '', note: w.slice(from).join(' ').replace(/^ש(?=[א-ת]{3})/, '').replace(/_/g, ' ') }, warn: o.warn }];
    }

    // מחיקה וביטול
    if (kind0('del')) {
      const what = kind0('rail') ? 'rail' : kind0('install') ? 'install' : kind0('buy') ? 'purchase' : / ה?(?:הזמנה|ההזמנה)(?= )/.test(t) ? 'order' : kind0('theyPaid') || / מה?(?:תשלום|חוב)/.test(t) ? 'pay' : '';
      const s = sup()[0], w = words();
      if (what === 'pay' && !s) {
        const o = pickOrder(x => +x.paid > 0), a = amountOf(t);
        return [{ kind: 'payment', v: { order: o.order ? o.order.id : '', amount: a ? -a : o.order ? -(+o.order.paid || 0) : '', method: '' }, warn: o.warn }];
      }
      const c = cust(s && new Set(s.used));
      let date; [date] = takeDate(t, now, false, false);
      const lens = [...t.matchAll(/ (\d+(?:\.\d+)?)(?= )/g)].map(m => +m[1]);
      let cand = [];
      const rails = (db.rails || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const nameHit = n => { const f = findNames([{ name: n || '' }], w)[0]; return f ? f.score : 0; };
      const amt = amountOf(t);
      if (what === 'rail' || !what) cand = cand.concat(rails.filter(r => (!date || r.date === date)).map(r => ({ key: 'rail_prep:' + r.id, s: nameHit(r.who) + (lens.includes(+r.len) ? 0.5 : 0) })));
      if (what === 'install' || !what) {
        cand = cand.concat((db.jobs || []).filter(j => !date || j.date === date).map(j => ({ key: 'install_jobs:' + j.id, s: nameHit(j.name) })));
        if (what === 'install') cand = cand.concat((db.orders || []).filter(o => o.install && !o.installDone && o.customer === c.id).map(o => ({ key: 'install:' + o.id, s: 0.9 })));
      }
      if (what === 'purchase') cand = cand.concat((db.purchases || []).map(p => { const o = (db.orders || []).find(x => x.id === p.order); return { key: 'purchases:' + p.id, s: (s && s.row.id === p.supplier ? 0.5 : 0) + (o && o.customer === c.id ? 0.5 : 0) + (amt && +p.amount === amt ? 0.5 : 0) }; }));
      if (what === 'pay' && s) cand = cand.concat((db.supplierPayments || []).filter(p => p.supplier === s.row.id).map(p => ({ key: 'supplierPayments:' + p.id, s: 0.5 + (amt && +p.amount === amt ? 0.5 : 0) })));
      if (what === 'order') cand = cand.concat((db.orders || []).filter(o => o.customer === c.id).map(o => ({ key: 'orders:' + o.id, s: 0.9 })));
      cand = cand.filter(x => x.s >= 0.5).sort((a, b) => b.s - a.s).slice(0, 12);
      return [{ kind: 'remove', v: { target: cand.length ? cand[0].key : '' }, options: cand.map(x => x.key), warn: !cand.length ? 'לא מצאתי מה למחוק. תגיד מה, ושל מי. למשל: תמחק את המסילה של יהל' : cand.length > 1 && cand[1].s === cand[0].s ? 'יש כמה כאלה. תבחר את הנכון' : '' }];
    }

    // מסילות והתקנות: מה שנאמר קודם קובע
    const posOf = k => { const m = RE[k].exec(t); return m ? m.index : 1e9; };
    const st = statusOf(t);
    const s0 = sup()[0];
    const buying = kind0('buy') && !(/ הזמנתי /.test(t) && !s0);

    if (!buying && !kind0('iPaid') && kind0('rail') && posOf('rail') < posOf('install') && !/ (?:שילם|שילמה|שילמו)(?= )/.test(t)) {
      let date; [date, t] = takeDate(t, now, false, false);
      const day = date || ymd(now.getDay() === 6 ? plus(now, 1) : now);
      let x = t.replace(/ \d(?= מסילות )/, ' ').replace(/ (?:ו?[הלב]?(?:מסילה|מסילות|מסילת)|תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תכניסי|תכין|להכין|לחתוך|להכנה|עוד|אחת|מטר|מטרים|ס?מ|סנטימטר|באורך|אורך|של|את|עם|גם|הלוז|ללוז|לוז|למתקין|לי|ו|ל|ב|על|עבור|בשביל)(?= )/g, ' ').replace(/ (?:של|מטר|ו|ב|ל|עם|אורך)(?= )/g, ' ').replace(/ +/g, ' ');
      const list = []; let buf = [];
      const toks = x.trim().split(' ').filter(Boolean);
      const first = toks.length && /^\d/.test(toks[0]);
      for (let i = 0; i < toks.length; i++) {
        const w = toks[i];
        if (/^\d/.test(w)) {
          let v = +w;
          // "שלוש עשרים ושתיים" = 3.22, "3 5" לא מחברים
          const nx = toks[i + 1];
          if (Number.isInteger(v) && v < 10 && /^\d\d$/.test(nx || '')) { v = +(v + '.' + nx); i++; }
          else if (Number.isInteger(v) && v >= 30) v = v / 100;
          list.push({ who: first ? '' : buf.join(' '), len: v.toFixed(2) }); buf = [];
        } else { buf.push(w); if (first && list.length) { let k = list.length - 1; const nx = toks[i + 1]; if (!nx || /^\d/.test(nx)) { const n = buf.join(' '); while (k >= 0 && !list[k].who) list[k--].who = n; buf = []; } } }
      }
      if (!list.length && buf.length) list.push({ who: buf.join(' '), len: '' });
      if (!list.length) list.push({ who: '', len: '' });
      let prev = '';
      return list.map(r => {
        let who = r.who || prev, warn = '';
        if (r.who) {
          const f = findNames(db.customers || [], r.who.split(' '))[0];
          if (f) { who = nameParts(f.row.name).join(' '); if (!f.sure) warn = `שמעתי "${r.who}". הכוונה ל${who}?`; }
          else who = r.who.replace(/^ול(?=..)|^ל(?=..)/, '');
          prev = who;
        }
        return { kind: 'rail', v: { who: who.replace(/_/g, ' '), len: r.len, date: day }, warn: warn || (!r.len ? 'לא שמעתי אורך' : '') };
      });
    }

    if (!buying && !kind0('iPaid') && !/ מוכנ?ן?ה? /.test(t) && (kind0('install') || (kind0('visit') && !/ (?:שילם|שילמה)(?= )/.test(t)))) {
      const visit = !kind0('install');
      let date, time, city; [date, t] = takeDate(t, now, false, true); [time, t] = takeTime(t, true);
      const o = pickOrder();
      if (visit) return [{ kind: 'visit', v: { order: o.order ? o.order.id : '', date: date || ymd(now), time }, warn: o.warn || (!date ? 'לא אמרת לאיזה יום. שמתי היום' : '') }];
      const w = words(), hit = o.c.row && findNames(db.customers || [], w)[0];
      let task = '';
      const tm = / (להתקין .+)$/.exec(t.trimEnd()); if (tm) task = tm[1].replace(/ (?:אצל|ל|ב) ?$/, '').trim();
      if (hit && task && hit.used.some(i => task.split(' ').includes(w[i]))) task = '';
      let name = '';
      if (!hit) { [city, t] = takeCity(t); const m = / (?:אצל |ל)([א-ת]{2,}(?: [א-ת]{2,})?)(?= )/.exec(t.replace(RE.install, ' ').replace(/ להתקין .+$/, ' ')); name = m ? m[1] : ''; }
      return [{ kind: 'install', v: { order: o.order ? o.order.id : '', name: o.order ? '' : hit ? hit.row.name : name, city: city || '', date: date || ymd(now), time, task }, warn: (o.c.id && o.warn && o.order ? o.warn : !o.order ? 'לא מצאתי הזמנה פתוחה, אז זה ייכנס ללו״ז כמשימה' : '') || (!date ? 'לא אמרת לאיזה יום. שמתי היום' : '') }];
    }

    // כסף
    if (buying) {
      let date, method; [date, t] = takeDate(t, now, true, false); [method, t] = takeMethod(t);
      const s = sup()[0], o = pickOrder(null, s && new Set(s.used)), amount = amountOf(t);
      const page = s && /פאדי/.test(s.row.name || '') || (s && s.row.name === 'המתפרה') ? (db.pads || []).find(p => o.order && p.orderId === o.order.id && !+p.cost) : null;
      if (page) return [{ kind: 'pageCost', v: { page: page.id, cost: amount }, warn: o.warn }];
      const w = words(), out = new Set([...(s ? s.used : []), ...((findNames(db.customers || [], w, s && new Set(s.used))[0] || {}).used || [])]);
      const what = w.filter((x, i) => !out.has(i) && !/^(?:ו?(?:קניתי|קנינו|קנייה|קניה|הזמנתי|לקחתי|חשבונית|תפר|תפרה|תפרו)|₪|ב|של|ל|מ|את|עבור|בשביל|תוסיף|תרשום|תכניס|לי|על|סך|בסך|חדשה)$/.test(x) && x !== String(amount)).join(' ').replace(/_/g, ' ');
      return [{ kind: 'purchase', v: { order: o.order ? o.order.id : '', supplier: s ? s.row.id : '', what: what || 'קנייה', amount, date: date || ymd(now) }, warn: (!s ? 'לא שמעתי מאיזה ספק. ' : '') + o.warn }];
    }
    const supGot = s0 && s0.score >= 0.9 && / (?:קיבל|קיבלה)(?= )/.test(t);
    if (kind0('iPaid') || supGot || (kind0('theyPaid') && s0 && s0.score >= 0.9 && !cust(new Set(s0.used)).id && !/ (?:שילם|שילמה|קיבלתי)(?= )/.test(t))) {
      let date, method; [date, t] = takeDate(t, now, true, false); [method, t] = takeMethod(t);
      const s = sup()[0];
      const w = / (?:על|עבור) (.+?)(?= \d| ₪|$)/.exec(t.trimEnd());
      return [{ kind: 'supplierPay', v: { supplier: s ? s.row.id : '', amount: amountOf(t), method: method === 'אשראי' ? '' : method, what: w ? w[1].trim() : 'תשלום', date: date || ymd(now) }, warn: s ? '' : 'לא שמעתי לאיזה ספק. תבחר מהרשימה' }];
    }
    if (kind0('theyPaid') || / שולם(?= )/.test(t)) {
      let method, date; [method, t] = takeMethod(t); [date, t] = takeDate(t, now, true, false);
      const o = pickOrder(x => left(x) > 0), all = / (?:הכל|הכול|את הכל|מלא|היתרה|את היתרה|את השאר|השאר)(?= )/.test(t) || !/\d/.test(t) && / שולם(?= )/.test(t);
      const amount = all && o.order ? left(o.order) : amountOf(t);
      return [{ kind: 'payment', v: { order: o.order ? o.order.id : '', amount, method }, warn: o.warn }];
    }

    if (kind0('open')) {
      const c = cust(), o = c.id && ordersFor([c.id], openO)[0];
      const screens = [[/ [הלב]?(?:כסף|רווחים|חובות)(?= )/, '#/x/money'], [/ [הלב]?(?:לוז|לו ז|התקנות|יומן)(?= )/, '#/x/install'], [/ [הלב]?(?:לקוחות)(?= )/, '#/t/customers'], [/ [הלב]?(?:הזמנות)(?= )/, '#/t/orders'], [/ [הלב]?(?:ספקים)(?= )/, '#/t/suppliers'], [/ [הלב]?(?:דפים|מתפרה|דף לפאדי|פאדי)(?= )/, '#/x/fadi'], [/ [הלב]?(?:הגדרות)(?= )/, '#/settings'], [/ [הלב]?(?:בית)(?= )/, '#/']];
      const scr = screens.find(x => x[0].test(t));
      const hash = o ? '#/t/orders/' + o.id : c.id ? '#/t/customers/' + c.id : scr ? scr[1] : '';
      if (hash) return [{ kind: 'open', v: { hash } }];
    }
    if (phone || (kind0('address') && cust().id)) {
      const c = cust(); let city, address = ''; [city, t] = takeCity(t);
      if (kind0('address')) {
        const w = words(), h = findNames(db.customers || [], w)[0];
        address = w.filter((x, i) => !(h && h.used.includes(i)) && !/^(?:ו?ה?(?:כתובת|גר|גרה|גרים|טלפון)|של|ב|היא|זה|רחוב|ברחוב|תוסיף|תרשום|תעדכן|את)$/.test(x)).join(' ').replace(/^ב(?=[א-ת]{3})/, '').replace(/_/g, ' ');
      }
      return [{ kind: 'contact', v: { customer: c.id, phone, address, area: city }, warn: c.id ? (c.sure ? '' : 'לא בטוח ששמעתי את השם נכון. תבדוק') : 'לא מצאתי את הלקוח. תבחר מהרשימה' }];
    }
    const amount = amountOf(t);
    if (amount && (/ (?:הדף|דף)(?= )/.test(t) || (kind0('page') && !st) || (kind0('page') && s0))) {
      const o = pickOrder(null, s0 && new Set(s0.used)), num = (/ דף (?:מספר |מס )?(\d{4})(?= )/.exec(t) || [])[1];
      const cn = o.c.row ? nameParts(o.c.row.name).join(' ') : '';
      const page = (db.pads || []).find(p => num && String(p.num) === num) || (db.pads || []).find(p => o.order && p.orderId === o.order.id) || (cn && (db.pads || []).find(p => findNames([{ name: p.customer }], cn.split(' '))[0]));
      return [{ kind: 'pageCost', v: { page: page ? page.id : '', cost: num ? amountOf(t.replace(num, ' ')) : amount }, warn: page ? '' : 'לא מצאתי את הדף. תבחר מהרשימה' }];
    }
    if (st && !(amount && kind0('price'))) { const o = pickOrder(); return [{ kind: 'status', v: { order: o.order ? o.order.id : '', status: st }, warn: o.warn }]; }
    if (amount && (kind0('price') || / (?:עולה|יעלה|סגרנו|סגרתי)(?= )/.test(t))) { const o = pickOrder(); return [{ kind: 'price', v: { order: o.order ? o.order.id : '', price: amount }, warn: o.warn }]; }
    if (ctx && ctx.prefix) return null;
    const c = cust();
    if (c.id && c.sure && words().length <= 3) { const o = ordersFor([c.id], openO)[0]; return [{ kind: 'open', v: { hash: o ? '#/t/orders/' + o.id : '#/t/customers/' + c.id } }]; }
    return null;
  }

  // המשך של אותו סוג פעולה: "מסילה ליהל 3.55, לשינפלד 3.22"
  const CARRY = { rail: 'מסילה', payment: 'שילם', purchase: 'קניתי', supplierPay: 'שילמתי', install: 'התקנה', status: '' };
  function parse(text, db, today) {
    const now = today ? new Date(today) : new Date(); now.setHours(0, 0, 0, 0);
    const verbs = 'תוסיף|תוסיפי|תרשום|תרשמי|תכניס|תמחק|תוריד|תבטל|קניתי|שילמתי|קיבלתי|העברתי|נתתי|תפתח|תקבע|תעדכן|לקוח חדש|לקוחה חדשה|הזמנה חדשה';
    const segs = clean(text).split(new RegExp(`\\n|\\.(?=\\s)|,(?!\\d)| ו?אחר כך (?=)| ואז (?=)| וגם (?=)| ו(?=(?:${verbs}) )| ו(?=[א-ת_]+(?: [א-ת_]+)? (?:שילם|שילמה|שילמו|נתן|נתנה|העביר|העבירה|מוכן|מוכנה) )`)).map(s => ' ' + s.replace(/[,.](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim() + ' ').filter(s => s.trim());
    const out = [], missed = [];
    let last = null;
    for (const seg of segs) {
      let r = parseOne(seg, db, now, { prefix: Boolean(last && CARRY[last.kind]) });
      if (!r && last && CARRY[last.kind]) {
        r = parseOne(` ${CARRY[last.kind]}${seg}`, db, now, null);
        if (r && last.v.date) r.forEach(x => { if (x.kind === last.kind) x.v.date = last.v.date; });
      }
      // פרטים של לקוח חדש שנאמרו אחרי פסיק: טלפון, עיר, כתובת, מחיר
      if (last && ['newCustomer', 'newOrder'].includes(last.kind) && !RE.newCust.test(seg) && (!r || ['contact', 'price', 'payment'].includes(r[0].kind))) {
        const add = parseOne(` לקוח חדש${seg}`, db, now, null)[0].v;
        ['phone', 'area', 'address', 'fabric', 'price', 'paid', 'method'].forEach(k => { if (add[k] && !last.v[k]) last.v[k] = add[k]; });
        continue;
      }
      // מספר שנאמר ולא נכנס לשום שדה: לא מתעלמים בשקט
      if (r && r.length === 1 && ['payment', 'supplierPay', 'purchase', 'pageCost', 'price'].includes(r[0].kind)) {
        const v = r[0].v, got = [v.amount, v.cost, v.price].filter(x => x !== undefined && x !== '').map(x => Math.abs(+x));
        const extra = [...` ${toDigits(seg)} `.matchAll(/ (\d+(?:\.\d+)?)(?= )(?! (?:מטר|מטרים|חלונות|יחידות|וילונות|מסילות|ב?(?:ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)))/g)].map(m => +m[1]).filter(n => !got.includes(n) && !(db.pads || []).some(p => +p.num === n));
        if (extra.length) r[0].warn = [r[0].warn, `שמעתי גם ${extra.join(', ')}. תבדוק שהסכום נכון`].filter(Boolean).join('. ');
      }
      if (r) { out.push(...r); last = r[r.length - 1]; } else missed.push(seg.trim().replace(/_/g, ' '));
    }
    return { actions: out, missed };
  }

  root.ViVoiceParse = { parse, toDigits: s => toDigits(clean(s).trim()), ymd };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ViVoiceParse;
})(typeof window !== 'undefined' ? window : globalThis);
