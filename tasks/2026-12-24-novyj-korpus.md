# Новый корпус контроллера (24.12)

Миша: «Вот такой будет у нас корпус» (ozon.ru/t/rh0V9fg), «Там же в линейке есть на 18 модулей». «Надо взять с фото, простроить 3Д и менять везде, где делали».

- Ozon из сессии не открывается (сброс соединения на TLS). Нужны скриншоты карточки (фото и характеристики) или название и артикул.
- Где стоит текущий корпус:
  - сайт:
    - `site/src/assets/js/block3d.js` (модель, живая 3D-сцена `scene.js`);
    - рендеры `site/src/assets/img/blok-*.webp` (`data.mjs`, `/bloki/`);
    - ролик `blok-pro-cl.mp4` и постер `blok-pro-cl-loop.webp` (`lab/loop.html`, `tools/render_loop.*`);
    - OG-картинка (`lab/og.html`);
    - постеры (`tools/render_posters.cjs`);
  - ролл-апы:
    - `output/bannery-vystavka/koncepcii-2/src/box.html`, `stend.html`;
    - `koncepcii/src/stend.html`;
  - календарь (фото-версия): полоса 3, `output/kalendar-2027/src/lib.js`.
- Размеры: Aquaservice и Plus в боксе на 18 модулей, PRO и PRO Cl на 24 (2×12).
