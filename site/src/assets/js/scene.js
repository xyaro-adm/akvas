// Живые 3D-сцены со старшей версией PRO Cl: первый экран главной ([data-stage="hero"]) и разбор
// «Что внутри сборки» на /bloki ([data-inside]). Скрипт подключают обе страницы, каждая сцена стартует,
// только если её разметка есть на странице.
// Если WebGL нет, пользователь просит меньше движения или экономит трафик, остаются картинки-постеры.
import { buildBlock, setExplode, createStage } from './block3d.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = navigator.connection && navigator.connection.saveData;
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const base = new URL('../', import.meta.url).href; // …/assets/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => v * v * (3 - 2 * v);
function ghost(g, o) {
  g.traverse((m) => {
    if (!m.isMesh) return;
    if (!m.userData.own) {
      m.material = m.material.clone();
      m.material.transparent = true;
      m.material.needsUpdate = true;
      m.userData.own = true;
    }
    m.material.opacity = o;
    m.material.depthWrite = o > 0.6;
  });
}
const lerp = (a, b, k) => a + (b - a) * k;

// с текстом, чтобы подгрузилась и отдельная гарнитура для строчной l («PRO Cl» на плашке)
const fontReady = document.fonts.load('600 20px "Inter Tight"', 'AQUASERVICE PRO Cl').catch(() => {});
const makeBlock = async () => { await fontReady; return buildBlock({ variant: 'pro-cl', font: '"Inter Tight"', logoUrl: base + 'img/logo-white.svg' }); };

// рендер только пока сцена на экране и вкладка открыта
function loop(el, frame) {
  let on = false, raf = 0;
  const tick = (t) => { frame(t); raf = on ? requestAnimationFrame(tick) : 0; };
  const set = (v) => { on = v && !document.hidden; if (on && !raf) raf = requestAnimationFrame(tick); };
  let vis = false;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; set(vis); }, { rootMargin: '100px' }).observe(el);
  document.addEventListener('visibilitychange', () => set(vis));
}

// ---------- первый экран ----------
async function hero(stageEl) {
  const canvas = stageEl.querySelector('canvas');
  const st = createStage(canvas, { fov: 26 });
  const block = await makeBlock();
  st.scene.add(block);
  const { W, H } = block.userData;
  st.blob.scale.set(W * 1.35, W * 0.6, 1);
  st.blob.position.set(0, -H / 2 - 2.5, 2);
  const place = () => {
    st.fit();
    const a = st.camera.aspect;
    const need = Math.max(49 / a, 40); // ширина с открытой дверцей и высота с антенной
    const d = need / (2 * Math.tan((st.camera.fov * Math.PI) / 360));
    st.camera.position.set(0, 5, d);
    st.camera.lookAt(0, 1.5, 0);
  };
  place();
  new ResizeObserver(place).observe(canvas);

  // мышь: лёгкий поворот за курсором; палец или мышь с зажатой кнопкой: крутить
  let mx = 0, my = 0, drag = 0, dragV = 0, down = null;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, d: drag }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (down) drag = down.d + (e.clientX - down.x) / 220; });
  const up = () => { down = null; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const t0 = performance.now();
  let ry = -0.42, rx = 0.1, shown = false;
  loop(stageEl, (t) => {
    const s = (t - t0) / 1000;
    const open = smooth(clamp((s - 0.6) / 1.6)) * 0.55;
    setExplode(block, 0, open);
    if (!down) drag *= 0.94; // возвращается к исходному ракурсу
    ry = lerp(ry, -0.42 + mx * 0.28 + drag, 0.06);
    rx = lerp(rx, 0.1 + my * 0.1, 0.06);
    block.rotation.set(rx, ry, 0);
    block.position.y = Math.sin(s * 1.1) * 0.35;
    st.renderer.render(st.scene, st.camera);
    if (!shown) { shown = true; stageEl.classList.add('is-live'); }
  });
}

