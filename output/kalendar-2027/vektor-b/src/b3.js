/* B3 «Год бассейна»: 12 месяцев — 12 изометрических участков. Один и тот же бассейн за 2027 год:
   январь — проект, весна — стройка и оборудование, июнь — запуск, дальше сезон, отпуск, листопад,
   консервация, «вода на полу» и зима. После запуска мы не уходим: обслуживаем, контроллер следит. */
(() => {
  const PL = 30, PD = 22, TH = 3.2;      // участок 30×22                          // участок 30×30, толщина «пирога» земли
  const PO = { a: 11, b: 27, c: 4, d: 15, D: 5 };  // чаша
  const SH = { x: 2, y: 3, w: 7.5, d: 8, h: 7 };   // техпомещение
  const SKIN = '#F1C6A2', HAIR = '#3A2A22';
  const SEASON = {
    snow: { top: '#F6F9FD', band: '#E4ECF7' },
    thaw: { top: '#D9E2D2', band: '#BFCBB8' },
    spring: { top: '#B7DA8E', band: '#97C06E' },
    summer: { top: '#9FCF86', band: '#80B56A' },
    autumn: { top: '#D2C88A', band: '#B8AC6C' },
    late: { top: '#B7BE9B', band: '#9AA27E' },
  };
  const SOILL = '#C6D1E2', SOILR = '#A8B7CF';
  const PHASE = { build: C.navy, launch: C.signal, care: '#2F8CF0' };

  const MONTHS = [
    { m: 'Январь', st: 'Проект', ph: 'build', season: 'snow', pool: 'pegs', shed: null, extra: ['engineer', 'snowfall'], tree: 'bare' },
    { m: 'Февраль', st: 'Котлован', ph: 'build', season: 'snow', pool: 'pit', shed: null, extra: ['excavator'], tree: 'bare' },
    { m: 'Март', st: 'Чаша', ph: 'build', season: 'thaw', pool: 'shell', shed: 'walls', extra: ['worker'], tree: 'bare' },
    { m: 'Апрель', st: 'Отделка', ph: 'build', season: 'spring', pool: 'tiled', shed: 'closed', extra: ['tiler', 'trench'], tree: 'young' },
    { m: 'Май', st: 'Оборудование', ph: 'build', season: 'spring', pool: 'tiled', shed: 'open', extra: ['tech'], tree: 'green' },
    { m: 'Июнь', st: 'Запуск', ph: 'launch', season: 'summer', pool: 'filling', shed: 'closed', extra: ['hose', 'family'], tree: 'green' },
    { m: 'Июль', st: 'Сезон', ph: 'care', season: 'summer', pool: 'full', shed: 'closed', extra: ['kids', 'lounger'], tree: 'green' },
    { m: 'Август', st: 'Отпуск', ph: 'care', season: 'summer', pool: 'full', shed: 'closed', extra: ['emptylounger', 'bubbleOk'], tree: 'green' },
    { m: 'Сентябрь', st: 'Чистка', ph: 'care', season: 'autumn', pool: 'leaves', shed: 'closed', extra: ['netter'], tree: 'orange' },
    { m: 'Октябрь', st: 'Консервация', ph: 'care', season: 'late', pool: 'cover', shed: 'closed', extra: ['coverer', 'rain'], tree: 'bareLeaves' },
    { m: 'Ноябрь', st: 'Вода на полу', ph: 'care', season: 'late', pool: 'cover', shed: 'flood', extra: ['bubbleFlood'], tree: 'bare' },
    { m: 'Декабрь', st: 'Зимовка', ph: 'care', season: 'snow', pool: 'coverSnow', shed: 'closedSnow', extra: ['snowman', 'garland', 'snowfall'], tree: 'bare' },
  ];

  function defs() {
    return `<defs>
      <linearGradient id="b3bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E9F0FA"/></linearGradient>
      <linearGradient id="b3water" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ACBFF"/><stop offset="1" stop-color="#3B82EE"/></linearGradient>
      <linearGradient id="b3cover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3D74E6"/><stop offset="1" stop-color="#2450B8"/></linearGradient>
      <radialGradient id="b3glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE7A0" stop-opacity=".9"/><stop offset="1" stop-color="#FFE7A0" stop-opacity="0"/></radialGradient>
      <filter id="b3sh" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy=".4" stdDeviation=".5" flood-color="#0B1D5E" flood-opacity=".22"/></filter>
    </defs>`;
  }

  // ---------- фигурки (единица ≈ клетка участка, начало — у ног) ----------
  function person(body = C.blue, o = {}) {
    const legs = o.legs || '#1E3F9A', hat = o.hat;
    return `<g>
      <rect x="-.95" y="-2.8" width=".85" height="2.8" rx=".3" fill="${legs}"/><rect x=".1" y="-2.8" width=".85" height="2.8" rx=".3" fill="${legs}"/>
      <rect x="-1.25" y="-5.6" width="2.5" height="3.2" rx=".8" fill="${body}"/>
      ${o.armUp ? `<path d="M.9 -5 l1.3 -1.9" stroke="${body}" stroke-width=".7" stroke-linecap="round"/>` : ''}
      ${o.armFwd ? `<path d="M.9 -4.9 l1.7 .5" stroke="${body}" stroke-width=".7" stroke-linecap="round"/>` : ''}
      <circle cx="0" cy="-6.6" r="1.05" fill="${SKIN}"/>
      ${hat === 'helmet' ? `<path d="M-1.15 -6.75 a1.15 1.1 0 0 1 2.3 0z" fill="#FFC53D"/><rect x="-1.3" y="-6.85" width="2.6" height=".3" rx=".15" fill="#F2A81D"/>` :
        hat === 'cap' ? `<path d="M-1.05 -6.8 a1.05 1 0 0 1 2.1 0z" fill="${C.navy}"/><rect x="0" y="-6.95" width="1.6" height=".35" rx=".15" fill="${C.navy}"/>` :
        hat === 'winter' ? `<path d="M-1.1 -6.7 a1.1 1.1 0 0 1 2.2 0z" fill="#E5484D"/><circle cx="0" cy="-7.9" r=".35" fill="#fff"/>` :
        `<path d="M-1.05 -6.6 q0 -1.2 1.05 -1.15 q1.1 .05 1.05 1.15 q-.5 -.4 -1.05 -.3 q-.6 .1 -1.05 .3z" fill="${o.hair || HAIR}"/>`}
    </g>`;
  }
  function kidJump() {
    return `<g><path d="M-.4 -1.6 l-.7 1.6 M.4 -1.6 l.9 1.3" stroke="${SKIN}" stroke-width=".55" stroke-linecap="round"/>
      <rect x="-.9" y="-2" width="1.8" height=".9" rx=".2" fill="${C.signal}"/>
      <rect x="-.85" y="-4.1" width="1.7" height="2.3" rx=".6" fill="${SKIN}"/>
      <path d="M-.6 -3.8 l-1 -1.6 M.6 -3.8 l1 -1.6" stroke="${SKIN}" stroke-width=".5" stroke-linecap="round"/>
      <circle cx="0" cy="-4.9" r=".8" fill="${SKIN}"/><path d="M-.8 -5 q0 -.9 .8 -.9 q.8 0 .8 .9z" fill="#D9A64E"/></g>`;
  }
  function deciduous(kind) {
    const trunk = `<path d="M0 0 V-5.4" stroke="#7A6250" stroke-width=".7" stroke-linecap="round"/>`;
    if (kind === 'bare' || kind === 'bareLeaves') {
      return `<g>${trunk}<path d="M0 -3.2 l-1.8 -2.2 M0 -4 l1.9 -2.4 M0 -5.4 l-.9 -1.8 M0 -5.4 l1 -1.6 M-1.8 -5.4 l-.6 -1 M1.9 -6.4 l.8 -.6" stroke="#7A6250" stroke-width=".35" stroke-linecap="round" fill="none"/>
        ${kind === 'bareLeaves' ? `<circle cx="-1.6" cy="-5.6" r=".35" fill="#E58A2E"/><circle cx="1.4" cy="-6.6" r=".3" fill="#E5A23A"/>` : ''}</g>`;
    }
    const col = { young: ['#C9E39E', '#B1D484'], green: ['#79B387', '#65A174'], orange: ['#F0A24A', '#E0832F'] }[kind];
    const r = kind === 'young' ? 2.6 : 3.2;
    return `<g>${trunk}<ellipse cx="0" cy="-6.6" rx="${r}" ry="${r * 1.12}" fill="${col[0]}"/><path d="M0 ${-6.6 - r * 1.12} a${r} ${r * 1.12} 0 0 1 0 ${r * 2.24}z" fill="${col[1]}"/></g>`;
  }
  function fir(snow, garland) {
    let g = `<g><rect x="-.3" y="-1.2" width=".6" height="1.2" fill="#7A6250"/>
      <path d="M0 -9.4 L2.6 -1.2 H-2.6z" fill="#3E8A62"/><path d="M0 -9.4 L2.6 -1.2 H0z" fill="#347653"/>`;
    if (snow) g += `<path d="M0 -9.4 l1 3 q-1 .5 -2 0z M-1.8 -3.8 q1.8 .7 3.6 0 l.3 1 q-2.1 .8 -4.2 0z" fill="#fff"/>`;
    if (garland) {
      const L = [[-1.2, -4.6, '#FFD447'], [.6, -5.4, '#E5484D'], [1.4, -3.4, '#6FB2FF'], [-.4, -2.6, '#FFD447'], [-1.8, -1.8, '#E5484D'], [.3, -7.2, '#6FB2FF'], [1.9, -1.9, '#FFD447']];
      g += `<path d="M-1.6 -4.4 q1.6 .9 3 -1.3 M-2.2 -2 q2.2 1.2 4.3 -.6" stroke="#FFD447" stroke-width=".18" fill="none"/>`;
      L.forEach(([x, y, c]) => { g += `<circle cx="${x}" cy="${y}" r=".3" fill="${c}"/>`; });
      g += `<path d="M0 -10.2 l.3 .6 l.65 .05 l-.5 .4 l.15 .65 l-.6 -.35 l-.6 .35 l.15 -.65 l-.5 -.4 l.65 -.05z" fill="#FFC53D"/>`;
    }
    return g + '</g>';
  }
  function snowman() {
    return `<g><circle cx="0" cy="-1.3" r="1.35" fill="#fff" stroke="#D5DFEC" stroke-width=".12"/><circle cx="0" cy="-3.3" r=".95" fill="#fff" stroke="#D5DFEC" stroke-width=".12"/>
      <circle cx="0" cy="-4.75" r=".7" fill="#fff" stroke="#D5DFEC" stroke-width=".12"/><path d="M.15 -4.75 l.9 .15 l-.9 .15z" fill="#FF8A2A"/>
      <rect x="-.6" y="-5.9" width="1.2" height=".7" fill="${C.navy}"/><rect x="-.85" y="-5.3" width="1.7" height=".18" fill="${C.navy}"/>
      <path d="M-.7 -4.1 q.7 .5 1.4 0" stroke="#E5484D" stroke-width=".35" fill="none"/></g>`;
  }

  // ---------- участок ----------
  function slab(I, season) {
    const S = SEASON[season];
    let o = I.box(0, 0, -TH, PL, PD, TH, { left: SOILL, right: SOILR });
    o += I.poly([[0, PD, 0], [PL, PD, 0], [PL, PD, -.7], [0, PD, -.7]], S.band);
    o += I.poly([[PL, 0, 0], [PL, PD, 0], [PL, PD, -.7], [PL, 0, -.7]], S.band, ' opacity=".85"');
    o += I.poly([[0, 0, 0], [PL, 0, 0], [PL, PD, 0], [0, PD, 0]], S.top);
    // слои грунта на срезе
    o += I.line([[0, PD, -1.9], [PL, PD, -1.9]], '#fff', .25, ' opacity=".35"');
    o += I.line([[PL, PD, -1.9], [PL, 0, -1.9]], '#fff', .25, ' opacity=".25"');
    return o;
  }
  function poolOpening(I) {
    const { a, b, c, d } = PO;
    return [[a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]];
  }
  let CLIP = 0;
  function pool(I, state, season) {
    const { a, b, c, d, D } = PO;
    if (state === 'pegs') {
      let o = I.line([[a, c, .05], [b, c, .05], [b, d, .05], [a, d, .05], [a, c, .05]], C.signal, .3, ' stroke-dasharray=".9 .6"');
      [[a, c], [b, c], [b, d], [a, d]].forEach(([x, y]) => { o += I.line([[x, y, 0], [x, y, 1.6]], '#8A6A4A', .35); o += I.poly([[x - .15, y, 1.6], [x + .9, y, 1.3], [x - .15, y, 1]], C.signal); });
      return o;
    }
    const id = 'b3cl' + (++CLIP);
    let o = `<clipPath id="${id}"><polygon points="${I.pts(poolOpening(I))}"/></clipPath><g clip-path="url(#${id})">`;
    const W1 = [[a, c, 0], [b, c, 0], [b, c, -D], [a, c, -D]]; // дальняя стенка вдоль X
    const W2 = [[a, c, 0], [a, d, 0], [a, d, -D], [a, c, -D]]; // дальняя стенка вдоль Y
    const F = [[a, c, -D], [b, c, -D], [b, d, -D], [a, d, -D]];
    if (state === 'pit') {
      o += I.poly(F, '#9C8A74') + I.poly(W1, '#B3A089') + I.poly(W2, '#A38F77');
      o += I.line([[a, c, -1.6], [b, c, -1.6]], '#C9B89F', .25) + I.line([[a, c, -3.4], [b, c, -3.4]], '#C9B89F', .25);
    } else if (state === 'shell') {
      o += I.poly(F, '#BFC7D3') + I.poly(W1, '#D3D9E3') + I.poly(W2, '#C4CCD8');
      for (let x = a + 1.5; x < b; x += 1.5) o += I.line([[x, c, -D], [x, c, 0]], '#97A3B6', .12, ' opacity=".6"');
      o += I.poly([[a + 3, c + 2, -D + .02], [a + 8, c + 2, -D + .02], [a + 8, c + 5, -D + .02], [a + 3, c + 5, -D + .02]], '#AAB8CC', ' opacity=".5"');
    } else {
      // плитка
      o += I.poly(F, '#E9F3FF') + I.poly(W1, '#FFFFFF') + I.poly(W2, '#EEF5FF');
      let g = '';
      for (let x = a + 1; x < b; x += 1) g += I.line([[x, c, -D], [x, c, 0]], '#B9D3F2', .08);
      for (let z = -1; z > -D; z -= 1) g += I.line([[a, c, z], [b, c, z]], '#B9D3F2', .08) + I.line([[a, c, z], [a, d, z]], '#B9D3F2', .08);
      for (let y = c + 1; y < d; y += 1) g += I.line([[a, y, -D], [a, y, 0]], '#B9D3F2', .08) + I.line([[a, y, -D], [b, y, -D]], '#B9D3F2', .08);
      for (let x = a + 1; x < b; x += 1) g += I.line([[x, c, -D], [x, d, -D]], '#B9D3F2', .08);
      o += g;
      // дорожка на дне
      o += I.poly([[a + 1, (c + d) / 2 - .35, -D + .01], [b - 1, (c + d) / 2 - .35, -D + .01], [b - 1, (c + d) / 2 + .35, -D + .01], [a + 1, (c + d) / 2 + .35, -D + .01]], '#2F64E0', ' opacity=".7"');
      if (['filling', 'full', 'leaves'].includes(state)) {
        const wz = state === 'filling' ? -2.8 : -.7;
        o += I.poly([[a, c, wz], [b, c, wz], [b, d, wz], [a, d, wz]], 'url(#b3water)', ' opacity=".93"');
        // блики
        o += I.line([[a + 2, c + 2.5, wz], [a + 4, c + 2.5, wz]], '#fff', .25, ' opacity=".8"') + I.line([[a + 7, c + 6.5, wz], [a + 10, c + 6.5, wz]], '#fff', .25, ' opacity=".7"') + I.line([[a + 12, c + 3.5, wz], [a + 14, c + 3.5, wz]], '#fff', .25, ' opacity=".7"');
        if (state === 'leaves') {
          [[a + 3, c + 4], [a + 6, c + 8], [a + 9, c + 3], [a + 12, c + 7], [a + 14, c + 9], [a + 5, c + 2]].forEach(([x, y], i) => {
            const [px, py] = I.p(x, y, wz);
            o += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx=".55" ry=".3" fill="${i % 2 ? '#E0832F' : '#F0B43A'}" transform="rotate(${i * 37} ${f2(px)} ${f2(py)})"/>`;
          });
        }
      }
      if (state === 'cover' || state === 'coverSnow') {
        const z = -.35;
        o += I.poly([[a, c, z], [b, c, z], [b, d, z], [a, d, z]], 'url(#b3cover)');
        for (let x = a + 2; x < b; x += 2.6) o += I.line([[x, c, z], [x, d, z]], '#7EA6F5', .22);
        if (state === 'coverSnow') o += I.poly([[a + .9, c + .9, z], [b - .9, c + .9, z], [b - .9, d - .9, z], [a + .9, d - .9, z]], '#F6F9FD') + I.line([[a + 3, c + 4, z], [a + 7, c + 4, z]], '#DCE6F3', .3) + I.line([[a + 9, c + 7, z], [a + 13, c + 7, z]], '#DCE6F3', .3);
      }
    }
    o += '</g>';
    // бортик
    const cp = '#F2EADB';
    o += I.box(a - .7, c - .7, 0, b - a + 1.4, .7, .35, { top: cp, left: '#E3D6BE', right: '#D9CAAE' });
    o += I.box(a - .7, c, 0, .7, d - c + .7, .35, { top: cp, left: '#E3D6BE', right: '#D9CAAE' });
    o += I.box(b, c, 0, .7, d - c + .7, .35, { top: cp, left: '#E3D6BE', right: '#D9CAAE' });
    o += I.box(a, d, 0, b - a, .7, .35, { top: cp, left: '#E3D6BE', right: '#D9CAAE' });
    if (state === 'pit') {
      // отвал грунта
      o += I.poly([[2, 18, 0], [8, 17, 0], [9, 23, 0], [3, 24, 0]], '#A08B72');
      const [hx, hy] = I.p(5.5, 20.5, 0);
      o += `<ellipse cx="${f2(hx)}" cy="${f2(hy - .9 * I.s)}" rx="${f2(4 * I.s)}" ry="${f2(2.2 * I.s)}" fill="#A38F77"/><ellipse cx="${f2(hx - .8 * I.s)}" cy="${f2(hy - 1.6 * I.s)}" rx="${f2(2.2 * I.s)}" ry="${f2(1.3 * I.s)}" fill="#B6A38B"/>`;
      if (season === 'snow') o += `<ellipse cx="${f2(hx - 1.2 * I.s)}" cy="${f2(hy - 2.3 * I.s)}" rx="${f2(1.2 * I.s)}" ry="${f2(.5 * I.s)}" fill="#F6F9FD"/>`;
    }
    return o;
  }

  // ---------- техпомещение ----------
  function shed(I, state) {
    if (!state) return '';
    const { x, y, w, d, h } = SH;
    const wallL = '#EEF2F8', wallR = '#CDD5E2', roofT = '#3A4766', roofS = '#2A3550';
    let o = '';
    if (state === 'walls') {
      o += I.box(x, y, 0, w, d, 3.2, { top: '#B9C2D0', left: '#D7DDE7', right: '#BCC5D3' });
      o += I.box(x + .5, y + .5, 3.2, w - 1, d - 1, 0.01, { top: '#9AA6B8' });
      return o;
    }
    if (state === 'open' || state === 'flood') {
      // кукольный домик: передние стены срезаны
      o += I.poly([[x, y, 0], [x + w, y, 0], [x + w, y + d, 0], [x, y + d, 0]], '#DCE3ED');
      o += I.poly([[x, y, 0], [x + w, y, 0], [x + w, y, h], [x, y, h]], '#F4F7FB');
      o += I.poly([[x, y, 0], [x, y + d, 0], [x, y + d, h], [x, y, h]], '#E1E7F0');
      // синяя панель на дальней стене и контроллер
      o += I.poly([[x + .8, y + .02, 1.4], [x + 5.2, y + .02, 1.4], [x + 5.2, y + .02, 6.4], [x + .8, y + .02, 6.4]], '#2D5FD6');
      o += `<g transform="${I.wallY(x + 1.5, y + .03, 5.9, 3 / 20)}">${controller(0, 0, 20, { antenna: false })}</g>`;
      if (state === 'flood') {
        o += I.poly([[x + .5, y + 2, .02], [x + w - .6, y + 1.5, .02], [x + w - .4, y + d - 1, .02], [x + 1, y + d - .6, .02]], '#7DB8FF', ' opacity=".75"');
        o += I.line([[x + 1.5, y + 4, .03], [x + 3.5, y + 4, .03]], '#fff', .2, ' opacity=".8"');
      }
      // фильтр и насос
      o += I.cyl(x + 6.1, y + 2.4, 0, 1.2, 4.4, { side: '#3E7BEA', top: '#6F9DF2', hi: '#fff' });
      o += I.box(x + 1.4, y + 4.6, 0, 2.6, 1.6, 1.4, { top: '#7C8698', left: '#5B6B86', right: '#4F5D78' });
      o += I.cyl(x + 4.6, y + 5.4, 0, .6, 1.6, { side: '#9CA7BA', top: '#C1C9D6' });
      o += I.line([[x + 6.1, y + 2.4, 4.4], [x + 6.1, y + 2.4, 5.6], [x + w - .2, y + 2.4, 5.6]], '#8792A6', .45);
      o += I.line([[x + 4.6, y + 5.4, 1.6], [x + 6.1, y + 3.6, 1.6]], '#8792A6', .45);
      // низкие обрезанные передние стены
      o += I.box(x, y + d - .4, 0, w, .4, 1.1, { top: '#B9C2D0', left: wallL, right: wallR });
      o += I.box(x + w - .4, y, 0, .4, d, 1.1, { top: '#B9C2D0', left: wallL, right: wallR });
      // антенна
      o += I.line([[x + 4.4, y, h], [x + 4.4, y, h + 2.6]], '#1B1F27', .3);
      return o;
    }
    o += I.box(x, y, 0, w, d, h, { left: wallL, right: wallR });
    // дверь (левая грань Y = y + d) и окно (правая грань X = x + w) с тёплым светом
    o += I.poly([[x + 1.2, y + d, 0], [x + 3.6, y + d, 0], [x + 3.6, y + d, 4.6], [x + 1.2, y + d, 4.6]], '#2A3550');
    o += I.poly([[x + 1.6, y + d, 3.4], [x + 2.4, y + d, 3.4], [x + 2.4, y + d, 4.2], [x + 1.6, y + d, 4.2]], C.navy);
    o += I.poly([[x + w, y + 2, 3.4], [x + w, y + 5.4, 3.4], [x + w, y + 5.4, 5.6], [x + w, y + 2, 5.6]], '#FFE7A8');
    o += I.line([[x + w, y + 3.7, 3.4], [x + w, y + 3.7, 5.6]], '#C9A35C', .15);
    o += I.box(x - .4, y - .4, h, w + .8, d + .8, .7, { top: roofT, left: roofS, right: '#222B42' });
    if (state === 'closedSnow') o += I.poly([[x - .2, y - .2, h + .71], [x + w + .2, y - .2, h + .71], [x + w + .2, y + d + .2, h + .71], [x - .2, y + d + .2, h + .71]], '#F6F9FD');
    // антенна
    o += I.line([[x + 1, y + 1, h + .7], [x + 1, y + 1, h + 3.4]], '#1B1F27', .3);
    o += I.line([[PO.a - .7, 8, .02], [x + w, 8, .02]], '#8792A6', .0);
    return o;
  }

  // ---------- сцена месяца ----------
  function scene(i, ox, oy, s) {
    const M = MONTHS[i], I = new Iso(ox, oy, s);
    let o = '';
    // тень под «островом»
    const [cx, cy] = I.p(PL / 2, PD / 2, -TH);
    o += `<ellipse cx="${f2(cx)}" cy="${f2(cy + 12 * s)}" rx="${f2(21 * s)}" ry="${f2(2.2 * s)}" fill="${C.navy}" opacity=".08"/>`;
    o += slab(I, M.season);
    // деревья сзади
    o += I.at(3, 19, 0, fir(M.season === 'snow', M.extra.includes('garland')), 1);
    o += I.at(27, 2.5, 0, deciduous(M.tree), 1);
    if (M.extra.includes('trench')) o += I.line([[PO.a - .7, 8.5, .03], [SH.x + SH.w, 8.5, .03]], '#8A7A62', .7) + I.line([[PO.a - .7, 8.5, .05], [SH.x + SH.w, 8.5, .05]], '#8792A6', .3);
    o += shed(I, M.shed);
    o += pool(I, M.pool, M.season);
    // люди и предметы
    const ex = M.extra;
    if (ex.includes('engineer')) o += I.at(16, 20, 0, person(C.navy, { hat: 'winter', armFwd: true }) + `<rect x="1.5" y="-5.6" width="1.4" height="1.9" rx=".2" fill="${C.ink}" transform="rotate(10 2.2 -4.6)"/><rect x="1.7" y="-5.4" width="1" height="1.4" fill="#8FE0B0" transform="rotate(10 2.2 -4.6)"/>`, 1);
    if (ex.includes('excavator')) {
      o += I.box(16, 17.5, 0, 6, 3.2, 1.2, { top: '#3A4766', left: '#2A3550', right: '#222B42' });
      o += I.box(16.6, 17.8, 1.2, 4.2, 2.6, 2, { top: '#FFD35A', left: '#FFC53D', right: '#E8A92A' });
      o += I.box(17, 18.2, 3.2, 2.2, 2.2, 1.9, { top: '#FFD35A', left: '#FFC53D', right: '#E8A92A' });
      o += I.poly([[17.2, 20.4, 3.5], [19, 20.4, 3.5], [19, 20.4, 4.8], [17.2, 20.4, 4.8]], '#BFD8F6');
      o += I.line([[18, 18.4, 3.6], [15.5, 14.5, 7], [13.8, 11.5, 3.4]], '#F2A81D', .55);
      o += I.box(13, 10.6, 1.8, 1.6, 1.6, 1.4, { top: '#3A4766', left: '#2A3550', right: '#222B42' });
    }
    if (ex.includes('worker')) o += I.at(20, 19.5, 0, person('#F28C28', { hat: 'helmet', armFwd: true }), 1);
    if (ex.includes('tiler')) o += I.at(13.5, 9, -PO.D, person('#F28C28', { hat: 'helmet', armUp: true }), 1) ;
    if (ex.includes('tech')) o += I.at(5.6, 9.6, 0, person(C.blue, { hat: 'cap', armUp: true }), 1);
    if (ex.includes('hose')) {
      const [h1x, h1y] = I.p(SH.x + 2.2, SH.y + SH.d, 0), [h2x, h2y] = I.p(PO.a + 2, PO.d, .4);
      o += `<path d="M${f2(h1x)} ${f2(h1y)} q${f2((h2x - h1x) * .3)} ${f2(4 * s)} ${f2(h2x - h1x)} ${f2(h2y - h1y)}" stroke="#2BA36A" stroke-width="${f2(.45 * s)}" fill="none"/>`;
      o += `<path d="M${f2(h2x)} ${f2(h2y)} q${f2(1 * s)} ${f2(.4 * s)} ${f2(1.4 * s)} ${f2(2.4 * s)}" stroke="#9CD0FF" stroke-width="${f2(.5 * s)}" fill="none"/>`;
    }
    if (ex.includes('family')) {
      o += I.at(19, 20.5, 0, person('#E5484D', { hair: '#D9A64E' }), 1);
      o += I.at(21.4, 19.6, 0, person(C.navy, { armUp: true }), 1);
      o += I.at(23.3, 20.4, 0, `<g transform="scale(.72)">${person('#FFC53D', { armUp: true })}</g>`, 1);
    }
    if (ex.includes('kids')) {
      const wz = -.7;
      // мальчик в прыжке и девочка на круге
      o += I.at(19, 9, 2.6, kidJump(), 1.25);
      const [rx, ry] = I.p(14.5, 9.5, wz);
      o += `<ellipse cx="${f2(rx)}" cy="${f2(ry)}" rx="${f2(1.8 * s)}" ry="${f2(.95 * s)}" fill="#FF7A59"/><ellipse cx="${f2(rx)}" cy="${f2(ry)}" rx="${f2(1 * s)}" ry="${f2(.5 * s)}" fill="#3B82EE"/>`;
      o += I.at(14.5, 9.5, wz, `<rect x="-.7" y="-2" width="1.4" height="1.8" rx=".5" fill="#FFC53D"/><circle cx="0" cy="-2.6" r=".7" fill="${SKIN}"/><path d="M-.7 -2.7 q0 -.8 .7 -.8 q.7 0 .7 .8z" fill="${HAIR}"/>`, 1.1);
      const [sx, sy] = I.p(19.2, 9.2, wz);
      o += `<path d="M${f2(sx - 1.6 * s)} ${f2(sy)} l${f2(.5 * s)} ${f2(-1.4 * s)} l${f2(.5 * s)} ${f2(.9 * s)} l${f2(.6 * s)} ${f2(-1.6 * s)} l${f2(.6 * s)} ${f2(1.5 * s)} l${f2(.5 * s)} ${f2(-.9 * s)} l${f2(.4 * s)} ${f2(1.5 * s)}z" fill="#fff"/>`;
    }
    if (ex.includes('lounger') || ex.includes('emptylounger')) {
      o += I.box(17, 19.5, .6, 6, 2.2, .35, { top: '#FFFFFF', left: '#D9DFE8', right: '#C6CEDA' });
      o += I.poly([[17, 19.5, .95], [17, 21.7, .95], [15.6, 21.7, 2.6], [15.6, 19.5, 2.6]], '#F2F5F9');
      o += I.line([[18, 19.5, 0], [18, 19.5, .6]], '#9AA3B2', .2) + I.line([[22.5, 21.7, 0], [22.5, 21.7, .6]], '#9AA3B2', .2);
      if (ex.includes('lounger')) {
        o += I.at(19, 20.5, .95, `<path d="M-2.2 -.3 h3.4" stroke="${SKIN}" stroke-width=".8" stroke-linecap="round"/><rect x="-.8" y="-1" width="2.2" height="1" rx=".4" fill="#1F6FEB"/><circle cx="2" cy="-1.3" r=".7" fill="${SKIN}"/>`, 1);
      } else {
        // пустой шезлонг, на нём шляпа: хозяева уехали
        o += I.at(18.6, 20.4, .95, `<ellipse cx="0" cy="-.2" rx="1.5" ry=".45" fill="#F3D9A4"/><path d="M-.8 -.3 q0 -1 .8 -1 q.8 0 .8 1z" fill="#F3D9A4"/><rect x="-.8" y="-.55" width="1.6" height=".25" fill="${C.navy}"/>`, 1);
      }
    }
    if (ex.includes('netter')) {
      o += I.at(21, 17.6, 0, person(C.blue, { hat: 'cap', armUp: true }), 1);
      o += I.line([[21.6, 17.6, 6.2], [17, 11, -.6]], '#9AA3B2', .25);
      const [nx, ny] = I.p(17, 11, -.6);
      o += `<ellipse cx="${f2(nx)}" cy="${f2(ny)}" rx="${f2(1.2 * s)}" ry="${f2(.6 * s)}" fill="none" stroke="#9AA3B2" stroke-width="${f2(.18 * s)}"/>`;
      [[5, 18], [8, 20.5], [24, 20.5], [14, 19.6], [27, 17.5]].forEach(([x, y], k) => { const [px, py] = I.p(x, y, 0); o += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(.5 * s)}" ry="${f2(.28 * s)}" fill="${k % 2 ? '#E0832F' : '#F0B43A'}"/>`; });
    }
    if (ex.includes('coverer')) o += I.at(22, 18, 0, person(C.blue, { hat: 'cap', armFwd: true }), 1);
    if (ex.includes('snowman')) o += I.at(20, 19.4, 0, snowman(), 1);
    if (ex.includes('rain')) {
      let r = '';
      for (let k = 0; k < 16; k++) { const x = (k * 37) % 28 + 1, y = (k * 53) % 20 + 1; const [px, py] = I.p(x, y, 9 + (k % 4)); r += `M${f2(px)} ${f2(py)} l${f2(-.5 * s)} ${f2(1.6 * s)}`; }
      o += `<path d="${r}" stroke="#7FA9E8" stroke-width="${f2(.16 * s)}" stroke-linecap="round" opacity=".8"/>`;
    }
    if (ex.includes('snowfall')) {
      let r = '';
      for (let k = 0; k < 14; k++) { const x = (k * 41) % 30, y = (k * 23) % 22; const [px, py] = I.p(x, y, 8 + (k * 7) % 8); r += `<circle cx="${f2(px)}" cy="${f2(py)}" r="${f2(.3 * s)}" fill="#fff" stroke="#C9D6EA" stroke-width="${f2(.05 * s)}"/>`; }
      o += r;
    }
    return o;
  }

  // Пузырь-уведомление от контроллера
  function bubble(x, y, lines, tipX, tipY, color) {
    const s = 2.9, w = Math.max(...lines.map((l) => tw(l, s, 650, -0.01))) + 5.2, h = 3.4 + lines.length * 3.6;
    const bx = x - w / 2;
    let o = `<g filter="url(#b3sh)"><path d="M${f2(bx + 2)} ${y} h${f2(w - 4)} a2 2 0 0 1 2 2 v${f2(h - 4)} a2 2 0 0 1 -2 2 H${f2(tipX + 2)} L${f2(tipX)} ${f2(tipY)} L${f2(tipX - 1.6)} ${f2(y + h)} H${f2(bx + 2)} a2 2 0 0 1 -2 -2 v-${f2(h - 4)} a2 2 0 0 1 2 -2z" fill="#fff"/></g>`;
    o += `<rect x="${f2(bx)}" y="${y}" width="1.2" height="${f2(h)}" rx=".6" fill="${color}"/>`;
    lines.forEach((l, k) => { o += tx(l, { x: bx + 2.8, y: y + 4.6 + k * 3.6, s, w: k === 0 ? 700 : 600, c: k === 0 ? color : C.ink, ls: -0.01 }); });
    return o;
  }

  // Геометрия сетки 6×2
  const GRID = { s: 1.08, x0: 27.25, dx: 49.3, rows: [59.4, 129.2] };
  function tileOrigin(i) {
    const r = Math.floor(i / 6), c = i % 6;
    return [GRID.x0 + c * GRID.dx - (PL - PD) / 2 * ISO_C * GRID.s, GRID.rows[r]];
  }

  function head() {
    const o = [];
    o.push(`<rect width="301" height="214" fill="url(#b3bg)"/>`);
    o.push(logo(12, 10, 27));
    o.push(tx(T.year, { x: 289, y: 37.2, s: 35, w: 650, c: C.navy, a: 'end', ls: -0.045 }));
    const s = GRID.s;
    for (let i = 0; i < 12; i++) {
      const [ox, oy] = tileOrigin(i);
      o.push(scene(i, ox, oy, s));
      const M = MONTHS[i];
      const cxm = GRID.x0 + (i % 6) * GRID.dx;
      const ty = oy + (PL + PD) / 2 * s + TH * s + 4.2;
      o.push(tx(M.m, { x: cxm, y: ty, s: 3.9, w: 700, c: C.navy, a: 'middle', ls: -0.015 }));
      o.push(tx(M.st, { x: cxm, y: ty + 4.2, s: 3.3, w: 500, c: '#4A5568', a: 'middle', ls: 0 }));
    }
    // уведомления от контроллера: август и ноябрь
    {
      const I = new Iso(...tileOrigin(7), s);
      const [ax, ay] = I.p(SH.x + 1, SH.y + 1, SH.h + 3.6);
      o.push(bubble(ax + 8, ay - 11, ['Бассейн', 'всё в норме'], ax + .6, ay - .6, C.ok));
    }
    {
      const I = new Iso(...tileOrigin(10), s);
      const [ax, ay] = I.p(SH.x + 4.4, SH.y, SH.h + 2.8);
      o.push(bubble(ax + 9, ay - 11, ['Вода на полу', 'дренаж включён'], ax + .6, ay - .6, C.signal));
    }
    // фазы года
    const bar = (i0, i1, label, color, y) => {
      const x0 = GRID.x0 + (i0 % 6) * GRID.dx - 22.5, x1 = GRID.x0 + (i1 % 6) * GRID.dx + 22.5;
      return `<rect x="${f2(x0)}" y="${y}" width="${f2(x1 - x0)}" height="1.3" rx=".65" fill="${color}"/>` +
        `<rect x="${f2(x0)}" y="${y - 4.6}" width="${f2(tw(label, 3.2, 700, 0.02) + 4)}" height="4.2" rx="2.1" fill="${color}"/>` +
        tx(label, { x: x0 + 2, y: y - 1.45, s: 3.2, w: 700, c: '#fff', ls: 0.02 });
    };
    o.push(bar(0, 4, 'СТРОИМ', PHASE.build, 46.4));
    o.push(bar(5, 5, 'ЗАПУСКАЕМ', PHASE.launch, 46.4));
    o.push(bar(6, 11, 'ОБСЛУЖИВАЕМ, КОНТРОЛЛЕР СЛЕДИТ', PHASE.care, 107.6));
    // нижняя плашка
    o.push(`<rect x="0" y="173.4" width="301" height="41" fill="${C.navy}"/>`);
    o.push(tx(T.line, { x: 14, y: 188.8, s: 10.4, w: 650, c: '#fff', ls: -0.025 }));
    o.push(tx(T.contacts, { x: 14, y: 199.5, s: 5.8, w: 500, c: C.onDeep, ls: 0 }));
    return o.join('\n');
  }

  // Плоский телефон с экраном приложения
  function phone(x, y, w, h) {
    const sx = x + 1.2, sy = y + 1.8, sw = w - 2.4, sh = h - 3.6;
    let o = `<g filter="url(#b3sh)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${C.ink}"/></g>`;
    o += `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="1.8" fill="#fff"/>`;
    o += `<path d="M${sx} ${sy + 1.8} a1.8 1.8 0 0 1 1.8 -1.8 h${f2(sw - 3.6)} a1.8 1.8 0 0 1 1.8 1.8 v4.6 h-${sw}z" fill="${C.navy}"/>`;
    o += tx('Бассейн', { x: sx + 1.4, y: sy + 4.6, s: 2.6, w: 700, c: '#fff', ls: 0 });
    o += `<rect x="${sx + 1}" y="${sy + 8}" width="${f2(sw - 2)}" height="6.6" rx="1.2" fill="#E6F7EE"/>`;
    o += `<circle cx="${sx + 3.6}" cy="${sy + 11.3}" r="1.6" fill="${C.ok}"/><path d="M${sx + 2.8} ${sy + 11.3} l.6 .6 l1.1 -1.2" stroke="#fff" stroke-width=".4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    o += tx('Всё', { x: sx + 6, y: sy + 10.6, s: 2.2, w: 700, c: C.ink, ls: 0 });
    o += tx('в норме', { x: sx + 6, y: sy + 13.1, s: 2.2, w: 700, c: C.ink, ls: 0 });
    ['Фильтрация', 'Нагрев', 'Долив', 'Химия'].forEach((t, k) => {
      const yy = sy + 18.6 + k * 3.4;
      o += tx(t, { x: sx + 1.2, y: yy, s: 2.05, w: 500, c: '#4A5568', ls: 0 });
      o += `<circle cx="${f2(sx + sw - 1.6)}" cy="${f2(yy - .7)}" r=".6" fill="${C.ok}"/>`;
      if (k < 3) o += `<rect x="${sx + 1.2}" y="${f2(yy + 1.1)}" width="${f2(sw - 2.4)}" height=".12" fill="#E3E8F0"/>`;
    });
    o += `<rect x="${f2(x + w / 2 - 3)}" y="${f2(y + h - 1.1)}" width="6" height=".5" rx=".25" fill="#55607A"/>`;
    return o;
  }

  // ---------- полосы: один участок крупно + текст ----------
  function strip(n) {
    const S = T.strips[n];
    const o = [`<rect width="301" height="62" fill="url(#b3bg)"/>`];
    const pick = { 1: [1, 3], 2: [8, 9], 3: [4] }[n];
    const s = 0.95;
    pick.forEach((i, k) => {
      const cx = 31 + k * 46, oy = 17.6;
      o.push(scene(i, cx - (PL - PD) / 2 * ISO_C * s, oy, s));
    });
    if (n === 3) {
      // от антенны техпомещения — сигнал на телефон владельца
      const I = new Iso(31 - (PL - PD) / 2 * ISO_C * s, 17.6, s);
      const [ax, ay] = I.p(SH.x + 4.4, SH.y, SH.h + 2.6);
      o.push(`<path d="M${f2(ax + 1)} ${f2(ay)} Q ${f2((ax + 75) / 2)} ${f2(ay - 6)} 73.6 18.5" fill="none" stroke="${C.signal}" stroke-width=".5" stroke-dasharray="1 1.1" stroke-linecap="round"/>`);
      o.push(phone(74, 13, 19, 35));
    }
    o.push(tx(S.h, { x: 112, y: 25.4, s: 7.4, w: 650, c: C.ink, ls: -0.025 }));
    o.push(tx(S.h2, { x: 112, y: 34.2, s: 7.4, w: 650, c: [null, PHASE.build, PHASE.care, PHASE.launch][n], ls: -0.025 }));
    o.push(tx(T.contacts, { x: 112, y: 43.4, s: 4.3, w: 500, c: '#4A5568', ls: 0 }));
    if (n === 3) o.push(qr(265, 15, 29));
    else o.push(logo(266, 16.5, 26.6));
    return o.join('\n');
  }

  CONCEPTS.b3 = {
    name: 'Год бассейна',
    thought: 'Двенадцать месяцев одного бассейна: весной мы его строим, в июне запускаем, а дальше весь год обслуживаем, и контроллер следит за ним сам.',
    grid: 'sinyaya',
    defs, head, strip,
  };
})();
