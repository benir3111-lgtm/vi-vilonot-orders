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

  function card(e) {
    const t = h.table(e.table);
    if (!t || !e.row) return '';
    let item = '';
    try { item = h.itemHtml(t, e.row, true).replace(/^<a /, '<div ').replace(/<\/a>$/, '</div>').replace(/ href="[^"]*"/, ''); } catch (_) { item = `<div class="item"><b>${esc(e.row[t.title] || t.item)}</b></div>`; }
    return `<section class="card trash-row">
      <div class="trash-row__meta"><span>${esc(t.item)} · נמחק ${esc(when(e.deletedAt))}</span></div>
      <div class="list" style="margin:0">${item}</div>
      <button type="button" class="btn btn--primary" data-trash-restore="${esc(e.id)}" style="width:100%;margin-top:10px">${h.icon('check')}החזרה</button>
    </section>`;
  }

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
    .trash-row .item{pointer-events:none}`;
  document.head.appendChild(st);
  new MutationObserver(decorate).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });

  document.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-trash-restore]');
    if (!b) return;
    const e = trash().find(x => x.id === b.dataset.trashRestore);
    if (!e) return;
    b.disabled = true;
    try {
      await h.save(e.table, e.row);
      await h.remove('_trash', e.id);
      h.toast(`${h.table(e.table).item} הוחזר למקום`);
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
