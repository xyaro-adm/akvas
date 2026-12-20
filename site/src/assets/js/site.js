(() => {
  // меню на телефоне
  const burger = document.querySelector('.burger');
  const nav = document.getElementById('nav');
  if (burger && nav) {
    const toggle = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    };
    burger.addEventListener('click', () => toggle(burger.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
  }

  const goal = (name) => { if (window.ym && window.METRIKA_ID) window.ym(window.METRIKA_ID, 'reachGoal', name); };

  // ролик
  const dialog = document.querySelector('.video-dialog');
  if (dialog) {
    const video = dialog.querySelector('video');
    const close = () => { video.pause(); dialog.close(); };
    document.querySelectorAll('[data-video]').forEach((b) =>
      b.addEventListener('click', () => {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        video.play().catch(() => {});
        goal('video');
      })
    );
    dialog.querySelector('.video-close').addEventListener('click', close);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
    dialog.addEventListener('close', () => video.pause());
  }

  // кнопка «Запросить цену» у конкретного блока подставляет его в комментарий
  document.querySelectorAll('[data-tier]').forEach((a) =>
    a.addEventListener('click', () => {
      const field = document.querySelector('.lead-form textarea[name="message"]');
      if (field && !field.value.trim()) field.value = `Интересует блок ${a.dataset.tier}. `;
    })
  );

  // форма заявки
  document.querySelectorAll('.lead-form').forEach((form) => {
    const status = form.querySelector('.form-status');
    const say = (text, cls) => { status.textContent = text; status.className = `form-status wide ${cls || ''}`; };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach((el) => {
        const bad = el.type === 'checkbox' ? !el.checked : !el.value.trim();
        (el.type === 'checkbox' ? el.closest('label') : el).classList.toggle('invalid', bad);
        if (bad) ok = false;
      });
      if (!ok) { say('Заполните имя, контакт и отметьте согласие.', 'err'); return; }

      const data = Object.fromEntries(new FormData(form));
      data.page = location.pathname;
      const endpoint = form.dataset.endpoint;
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;

      if (endpoint) {
        try {
          const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if (!r.ok) throw new Error(r.status);
          form.reset();
          say('Заявка отправлена. Свяжемся с вами в рабочее время.', 'ok');
          goal('lead');
        } catch {
          say('Не получилось отправить. Позвоните или напишите нам на почту.', 'err');
        }
        btn.disabled = false;
        return;
      }

      // пока нет обработчика: открываем письмо с заполненной заявкой
      const body = [
        `Имя: ${data.name}`,
        `Контакт: ${data.contact}`,
        `Кто: ${data.role || ''}`,
        data.volume ? `Объём: ${data.volume} м³` : '',
        data.message ? `Комментарий: ${data.message}` : '',
        `Страница: ${data.page}`,
      ].filter(Boolean).join('\n');
      location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Заявка с сайта: блок управления')}&body=${encodeURIComponent(body)}`;
      say('Открыли почтовую программу с готовым письмом. Осталось нажать «Отправить».', 'ok');
      goal('lead');
      btn.disabled = false;
    });

    form.addEventListener('input', (e) => e.target.classList.remove('invalid'));
    form.addEventListener('change', (e) => { if (e.target.type === 'checkbox') e.target.closest('label').classList.remove('invalid'); });
  });
})();