// ---------- «что внутри» ----------
async function inside(sec) {
  const holder = sec.querySelector('.inside-canvas');
  const canvas = holder.querySelector('canvas');
  const callouts = [...holder.querySelectorAll('.callout')];
  const st = createStage(canvas, { fov: 24 });
  const block = await makeBlock();
  st.scene.add(block);
  const { W, H, anchors } = block.userData;
  st.blob.scale.set(W * 1.2, W * 0.5, 1); // тень чуть шире бокса, по центру
  st.blob.position.set(0, -H / 2 - 3, 0);
  const pick = (kind) => Object.keys(anchors).find((k) => k.startsWith(kind));
  // холст на всю ширину секции, чтобы тень не упиралась в край; на широком экране
  // блок сдвинут вправо смещением кадра камеры (подписи считаются через ту же матрицу)
  let side = 0;
  const copy = sec.querySelector('.inside-copy');
  const fit = () => {
    // на узком экране текст стоит внизу: холст занимает только место над ним, чтобы блок не наезжал на подпись
    if (innerWidth < 1024 && copy) {
      const pin = holder.parentElement;
      const top = copy.getBoundingClientRect().top - pin.getBoundingClientRect().top;
      const b = Math.round(Math.max(pin.clientHeight - top + 8, pin.clientHeight * 0.3));
      if (holder.style.bottom !== b + 'px') holder.style.bottom = b + 'px';
    } else if (holder.style.bottom) holder.style.bottom = '';
    st.fit();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    side = innerWidth >= 1024 ? 0.69 : 0;
    if (side) st.camera.setViewOffset(w, h, -(side - 0.5) * w, 0, w, h);
    else st.camera.clearViewOffset();
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  if (copy) ro.observe(copy);

  const v = new st.THREE.Vector3();
  let cx = 0, cd = null, ry = -0.35, shown = false;
  loop(sec, () => {
    const { p = 0, kinds = [] } = window.__inside || {};
    // шаг 1: дверца открывается, детали расходятся слоями, блок поворачивается боком
    // на телефоне первая карточка сразу с открытой дверцей: закрытая полупрозрачная выглядит серой
    const open = innerWidth < 768 ? 1 : smooth(clamp(p / 0.07));
    const e = smooth(clamp((p - 0.05) / 0.12));
    setExplode(block, e, open * 0.62); // дверца открыта не до конца, чтобы не заходить на текст слева
    block.userData.parts.door.visible = e < 0.25;
    // крышка тает и исчезает, чтобы модули было видно без «грязного стекла»
    ghost(block.userData.parts.cover, 1 - e);
    block.userData.parts.cover.visible = e < 0.98;
    const a = st.camera.aspect * (side ? 0.62 : 1); // доля ширины, отданная блоку
    const far = Math.max(66 / a, side ? 50 : 42) / (2 * Math.tan((st.camera.fov * Math.PI) / 360));
    const target = kinds.length ? anchors[pick(kinds[0])] : null;
    cd ??= far;
    // пока дверца открыта, камера чуть левее: блок с дверцей уходит вправо от текста
    cx = lerp(cx, target ? target.x * 0.5 : -W * (side ? 0.16 : 0.13) * open * (1 - e), 0.07);
    cd = lerp(cd, target ? far * 0.86 : far, 0.07);
    ry = lerp(ry, -0.35 - e * 0.4 + (p - 0.17) * 0.25, 0.08);
    block.rotation.set(0.14, ry, 0);
    st.camera.position.set(cx, 7, cd);
    st.camera.lookAt(cx, 0.5, 0);
    st.renderer.render(st.scene, st.camera);
    // подписи к деталям
    const w = canvas.clientWidth, h = canvas.clientHeight;
    callouts.forEach((c) => {
      const k = c.dataset.anchor;
      const on = kinds.includes(k);
      c.classList.toggle('on', on);
      if (!on) return;
      const key = pick(k);
      if (!key) return;
      v.copy(anchors[key]);
      block.updateMatrixWorld();
      // точка на лицевой стороне модуля сместилась вместе с модулями
      block.userData.parts.mods.localToWorld(v);
      v.project(st.camera);
      c.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
    if (!shown) { shown = true; sec.classList.add('is-live'); }
  });
}

const start = () => {
  const heroEl = document.querySelector('[data-stage="hero"]');
  if (heroEl && innerWidth >= 768) hero(heroEl).catch((e) => console.warn('3D hero', e));
  const sec = document.querySelector('[data-inside]');
  if (sec) {
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      inside(sec).catch((err) => console.warn('3D inside', err));
    }, { rootMargin: '600px' }).observe(sec);
  }
};

if (hasGL && !reduce && !saveData) {
  if (document.readyState === 'complete') setTimeout(start, 200);
  else addEventListener('load', () => setTimeout(start, 200));
}
