/* B1 «Разрез»: участок с бассейном в разрезе. Наверху отдыхают, под землёй работает то, что построили и сделали мы:
   чаша, оборудование в техпомещении и наш контроллер. Хозяйке на шезлонге приходит «Бассейн: всё в норме». */
(() => {
  const G = 86;                 // уровень земли
  const BAND = 174;             // верх нижней плашки
  const SK = { a: '#CFE2FF', b: '#F2F7FF' };
  const SOIL = ['#D5DEEB', '#C6D1E2', '#B7C4D9', '#A8B7CF'];
  const CONC = '#C7CFDB', CONC2 = '#AEB8C8';
  const SKIN = '#F1C6A2', SKIN2 = '#E2AE88', HAIR = '#3A2A22', HAIR2 = '#D9A64E';
  const PIPE = '#8792A6', PIPE2 = '#6E7A90', RED = '#E5484D';

  // чаша: внутренний контур (вода) и наружный (бетон); d — отступ наружу от внутреннего контура
  const PI = { l: 96, r: 219, w: 89 };
  const floorIn = [[96, 114], [136, 114], [168, 128], [219, 128]];
  const inner = [[PI.l, G - 0.5], ...floorIn, [PI.r, G - 0.5]];
  const OW = 3.5;
  const off = (d) => [[PI.l - d, G - 0.5], [PI.l - d, 114 + d], [136 + d * .4, 114 + d], [168 + d * .4, 128 + d], [PI.r + d, 128 + d], [PI.r + d, G - 0.5]];
  const outer = off(OW);
  const poly = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + f2(p[0]) + ' ' + f2(p[1])).join(' ') + 'Z';
  // полоса под днищем между отступами d1 и d2 (подушка из щебня и песка)
  const bed = (d1, d2) => { const a = off(d1).slice(1, 5), b = off(d2).slice(1, 5).reverse(); return poly([...a, ...b]); };

  // техпомещение
  const R = { x0: 230, x1: 303, y0: 90, y1: 170, t: 3 };
  const WALLX = PI.r + OW;      // наружная грань правой стенки чаши, 222,5
  const COL = 226.4;            // вертикальный коллектор между чашей и техпомещением

  function defs() {
    return `<defs>
      <linearGradient id="b1sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SK.a}"/><stop offset="1" stop-color="${SK.b}"/></linearGradient>
      <linearGradient id="b1water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86C6FF"/><stop offset=".45" stop-color="#58A2F6"/><stop offset="1" stop-color="#2F6FE2"/></linearGradient>
      <linearGradient id="b1glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C6DDF8"/><stop offset="1" stop-color="#8FB4E6"/></linearGradient>
      <linearGradient id="b1room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6F8FC"/><stop offset="1" stop-color="#E3E9F2"/></linearGradient>
      <linearGradient id="b1tank" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2F64E0"/><stop offset=".35" stop-color="#5B8FF0"/><stop offset="1" stop-color="#2A58C8"/></linearGradient>
      <radialGradient id="b1lamp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFF4C8" stop-opacity=".95"/><stop offset="1" stop-color="#FFF4C8" stop-opacity="0"/></radialGradient>
      <radialGradient id="b1sun" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#FFE7A0"/><stop offset="1" stop-color="#FFE7A0" stop-opacity="0"/></radialGradient>
      <pattern id="b1gravel" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#9FAEC6"/><circle cx=".9" cy=".9" r=".6" fill="#C9D3E3"/><circle cx="2.3" cy="2.2" r=".5" fill="#C9D3E3"/></pattern>
      <pattern id="b1sand" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="2" height="2" fill="#E7DCC8"/><circle cx=".5" cy=".6" r=".22" fill="#C9B894"/><circle cx="1.5" cy="1.5" r=".22" fill="#C9B894"/></pattern>
      <clipPath id="b1poolclip"><path d="${poly(inner)}"/></clipPath>
      <filter id="b1sh" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy=".5" stdDeviation=".6" flood-color="#0B1D5E" flood-opacity=".25"/></filter>
    </defs>`;
  }

  // ---------- мелкие элементы ----------
  const cloud = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><ellipse cx="0" cy="0" rx="9" ry="3.2"/><circle cx="-3" cy="-2.4" r="3.4"/><circle cx="2.6" cy="-3.2" r="4.2"/><circle cx="6.4" cy="-1" r="2.6"/></g>`;
  function tree(x, y, h, c1 = '#6FAE7E', c2 = '#5A9A6C') {
    return `<g><path d="M${x} ${y + 1} q-3 5 -8 7 M${x} ${y + 1} q1 6 6 9 M${x} ${y + 1} q-.5 6 -2 11" stroke="#9A8670" stroke-width=".5" fill="none" opacity=".55"/>
      <rect x="${x - .7}" y="${y - h * .35}" width="1.4" height="${h * .35 + 1}" fill="#7A6250"/>
      <ellipse cx="${x}" cy="${y - h * .62}" rx="${h * .32}" ry="${h * .4}" fill="${c1}"/>
      <path d="M${x} ${y - h * 1.02} a${h * .32} ${h * .4} 0 0 1 0 ${h * .8}z" fill="${c2}"/></g>`;
  }
  const bush = (x, y, r, c = '#7DB889') => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.5}" ry="${r}" fill="${c}"/>`;

  function house() {
    const o = [], y0 = G - 40; // крыша
    o.push(tree(5, G, 30, '#79B387', '#65A174'));
    o.push(tree(87, G, 32));
    // фундамент в земле
    o.push(`<rect x="8" y="${G}" width="76" height="6" fill="${CONC}"/><rect x="9" y="${G + 6}" width="7" height="9" fill="${CONC}"/><rect x="76" y="${G + 6}" width="7" height="9" fill="${CONC}"/>`);
    o.push(`<rect x="10" y="${y0 + 4}" width="70" height="18" fill="#F7F4EF"/>`);
    o.push(`<rect x="57" y="${y0 + 4}" width="23" height="18" fill="#C99B6B"/>`);
    for (let x = 59; x < 80; x += 2.2) o.push(`<line x1="${f2(x)}" y1="${y0 + 4}" x2="${f2(x)}" y2="${y0 + 22}" stroke="#B68759" stroke-width=".35"/>`);
    o.push(`<rect x="14" y="${y0 + 7.5}" width="38" height="11" fill="url(#b1glass)"/>`);
    o.push(`<path d="M20 ${y0 + 7.5} l6 0 l-9 11 l-3 0 z M30 ${y0 + 7.5} l2.5 0 l-9 11 l-2.5 0z" fill="#fff" opacity=".45"/>`);
    o.push(`<path d="M27 ${y0 + 7.5}v11M39.5 ${y0 + 7.5}v11" stroke="#2A3550" stroke-width=".6"/>`);
    o.push(`<rect x="14" y="${y0 + 7.5}" width="38" height="11" fill="none" stroke="#2A3550" stroke-width=".7"/>`);
    o.push(`<rect x="8" y="${y0 + 22}" width="76" height="18" fill="#EDE8E1"/>`);
    o.push(`<rect x="8" y="${y0 + 21.2}" width="76" height="1.6" fill="#2A3550"/>`);
    o.push(`<rect x="5" y="${y0 + .6}" width="80" height="3.6" rx=".4" fill="#2A3550"/>`);
    // стеклянные двери с тёплым светом
    const yd = y0 + 25;
    o.push(`<rect x="12" y="${yd}" width="52" height="15" fill="url(#b1glass)"/>`);
    o.push(`<rect x="38" y="${yd}" width="13" height="15" fill="#FFE9BE" opacity=".85"/>`);
    o.push(`<path d="M18 ${yd} l7 0 l-8 15 l-4 0z M43 ${yd} l3 0 l-8 15 l-3 0z" fill="#fff" opacity=".4"/>`);
    o.push(`<path d="M25 ${yd}v15M38 ${yd}v15M51 ${yd}v15" stroke="#2A3550" stroke-width=".6"/>`);
    o.push(`<rect x="12" y="${yd}" width="52" height="15" fill="none" stroke="#2A3550" stroke-width=".7"/>`);
    o.push(`<rect x="68" y="${G - 7}" width="6" height="7" rx=".6" fill="#E2D2B8"/>`);
    o.push(`<ellipse cx="71" cy="${G - 9.5}" rx="4.2" ry="4" fill="#6FAE7E"/>`);
    return o.join('');
  }

  function poolBasin() {
    const o = [];
    // подушка под днищем: песок и щебень (как в разрезе проекта)
    o.push(`<path d="${bed(OW + 3.2, OW + 5.6)}" fill="url(#b1sand)"/>`);
    o.push(`<path d="${bed(OW, OW + 3.2)}" fill="url(#b1gravel)"/>`);
    // бетон и плитка
    o.push(`<path d="${poly(outer)}" fill="${CONC}"/>`);
    // арматура в бетоне (пунктир)
    o.push(`<path d="${(() => { const m = off(OW / 2); return 'M' + m.slice(0, 6).map((p) => f2(p[0]) + ' ' + f2(p[1])).join(' L'); })()}" stroke="#97A3B6" stroke-width=".3" stroke-dasharray="1.2 1" fill="none"/>`);
    o.push(`<path d="${poly(outer)}" fill="none" stroke="${CONC2}" stroke-width=".45"/>`);
    o.push(`<path d="${poly(inner)}" fill="#fff"/>`);
    // вода
    const water = [[PI.l + .8, PI.w], [PI.l + .8, 113.2], [136, 113.2], [168, 127.2], [PI.r - .8, 127.2], [PI.r - .8, PI.w]];
    o.push(`<path d="${poly(water)}" fill="url(#b1water)"/>`);
    let grid = '';
    for (let x = 100; x < PI.r; x += 4) grid += `M${x} ${PI.w}V128`;
    for (let y = 93; y < 128; y += 4) grid += `M96 ${y}H${PI.r}`;
    o.push(`<g clip-path="url(#b1poolclip)"><path d="${grid}" stroke="#fff" stroke-width=".18" opacity=".22"/>`);
    o.push(`<path d="M104 110 q4 -2 8 0 t8 0 t8 0 M146 116 q4 -2 8 0 t8 0 M178 123.5 q4 -2 8 0 t8 0 t8 0 t8 0" stroke="#fff" stroke-width=".55" fill="none" opacity=".45"/>`);
    o.push(`<path d="M120 101 q3 -1.6 6 0 t6 0 M190 110 q3 -1.6 6 0 t6 0 t6 0" stroke="#fff" stroke-width=".45" fill="none" opacity=".3"/>`);
    o.push(`<rect x="96" y="${PI.w}" width="${PI.r - 96}" height="3" fill="#BFE2FF" opacity=".55"/></g>`);
    let wave = `M${PI.l + .8} ${PI.w}`;
    for (let x = PI.l + .8; x < PI.r - 3; x += 5) wave += ` q1.25 -.7 2.5 0 t2.5 0`;
    o.push(`<path d="${wave}" stroke="#fff" stroke-width=".7" fill="none" opacity=".9"/>`);
    // форсунка возврата, скиммер, донный слив
    o.push(`<rect x="${PI.r - 1.4}" y="104.6" width="1.4" height="2.4" rx=".3" fill="#2A3550"/>`);
    o.push(`<rect x="${PI.r - .8}" y="${PI.w + .4}" width=".8" height="3.6" fill="#2A3550"/>`);
    o.push(`<rect x="194" y="${128 - 1.2}" width="6" height="1.2" rx=".3" fill="#2A3550" opacity=".85"/>`);
    // бортики и лестница
    o.push(`<rect x="90" y="${G - 1.6}" width="8.5" height="2.2" rx=".5" fill="#F6EFE2" stroke="#D9CBB2" stroke-width=".25"/>`);
    o.push(`<rect x="${PI.r - 2.5}" y="${G - 1.6}" width="8.5" height="2.2" rx=".5" fill="#F6EFE2" stroke="#D9CBB2" stroke-width=".25"/>`);
    o.push(`<path d="M101 ${G - .4} q0 -5 3.2 -5 q3 0 3 3.4 v13 M104.5 ${G - .4} q0 -5 3.2 -5 q3 0 3 3.4 v13" stroke="#B4BDCB" stroke-width=".7" fill="none" stroke-linecap="round"/>`);
    return o.join('');
  }

  // ---------- люди ----------
  function boy(x, y) { // прыжок с поднятыми руками
    return `<g transform="translate(${x} ${y}) rotate(12)">
      <path d="M-1.1 3.6 l-1.9 5.6 l1.9 2.6" stroke="${SKIN}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M1.3 3.6 l2.8 4.8 l-1.4 3.4" stroke="${SKIN2}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-2.9 1.6 h5.9 l.5 3.8 h-2.7 l-.6 -1.2 l-.8 1.2 h-2.8z" fill="${C.signal}"/>
      <rect x="-2.7" y="-5.4" width="5.5" height="8.2" rx="2.3" fill="${SKIN}"/>
      <path d="M-1.9 -3.9 l-3.6 -6.4" stroke="${SKIN}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M2 -3.9 l3.8 -6" stroke="${SKIN2}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="0" cy="-8.6" r="2.9" fill="${SKIN}"/>
      <path d="M-2.9 -9 q-.1 -3.4 3 -3.4 q2.9 0 3 3 q-1.6 -1 -3 -.8 q-1.6 .3 -3 1.2z" fill="${HAIR2}"/>
    </g>`;
  }
  function splash(x, y) {
    let o = `<ellipse cx="${x}" cy="${y + .3}" rx="11" ry="1.4" fill="#fff" opacity=".9"/>`;
    o += `<path d="M${x - 9} ${y} c1.8 -.6 2.6 -3 3 -6.2 c.8 2.2 1.6 3.6 2.6 4.2 c.4 -3.4 1.4 -6.4 2.8 -8.4 c1.2 2.8 1.8 6 2 8.2 c1 -1.8 2.2 -3.4 3.6 -4.4 c-.2 3 .6 5.2 3 6.6z" fill="#fff"/>`;
    const drops = [[-11, -8, .8], [-7.5, -12.5, 1], [-2.5, -15.5, .75], [3.6, -15, .9], [7.6, -11, .75], [11.6, -6.6, .6], [-13, -3.4, .55]];
    drops.forEach(([dx, dy, r]) => { o += `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#fff" stroke="#9CCBFF" stroke-width=".22"/>`; });
    return o;
  }
  function duck(x, y) {
    return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-1.2" rx="3" ry="1.8" fill="#FFCE3A"/><circle cx="1.8" cy="-3.4" r="1.4" fill="#FFCE3A"/>
      <path d="M3 -3.5 l1.6 .3 l-1.5 .6z" fill="#FF8A2A"/><circle cx="2.1" cy="-3.8" r=".25" fill="#1B1F27"/><path d="M-3 -1.6 q-1 -1.4 0 -2" stroke="#FFCE3A" stroke-width=".9" fill="none" stroke-linecap="round"/></g>`;
  }
  function girlRing(x) {
    const y = PI.w;
    return `<g>
      <path d="M${x - 1.6} ${y + 1} q-.6 4 -2.2 7.2 M${x + 1.6} ${y + 1} q.8 4 2.6 6.6" stroke="#E7B9A5" stroke-width="1.5" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="${x - 2.6}" y="${y - 6.6}" width="5.2" height="7" rx="1.6" fill="#FFC53D"/>
      <circle cx="${x}" cy="${y - 9.1}" r="2.5" fill="${SKIN}"/>
      <path d="M${x - 2.6} ${y - 9.6} q.4 -3 2.8 -2.9 q2.6 .2 2.6 2.4 q-1.6 -.8 -2.8 -.5 q-1.2 .4 -2.6 1z" fill="${HAIR}"/>
      <circle cx="${x + 2.9}" cy="${y - 10.6}" r="1.1" fill="${HAIR}"/>
      <ellipse cx="${x}" cy="${y + .3}" rx="7.6" ry="2.3" fill="#FF7A59"/>
      <path d="M${x - 5.6} ${y - 1.2} l1.6 2.9 M${x + 5.6} ${y - 1.2} l-1.6 2.9 M${x - .6} ${y - 1.9} l.4 4.3" stroke="#fff" stroke-width="1.2"/>
      <ellipse cx="${x}" cy="${y - .2}" rx="4.6" ry=".9" fill="#E8573A"/>
      <path d="M${x - 2.4} ${y - 4.6} q-2.6 1.6 -3.6 3.6 M${x + 2.4} ${y - 4.6} q2.6 1.6 3.6 3.6" stroke="${SKIN}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    </g>`;
  }
  function lounger(x, y, s = 1) { // хозяйка на шезлонге с телефоном
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M0 0 l2 -4 M30 0 l-1.6 -4 M36 0 l-1 -4.2" stroke="#9AA3B2" stroke-width=".8" stroke-linecap="round"/>
      <path d="M-1 -4.4 h31 l8.2 -9.4 l1.8 1.4 l-8 9.6 q-.4 .8 -1.4 .8 h-31.6 q-.8 0 -.8 -.8z" fill="#fff" stroke="#C6CEDA" stroke-width=".35"/>
      <path d="M2 -4.4 h27" stroke="${C.navy}" stroke-width=".7" stroke-dasharray="2.6 1.6"/>
      <path d="M1 -6 q8 -1.6 14 -.4 l6 .2" stroke="${SKIN}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M20 -7.4 q4.6 -.6 8.4 -.4 l3 -4.6 q-4.6 -1.6 -7.4 1.6 q-2.6 1.6 -4 3.4z" fill="#1F6FEB"/>
      <circle cx="33.6" cy="-15.8" r="2.6" fill="${SKIN}"/>
      <path d="M30.2 -16.6 q3.4 -1.2 7 .2 q.4 -2.8 -3.4 -3.6 q-3.4 -.2 -3.6 3.4z" fill="${HAIR}"/>
      <ellipse cx="33.8" cy="-17.4" rx="6" ry="1.2" fill="#F3D9A4"/>
      <path d="M30.8 -17.6 q.2 -3.4 3 -3.4 q2.8 0 3 3.4z" fill="#F3D9A4"/>
      <rect x="30.2" y="-18.2" width="7.2" height=".8" fill="${C.navy}"/>
      <path d="M29 -10.6 q-2.4 -3 -2.6 -6.6" stroke="${SKIN}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <g transform="rotate(-14 26.4 -19.4)"><rect x="25.1" y="-21.6" width="2.6" height="4.4" rx=".5" fill="${C.ink}"/><rect x="25.5" y="-21.1" width="1.8" height="3.2" rx=".3" fill="#8FE0B0"/></g>
    </g>`;
  }
  // уведомление в телефон: «Бассейн: всё в норме»
  function notice(x, y, tipX, tipY) {
    const t = 'Бассейн: всё в норме', ts = 3.9;
    const w = 12.4 + tw(t, ts, 700, -0.015) + 9.5, h = 13;
    const bx = tipX - 3; // основание хвостика
    return `<g filter="url(#b1sh)">
      <path d="M${x + 4} ${y} h${f2(w - 8)} a4 4 0 0 1 4 4 v${h - 8} a4 4 0 0 1 -4 4 H${bx + 6} L${tipX} ${tipY} L${bx} ${y + h} H${x + 4} a4 4 0 0 1 -4 -4 v-${h - 8} a4 4 0 0 1 4 -4z" fill="#fff"/>
    </g>
    <rect x="${x + 2.8}" y="${y + 2.8}" width="7.4" height="7.4" rx="1.6" fill="${C.navy}"/>
    <path d="M${x + 3.9} ${y + 6.1} q.9 -.8 1.8 0 t1.8 0 t1.8 0 M${x + 3.9} ${y + 7.6} q.9 -.8 1.8 0 t1.8 0 t1.8 0" stroke="#fff" stroke-width=".45" fill="none"/>
    ${tx('Aquaservice', { x: x + 12.4, y: y + 5.4, s: 2.6, w: 600, c: '#6B7588', ls: 0 })}
    ${tx(t, { x: x + 12.4, y: y + 9.9, s: ts, w: 700, c: C.ink, ls: -0.015 })}
    <circle cx="${f2(x + w - 5)}" cy="${y + 6.5}" r="2.4" fill="${C.ok}"/>
    <path d="M${f2(x + w - 6.2)} ${y + 6.5} l.9 .9 l1.7 -1.8" stroke="#fff" stroke-width=".55" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // ---------- техпомещение ----------
  const pipe = (d, w = 2) => `<path d="${d}" fill="none" stroke="${PIPE2}" stroke-width="${w + .5}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${PIPE}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const valve = (x, y, v) => v ? `<rect x="${x - .9}" y="${y - 2}" width="1.8" height="4" rx=".3" fill="${RED}"/>` : `<rect x="${x - 2}" y="${y - .9}" width="4" height="1.8" rx=".3" fill="${RED}"/>`;
  function techRoom() {
    const o = [];
    const { x0, x1, y0, y1, t } = R;
    const fl = y1 - t; // пол
    o.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${CONC}"/>`);
    o.push(`<rect x="${x0 + t}" y="${y0 + t}" width="${x1 - x0 - t}" height="${y1 - y0 - 2 * t}" fill="url(#b1room)"/>`);
    o.push(`<rect x="${x0 + t}" y="${fl - 2.6}" width="${x1 - x0 - t}" height="2.6" fill="#D3DAE5"/>`);
    // лампа
    o.push(`<path d="M262 ${y0 + t} l-24 ${fl - y0 - t} h48z" fill="url(#b1lamp)" opacity=".5"/>`);
    o.push(`<rect x="258.5" y="${y0 + t}" width="7" height="1.6" rx=".6" fill="#2A3550"/><rect x="259" y="${y0 + t + 1.6}" width="6" height=".9" rx=".4" fill="#FFF1B8"/>`);
    // трубы: всасывание (скиммер и донный слив) — насос — фильтр — теплообменник — возврат в чашу
    o.push(pipe(`M197 128 V138.5 H${COL}`));
    o.push(pipe(`M${WALLX} ${PI.w + 2} H${COL} V161.5 H239`));
    o.push(pipe(`M247.5 154 V150.5 H262.5`));
    o.push(pipe(`M268.6 119.6 V105.8 H262`));
    o.push(pipe(`M242 105.8 H${WALLX}`));
    o.push(`<path d="M284 138 V99.6 H268.6 V104.5 M290 138 V99.6" stroke="${RED}" stroke-width=".5" fill="none" opacity=".75"/>`);
    o.push(valve(COL, 124, false), valve(227, 105.8, true), valve(255, 150.5, true));
    // синяя стена щита и контроллер (как на объекте)
    o.push(`<rect x="234.6" y="113" width="22.6" height="37" rx=".6" fill="#2D5FD6"/>`);
    o.push(`<rect x="234.6" y="113" width="22.6" height="37" rx=".6" fill="url(#b1lamp)" opacity=".25"/>`);
    o.push(controller(237.2, 119.6, 17, { lcd: ['pH 7,2', 'Норма'] }));
    // теплообменник
    o.push(`<rect x="242" y="103" width="20" height="5.6" rx="2.8" fill="#B9C2D0" stroke="${PIPE2}" stroke-width=".3"/>`);
    o.push(`<path d="M246 103v5.6M250 103v5.6M254 103v5.6M258 103v5.6" stroke="${PIPE2}" stroke-width=".25"/>`);
    // насос: корзина префильтра, улитка, мотор
    o.push(`<rect x="239" y="156" width="5.6" height="10" rx="1" fill="#DCE6F5" stroke="${PIPE2}" stroke-width=".35"/>`);
    o.push(`<rect x="239.6" y="154.6" width="4.4" height="1.8" rx=".4" fill="${PIPE2}"/>`);
    o.push(`<circle cx="248.2" cy="160.6" r="4.8" fill="#9CA7BA" stroke="${PIPE2}" stroke-width=".35"/>`);
    o.push(`<rect x="251.6" y="156" width="9.6" height="9" rx="1.6" fill="#4F5D78"/>`);
    o.push(`<path d="M253.6 156.2v8.6M255.6 156.2v8.6M257.6 156.2v8.6M259.6 156.2v8.6" stroke="#3B4862" stroke-width=".35"/>`);
    o.push(`<rect x="238.6" y="${fl - 2.4}" width="23" height="1.8" fill="#8A94A6"/>`);
    // песочный фильтр
    o.push(`<path d="M262.6 ${fl - .6} V129 q0 -5 6 -5 q6 0 6 5 V${fl - .6}z" fill="url(#b1tank)"/>`);
    o.push(`<rect x="261.9" y="${fl - 2.8}" width="13.4" height="2.2" rx=".5" fill="#2349A8"/>`);
    o.push(`<rect x="265.7" y="119.6" width="5.8" height="4.6" rx="1" fill="#7C8698"/>`);
    o.push(`<path d="M264.8 132 v28" stroke="#fff" stroke-width=".9" opacity=".35" stroke-linecap="round"/>`);
    // дозация: перистальтические насосы на стене и канистры
    o.push(`<rect x="278.6" y="137" width="16" height="7.4" rx=".8" fill="#fff" stroke="#B9C2D0" stroke-width=".3"/>`);
    o.push(`<circle cx="284" cy="140.7" r="2.1" fill="#EEF1F5" stroke="#9AA3B2" stroke-width=".3"/><circle cx="290" cy="140.7" r="2.1" fill="#EEF1F5" stroke="#9AA3B2" stroke-width=".3"/>`);
    o.push(`<path d="M282.4 144.4 V155 M289.6 144.4 V155" stroke="${RED}" stroke-width=".45" opacity=".75"/>`);
    o.push(`<rect x="279" y="${fl - 13}" width="7" height="11.4" rx="1" fill="#fff" stroke="#B9C2D0" stroke-width=".3"/>`);
    o.push(`<rect x="286.6" y="${fl - 13}" width="7" height="11.4" rx="1" fill="#fff" stroke="#B9C2D0" stroke-width=".3"/>`);
    o.push(`<rect x="281" y="${fl - 14.4}" width="3" height="1.6" rx=".3" fill="${RED}"/><rect x="288.6" y="${fl - 14.4}" width="3" height="1.6" rx=".3" fill="#2F64E0"/>`);
    o.push(tx('pH', { x: 282.5, y: fl - 5.6, s: 2.4, w: 700, c: RED, a: 'middle', ls: 0 }));
    o.push(tx('Cl', { x: 290.1, y: fl - 5.6, s: 2.4, w: 700, c: '#2F64E0', a: 'middle', ls: 0 }));
    return o.join('');
  }

  // ---------- выноски ----------
  // Плашка с текстом и выноской к предмету. side: 'end' — точка привязки справа от плашки
  function callout(text, lx, ly, path, px, py, s = 4.5) {
    const h = s + 3.4, w = tw(text, s, 650, -0.015) + 8.6;
    const x = lx - w; // плашка выровнена по правому краю lx
    return `<path d="${path}" stroke="${C.navy}" stroke-width=".55" fill="none"/>
      <circle cx="${px}" cy="${py}" r="1.25" fill="${C.navy}" stroke="#fff" stroke-width=".5"/>
      <rect x="${f2(x)}" y="${f2(ly - h / 2)}" width="${f2(w)}" height="${f2(h)}" rx="${f2(h / 2)}" fill="#fff" filter="url(#b1sh)"/>
      <circle cx="${f2(x + h / 2)}" cy="${ly}" r="1.5" fill="${C.signal}"/>
      ${tx(text, { x: x + h / 2 + 3, y: ly + s * 0.355, s, w: 650, c: C.navy, ls: -0.015 })}`;
  }

  function head() {
    const o = [];
    o.push(`<rect width="301" height="${G + 1}" fill="url(#b1sky)"/>`);
    o.push(`<circle cx="104" cy="24" r="14" fill="url(#b1sun)"/><circle cx="104" cy="24" r="7.6" fill="#FFDB7A"/>`);
    o.push(cloud(62, 44, .9), cloud(196, 50, 1.1), cloud(132, 38, .7));
    o.push(logo(12, 10, 27));
    o.push(tx(T.year, { x: 289, y: 37.2, s: 35, w: 650, c: C.navy, a: 'end', ls: -0.045 }));
    // земля в разрезе
    const layers = [[G, 102], [102, 126], [126, 150], [150, BAND + 2]];
    layers.forEach(([a, b], i) => {
      const wv = (y) => `M-2 ${y} q15 -2 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0`;
      o.push(`<path d="${wv(a)} V${b + 2} H-2z" fill="${SOIL[i]}"/>`);
    });
    const peb = [[22, 108, 1.6], [50, 122, 1.1], [66, 104, 1.3], [30, 140, 1.8], [64, 152, 1.2], [112, 146, 1.4], [146, 164, 1.7], [190, 160, 1.2], [14, 164, 1.3], [84, 136, 1], [104, 130, 1.1], [44, 168, 1.5], [80, 166, 1], [126, 158, 1.1]];
    peb.forEach(([x, y, r]) => o.push(`<ellipse cx="${x}" cy="${y}" rx="${r * 1.4}" ry="${r}" fill="#fff" opacity=".3"/>`));
    // газон и терраса
    o.push(`<rect x="-2" y="${G - 1.2}" width="305" height="3" fill="#8DC57F"/>`);
    o.push(`<rect x="-2" y="${G - 1.2}" width="305" height=".8" fill="#A9D69B"/>`);
    o.push(`<rect x="88" y="${G - 1.3}" width="142" height="3.1" fill="#EADCC4"/>`);
    for (let x = 92; x < 230; x += 6) o.push(`<line x1="${x}" y1="${G - 1.3}" x2="${x}" y2="${G + 1.8}" stroke="#D8C6A6" stroke-width=".25"/>`);
    o.push(bush(124, G - 2, 3.4), bush(136, G - 2.6, 4.2, '#6CA97B'), bush(206, G - 2, 3), bush(297, G - 3, 4.6, '#6CA97B'));
    o.push(house());
    o.push(poolBasin());
    o.push(techRoom());
    o.push(splash(156, PI.w + .2));
    o.push(boy(154, 68));
    o.push(duck(122, PI.w + .4));
    o.push(girlRing(186));
    o.push(lounger(246, G - 1, 1.12));
    o.push(notice(222, 46, 276, 62.6));
    // выноски: всё, что в разрезе, — наша работа
    o.push(callout('Строим чашу', 74, 140, `M74 140 H112 V122`, 112, 122));
    o.push(callout('Делаем свой контроллер', 216, 146, `M216 146 H232.4 V131 H237.2`, 237.2, 131));
    o.push(callout('Монтируем и обслуживаем оборудование', 216, 161.5, `M216 161.5 H239`, 239, 161.5, 4.3));
    // нижняя плашка с волной из логотипа
    let wave = `M-2 ${BAND}`;
    for (let x = -2; x < 303; x += 16) wave += ` q4 -2.4 8 0 t8 0`;
    o.push(`<path d="${wave} V216 H-2z" fill="${C.navy}"/>`);
    o.push(tx(T.line, { x: 14, y: 189, s: 10.4, w: 650, c: '#fff', ls: -0.025 }));
    o.push(tx(T.contacts, { x: 14, y: 199.6, s: 5.8, w: 500, c: C.onDeep, ls: 0 }));
    return o.join('\n');
  }

  // ---------- полосы: слева сцена из того же мира, справа текст ----------
  function stripFrame(n, art) {
    const S = T.strips[n];
    const o = [`<rect width="301" height="62" fill="${C.navy}"/>`];
    o.push(art);
    o.push(tx(S.h, { x: 114, y: 25.4, s: 7.4, w: 650, c: '#fff', ls: -0.025 }));
    o.push(tx(S.h2, { x: 114, y: 34.2, s: 7.4, w: 650, c: C.accentOnDeep, ls: -0.025 }));
    o.push(tx(T.contacts, { x: 114, y: 43.4, s: 4.3, w: 500, c: C.onDeep, ls: 0 }));
    if (n === 3) o.push(qr(265, 15, 29));
    else o.push(logo(266, 16.5, 26.6, true));
    return o.join('\n');
  }
  function art1() { // стройка: чаша в разрезе, экскаватор
    const g0 = 25, d = 17; // уровень земли и глубина чаши
    let g = '';
    for (let x = 50; x < 76; x += 4) g += `M${x} ${g0}V${g0 + d}`;
    for (let y = g0 + 3.5; y < g0 + d; y += 4) g += `M46 ${y}H76`;
    const fx = 37, fy = g0 + d; // плиточник на дне чаши
    const worker = `<g transform="translate(${fx} ${fy})">
        <rect x="-2" y="-5" width="1.7" height="5" rx=".6" fill="#1E3F9A"/><rect x=".3" y="-5" width="1.7" height="5" rx=".6" fill="#1E3F9A"/>
        <rect x="-2.6" y="-10.2" width="5.2" height="5.8" rx="1.5" fill="#F28C28"/>
        <rect x="-2.6" y="-8" width="5.2" height=".7" fill="#FFE27A"/>
        <path d="M2 -9.2 q3.4 .4 5.4 -2" stroke="#F28C28" stroke-width="1.5" fill="none" stroke-linecap="round"/>
        <rect x="6.6" y="-13.6" width="3.2" height="3.2" rx=".3" fill="#fff" stroke="#B9D3F2" stroke-width=".3"/>
        <circle cx="0" cy="-12.2" r="1.9" fill="${SKIN}"/>
        <path d="M-2.1 -12.4 a2.1 2 0 0 1 4.2 0z" fill="#FFC53D"/><rect x="-2.4" y="-12.6" width="4.8" height=".5" rx=".25" fill="#F2A81D"/>
      </g>
      <g transform="translate(25 ${fy})"><rect x="0" y="-2.4" width="5" height="1.2" fill="#fff" stroke="#B9D3F2" stroke-width=".25"/><rect x=".3" y="-1.2" width="5" height="1.2" fill="#fff" stroke="#B9D3F2" stroke-width=".25"/></g>`;
    return `<g>
      <rect x="0" y="0" width="110" height="62" fill="url(#b1sky)"/>
      <path d="M0 ${g0} h110 v37 H0z" fill="${SOIL[1]}"/>
      <path d="M0 ${g0 + 24} q15 -2 30 0 t30 0 t30 0 t30 0 V62 H0z" fill="${SOIL[2]}"/>
      <rect x="0" y="${g0 - 1.2}" width="110" height="2.4" fill="#8DC57F"/>
      <rect x="16.5" y="${g0 + d + 3.5}" width="63" height="3" fill="url(#b1gravel)"/>
      <path d="M18.5 ${g0} V${g0 + d + 3.5} H79.5 V${g0} H76 V${g0 + d} H22 V${g0}z" fill="${CONC}"/>
      <rect x="22" y="${g0}" width="54" height="${d}" fill="#CBD3DF"/>
      <rect x="46" y="${g0}" width="30" height="${d}" fill="#fff"/>
      <path d="${g}" stroke="#D6E2F2" stroke-width=".3"/>
      ${pipe(`M76 ${g0 + 9} H110`, 1.8)}${pipe(`M76 ${g0 + 13} H110`, 1.8)}
      ${worker}
      <path d="M20.2 ${g0} V${g0 + d + 1.8} H77.8 V${g0}" stroke="#97A3B6" stroke-width=".3" stroke-dasharray="1.2 1" fill="none"/>
      <g transform="translate(84 ${g0 - 1})">
        <rect x="0" y="-8.4" width="14" height="6" rx="1" fill="#FFC53D"/>
        <rect x="2" y="-14.4" width="8" height="6.6" rx="1" fill="#FFC53D"/><rect x="3.3" y="-13.2" width="5.4" height="3.6" fill="#BFD8F6"/>
        <rect x="-1" y="-3" width="17" height="3.2" rx="1.6" fill="#2A3550"/>
        <circle cx="1.6" cy="-1.4" r="1" fill="#5B6577"/><circle cx="7.5" cy="-1.4" r="1" fill="#5B6577"/><circle cx="13.4" cy="-1.4" r="1" fill="#5B6577"/>
        <path d="M2 -10.5 L-5 -17 L-13 -9" stroke="#F2A81D" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M-13 -9 l-3.4 3 l4.4 2.4 l2.2 -3.4z" fill="#2A3550"/>
      </g>
    </g>`;
  }
  function art2() { // обслуживание: мастер в техпомещении с планшетом
    const fl = 47;
    return `<g>
      <rect x="0" y="0" width="110" height="62" fill="url(#b1room)"/>
      <path d="M40 9 l-24 ${fl - 9} h52z" fill="url(#b1lamp)" opacity=".5"/>
      <rect x="36" y="8" width="8" height="1.6" fill="#2A3550"/>
      <rect x="0" y="${fl}" width="110" height="${62 - fl}" fill="#D3DAE5"/>
      ${pipe('M0 16 H55.6 V21', 2.4)}${pipe('M0 41 H10', 2.4)}
      ${valve(22, 16, true)}
      <path d="M48.6 ${fl} V28 q0 -6 7 -6 q7 0 7 6 V${fl}z" fill="url(#b1tank)"/>
      <rect x="52.8" y="18.6" width="5.8" height="4.4" rx="1" fill="#7C8698"/>
      <rect x="10" y="37" width="5.6" height="10" rx="1" fill="#DCE6F5" stroke="${PIPE2}" stroke-width=".35"/>
      <circle cx="20" cy="42" r="5" fill="#9CA7BA" stroke="${PIPE2}" stroke-width=".35"/>
      <rect x="23.6" y="37.4" width="10" height="9.4" rx="1.6" fill="#4F5D78"/>
      <g transform="translate(84 ${fl})">
        <rect x="-3.8" y="-20" width="7.6" height="13" rx="2" fill="${C.blue}"/>
        <rect x="-3.6" y="-8" width="3.2" height="8" rx="1" fill="#1E3F9A"/><rect x=".4" y="-8" width="3.2" height="8" rx="1" fill="#1E3F9A"/>
        <circle cx="0" cy="-23" r="2.9" fill="${SKIN}"/>
        <path d="M-3.1 -24 q0 -3.6 3.1 -3.6 q3.1 0 3.1 3.6z" fill="${C.navy}"/><rect x="-1" y="-24.4" width="5.6" height="1.1" rx=".4" fill="${C.navy}"/>
        <path d="M-3.2 -17 q-5 1.4 -8.6 -2.6" stroke="${C.blue}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
        <g transform="rotate(-18 -13 -20)"><rect x="-15.6" y="-24" width="5.4" height="7.6" rx=".8" fill="${C.ink}"/><rect x="-15" y="-23.2" width="4.2" height="5.6" rx=".4" fill="#8FE0B0"/></g>
      </g>
    </g>`;
  }
  function art3() { // контроллер на синей стене и телефон
    return `<g>
      <rect x="0" y="0" width="110" height="62" fill="#2D5FD6"/>
      <rect x="0" y="0" width="110" height="62" fill="url(#b1lamp)" opacity=".28"/>
      ${controller(30, 14.6, 24, { lcd: ['pH 7,2', 'Норма'] })}
      <g transform="translate(74 30) rotate(8)">
        <rect x="-6.2" y="-11.5" width="12.4" height="23" rx="2.2" fill="${C.ink}"/>
        <rect x="-5.2" y="-9.8" width="10.4" height="19.4" rx="1.2" fill="#fff"/>
        <rect x="-4.2" y="-8" width="8.4" height="4.2" rx=".8" fill="${C.ok}"/>
        <path d="M-2.4 -5.9 l1 1 l2 -2" stroke="#fff" stroke-width=".6" fill="none"/>
        <rect x="-4.2" y="-2.6" width="8.4" height="1.6" rx=".5" fill="${C.grey3}"/><rect x="-4.2" y="-.2" width="8.4" height="1.6" rx=".5" fill="${C.grey3}"/><rect x="-4.2" y="2.2" width="5.2" height="1.6" rx=".5" fill="${C.grey3}"/>
      </g>
    </g>`;
  }
  function strip(n) {
    const art = [null, art1, art2, art3][n]();
    return `<defs><linearGradient id="b1fade" x1="0" x2="1"><stop offset="0" stop-color="${C.navy}" stop-opacity="0"/><stop offset="1" stop-color="${C.navy}"/></linearGradient>
      <clipPath id="b1art${n}"><rect width="110" height="62"/></clipPath></defs>` +
      stripFrame(n, `<g clip-path="url(#b1art${n})">${art}</g><rect x="78" y="0" width="34" height="62" fill="url(#b1fade)"/>`);
  }

  CONCEPTS.b1 = {
    name: 'Разрез',
    thought: 'Наверху отдыхают, а под землёй работает всё, что мы построили, смонтировали и сделали сами, вплоть до контроллера.',
    grid: 'golubaya-serebro',
    defs, head, strip,
  };
})();
