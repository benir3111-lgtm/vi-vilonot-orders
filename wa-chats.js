// שיחות וואטסאפ בתוך האפליקציה: רואים כל הודעה שלקוח שלח למספר העסקי, ועונים מכאן.
// ההודעות מגיעות מ-Telnyx לשירות בענן (wa-webhook) ונשמרות בטבלה wa_messages. התשובה נשלחת דרך wa-send.
// הוואטסאפ העסקי בטלפון ממשיך לעבוד כרגיל, ומה שנשלח משם מופיע גם כאן.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const C = window.APP_CONFIG || {};
  const FN = C.supabaseUrl ? C.supabaseUrl.replace(/\/$/, '') + '/functions/v1/wa-send' : '';
  const esc = h.esc;
  const DAY = 864e5;
  const digits = s => String(s || '').replace(/\D/g, '');
  const intl = s => { let d = digits(s); if (!d) return ''; if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };
  const local = p => { const d = digits(p); return d.startsWith('972') ? '0' + d.slice(3).replace(/^(\d{2})(\d{3})(\d+)$/, '$1-$2$3') : '+' + d; };
  const live = () => Boolean(h.sb && h.ws);

  // ---------- נתונים ----------
  const cache = { threads: null, msgs: {}, ready: null, unseen: 0 };
  const customerOf = phone => (h.rows.customers || []).find(c => c.phone && intl(c.phone) === phone);
  const nameOf = (phone, fallback) => { const c = customerOf(phone); return c ? c.name : (fallback || local(phone)); };

  const DEMO = (() => {
    const now = Date.now();
    const p1 = '972527614402', p2 = '972501234567';
    return {
      [p1]: [
        { id: 'd1', phone: p1, name: 'רחלי', direction: 'in', kind: 'text', body: 'שלום, ראיתי את הקטלוג. כמה עולה וילון פשתן לסלון?', created_at: new Date(now - 50 * 60e3).toISOString() },
        { id: 'd2', phone: p1, direction: 'out', origin: 'phone_app', kind: 'text', body: 'היי רחלי! תשלחי מידות של החלון ונחזור עם הצעת מחיר 📏', status: 'read', created_at: new Date(now - 45 * 60e3).toISOString() },
        { id: 'd3', phone: p1, name: 'רחלי', direction: 'in', kind: 'image', body: 'זה החלון', media: {}, created_at: new Date(now - 12 * 60e3).toISOString() },
        { id: 'd4', phone: p1, name: 'רחלי', direction: 'in', kind: 'text', body: '2.40 רוחב על 2.60 גובה', created_at: new Date(now - 11 * 60e3).toISOString() }
      ],
      [p2]: [
        { id: 'd5', phone: p2, name: 'יוסי', direction: 'in', kind: 'text', body: 'מתי אפשר לתאם התקנה?', created_at: new Date(now - 30 * 36e5).toISOString() }
      ]
    };
  })();
  const demoThreads = () => Object.entries(DEMO).map(([phone, list]) => {
    const last = list[list.length - 1];
    const ins = list.filter(m => m.direction === 'in');
    return { phone, name: ins[0] && ins[0].name, last_body: last.body, last_kind: last.kind, last_dir: last.direction, last_at: last.created_at, last_in_at: ins.length ? ins[ins.length - 1].created_at : null, unseen: ins.filter(m => !m.seen).length };
  }).sort((a, b) => b.last_at.localeCompare(a.last_at));

  async function loadThreads() {
    if (!live()) { cache.threads = demoThreads(); return; }
    const { data, error } = await h.sb.rpc('wa_threads', { ws: h.ws.id });
    if (error) { cache.threads = cache.threads || []; cache.err = error.message; return; }
    cache.err = null;
    cache.threads = data || [];
  }
  async function loadMsgs(phone) {
    if (!live()) { cache.msgs[phone] = DEMO[phone] || []; return; }
    const { data, error } = await h.sb.from('wa_messages').select('*').eq('workspace_id', h.ws.id).eq('phone', phone).order('created_at', { ascending: false }).limit(300);
    if (error) throw error;
    cache.msgs[phone] = (data || []).reverse();
    if (cache.msgs[phone].some(m => m.direction === 'in' && !m.seen)) {
      await h.sb.from('wa_messages').update({ seen: true }).eq('workspace_id', h.ws.id).eq('phone', phone).eq('direction', 'in').eq('seen', false);
    }
  }
  async function checkReady() {
    if (!live()) { cache.ready = { ready: false, demo: true }; return; }
    try {
      const { data: { session } } = await h.sb.auth.getSession();
      const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ status: true }) });
      cache.ready = r.ok ? await r.json() : { ready: false };
    } catch (_) { cache.ready = { ready: false }; }
  }
  async function send(phone, text) {
    const { data: { session } } = await h.sb.auth.getSession();
    const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ to: phone, text }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(out.error || 'השליחה נכשלה');
    return out.message;
  }

  // ---------- תצוגה ----------
  const time = iso => {
    const d = new Date(iso); if (isNaN(d)) return '';
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / DAY);
    const hm = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return days === 0 ? hm : days === 1 ? 'אתמול' : days < 7 ? d.toLocaleDateString('he-IL', { weekday: 'long' }) : d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
  };
  const dayLabel = iso => {
    const d = new Date(iso);
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / DAY);
    return days === 0 ? 'היום' : days === 1 ? 'אתמול' : d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
  };
  const KIND = { image: '📷 תמונה', video: '🎥 סרטון', audio: '🎤 הודעה קולית', document: '📄 קובץ', sticker: 'מדבקה', location: '📍 מיקום', contacts: '👤 איש קשר', reaction: 'תגובה', deleted: 'ההודעה נמחקה' };
  const preview = t => (t.last_dir === 'out' ? 'אתה: ' : '') + (t.last_body || KIND[t.last_kind] || '');
  const ticks = m => m.direction !== 'out' ? '' : `<span class="wa-tick wa-tick--${esc(m.status || 'sent')}">${m.status === 'failed' ? '!' : m.status === 'delivered' || m.status === 'read' ? '✓✓' : '✓'}</span>`;

  function threadsHtml() {
    const list = cache.threads;
    if (!list) return '<div class="wa-loading">טוען שיחות...</div>';
    if (cache.err) return `<div class="empty"><b>השיחות עוד לא מוכנות בענן</b>${esc(cache.err)}</div>`;
    if (!list.length) return '<div class="empty"><b>עוד אין שיחות</b>כשלקוח יכתוב למספר העסקי בוואטסאפ, השיחה תופיע כאן.</div>';
    return `<div class="list wa-threads">${list.map(t => {
      const c = customerOf(t.phone);
      return `<a class="item wa-thread${t.unseen ? ' wa-thread--new' : ''}" href="#/x/chats?p=${esc(t.phone)}">
        <span class="item__av">${esc((nameOf(t.phone, t.name) || '?').trim().charAt(0))}</span>
        <span class="item__main"><b>${esc(nameOf(t.phone, t.name))}${c ? '' : ' <em class="wa-new-tag">לא בלקוחות</em>'}</b><small>${esc(preview(t))}</small></span>
        <span class="wa-thread__side"><small>${esc(time(t.last_at))}</small>${t.unseen ? `<i class="wa-badge">${t.unseen}</i>` : ''}</span>
      </a>`;
    }).join('')}</div>`;
  }

  function bubble(m) {
    const media = m.kind === 'image' && m.media && m.media.url ? `<img src="${esc(m.media.url)}" alt="" loading="lazy" onerror="this.remove()">` : '';
    const label = KIND[m.kind] && m.kind !== 'text' ? `<span class="wa-kind">${esc(KIND[m.kind])}</span>` : '';
    const link = m.media && m.media.url && m.kind !== 'image' ? ` <a href="${esc(m.media.url)}" target="_blank" rel="noopener">פתיחה</a>` : '';
    const from = m.direction === 'out' ? (m.origin === 'app' ? 'מהאפליקציה' : 'מהטלפון') : '';
    return `<div class="wa-msg wa-msg--${m.direction === 'in' ? 'in' : 'out'}">
      ${media}${label}${m.body ? `<p>${esc(m.body)}</p>` : ''}${link}
      <span class="wa-meta">${from ? `<em>${from}</em> · ` : ''}${esc(new Date(m.created_at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }))}${ticks(m)}</span>
    </div>`;
  }
  function msgsHtml(phone) {
    const list = cache.msgs[phone];
    if (!list) return '<div class="wa-loading">טוען הודעות...</div>';
    if (!list.length) return '<div class="empty"><b>אין עדיין הודעות עם הלקוח הזה</b>אפשר לפתוח שיחה מהטלפון, והיא תופיע כאן.</div>';
    let lastDay = '';
    return list.map(m => {
      const d = new Date(m.created_at).toDateString();
      const sep = d !== lastDay ? `<div class="wa-day">${esc(dayLabel(m.created_at))}</div>` : '';
      lastDay = d;
      return sep + bubble(m);
    }).join('');
  }
  const windowOpen = phone => {
    const ins = (cache.msgs[phone] || []).filter(m => m.direction === 'in');
    return ins.length && Date.now() - new Date(ins[ins.length - 1].created_at).getTime() < DAY;
  };
  function composerHtml(phone) {
    if (!cache.msgs[phone]) return '';
    const notReady = cache.ready && !cache.ready.ready;
    if (notReady) return `<div class="wa-closed">${cache.ready.demo ? 'זו תצוגה לדוגמה. ' : ''}החיבור לוואטסאפ עוד לא הושלם, אז אי אפשר לשלוח מכאן. <a href="https://wa.me/${esc(phone)}" target="_blank" rel="noopener">לענות מהטלפון</a></div>`;
    if (!windowOpen(phone)) return `<div class="wa-closed">עברו יותר מ-24 שעות מההודעה האחרונה של הלקוח, ולכן וואטסאפ לא מאפשר לשלוח מכאן. <a href="https://wa.me/${esc(phone)}" target="_blank" rel="noopener">לשלוח מהטלפון</a>. ברגע שהלקוח יענה, אפשר שוב לענות מכאן.</div>`;
    return `<form class="wa-compose" data-wa-form="${esc(phone)}">
      <textarea name="text" rows="1" placeholder="כתיבת תשובה..." dir="auto" maxlength="4000"></textarea>
      <button type="submit" class="btn btn--primary" aria-label="שליחה">שליחה</button>
    </form>`;
  }

  function paint() {
    const box = document.querySelector('[data-wa-box]');
    if (!box) return false;
    const phone = box.dataset.waBox;
    if (!phone) { box.innerHTML = threadsHtml(); return true; }
    const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 160;
    box.innerHTML = msgsHtml(phone);
    // השם שהלקוח קבע בוואטסאפ: בכותרת ובקישור "הוספה ללקוחות"
    const waName = ((cache.msgs[phone] || []).find(m => m.name) || {}).name;
    const add = document.querySelector('a[href^="#/t/customers/new?phone="]');
    if (waName && add && !/&name=/.test(add.getAttribute('href'))) add.setAttribute('href', add.getAttribute('href') + '&name=' + encodeURIComponent(waName));
    const h1 = document.querySelector('.top__title h1');
    if (waName && h1 && !customerOf(phone) && /^[0+]/.test(h1.textContent)) h1.textContent = waName;
    const comp = document.querySelector('[data-wa-compose]');
    if (comp && !comp.querySelector('textarea:focus') && !(comp.querySelector('textarea') || {}).value) comp.innerHTML = composerHtml(phone);
    if (nearBottom || !box.dataset.painted) { box.dataset.painted = '1'; window.scrollTo(0, document.body.scrollHeight); }
    return true;
  }

  let timer = null, busy = false;
  async function refresh() {
    if (busy || document.hidden) return;
    const box = document.querySelector('[data-wa-box]');
    if (!box) { clearInterval(timer); timer = null; return; }
    busy = true;
    try {
      const phone = box.dataset.waBox;
      if (cache.ready === null) await checkReady();
      if (phone) await loadMsgs(phone); else await loadThreads();
      paint();
    } catch (e) { /* ננסה שוב בעוד רגע */ } finally { busy = false; }
  }

  LazyApp.view('chats', params => {
    const phone = params.get('p') ? intl(params.get('p')) : '';
    clearInterval(timer);
    timer = setInterval(refresh, phone ? 5000 : 10000);
    setTimeout(refresh, 0);
    if (!phone) {
      const intro = cache.ready && !cache.ready.ready ? `<div class="wa-closed" style="margin:0 0 12px">${cache.ready.demo ? 'אלה שיחות לדוגמה. ' : ''}החיבור לוואטסאפ העסקי עוד לא הושלם. ברגע שיושלם, כל הודעה של לקוח תופיע כאן.</div>` : '';
      return `${h.top('וואטסאפ', 'כל ההודעות למספר העסקי')}${intro}<div data-wa-box="">${threadsHtml()}</div>`;
    }
    const c = customerOf(phone);
    const t = (cache.threads || []).find(x => x.phone === phone);
    const name = nameOf(phone, t && t.name);
    const links = c
      ? `<a class="btn btn--ghost btn--sm" href="#/t/customers/${esc(c.id)}">${h.icon('users')}כרטיס לקוח</a>`
      : `<a class="btn btn--ghost btn--sm" href="#/t/customers/new?phone=${esc(local(phone))}${t && t.name ? `&name=${encodeURIComponent(t.name)}` : ''}">${h.icon('plus')}הוספה ללקוחות</a>`;
    return `${h.top(name, local(phone), '#/x/chats')}
      <div class="wa-head-acts">${links}<a class="btn btn--ghost btn--sm" href="tel:+${esc(phone)}">${h.icon('phone')}חיוג</a></div>
      <div class="wa-chat" data-wa-box="${esc(phone)}">${msgsHtml(phone)}</div>
      <div class="wa-compose-wrap" data-wa-compose>${composerHtml(phone)}</div>`;
  });

  // שליחה
  document.addEventListener('submit', async ev => {
    const f = ev.target.closest('[data-wa-form]');
    if (!f) return;
    ev.preventDefault();
    const ta = f.querySelector('textarea');
    const text = ta.value.trim();
    if (!text) return;
    const phone = f.dataset.waForm;
    const btn = f.querySelector('button');
    btn.disabled = true; ta.disabled = true;
    try {
      const m = await send(phone, text);
      (cache.msgs[phone] = cache.msgs[phone] || []).push(m || { direction: 'out', origin: 'app', kind: 'text', body: text, status: 'queued', created_at: new Date().toISOString() });
      ta.value = '';
      paint();
      window.scrollTo(0, document.body.scrollHeight);
    } catch (e) {
      h.toast(/24|window|131047/i.test(e.message) ? 'עברו 24 שעות מההודעה של הלקוח. שלח מהטלפון.' : 'השליחה נכשלה: ' + e.message);
    } finally { btn.disabled = false; ta.disabled = false; ta.focus(); }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && !ev.shiftKey && ev.target.matches('[data-wa-form] textarea') && window.matchMedia('(pointer:fine)').matches) {
      ev.preventDefault(); ev.target.form.requestSubmit();
    }
  });
  document.addEventListener('input', ev => {
    if (!ev.target.matches('[data-wa-form] textarea')) return;
    ev.target.style.height = 'auto'; ev.target.style.height = Math.min(ev.target.scrollHeight, 160) + 'px';
  });

  // ---------- קישורים מבחוץ: כרטיס לקוח, דף הבית, מספר על הסרגל ----------
  async function countUnseen() {
    if (!live() || document.hidden) return;
    try { await loadThreads(); cache.unseen = (cache.threads || []).reduce((s, t) => s + Number(t.unseen || 0), 0); decorate(); } catch (_) {}
  }
  function decorate() {
    const nav = document.querySelector('.nav a[href="#/x/chats"]');
    if (nav) {
      let b = nav.querySelector('.wa-badge');
      if (cache.unseen && !b) { nav.insertAdjacentHTML('beforeend', `<i class="wa-badge wa-badge--nav">${cache.unseen}</i>`); }
      else if (b) { if (cache.unseen) b.textContent = cache.unseen; else b.remove(); }
    }
    const hash = location.hash.replace(/\?.*$/, '');
    const m = hash.match(/^#\/t\/customers\/([^/]+)$/);
    if (m && !document.querySelector('.action--wa-app')) {
      const c = (h.rows.customers || []).find(x => x.id === m[1]);
      const wa = document.querySelector('.action--wa');
      if (c && c.phone && wa) wa.insertAdjacentHTML('afterend', `<a class="action action--wa-app" href="#/x/chats?p=${esc(intl(c.phone))}">${h.icon('chat')}שיחה כאן</a>`);
    }
    // מילוי שם וטלפון בטופס לקוח חדש שנפתח משיחה
    if (/^#\/t\/customers\/new/.test(location.hash) && !document.body.dataset.waFilled) {
      const q = new URLSearchParams(location.hash.split('?')[1] || '');
      const ph = document.querySelector('input[name="phone"]'), nm = document.querySelector('input[name="name"]');
      if (ph && q.get('phone')) {
        document.body.dataset.waFilled = '1';
        if (!ph.value) ph.value = q.get('phone');
        if (nm && !nm.value && q.get('name')) nm.value = q.get('name');
        const src = document.querySelector('select[name="source"]'); if (src && !src.value) src.value = 'וואטסאפ';
      }
    } else if (!/^#\/t\/customers\/new/.test(location.hash)) delete document.body.dataset.waFilled;
  }
  new MutationObserver(decorate).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  setInterval(countUnseen, 30000);
  setTimeout(countUnseen, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { countUnseen(); refresh(); } });

  const st = document.createElement('style');
  st.textContent = `
    .wa-loading{padding:30px;text-align:center;color:var(--muted)}
    .wa-thread{position:relative}
    .wa-thread--new b{font-weight:800}
    .wa-thread__side{display:flex;flex-direction:column;align-items:flex-end;gap:6px;margin-inline-start:auto;flex:none}
    .wa-thread__side small{color:var(--muted);font-size:12px}
    .wa-new-tag{font-style:normal;font-size:11px;font-weight:700;color:var(--muted);background:var(--line);border-radius:6px;padding:1px 6px;margin-inline-start:6px}
    .wa-badge{font-style:normal;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#25D366;color:#fff;font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}
    .nav a{position:relative}
    .wa-badge--nav{position:absolute;top:2px;inset-inline-end:calc(50% - 22px);min-width:18px;height:18px;font-size:11px;padding:0 4px}
    .wa-head-acts{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}
    .wa-chat{display:flex;flex-direction:column;gap:6px;padding:4px 0 150px}
    .wa-day{align-self:center;font-size:12px;font-weight:700;color:var(--muted);background:var(--surface);border-radius:8px;padding:3px 10px;margin:10px 0 4px;box-shadow:var(--shadow)}
    .wa-msg{max-width:82%;padding:8px 12px 6px;border-radius:14px;box-shadow:0 1px 1px rgb(0 0 0 / .08);font-size:16px;line-height:1.45;word-wrap:break-word}
    .wa-msg p{margin:0;white-space:pre-wrap}
    .wa-msg img{display:block;max-width:100%;border-radius:10px;margin-bottom:4px}
    .wa-msg--in{align-self:flex-start;background:var(--surface);color:var(--text);border-start-start-radius:4px}
    .wa-msg--out{align-self:flex-end;background:#D9FDD3;color:#111;border-start-end-radius:4px}
    .wa-kind{display:block;font-size:13px;font-weight:700;opacity:.75}
    .wa-meta{display:block;font-size:11px;opacity:.6;margin-top:2px;text-align:end}
    .wa-meta em{font-style:normal}
    .wa-tick{margin-inline-start:4px;font-weight:700}
    .wa-tick--read{color:#34B7F1;opacity:1}
    .wa-tick--failed{color:#DC2626}
    .wa-compose-wrap{position:fixed;inset-inline:0;bottom:calc(64px + env(safe-area-inset-bottom));padding:8px 12px;background:var(--bg);z-index:5}
    .wa-compose{display:flex;gap:8px;align-items:flex-end;max-width:720px;margin:0 auto}
    .wa-compose textarea{flex:1;font:inherit;font-size:16px;padding:10px 14px;border-radius:20px;border:1px solid var(--line);background:var(--surface);color:var(--text);resize:none;max-height:160px}
    .wa-compose .btn{border-radius:20px;flex:none}
    .wa-closed{max-width:720px;margin:0 auto;font-size:14px;line-height:1.5;color:var(--text);background:#FFF7E0;border:1px solid #F3D98B;border-radius:12px;padding:10px 12px}
    .wa-closed a{font-weight:700}
    .action--wa-app{color:#128C7E}`;
  document.head.appendChild(st);
})();
