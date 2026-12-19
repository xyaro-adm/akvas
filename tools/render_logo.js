// Рендер PNG-версий логотипа из context/media/logo-aquaservice.svg (Chromium через Playwright): node tools/render_logo.js
const { chromium } = require('playwright');
const fs = require('fs');
const src = fs.readFileSync('/home/user/akvas/context/media/logo-aquaservice.svg', 'utf8');
const NAVY = 'rgb(16,42,131)', WHITE = 'rgb(255,255,255)';
const inverted = src.split(NAVY).join('@@N@@').split(WHITE).join(NAVY).split('@@N@@').join(WHITE);
const tight = s => s.replace('viewBox="0 0 5500 5300"', 'viewBox="200 250 5101 4801"').replace('width="55mm" height="53mm"', 'width="5101" height="4801"');
const uri = s => 'data:image/svg+xml;base64,' + Buffer.from(s).toString('base64');
const OUT = '/home/user/akvas/output/logo/';
const jobs = [
  // как в SVG: весь viewBox с его полями
  { name: 'aquaservice_logo_blue-on-white.png', svg: src, bg: '#ffffff', W: 2200, H: 2120, w: 2200, h: 2120 },
  { name: 'aquaservice_logo_white-on-blue.png', svg: inverted, bg: '#102A83', W: 2200, H: 2120, w: 2200, h: 2120 },
  // аватар: квадрат, ширина логотипа (по внешнему краю рамки) 60% стороны: рамка целиком влезает в круг
  { name: 'aquaservice_avatar_blue-on-white.png', svg: tight(src), bg: '#ffffff', W: 2048, H: 2048, w: 1229, h: 1229 * 4801 / 5101 },
  { name: 'aquaservice_avatar_white-on-blue.png', svg: tight(inverted), bg: '#102A83', W: 2048, H: 2048, w: 1229, h: 1229 * 4801 / 5101 },
];
(async () => {
  const browser = await chromium.launch();
  for (const j of jobs) {
    const page = await browser.newPage({ viewport: { width: j.W, height: j.H }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;width:${j.W}px;height:${j.H}px;background:${j.bg};display:flex;align-items:center;justify-content:center"><img src="${uri(j.svg)}" style="width:${j.w}px;height:${j.h}px;display:block"></body></html>`);
    await page.waitForFunction(() => document.images[0].complete);
    await page.screenshot({ path: OUT + j.name });
    await page.close();
  }
  await browser.close();
})();
