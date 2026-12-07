// טוען פעם אחת את הנתונים מ-import-data.js לדפדפן, במקום נתוני הדוגמה.
// מה שבני הוסיף בעצמו במערכת נשאר. בתצוגת מבנה המערכת (preview) לא נוגעים בכלום.
(function () {
  const D = window.IMPORT_DATA, BP = window.BLUEPRINT;
  if (!D || !BP || new URLSearchParams(location.search).has('preview')) return;
  const C = window.APP_CONFIG || {};
  if (C.supabaseUrl && C.supabaseKey) return; // בענן: ההעברה נעשית מתוך המערכת (custom.js)
  const KEY = 'lazy-app:' + BP.id, FLAG = KEY + ':imported';
  if (localStorage.getItem(FLAG) === D.version) return;
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { store = {}; }
  const old = store.rows || {};
  const rows = {};
  const ids = new Set(Object.values(D.rows).flat().map(r => r.id));
  for (const t of BP.tables) {
    const mine = D.reset ? [] : (old[t.id] || []).filter(r => !r._sample && !ids.has(r.id) && !String(r.id).startsWith('imp-') && !String(r.id).startsWith('sup-'));
    const imported = (D.rows[t.id] || []).map((r, i) => {
      const base = r.orderDate || r.date;
      const t0 = base ? new Date(base + 'T12:00:00').getTime() : Date.now() - 864e5 * 400;
      return { ...r, created_at: new Date(t0 + i * 6e4).toISOString() };
    });
    rows[t.id] = mine.concat(imported);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify({ rows, settings: store.settings || {} }));
    localStorage.setItem(FLAG, D.version);
  } catch (e) { console.warn('הייבוא לא נשמר', e); }
})();
