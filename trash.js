// סל מחזור: כל מה שנמחק (הזמנה, לקוח, תשלום...) נשמר כאן, ואפשר להחזיר אותו בלחיצה.
// פריטים שנמחקו לפני יותר מ-90 יום נמחקים מהסל לבד.
(function () {
  'use strict';
  const h = window.LazyApp && LazyApp.helpers;
  if (!h) return;
  const KEEP_DAYS = 90;
  const esc = h.esc;
  const trash = () => (h.rows._trash || []).slice().sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)));
  const when = iso => {
    const d = new Date(iso); if (isNaN(d)) return '';
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    const hm = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return days === 0 ? `היום ${hm}` : days === 1 ? `אתמול ${hm}` : d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
  };

  let cleaned = false;
  async function clean() {
    if (cleaned) return; cleaned = true;
    const limit = Date.now() - KEEP_DAYS * 86400000;
    for (const e of trash()) if (new Date(e.deletedAt).getTime() < limit) { try { await h.remove('_trash', e.id); } catch (_) {} }
  }

  const EXTRA = { fadi_pad: 'דף לפאדי', install_jobs: 'משימה בלו״ז' };
  const kindOf = e => (e.table === 'fadi_pad' && e.row && e.row.maker ? 'דף למרסל' : '') || (h.table(e.table) || {}).item || EXTRA[e.table] || 'פריט';
  function card(e) {
    if (!e.row) return '';
    const t = h.table(e.table);
    let item = '';
    if (t) {
      try { item = h.itemHtml(t, e.row, true).replace(/^<a /, '<div ').replace(/<\/a>$/, '</div>').replace(/ href="[^"]*"/, ''); } catch (_) { item = `<div class="item"><b>${esc(e.row[t.title] || t.item)}</b></div>`; }
    } else if (EXTRA[e.table]) {
      const r = e.row;
      const title = e.table === 'fadi_pad' ? `מס׳ ${r.num || ''} · ${r.customer || 'בלי שם לקוח'}` : (r.name || 'משימה');
      const sub = e.table === 'fadi_pad' ? [r.fabricType, r.rows && `${r.rows.filter(x => x.h || x.w).length} חלונות`].filter(Boolean).join(' · ') : [r.date, r.address].filter(Boolean).join(' · ');
      item = `<div class="item"><span class="item__main"><b>${esc(title)}</b><small>${esc(sub)}</small></span></div>`;
    } else return '';
    return `<section class="card trash-row">
      <div class="trash-row__meta"><span>${esc(kindOf(e))} · נמחק ${esc(when(e.deletedAt))}</span></div>
      <div class="list" style="margin:0">${item}</div>
      ${actions(e)}
    </section>`;
  }
  const actions = e => `<div class="trash-row__acts">
      <button type="button" class="btn btn--primary" data-trash-restore="${esc(e.id)}">${h.icon('check')}שחזור</button>
      <button type="button" class="btn btn--ghost trash-row__kill" data-trash-kill="${esc(e.id)}">${h.icon('trash')}מחיקה לצמיתות</button>
    </div>`;
  window.ViTrash = { card, of: table => trash().filter(e => e.table === table) };

  // קישור לסל בתחתית רשימת ההזמנות
  function decorate() {
    if (location.hash.replace(/\?.*$/, '') !== '#/t/orders') return;
    const n = (h.rows._trash || []).filter(e => e.table === 'orders').length;
    const list = document.querySelector('#app .list');
    if (!list || document.querySelector('.trash-link')) return;
    list.insertAdjacentHTML('afterend', `<a class="trash-link" href="#/x/trash">${h.icon('trash')}${n ? `הזמנות שנמחקו (${n}) · אפשר להחזיר` : 'סל מחזור · הזמנות שנמחקו'}</a>`);
  }
  const st = document.createElement('style');
  st.textContent = `.trash-link{display:flex;align-items:center;justify-content:center;gap:8px;margin:18px auto 8px;padding:12px;color:var(--muted);font-weight:700;font-size:15px;text-decoration:none}
    .trash-link svg{width:18px;height:18px}
    .trash-row__meta{font-size:14px;color:var(--muted);font-weight:700;margin-bottom:8px}
    .trash-row .item{pointer-events:none}
    .trash-row__acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
    .trash-row__acts .btn{width:100%;min-width:0;padding-inline:8px}
    .trash-row__kill{color:var(--c-red,#DC2626)}`;
  document.head.appendChild(st);
  new MutationObserver(decorate).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });

  document.addEventListener('click', async ev => {
    const k = ev.target.closest('[data-trash-kill]');
    if (k) {
      const e = trash().find(x => x.id === k.dataset.trashKill);
      if (!e || !confirm(`למחוק את ה${kindOf(e)} לצמיתות? אי אפשר יהיה להחזיר.`)) return;
      k.disabled = true;
      try { await h.remove('_trash', e.id); h.toast('נמחק לצמיתות'); h.render(); } catch (err) { k.disabled = false; h.toast('המחיקה נכשלה. נסה שוב'); }
      return;
    }
    const b = ev.target.closest('[data-trash-restore]');
    if (!b) return;
    const e = trash().find(x => x.id === b.dataset.trashRestore);
    if (!e) return;
    b.disabled = true;
    try {
      await h.save(e.table, e.row);
      await h.remove('_trash', e.id);
      h.toast(`${kindOf(e)} שוחזר`);
      h.render();
    } catch (err) { b.disabled = false; h.toast('ההחזרה נכשלה. נסה שוב'); }
  });

  LazyApp.view('trash', () => {
    clean();
    const items = trash();
    return `${h.top('סל מחזור', `דברים שנמחקו נשמרים כאן ${KEEP_DAYS} יום`, '#/settings')}
      ${items.length ? items.map(card).join('') : '<div class="empty"><b>הסל ריק</b>כשמוחקים הזמנה או לקוח, הם מגיעים לכאן ואפשר להחזיר אותם.</div>'}`;
  });
  decorate();
})();
