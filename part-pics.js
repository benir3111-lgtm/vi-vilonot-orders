// איורים של אביזרי מסילה, לפי שם האביזר. מוצגים עד שמעלים צילום אמיתי.
(function () {
  'use strict';
  const defs = `<defs>
    <linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#8d949c"/><stop offset=".35" stop-color="#f1f3f5"/><stop offset=".65" stop-color="#c3c9cf"/><stop offset="1" stop-color="#7d848c"/></linearGradient>
    <linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ecef"/><stop offset=".5" stop-color="#b9c0c7"/><stop offset="1" stop-color="#8a9199"/></linearGradient>
    <linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5dade"/></linearGradient>
    <linearGradient id="c" x1="0" x2="1"><stop offset="0" stop-color="#14507f"/><stop offset=".3" stop-color="#4d9bd3"/><stop offset="1" stop-color="#123f63"/></linearGradient>
    <linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#8f979f"/><stop offset=".4" stop-color="#d3d8dc"/><stop offset="1" stop-color="#7c848c"/></linearGradient>
  </defs>`;
  const wrap = s => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 240 240">${defs}<rect width="240" height="240" fill="#fff"/><g stroke="#4b5259" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${s}</g></svg>`;
  const cross = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#n)"/><path d="M${x - r * .55} ${y}h${r * 1.1}M${x} ${y - r * .55}v${r * 1.1}" stroke-width="3.5"/>`;
  const screw = (x, y, rot, k) => {
    let t = '';
    for (let i = 0; i < 11; i++) t += `<path d="M-9 ${38 + i * 9}L9 ${33 + i * 9}" stroke-width="3"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M-7 20h14v108l-7 20-7-20z" fill="url(#m)"/>${t}<path d="M-22 2h44L7 22H-7z" fill="url(#m)"/><ellipse cy="2" rx="22" ry="7" fill="#dfe3e7"/><path d="M-9 2H9M0-2V6" stroke-width="3"/></g>`;
  };
  const plug = (x, y, rot, fill) => {
    let t = '';
    for (let i = 0; i < 6; i++) t += `<path d="M-15 ${40 + i * 15}l-7 9h7M15 ${40 + i * 15}l7 9h-7" fill="${fill}"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${rot})">${t}<path d="M-15 8h30v118l-7 14H-8l-7-14z" fill="${fill}"/><path d="M0 46v94" stroke-width="4"/><ellipse cy="8" rx="21" ry="8" fill="${fill}"/><ellipse cy="8" rx="10" ry="4" fill="#3c4248"/></g>`;
  };
  const hatch = (x, y, w, ht) => `<rect x="${x}" y="${y}" width="${w}" height="${ht}" fill="#ece7df" stroke="#a89f92"/>`;
  const P = {
    // גלגלון: שני גלגלים על ציר, גוף, ולולאה לווילון
    wheel: `<path d="M106 70h28v62h-28z" fill="url(#w)"/><rect x="58" y="66" width="124" height="14" rx="7" fill="url(#n)"/>
      <rect x="44" y="36" width="36" height="74" rx="15" fill="url(#w)"/><rect x="160" y="36" width="36" height="74" rx="15" fill="url(#w)"/>
      <path d="M56 40v66M184 40v66" stroke="#aab1b8"/><path d="M98 126h44l-8 20h-28z" fill="url(#w)"/>
      <circle cx="120" cy="174" r="31" fill="url(#w)"/><circle cx="120" cy="174" r="16" fill="#fff"/>`,
    // סטופר: קוביית פלסטיק לקצה המסילה עם בורג הידוק
    stop: `<path d="M52 92l28-26h118l-28 26z" fill="#fff"/><path d="M170 92l28-26v76l-28 28z" fill="#c9cfd4"/><rect x="52" y="92" width="118" height="78" rx="5" fill="url(#w)"/>
      <path d="M42 116h10v30H42zM170 122l28-26" fill="url(#w)"/>${cross(111, 131, 23)}`,
    // רגל תקרה: פלטה שמתברגת לתקרה, ותפס קפיצי שהמסילה ננעלת בו
    ceiling: `${hatch(16, 20, 208, 34)}<rect x="62" y="54" width="116" height="13" rx="2" fill="url(#n)"/><path d="M106 67h28l-6 11h-16z" fill="url(#m)"/>
      <path d="M62 60v50q0 14 14 14h12v-12h-9q-5 0-5-5V60zM178 60v50q0 14-14 14h-12v-12h9q5 0 5-5V60z" fill="url(#n)"/>
      <path d="M78 134h84v52h-24v-13h11v-26H91v26h11v13H78z" fill="#f4f5f6"/><path d="M52 204h136" stroke="#c5cbd0" stroke-dasharray="2 8"/>`,
    // רגל קיר: זווית מתכת, צד אחד לקיר והזרוע מחזיקה את המסילה
    wall: `${hatch(16, 20, 32, 200)}<rect x="48" y="44" width="15" height="150" rx="2" fill="url(#m)"/><path d="M63 76h128q9 0 9 9v7H63z" fill="url(#n)"/>
      <path d="M63 148q56-4 74-56h-15q-14 36-59 41z" fill="url(#n)"/><path d="M63 116h9l5 6-5 6h-9zM63 172h9l5 6-5 6h-9zM63 54h9l5 6-5 6h-9z" fill="url(#m)"/>
      <path d="M150 92h44v12h-10v-3h-24v3h-10z" fill="url(#m)"/><path d="M146 112h52v32h-15v-9h6v-14h-34v14h6v9h-15z" fill="#f4f5f6"/>`,
    // תרסיס סיליקון
    spray: `<rect x="80" y="76" width="80" height="146" rx="9" fill="url(#c)"/><path d="M80 82q4-24 26-26h28q22 2 26 26z" fill="url(#m)"/><rect x="106" y="28" width="28" height="28" rx="5" fill="#e23b3b"/>
      <circle cx="113" cy="39" r="3" fill="#fff"/><path d="M98 39L66 28M98 39H60M98 39L66 50" stroke="#8fb9d8" stroke-width="3"/>
      <rect x="80" y="112" width="80" height="62" fill="#fff"/><g stroke="none" fill="#14507f" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle"><text x="120" y="139" font-size="19">סיליקון</text><text x="120" y="161" font-size="13">SILICONE</text></g>`,
    screw: screw(62, 40, 8, 1) + screw(122, 34, 0, 1.12) + screw(184, 40, -8, 1),
    plug: plug(58, 44, 8, 'url(#g)') + plug(120, 38, 0, 'url(#g)') + plug(182, 44, -8, 'url(#g)')
  };
  const KINDS = [['spray', /סיליקון|ספרי|תרסיס/], ['plug', /דיבל|מיתד/], ['screw', /בורג|ברגים|ברגי/], ['stop', /סטופ|מעצור|עצר/], ['ceiling', /תקרה/], ['wall', /קיר/], ['wheel', /גלגל/]];
  const cache = {};
  function of(name) {
    const k = KINDS.find(x => x[1].test(String(name || '')));
    if (!k) return '';
    return cache[k[0]] = cache[k[0]] || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wrap(P[k[0]]));
  }
  window.ViPartPics = { of };
})();
