// לו"ז התקנות: כל ההתקנות הקרובות לפי ימים, עם ניווט וחיוג ללקוח,
// ומתחת ההזמנות שמוכנות או בתפירה ועוד אין להן תאריך התקנה.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const esc = h.esc;
  const rows = id => h.rows[id] || [];
  const custOf = o => rows('customers').find(c => c.id === o.customer) || {};
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const timeTxt = v => /T\d\d:\d\d|\s\d\d:\d\d/.test(String(v || '')) ? new Date(v).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';
  const hebDate = d => (window.ViOrder && ViOrder.hebDate ? ' · ' + ViOrder.hebDate(d) : '');
  const waNum = p => { let n = String(p || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '972' + n.slice(1); return n; };

  function dayTitle(d) {
    const today = startOfDay(new Date());
    const diff = Math.round((startOfDay(d) - today) / 86400000);
    const date = `${d.getDate()}.${d.getMonth() + 1}`;
    if (diff === 0) return `היום · יום ${DAYS[d.getDay()]} ${date}`;
    if (diff === 1) return `מחר · יום ${DAYS[d.getDay()]} ${date}`;
    return `יום ${DAYS[d.getDay()]} · ${date}${hebDate(d)}`;
  }

  function entry(o) {
    const c = custOf(o);
    const t = h.table('orders');
    const st = h.field(t, 'status');
    const color = st && (st.options || []).find(x => x.v === o.status);
    const place = [c.address, c.area].filter(Boolean).join(', ');
    const windows = String(o.sizes || '').split('\n').filter(s => s.trim()).length;
    return `<section class="card set inst">
      <a class="inst__main" href="#/t/orders/${esc(o.id)}">
        <span class="inst__time ltr">${esc(timeTxt(o.install) || '—')}</span>
        <span class="inst__body"><b>${esc(c.name || 'לקוח')}</b>
          <small>${[place, o.fabric, windows ? windows + ' חלונות' : ''].filter(Boolean).map(esc).join(' · ')}</small>
          ${o.status ? `<span class="status" style="--c:var(--c-${color ? color.color : 'gray'})">${esc(o.status)}</span>` : ''}</span>
      </a>
      ${place || c.phone ? `<div class="inst__acts">
        ${place ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(place)}&navigate=yes">${h.icon('map')}ניווט</a>` : ''}
        ${c.phone ? `<a class="btn btn--ghost btn--sm" href="tel:${esc(String(c.phone).replace(/[^\d+]/g, ''))}">${h.icon('phone')}חיוג</a>` : ''}
        ${c.phone ? `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://wa.me/${waNum(c.phone)}">${h.icon('chat')}וואטסאפ</a>` : ''}
      </div>` : ''}
    </section>`;
  }

  LazyApp.view('install', () => {
    const today = startOfDay(new Date());
    const live = rows('orders').filter(o => o.status !== 'לא רלוונטי');
    const upcoming = live.filter(o => o.install && !isNaN(new Date(o.install)) && new Date(o.install) >= today)
      .sort((a, b) => new Date(a.install) - new Date(b.install));
    const groups = [];
    upcoming.forEach(o => {
      const d = new Date(o.install), k = dayKey(d);
      let g = groups.find(x => x.k === k);
      if (!g) { g = { k, d, list: [] }; groups.push(g); }
      g.list.push(o);
    });
    const waiting = live.filter(o => ['בתפירה', 'מוכן להתקנה'].includes(o.status) && !(o.install && new Date(o.install) >= today));
    const st = h.field(h.table('orders'), 'status');
    const colorOf = v => { const x = st && (st.options || []).find(y => y.v === v); return x ? x.color : 'gray'; };

    return `${h.top('לו״ז התקנות', upcoming.length ? `${upcoming.length} התקנות קרובות` : 'אין התקנות קרובות')}
      <style>
        .inst{padding:14px 16px;margin:10px 16px 0}
        .inst__main{display:flex;gap:14px;align-items:flex-start;text-decoration:none;color:inherit}
        .inst__time{flex:none;min-width:58px;padding:8px 0;border-radius:12px;background:var(--accent);color:var(--on-accent);font-weight:800;font-size:18px;text-align:center}
        .inst__body{display:grid;gap:4px;min-width:0}
        .inst__body b{font-size:18px}
        .inst__body small{color:var(--muted);font-size:15px}
        .inst__body .status{justify-self:start}
        .inst__acts{display:flex;gap:6px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
        .inst__acts .btn{flex:1 1 0;min-width:0;padding-inline:6px;gap:4px}
        .inst-day{margin:22px 20px 0;font-size:17px;font-weight:800}
        .inst-day.today{color:var(--accent)}
      </style>
      ${groups.length ? groups.map(g => `<h2 class="inst-day ${dayKey(g.d) === dayKey(today) ? 'today' : ''}">${esc(dayTitle(g.d))}</h2>${g.list.map(entry).join('')}`).join('')
        : '<div class="empty" style="margin:16px"><b>אין התקנות קרובות</b>כשתקבע תאריך התקנה בהזמנה, היא תופיע כאן.</div>'}
      ${waiting.length ? `<section class="section"><div class="section__head"><h2>מחכות לתאריך התקנה</h2></div>
        <div class="list">${waiting.map(o => { const c = custOf(o); return `<a class="item" href="#/t/orders/${esc(o.id)}/edit">
          <span class="item__main"><b>${esc(c.name || 'לקוח')}</b><small>${[c.area, o.fabric].filter(Boolean).map(esc).join(' · ')}</small></span>
          <span class="item__end"><span class="status" style="--c:var(--c-${colorOf(o.status)})">${esc(o.status)}</span><small>לקבוע תאריך</small></span></a>`; }).join('')}</div></section>` : ''}
      <div style="height:120px"></div>`;
  });
})();
