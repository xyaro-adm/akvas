// Aquaservice v2: шапка, меню, появления, было/стало, схема, форма. Без библиотек.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mob = matchMedia('(max-width: 767px)'); // телефон: ленты вместо столбиков, «что внутри» листается вбок
  const touchMap = matchMedia('(max-width: 1023px)'); // схема: точки и подписи под ней вместо всплывающих карточек
  const goal = (name) => { if (window.ym && window.METRIKA_ID) window.ym(window.METRIKA_ID, 'reachGoal', name); };

  // ---------- шапка: фон после 24px, прячется при прокрутке вниз ----------
  const header = $('.header');
  const burger = $('.burger');
  const nav = $('#nav');
  let lastY = scrollY;
  const onScrollHeader = () => {
    const y = scrollY;
    header.classList.toggle('is-solid', y > 24);
    const open = nav && nav.classList.contains('open');
    if (!open && y > 400 && y > lastY + 4) header.classList.add('is-hidden');
    else if (y < lastY - 4 || y <= 400) header.classList.remove('is-hidden');
    lastY = y;
  };

  // ---------- меню на телефоне ----------
  if (burger && nav) {
    const toggle = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
      document.documentElement.style.overflow = open ? 'hidden' : '';
      document.documentElement.classList.toggle('nav-open', open); // кнопка связи в углу прячется под меню
      if (open) document.dispatchEvent(new Event('fab:close'));
      header.classList.remove('is-hidden');
      // список начинается под шапкой, даже если над ней полоска черновика
      if (open) nav.style.paddingTop = Math.round(header.getBoundingClientRect().bottom + 24) + 'px';
    };
    burger.addEventListener('click', () => toggle(burger.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
    matchMedia('(min-width: 1101px)').addEventListener('change', (m) => { if (m.matches) toggle(false); });
  }

  // ---------- появления ----------
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rv, .rv-ph').forEach((el) => (reduce ? el.classList.add('in') : io.observe(el)));

  // ---------- уведомления «как на телефоне» ----------
  $$('.push[data-anim]').forEach((p) => {
    let timer;
    const cycle = () => {
      p.classList.remove('is-out');
      p.classList.add('is-in');
      timer = setTimeout(() => { p.classList.add('is-out'); p.classList.remove('is-in'); timer = setTimeout(cycle, 900); }, 6500);
    };
    new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting) timer = setTimeout(cycle, reduce ? 0 : 1200);
    }).observe(p);
  });

  // ---------- карточка «Текущие данные» на первом экране: появляется один раз и остаётся ----------
  $$('.now[data-anim]').forEach((c) => {
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      setTimeout(() => c.classList.add('is-in'), reduce ? 0 : 1200);
    }).observe(c);
  });

  // ---------- экраны приложения: линия pH дорисовывается, метка тока встаёт на место, показания досчитываются ----------
  // Срабатывает, когда экран на виду (на телефоне — когда его долистали в ленте). Без анимации всё стоит сразу.
  const fmt = (v, src) => { const d = (src.split(',')[1] || '').length; return v.toFixed(d).replace('.', ','); };
  const counts = $$('[data-count]');
  if (!reduce) counts.forEach((el) => (el.textContent = el.dataset.from));
  const count = (el) => {
    const to = parseFloat(el.dataset.count.replace(',', '.')), from = parseFloat(el.dataset.from.replace(',', '.'));
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? fmt(from + (to - from) * e, el.dataset.count) : el.dataset.count;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const drawIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    drawIO.unobserve(e.target);
    if (e.target.matches('[data-count]')) { if (!reduce) count(e.target); }
    else e.target.classList.add('is-drawn');
  }), { threshold: 0.6 });
  $$('[data-draw]').forEach((el) => (reduce ? el.classList.add('is-drawn') : drawIO.observe(el)));
  if (!reduce) counts.forEach((el) => drawIO.observe(el));

  // ---------- было / стало ----------
  $$('[data-ba]').forEach((ba) => {
    const range = $('input[type=range]', ba);
    const pins = $$('.ba-pin', ba);
    const set = (v) => {
      ba.style.setProperty('--pos', v + '%');
      pins.forEach((p) => { const x = +p.dataset.x; p.style.opacity = (p.hasAttribute('data-after') ? x > v + 3 : x < v - 3) ? 1 : 0; });
    };
    range.addEventListener('input', () => set(+range.value));
    set(+range.value);
    // стартует на «было» (видны все четыре прибора); при первом показе один раз плавно уходит к «стало»,
    // дальше ползунок у пользователя. Без анимации (reduce) остаётся на «было»
    if (!reduce) {
      const to = +(ba.dataset.to || 32);
      const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
      new IntersectionObserver(([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        setTimeout(() => {
          if (range.dataset.touched) return;
          const t0 = performance.now(), v0 = +range.value;
          const step = (t) => {
            if (range.dataset.touched) return;
            const k = Math.min((t - t0) / 1600, 1);
            const v = v0 + (to - v0) * ease(k);
            range.value = v; set(v);
            if (k < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }, 700);
      }, { threshold: 0.6 }).observe(ba);
      ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => range.addEventListener(ev, () => (range.dataset.touched = 1), { passive: true }));
    }
  });

  // ---------- схема с точками ----------
  // data-open — узел, карточка которого открыта сразу (на главной «Фильтрация»)
  $$('[data-map]').forEach((map) => {
    const box = $('.map-img', map);
    const def = +(map.dataset.open || 0);
    let open = null;
    const close = () => {
      if (!open) return;
      open.btn.setAttribute('aria-expanded', 'false');
      open.card.classList.remove('on');
      open = null;
      requestAnimationFrame(() => fabFrame());
    };
    // планшет и телефон: точка или подпись под схемой выбирает узел, его карточка стоит под подписями
    // (подписи не сдвигаются под пальцем, когда карточка меняет высоту); если карточка ниже экрана, подкручиваем к ней
    const pts = $$('.hs', map), chips = $$('.ml-h', map), cards = $$('.hs-card', map);
    // большой экран: карточка всплывает в пределах схемы и не закрывает ни одной точки.
    // Пробуем справа и слева от точки, под ней и над ней, потом свободные углы схемы, ближний первым;
    // если чисто нигде, берём место, где закрыто меньше всего точек
    const place = (i) => {
      const btn = pts[i], card = cards[i];
      const mr = map.getBoundingClientRect(), ir = box.getBoundingClientRect();
      card.classList.add('on');
      const cw = card.offsetWidth, ch = card.offsetHeight, m = 12, ring = 26;
      const L = ir.left - mr.left + m, T = ir.top - mr.top + m, R = ir.right - mr.left - m, B = ir.bottom - mr.top - m;
      const P = pts.map((p) => { const r = p.getBoundingClientRect(); return { x: r.left - mr.left + r.width / 2, y: r.top - mr.top + r.height / 2 }; });
      const c = P[i];
      const cy = (y) => Math.max(T, Math.min(y, B - ch)), cx = (x) => Math.max(L, Math.min(x, R - cw));
      const near = [[c.x + 30, cy(c.y - ch / 2)], [c.x - 30 - cw, cy(c.y - ch / 2)], [cx(c.x - cw / 2), c.y + 34], [cx(c.x - cw / 2), c.y - 34 - ch]];
      const corners = [[L, T], [R - cw, T], [L, B - ch], [R - cw, B - ch]]
        .sort((a, b) => Math.hypot(a[0] + cw / 2 - c.x, a[1] + ch / 2 - c.y) - Math.hypot(b[0] + cw / 2 - c.x, b[1] + ch / 2 - c.y));
      const cost = ([x, y]) => (x < L - 1 || y < T - 1 || x + cw > R + 1 || y + ch > B + 1 ? 99 : P.filter((p) => p.x > x - ring && p.x < x + cw + ring && p.y > y - ring && p.y < y + ch + ring).length);
      let best = null, bc = Infinity;
      for (const pos of [...near, ...corners]) { const k = cost(pos); if (k < bc) { best = pos; bc = k; } if (!k) break; }
      card.style.left = best[0] + 'px';
      card.style.top = best[1] + 'px';
      btn.setAttribute('aria-expanded', 'true');
      open = { btn, card, i };
      requestAnimationFrame(() => fabFrame()); // кнопка в углу уступает открытой карточке
    };
    const select = (i) => {
      pts.forEach((p, k) => { p.classList.toggle('is-sel', k === i); p.setAttribute('aria-expanded', String(k === i)); });
      chips.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i)));
      cards.forEach((c, k) => c.classList.toggle('on', k === i));
    };
    const reveal = (card) => {
      const r = card.getBoundingClientRect();
      if (r.bottom > innerHeight - 24) scrollBy({ top: r.bottom - innerHeight + 96, behavior: reduce ? 'auto' : 'smooth' });
    };
    chips.forEach((c, i) => c.addEventListener('click', () => { if (touchMap.matches) { select(i); reveal(cards[i]); } }));
    // при смене режима открытый узел сохраняется, иначе открывается узел по умолчанию
    const setMode = () => {
      const was = open ? open.i : chips.findIndex((c) => c.getAttribute('aria-pressed') === 'true');
      const k = was < 0 ? def : was;
      close();
      cards.forEach((c) => { c.style.left = c.style.top = ''; });
      if (touchMap.matches) select(k);
      else { select(-1); place(k); }
    };
    touchMap.addEventListener('change', setMode);
    setMode();
    pts.forEach((btn, i) => {
      const card = cards[i];
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (touchMap.matches) {
          select(i);
          reveal(card);
          return;
        }
        if (open && open.btn === btn) return close();
        close();
        place(i);
      });
    });
    document.addEventListener('click', (e) => { if (open && !open.card.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    // открытая карточка остаётся у своей точки при изменении окна и после загрузки шрифтов
    const replace = () => { if (open && !touchMap.matches) { const i = open.i; close(); place(i); } };
    addEventListener('resize', replace);
    addEventListener('load', replace);
  });

  // ---------- шаги-труба и липкая сцена «что внутри» ----------
  const stepsEl = $('[data-steps]');
  const stepItems = stepsEl ? $$('.step', stepsEl) : [];
  const inside = $('[data-inside]');
  const iSteps = inside ? $$('.inside-step', inside) : [];
  const iBars = inside ? $$('.inside-progress i', inside) : [];
  const iRail = inside ? $('.inside-steps', inside) : null;
  let iCur = 0;
  const setStep = (i, p) => {
    if (i !== iCur) {
      iSteps.forEach((s, k) => s.classList.toggle('on', k === i));
      iBars.forEach((b, k) => b.classList.toggle('on', k <= i));
      iCur = i;
    }
    window.__inside = { p, step: i, kinds: (iSteps[i].dataset.c || '').split(' ').filter(Boolean) };
  };
  // на телефоне шаги листаются вбок: положение ленты ведёт 3D так же, как прокрутка на большом экране
  // (первая карточка: блок целиком с открытой дверцей, со второй детали расходятся)
  // Высота ленты идёт за карточкой на экране: короткие шаги без пустого низа, длинный последний
  // раскрывается по ходу листания. Естественные высоты карточек меряем заранее.
  let iH = [], iPad = 0;
  const measureRail = () => {
    if (!iRail) return;
    if (!mob.matches) { iRail.style.height = ''; iH = []; return; }
    const keep = iRail.style.height;
    iRail.style.height = '';
    iRail.classList.add('is-measure');
    iH = iSteps.map((st) => st.offsetHeight);
    const cs = getComputedStyle(iRail);
    iPad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    iRail.classList.remove('is-measure');
    iRail.style.height = keep;
  };
  const railHeight = (p) => {
    if (!iH.length) return;
    const f = p * (iH.length - 1), i = Math.min(Math.floor(f), iH.length - 1), t = f - i;
    const h = iH[i] + (iH[Math.min(i + 1, iH.length - 1)] - iH[i]) * t;
    iRail.style.height = Math.round(h + iPad) + 'px';
  };
  const onInsideRail = () => {
    if (!iRail || !mob.matches) return;
    const max = iRail.scrollWidth - iRail.clientWidth;
    const p = max > 0 ? Math.max(0, Math.min(1, iRail.scrollLeft / max)) : 0;
    setStep(Math.round(p * (iSteps.length - 1)), p);
    railHeight(p);
  };
  if (iRail) {
    let t = false;
    iRail.addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { onInsideRail(); t = false; }); } }, { passive: true });
    // полоски под шагами: нажатие листает к шагу
    iBars.forEach((b, k) => b.addEventListener('click', () => {
      if (!mob.matches) return;
      const max = iRail.scrollWidth - iRail.clientWidth;
      iRail.scrollTo({ left: (max * k) / (iSteps.length - 1), behavior: reduce ? 'auto' : 'smooth' });
    }));
    const setRail = () => {
      if (mob.matches) { iRail.setAttribute('tabindex', '0'); iRail.setAttribute('role', 'region'); iRail.setAttribute('aria-label', 'Пример сборки: листайте вбок'); }
      else ['tabindex', 'role', 'aria-label'].forEach((a) => iRail.removeAttribute(a));
    };
    mob.addEventListener('change', () => { setRail(); measureRail(); iCur = -1; onInsideRail(); onScrollParts(); });
    setRail();
    measureRail();
    let rw = iRail.clientWidth;
    addEventListener('resize', () => { if (iRail.clientWidth !== rw) { rw = iRail.clientWidth; measureRail(); onInsideRail(); } });
    const remeasure = () => { measureRail(); onInsideRail(); };
    document.fonts?.ready.then(remeasure);
    addEventListener('load', remeasure);
  }
  const onScrollParts = () => {
    if (stepsEl) {
      const r = stepsEl.getBoundingClientRect();
      const vh = innerHeight;
      const f = Math.max(0, Math.min(1, (vh * 0.8 - r.top) / (r.height + vh * 0.3)));
      stepsEl.style.setProperty('--fill', f.toFixed(3));
      stepItems.forEach((s, i) => s.classList.toggle('on', f >= i / stepItems.length - 0.01));
    }
    if (inside && !mob.matches) {
      const r = inside.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
      const n = iSteps.length;
      setStep(Math.min(n - 1, Math.floor(p * n * 0.999)), p);
    }
  };
  onInsideRail();

  // ---------- свечение фона: одно на экран, стоит за главным визуалом секции ----------
  // Якорь — элемент с data-glow. Активен тот, что ближе всего к середине экрана.
  // При смене якоря свечение за 1,3 с переезжает к новому, потом держится за ним при прокрутке.
  // data-glow="off" гасит свечение (таблицы, тёмно-синие панели, вопросы), "soft" делает его слабее.
  const glow = $('.bg-fx i');
  const anchors = $$('[data-glow]');
  let glowFrame = () => {};
  if (glow && anchors.length) {
    const DUR = 1300;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let cur = null, pos = null, tw = null, lit = false, raf = 0;
    const spot = (el) => {
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const lo = Math.max(r.top, 0), hi = Math.min(r.bottom, vh);
      let y = r.top + r.height / 2;
      // у высокого якоря свечение держится в его видимой части
      if (hi > lo) y = Math.min(Math.max(y, lo + (hi - lo) * 0.3), hi - (hi - lo) * 0.3);
      const s = Math.min(1.3, Math.max(0.75, Math.max(r.width, r.height * 1.2) / 760));
      return { x: r.left + r.width / 2, y, s };
    };
    const pick = () => {
      const c = innerHeight / 2, far = innerHeight * 0.6;
      let best = null, bd = Infinity, cd = Infinity;
      for (const el of anchors) {
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const d = r.top > c ? r.top - c : r.bottom < c ? c - r.bottom : 0;
        if (el === cur) cd = d;
        if (d < bd) { bd = d; best = el; }
      }
      if (cur && best !== cur && cd < far && cd - bd < 48) return cur; // не дёргаться между соседями
      return bd < far ? best : null;
    };
    const frame = (now) => {
      raf = 0;
      const el = pick();
      const mode = el ? el.dataset.glow : 'off';
      const on = mode !== 'off';
      if (el !== cur) {
        // переезжаем, только если свечение уже видно; иначе появляется сразу на месте
        tw = on && lit && pos && !reduce ? { t0: now, x: pos.x, y: pos.y + scrollY, s: pos.s } : null;
        cur = el;
        lit = on;
        glow.style.opacity = on ? (mode === 'soft' ? 0.6 : 1) : 0;
      }
      if (!on) return;
      const t = spot(el);
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / DUR), e = ease(k), fy = tw.y - scrollY;
        pos = { x: tw.x + (t.x - tw.x) * e, y: fy + (t.y - fy) * e, s: tw.s + (t.s - tw.s) * e };
        if (k < 1) raf = requestAnimationFrame(frame);
        else tw = null;
      } else pos = t;
      glow.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) scale(${pos.s.toFixed(3)})`;
    };
    glowFrame = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('load', glowFrame);
  }

  // ---------- круглая кнопка связи в углу ----------
  // Видна на всех страницах. Уступает место форме заявки и кнопкам: когда под ней поле, «Отправить»
  // или кнопка страницы, она уходит и возвращается, когда они уехали. На телефоне появляется,
  // когда кнопки первого экрана ушли вверх: пока они на экране или ещё ниже, второй призыв не нужен.
  const fab = $('[data-fab]');
  let fabFrame = () => {};
  if (fab) {
    const fbtn = $('.fab-btn', fab), panel = $('.fab-panel', fab);
    // ещё уступает пунктам полосы первого экрана, точкам и открытой карточке схемы, колонке PRO Cl в таблице сравнения
    const guard = [...$$('.lead-form > *'), ...$$('.btn, .ba-tag, .link-arrow, .hero-facts li, .hs, .hs-card').filter((b) => !b.closest('.fab, .header, .lead-form')), ...$$('.cmp td, .cmp thead th:not(:first-child)')];
    const firstBtns = $$('main > section:first-of-type :is(.btn, .trio > a)');
    let kbd = false, typing = false;
    const set = (open, back) => {
      fab.classList.toggle('open', open);
      fbtn.setAttribute('aria-expanded', String(open));
      panel.setAttribute('aria-hidden', String(!open));
      if (open && kbd) $('a', panel).focus({ preventScroll: true });
      if (!open && back) fbtn.focus({ preventScroll: true });
    };
    fbtn.addEventListener('click', (e) => { kbd = e.detail === 0; set(!fab.classList.contains('open')); });
    document.addEventListener('fab:close', () => set(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fab.classList.contains('open')) set(false, true); });
    document.addEventListener('click', (e) => { if (fab.classList.contains('open') && !fab.contains(e.target)) set(false); });
    // Tab ходит по кругу внутри открытой карточки; если фокус всё же ушёл наружу, карточка закрывается
    fab.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !fab.classList.contains('open')) return;
      const f = [fbtn, ...$$('a[href], button', panel)];
      const i = f.indexOf(document.activeElement);
      if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      else if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
    });
    fab.addEventListener('focusout', (e) => { if (fab.classList.contains('open') && e.relatedTarget && !fab.contains(e.relatedTarget)) set(false); });
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    // «Оставить заявку»: на странице с формой плавно к полям, иначе обычный переход на форму в контактах
    const cta = $('[data-fab-form]', panel);
    cta.addEventListener('click', (e) => {
      const form = cta.getAttribute('href').startsWith('#') && $('.lead-form');
      if (!form) return;
      e.preventDefault();
      form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      if (kbd) setTimeout(() => $('input, textarea', form)?.focus({ preventScroll: true }), reduce ? 0 : 700);
      goal('fab_form');
    });
    $$('.lead-form').forEach((f) => {
      f.addEventListener('focusin', () => { typing = true; fabFrame(); });
      f.addEventListener('focusout', () => { typing = false; fabFrame(); });
    });
    fabFrame = () => {
      const r = fab.getBoundingClientRect(), m = 10;
      const hit = (el) => { if (el.matches('.hs-card:not(.on)')) return false; const g = el.getBoundingClientRect(); return g.width > 0 && g.bottom > r.top - m && g.top < r.bottom + m && g.right > r.left - m && g.left < r.right + m; };
      const first = mob.matches && firstBtns.some((b) => { const g = b.getBoundingClientRect(); return g.width > 0 && g.bottom > 0; });
      const over = first || typing && mob.matches || guard.some(hit);
      if (over && fab.classList.contains('open')) set(false);
      fab.classList.toggle('is-away', over);
    };
    // мягкое появление после загрузки
    setTimeout(() => fab.classList.add('is-ready'), reduce ? 0 : 500);
  }

  // ---------- таблица сравнения на телефоне листается вбок: затухание у правого края гаснет в конце ----------
  $$('[data-cmp]').forEach((card) => {
    const x = $('.cmp-x', card);
    const upd = () => { card.classList.toggle('is-end', x.scrollWidth - x.clientWidth - x.scrollLeft < 4); fabFrame(); };
    x.addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', upd);
    upd();
  });

  // ---------- ленты на телефоне: карточки листаются вбок, полоски под ними показывают, где вы ----------
  $$('[data-rail]').forEach((rail) => {
    const items = [...rail.children];
    if (items.length < 2) return;
    const bar = document.createElement('div');
    bar.className = 'rail-bar';
    bar.innerHTML = items.map((_, k) => `<button type="button" aria-label="Карточка ${k + 1} из ${items.length}"><i></i></button>`).join('');
    rail.after(bar);
    const dots = [...bar.children];
    const pad = () => parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    const update = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      let cur = 0;
      if (max > 0 && rail.scrollLeft >= max - 4) cur = items.length - 1;
      else {
        let best = Infinity;
        items.forEach((it, k) => { const d = Math.abs(it.offsetLeft - pad() - rail.scrollLeft); if (d < best) { best = d; cur = k; } });
      }
      dots.forEach((d, k) => { d.classList.toggle('on', k <= cur); d.setAttribute('aria-current', String(k === cur)); });
    };
    let t = false;
    rail.addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { update(); t = false; }); } }, { passive: true });
    dots.forEach((d, k) => d.addEventListener('click', () => rail.scrollTo({ left: items[k].offsetLeft - pad(), behavior: reduce ? 'auto' : 'smooth' })));
    const setMode = () => {
      if (mob.matches) { rail.setAttribute('tabindex', '0'); rail.setAttribute('role', 'region'); rail.setAttribute('aria-label', 'Карточки, листайте вбок'); }
      else ['tabindex', 'role', 'aria-label'].forEach((a) => rail.removeAttribute(a));
      update();
    };
    mob.addEventListener('change', setMode);
    setMode();
  });

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScrollHeader(); onScrollParts(); fabFrame(); ticking = false; });
    glowFrame();
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScrollHeader();
  onScrollParts();
  fabFrame();
  glowFrame();

  // ---------- видео: играют только на экране ----------
  // ролик с <source data-src> качается, только когда подходит к экрану: autoplay перебивает preload="none"
  $$('video[autoplay]').forEach((v) => {
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
    let lazy = $$('source[data-src]', v);
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return v.pause();
      if (lazy.length) {
        lazy.forEach((s) => { s.src = s.dataset.src; s.removeAttribute('data-src'); });
        lazy = [];
        v.load();
      }
      v.play().catch(() => {});
    }, { rootMargin: '300px 0px' }).observe(v);
  });
  // ---------- вопросы: открыт один за раз ----------
  $$('.faq').forEach((faq) => {
    faq.addEventListener('toggle', (e) => {
      if (e.target.tagName !== 'DETAILS' || !e.target.open) return;
      $$('details[open]', faq).forEach((d) => { if (d !== e.target) d.open = false; });
    }, true);
  });

  // ---------- вопросы: первые несколько, остальные по кнопке «Ещё» ----------
  // ---------- вопросы: на телефоне первые несколько, остальные по кнопке ----------
  $$('.faq[data-more]').forEach((faq) => {
    const items = $$('details', faq), n = +faq.dataset.more, rest = items.length - n;
    if (rest < 2) return;
    items.slice(n).forEach((d) => d.classList.add('faq-x'));
    const word = rest % 10 === 1 && rest % 100 !== 11 ? 'вопрос' : rest % 10 >= 2 && rest % 10 <= 4 && (rest % 100 < 12 || rest % 100 > 14) ? 'вопроса' : 'вопросов';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'faq-more';
    btn.textContent = `Ещё ${rest} ${word}`;
    btn.setAttribute('aria-expanded', 'false');
    faq.after(btn);
    btn.addEventListener('click', () => {
      faq.classList.add('open');
      btn.remove();
      items[n].querySelector('summary').focus({ preventScroll: true });
    });
  });

  // ---------- характеристики: на телефоне первые строки, остальное по кнопке ----------
  $$('.spec-more').forEach((btn) => {
    const table = $('#' + btn.getAttribute('aria-controls'));
    const label = btn.firstChild.textContent;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      table.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.firstChild.textContent = open ? 'Свернуть' : label;
    });
  });

  // ---------- кнопка у версии отмечает её в форме, кнопка способа покупки отмечает «Что нужно» ----------
  // на телефоне заголовок формы и контакты занимают весь экран: ведём сразу к полям, как круглая кнопка
  const toFields = (e) => {
    const form = $('.lead-form');
    if (!form || !mob.matches) return;
    e.preventDefault();
    form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  ['tier', 'buy'].forEach((name) =>
    $$(`[data-${name}]`).forEach((a) =>
      a.addEventListener('click', (e) => {
        const r = $(`.lead-form input[name="${name}"][value="${a.dataset[name]}"]`);
        if (r) r.checked = true;
        toFields(e);
      })
    )
  );
  // «Получить условия»: к полям формы, курсор в «Организацию» сразу в обработчике нажатия, чтобы на iPhone открылась клавиатура
  // переход по якорю после обработчика снимает фокус, поэтому на всех ширинах прокручиваем сами
  $$('[data-org]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const org = $('.lead-form input[name="org"]');
      if (!org) return;
      toFields(e);
      if (!e.defaultPrevented) {
        e.preventDefault();
        $('#zayavka')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
      org.focus({ preventScroll: true });
    })
  );

  // ---------- форма ----------
  $$('.lead-form').forEach((form) => {
    const status = $('.form-status', form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.className = 'form-status wide';
      let bad = null;
      $$('[required]', form).forEach((el) => {
        const ok = el.type === 'checkbox' ? el.checked : el.value.trim().length > 1;
        (el.type === 'checkbox' ? el.closest('.consent') : el).classList.toggle('invalid', !ok);
        if (!ok && !bad) bad = el;
      });
      if (bad) {
        status.textContent = bad.type === 'checkbox' ? 'Нужно согласие на обработку данных.' : 'Заполните имя и контакт, чтобы мы могли ответить.';
        status.classList.add('err');
        bad.focus();
        return;
      }
      const fd = new FormData(form);
      const data = {};
      for (const [k, v] of fd) if (k !== 'consent' && String(v).trim()) data[k] = data[k] ? data[k] + ', ' + v : String(v);
      data.page = location.pathname;
      const btn = $('button[type=submit]', form);
      btn.disabled = true;
      const done = () => {
        status.textContent = 'Заявка у нас. Ответим в ближайшее время.';
        status.classList.add('ok');
        form.reset();
        goal('lead');
      };
      if (form.dataset.endpoint) {
        try {
          const r = await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if (!r.ok) throw new Error(r.status);
          done();
        } catch {
          status.textContent = 'Не отправилось. Позвоните нам или напишите на почту.';
          status.classList.add('err');
        }
      } else {
        const names = { name: 'Имя', contact: 'Контакт', org: 'Организация', city: 'Город', buy: 'Что нужно', tier: 'Версия', opts: 'Опции', message: 'Об объекте', page: 'Страница' };
        const body = Object.entries(data).map(([k, v]) => `${names[k] || k}: ${v}`).join('\n');
        location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Заявка с сайта Aquaservice')}&body=${encodeURIComponent(body)}`;
        done();
      }
      btn.disabled = false;
    });
    form.addEventListener('input', (e) => e.target.classList?.remove('invalid'));
    form.addEventListener('change', (e) => e.target.closest?.('.consent')?.classList.remove('invalid'));
  });

  // ---------- цели метрики ----------
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    if (a.dataset.goal) goal(a.dataset.goal);
    else if (a.href.startsWith('tel:')) goal('phone');
    else if (a.href.startsWith('mailto:')) goal('email');
  });
})();
