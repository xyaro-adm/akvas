// Aquaservice v2: шапка, меню, появления, было/стало, схема, форма. Без библиотек.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    // подсказка движением при первом показе
    if (!reduce) {
      new IntersectionObserver(([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        const t0 = performance.now(), v0 = +range.defaultValue;
        const step = (t) => {
          if (range.dataset.touched) return;
          const k = Math.min((t - t0) / 1800, 1);
          const v = v0 + Math.sin(k * Math.PI * 2) * 16 * (1 - k);
          range.value = v; set(v);
          if (k < 1) requestAnimationFrame(step);
        };
        setTimeout(() => requestAnimationFrame(step), 600);
      }, { threshold: 0.6 }).observe(ba);
      range.addEventListener('pointerdown', () => (range.dataset.touched = 1));
    }
  });

  // ---------- схема с точками ----------
  $$('[data-map]').forEach((map) => {
    const box = $('.map-img', map);
    let open = null;
    const close = () => {
      if (!open) return;
      open.btn.setAttribute('aria-expanded', 'false');
      open.card.classList.remove('on');
      open = null;
    };
    $$('.hs', map).forEach((btn) => {
      const card = $('#' + btn.getAttribute('aria-controls'));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (innerWidth < 1024) return;
        if (open && open.btn === btn) return close();
        close();
        const mr = map.getBoundingClientRect(), br = btn.getBoundingClientRect(), ir = box.getBoundingClientRect();
        card.classList.add('on');
        const cw = card.offsetWidth, ch = card.offsetHeight;
        let x = br.left - mr.left + br.width / 2 + 24;
        if (x + cw > ir.right - mr.left - 12) x = br.left - mr.left + br.width / 2 - 24 - cw;
        let y = br.top - mr.top + br.height / 2 - ch / 2;
        y = Math.max(ir.top - mr.top + 12, Math.min(y, ir.bottom - mr.top - ch - 12));
        card.style.left = x + 'px';
        card.style.top = y + 'px';
        btn.setAttribute('aria-expanded', 'true');
        open = { btn, card };
      });
    });
    document.addEventListener('click', (e) => { if (open && !open.card.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    addEventListener('resize', close);
  });

  // ---------- шаги-труба и липкая сцена «что внутри» ----------
  const stepsEl = $('[data-steps]');
  const stepItems = stepsEl ? $$('.step', stepsEl) : [];
  const inside = $('[data-inside]');
  const iSteps = inside ? $$('.inside-step', inside) : [];
  const iBars = inside ? $$('.inside-progress i', inside) : [];
  let iCur = 0;
  const onScrollParts = () => {
    if (stepsEl) {
      const r = stepsEl.getBoundingClientRect();
      const vh = innerHeight;
      const f = Math.max(0, Math.min(1, (vh * 0.8 - r.top) / (r.height + vh * 0.3)));
      stepsEl.style.setProperty('--fill', f.toFixed(3));
      stepItems.forEach((s, i) => s.classList.toggle('on', f >= i / stepItems.length - 0.01));
    }
    if (inside) {
      const r = inside.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
      const n = iSteps.length;
      const i = Math.min(n - 1, Math.floor(p * n * 0.999));
      if (i !== iCur) {
        iSteps[iCur].classList.remove('on');
        iSteps[i].classList.add('on');
        iBars.forEach((b, k) => b.classList.toggle('on', k <= i));
        iCur = i;
      }
      window.__inside = { p, step: i, kinds: (iSteps[i].dataset.c || '').split(' ').filter(Boolean) };
    }
  };

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScrollHeader(); onScrollParts(); ticking = false; });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScrollHeader();
  onScrollParts();

  // ---------- видео: играют только на экране ----------
  $$('video[autoplay]').forEach((v) => {
    if (reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
    new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause())).observe(v);
  });

  // ---------- копировать ссылку ----------
  $$('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const url = new URL(b.dataset.copy, location.href).href.replace(/index\.html$/, '');
      try { await navigator.clipboard.writeText(url); } catch {
        const t = document.createElement('textarea'); t.value = url; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
      }
      const note = b.closest('div').parentElement.querySelector('.copied');
      if (note) { note.textContent = 'Ссылка скопирована: ' + url; note.classList.add('on'); setTimeout(() => note.classList.remove('on'), 3500); }
      goal('copy_link');
    })
  );

  // ---------- кнопка у блока подставляет его в форму ----------
  $$('[data-tier]').forEach((a) =>
    a.addEventListener('click', () => {
      const field = $('.lead-form textarea[name="message"]');
      if (field && !field.value.trim()) field.value = `Интересует блок ${a.dataset.tier}. `;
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
        const names = { name: 'Имя', contact: 'Контакт', role: 'Кто', city: 'Город', volume: 'Объём, м³', type: 'Тип', contractor: 'Подрядчик', want: 'Что нужно', message: 'Комментарий', page: 'Страница' };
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
