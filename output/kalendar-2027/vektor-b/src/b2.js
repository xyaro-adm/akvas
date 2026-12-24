/* B2 «Схема бассейна»: бассейн как схема метро.
   Линии «Стройка» и «Монтаж» сходятся в станции-пересадке «Контроллер Aquaservice», кольцевая — «Обслуживание»
   (круглый год), оранжевая линия «Автоматика» идёт от контроллера до конечной «Ваш телефон». */
(() => {
  const L = {
    build: { c: '#102A83', name: 'Стройка' },
    mount: { c: '#3E7BEA', name: 'Монтаж' },
    ring: { c: '#25B0E6', name: 'Обслуживание' },
    auto: { c: '#FF5A1F', name: 'Автоматика' },
  };
  const LW = 3.7;            // толщина линии
  const FS = 3.75;           // кегль станций
  const HUB = { x: 150.5, y: 105 }, R = 38;

  // Ломаная с закруглёнными углами
  function rpath(pts, r = 6) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
      const k1 = Math.min(r, l1 / 2) / l1, k2 = Math.min(r, l2 / 2) / l2;
      d += ` L${f2(x1 - (x1 - x0) * k1)} ${f2(y1 - (y1 - y0) * k1)} Q${x1} ${y1} ${f2(x1 + (x2 - x1) * k2)} ${f2(y1 + (y2 - y1) * k2)}`;
    }
    const e = pts[pts.length - 1];
    return d + ` L${e[0]} ${e[1]}`;
  }
  const line = (pts, c, w = LW, r = 7) => `<path d="${rpath(pts, r)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="butt" stroke-linejoin="round"/>`;
  // Станция-«штрих» (как на схеме московского метро): короткий отросток в цвет линии по нормали (nx, ny)
  const tick = (x, y, nx, ny, c, len = 2.6) => `<line x1="${x}" y1="${y}" x2="${f2(x + nx * (LW / 2 + len))}" y2="${f2(y + ny * (LW / 2 + len))}" stroke="${c}" stroke-width="1.6"/>`;
  // Пересадка: белый кружок с обводкой
  const xfer = (x, y, c, r = 2.7) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="#fff" stroke="${c}" stroke-width="1.25"/>`;
  const lab = (s, x, y, a = 'start', o = {}) => tx(s, Object.assign({ x, y, s: FS, w: 500, c: C.ink, a, ls: -0.005 }, o));

  // Иконка телефона (конечная)
  function phone(x, y, s = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <rect x="-5" y="-9" width="10" height="18" rx="2" fill="${C.ink}"/>
      <rect x="-4.1" y="-7.4" width="8.2" height="14.2" rx=".9" fill="#fff"/>
      <rect x="-1.4" y="-8.45" width="2.8" height=".55" rx=".27" fill="#fff" opacity=".6"/>
      <rect x="-3.3" y="-6.1" width="6.6" height="3.1" rx=".7" fill="${L.auto.c}"/>
      <path d="M-2.2 -4.55 l.8 .8 l1.6 -1.6" stroke="#fff" stroke-width=".55" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x=".1" y="-4.95" width="2.4" height=".55" rx=".25" fill="#fff"/>
      <rect x="-3.3" y="-2.2" width="6.6" height="1.3" rx=".4" fill="${C.grey3}"/>
      <rect x="-3.3" y="-.3" width="6.6" height="1.3" rx=".4" fill="${C.grey3}"/>
      <rect x="-3.3" y="1.6" width="4.4" height="1.3" rx=".4" fill="${C.grey3}"/>
    </g>`;
  }
  // Хаб: сам контроллер (белый корпус, ЖК-экран, антенна) — станция пересадки всех линий
  function hub(x, y) {
    const w = 21, h = 16;
    return `<g transform="translate(${x} ${y})">
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="2.4" fill="#fff" stroke="${C.navy}" stroke-width="1.6"/>
      <rect x="${-w / 2 + 2.6}" y="${-h / 2 + 3}" width="9.6" height="3.6" rx=".6" fill="${C.lcd}" stroke="#7FA94A" stroke-width=".25"/>
      <rect x="${-w / 2 + 3.3}" y="${-h / 2 + 3.9}" width="6" height=".55" fill="#3D5A1E" opacity=".75"/>
      <rect x="${-w / 2 + 3.3}" y="${-h / 2 + 5.1}" width="4.2" height=".55" fill="#3D5A1E" opacity=".75"/>
      <rect x="${-w / 2 + 13.6}" y="${-h / 2 + 3}" width="2" height="1.6" rx=".3" fill="${C.grey2}"/>
      <rect x="${-w / 2 + 16.2}" y="${-h / 2 + 3}" width="2" height="1.6" rx=".3" fill="${C.grey2}"/>
      <circle cx="${-w / 2 + 14.6}" cy="${-h / 2 + 6}" r=".55" fill="${C.ok}"/>
      <circle cx="${-w / 2 + 16.4}" cy="${-h / 2 + 6}" r=".55" fill="${C.ok}"/>
      <rect x="${-w / 2 + 2.6}" y="${h / 2 - 5.2}" width="${w - 5.2}" height="2.6" rx=".5" fill="${C.tile}" stroke="${C.grey2}" stroke-width=".2"/>
      <rect x="${-w / 2 + 2.6}" y="${-h / 2 + 8.2}" width="3" height="1.2" rx=".3" fill="${C.navy}"/>
    </g>`;
  }

  // Фон «кафель»: тонкая сетка, как плитка в чаше
  function tiles(W, H, step = 6, c = '#E9EEF6') {
    let d = '';
    for (let x = step / 2; x < W; x += step) d += `M${f2(x)} 0V${H}`;
    for (let y = step / 2; y < H; y += step) d += `M0 ${f2(y)}H${W}`;
    return `<path d="${d}" stroke="${c}" stroke-width=".22" fill="none"/>`;
  }

  function head() {
    const out = [];
    out.push(`<rect width="301" height="214" fill="#fff"/>`);
    out.push(tiles(301, 170));
    // --- шапка: логотип и год
    out.push(logo(12, 10, 27));
    out.push(tx(T.year, { x: 289, y: 37.2, s: 35, w: 650, c: C.navy, a: 'end', ls: -0.045 }));

    const { x: hx, y: hy } = HUB;
    // «река» как на схеме метро: вода бассейна, волна из логотипа
    out.push(`<path d="M-2 118 C 30 109, 62 129, 100 125 S 160 143, 205 131 S 262 121, 303 127" fill="none" stroke="#DDEBFF" stroke-width="7" stroke-linecap="butt"/>`);
    const d45 = (dist) => dist / Math.SQRT2;
    // --- кольцевая «Обслуживание»
    out.push(`<circle cx="${hx}" cy="${hy}" r="${R}" fill="none" stroke="${L.ring.c}" stroke-width="${LW}"/>`);
    // --- «Стройка»: снизу слева, горизонталь и 45° в хаб
    const yB = hy + 47, xB = hx - 47;
    const build = [[16, yB], [xB, yB], [hx - 9, hy + 9 - 2]];
    // --- «Монтаж»: сверху слева
    const yM = hy - 47, xM = hx - 47;
    const mount = [[16, yM], [xM, yM], [hx - 9, hy - 9 + 2]];
    // --- «Автоматика»: из хаба вправо до телефона
    const auto = [[hx + 10.5, hy], [275, hy]];
    out.push(line(build, L.build.c));
    out.push(line(mount, L.mount.c));
    out.push(line(auto, L.auto.c));

    // станции «Стройки» (подписи снизу)
    const sb = [['Проект', 16], ['Котлован', 40], ['Чаша', 62], ['Отделка', 84]];
    sb.forEach(([n, x], i) => {
      out.push(i === 0 ? `<line x1="16" y1="${yB - 3.6}" x2="16" y2="${yB + 3.6}" stroke="${L.build.c}" stroke-width="1.8"/>` : tick(x, yB, 0, 1, L.build.c));
      out.push(lab(n, x - (i === 0 ? 0 : 0), yB + 8.6, i === 0 ? 'start' : 'middle'));
    });
    // по диагонали к хабу: «Трубы в земле» и пересадка на кольце
    const pB = [hx - d45(R), hy + d45(R)];
    const sDiag = [hx - 33.5 - 3, hy + 33.5 + 3]; // станция на диагонали «Стройки» снаружи кольца
    out.push(tick(sDiag[0], sDiag[1], -Math.SQRT1_2, -Math.SQRT1_2, L.build.c));
    out.push(lab('Закладные', sDiag[0] - 4.2, sDiag[1] - 2.6, 'end'));

    // станции «Монтажа» (подписи сверху)
    const sm = [['Трубы', 16], ['Фильтры', 40], ['Насосы', 62], ['Подогрев', 84]];
    sm.forEach(([n, x], i) => {
      out.push(i === 0 ? `<line x1="16" y1="${yM - 3.6}" x2="16" y2="${yM + 3.6}" stroke="${L.mount.c}" stroke-width="1.8"/>` : tick(x, yM, 0, -1, L.mount.c));
      out.push(lab(n, x, yM - 6.2, i === 0 ? 'start' : 'middle'));
    });
    const pM = [hx - d45(R), hy - d45(R)];
    const mDiag = [hx - 33.5 - 3, hy - 33.5 - 3];
    out.push(tick(mDiag[0], mDiag[1], -Math.SQRT1_2, Math.SQRT1_2, L.mount.c));
    out.push(lab('Дозация', mDiag[0] - 4.2, mDiag[1] + 5.4, 'end'));

    // станции «Автоматики»: чередуем подписи сверху и снизу
    const sa = [['Фильтрация', 201], ['Нагрев', 215.5], ['Долив', 230], ['Химия', 244.5], ['Аварии', 259]];
    sa.forEach(([n, x], i) => {
      const up = i % 2 === 0;
      out.push(tick(x, hy, 0, up ? -1 : 1, L.auto.c));
      out.push(lab(n, x, up ? hy - 6.6 : hy + 9.6, 'middle'));
    });
    // конечная: телефон
    out.push(phone(281.5, hy, 0.95));
    out.push(lab('Ваш телефон', 293, hy - 12.6, 'end', { w: 700, c: L.auto.c }));

    // станции кольца: «Запуск» сверху, «Чистка» справа сверху, «Ремонт» справа снизу, «Консервация» снизу
    const ringSt = [
      ['Запуск', -90, 'middle', 0, -6.2],
      ['Чистка', -38, 'start', 4.6, -1.4],
      ['Ремонт', 38, 'start', 4.6, 4.4],
      ['Консервация', 90, 'middle', 0, 9.4],
    ];
    ringSt.forEach(([n, ang, a, dx, dy]) => {
      const t = ang * Math.PI / 180, x = hx + R * Math.cos(t), y = hy + R * Math.sin(t);
      out.push(tick(f2(x), f2(y), Math.cos(t), Math.sin(t), L.ring.c));
      out.push(lab(n, x + dx, y + dy, a));
    });
    // пересадки на кольце
    out.push(`<path d="M${f2(pB[0])} ${f2(pB[1])}" />`);
    out.push(xfer(pB[0], pB[1], L.build.c));
    out.push(xfer(pM[0], pM[1], L.mount.c));
    out.push(xfer(hx + R, hy, L.auto.c));
    // хаб
    out.push(hub(hx, hy));
    out.push(tx('Контроллер', { x: hx + 1.5, y: hy - 18.6, s: 4.7, w: 700, c: C.navy, a: 'start', ls: -0.02 }));
    out.push(tx('Aquaservice', { x: hx + 1.5, y: hy - 13.2, s: 4.7, w: 700, c: C.navy, a: 'start', ls: -0.02 }));

    // легенда
    const lx = 200, ly = 144;
    const leg = [[L.build, 'Стройка'], [L.mount, 'Монтаж'], [L.ring, 'Обслуживание'], [L.auto, 'Автоматика']];
    leg.forEach(([l, n], i) => {
      const x = lx + (i % 2) * 48, y = ly + Math.floor(i / 2) * 8.4;
      out.push(i === 2 ? `<circle cx="${x + 4.5}" cy="${y}" r="2.6" fill="none" stroke="${l.c}" stroke-width="1.6"/>` :
        `<rect x="${x}" y="${y - 1.4}" width="9" height="2.8" rx=".4" fill="${l.c}"/>`);
      out.push(tx(n, { x: x + 12, y: y + 1.35, s: 3.7, w: 600, c: C.ink }));
    });

    // --- нижняя плашка: строка и контакты
    out.push(`<rect x="0" y="168" width="301" height="46" fill="${C.navy}"/>`);
    out.push(`<path d="M0 168H301" stroke="${L.ring.c}" stroke-width="0" />`);
    out.push(tx(T.line, { x: 14, y: 184.2, s: 10.4, w: 650, c: '#fff', ls: -0.025 }));
    out.push(tx(T.contacts, { x: 14, y: 196, s: 5.8, w: 500, c: C.onDeep, ls: 0 }));
    return out.join('\n');
  }

  // ---------- Полосы: как схема линии над дверью вагона ----------
  function stripBase(n) {
    const out = [`<rect width="301" height="62" fill="#fff"/>`, tiles(301, 62)];
    const S = T.strips[n];
    out.push(tx(S.h, { x: 14, y: 23.6, s: 7.4, w: 650, c: C.ink, ls: -0.025 }));
    out.push(tx(S.h2, { x: 14, y: 32.4, s: 7.4, w: 650, c: [null, L.build.c, L.ring.c, L.auto.c][n], ls: -0.025 }));
    out.push(tx(T.contacts, { x: 14, y: 42.2, s: 4.3, w: 500, c: '#4A5568', ls: 0 }));
    return out;
  }
  function strip(n) {
    const out = stripBase(n);
    if (n === 1) {
      // две линии идут парой: «Стройка» и «Монтаж», в конце пересадка на щит с контроллером
      const y1 = 27, y2 = 34, x0 = 136, x1 = 238;
      out.push(`<line x1="${x0}" y1="${y1 - 3.4}" x2="${x0}" y2="${y1 + 1.5}" stroke="${L.build.c}" stroke-width="1.6"/>`);
      out.push(`<line x1="${x0}" y1="${y2 - 1.5}" x2="${x0}" y2="${y2 + 3.4}" stroke="${L.mount.c}" stroke-width="1.6"/>`);
      out.push(line([[x0, y1], [x1, y1]], L.build.c, 3));
      out.push(line([[x0, y2], [x1, y2]], L.mount.c, 3));
      const st1 = [['Котлован', 152], ['Чаша', 174], ['Отделка', 196]];
      const st2 = [['Трубы', 152], ['Фильтры', 174], ['Насосы', 196], ['Дозация', 218]];
      st1.forEach(([s, x]) => { out.push(`<line x1="${x}" y1="${y1}" x2="${x}" y2="${y1 - 4}" stroke="${L.build.c}" stroke-width="1.5"/>`); out.push(lab(s, x, y1 - 6.2, 'middle', { s: 3.5 })); });
      st2.forEach(([s, x]) => { out.push(`<line x1="${x}" y1="${y2}" x2="${x}" y2="${y2 + 4}" stroke="${L.mount.c}" stroke-width="1.5"/>`); out.push(lab(s, x, y2 + 9, 'middle', { s: 3.5 })); });
      out.push(`<rect x="${x1 - 3}" y="${y1 - 4.2}" width="6" height="${y2 - y1 + 8.4}" rx="3" fill="#fff" stroke="${C.navy}" stroke-width="1.2"/>`);
      out.push(lab('Щит', x1, y1 - 6.2, 'middle', { s: 3.5, w: 700, c: C.navy }));
      out.push(logo(266, 16.5, 26.6));
    } else if (n === 2) {
      // кольцо: обслуживание круглый год
      const cx = 196, cy = 30, r = 12.5;
      out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${L.ring.c}" stroke-width="3"/>`);
      const st = [['Запуск', -140, 'end'], ['Чистка', -40, 'start'], ['Ремонт', 40, 'start'], ['Консервация', 140, 'end']];
      st.forEach(([s, a, an]) => {
        const t = a * Math.PI / 180, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t);
        const ex = x + Math.cos(t) * 3.8, ey = y + Math.sin(t) * 3.8;
        out.push(`<line x1="${f2(x)}" y1="${f2(y)}" x2="${f2(ex)}" y2="${f2(ey)}" stroke="${L.ring.c}" stroke-width="1.5"/>`);
        out.push(lab(s, ex + (an === 'start' ? 1.6 : -1.6), ey + (Math.sin(t) < 0 ? 0.2 : 2.6), an, { s: 3.5 }));
      });
      out.push(tx('12', { x: cx, y: cy + 1.2, s: 6.4, w: 700, c: C.navy, a: 'middle', ls: -0.03 }));
      out.push(tx('месяцев', { x: cx, y: cy + 5.2, s: 2.8, w: 600, c: C.navy, a: 'middle', ls: 0 }));
      out.push(logo(266, 16.5, 26.6));
    } else {
      // оранжевая линия от контроллера до телефона
      const y = 30.5, x0 = 150, x1 = 233;
      out.push(line([[x0, y], [x1, y]], L.auto.c, 3));
      out.push(hubMini(x0 - 6, y));
      const st = [['Фильтрация', 166], ['Нагрев', 180], ['Долив', 194], ['Химия', 208], ['Аварии', 222]];
      st.forEach(([s, x], i) => {
        const up = i % 2 === 0;
        out.push(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y + (up ? -4 : 4)}" stroke="${L.auto.c}" stroke-width="1.5"/>`);
        out.push(lab(s, x, up ? y - 6.2 : y + 9, 'middle', { s: 3.5 }));
      });
      out.push(phone(241.5, y, 0.78));
      out.push(qr(265, 15, 29));
    }
    return out.join('\n');
  }
  function hubMini(x, y) {
    return `<g transform="translate(${x} ${y}) scale(.62)">${hub(0, 0).replace(/^<g transform="translate\([^)]*\)">/, '<g>')}</g>`;
  }

  CONCEPTS.b2 = {
    name: 'Схема бассейна',
    thought: 'Бассейн как схема метро: линии «Стройка» и «Монтаж» сходятся в нашем контроллере, кольцевая — обслуживание круглый год, конечная — ваш телефон.',
    grid: 'serebro',
    head, strip,
  };
})();
