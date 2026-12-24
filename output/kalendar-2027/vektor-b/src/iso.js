/* Простая изометрия для B3: X вправо-вниз, Y влево-вниз, Z вверх. Единица — «клетка» участка, s — мм на единицу. */
const ISO_C = 0.866;
class Iso {
  constructor(ox, oy, s) { this.ox = ox; this.oy = oy; this.s = s; }
  p(X, Y, Z = 0) { return [this.ox + (X - Y) * ISO_C * this.s, this.oy + (X + Y) * 0.5 * this.s - Z * this.s]; }
  pts(a) { return a.map(([X, Y, Z]) => this.p(X, Y, Z).map(f2).join(',')).join(' '); }
  poly(a, fill, extra = '') { return `<polygon points="${this.pts(a)}" fill="${fill}"${extra}/>`; }
  line(a, stroke, w = .3, extra = '') { return `<polyline points="${this.pts(a)}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`; }
  // коробка: видны верх, левая грань (Y = y + d) и правая (X = x + w)
  box(x, y, z, w, d, h, c) {
    const t = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
    const r = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]];
    const l = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]];
    const st = c.stroke ? ` stroke="${c.stroke}" stroke-width="${c.sw || .2}" stroke-linejoin="round"` : '';
    return (c.left ? this.poly(l, c.left, st) : '') + (c.right ? this.poly(r, c.right, st) : '') + (c.top ? this.poly(t, c.top, st) : '');
  }
  // вертикальный цилиндр
  cyl(x, y, z, r, h, c) {
    const [bx, by] = this.p(x, y, z), [tx_, ty] = this.p(x, y, z + h);
    const rx = 1.2247 * r * this.s, ry = 0.7071 * r * this.s;
    return `<path d="M${f2(bx - rx)} ${f2(by)} A${f2(rx)} ${f2(ry)} 0 0 0 ${f2(bx + rx)} ${f2(by)} L${f2(tx_ + rx)} ${f2(ty)} L${f2(tx_ - rx)} ${f2(ty)}Z" fill="${c.side}"/>` +
      (c.hi ? `<path d="M${f2(bx - rx * .45)} ${f2(by + ry * .85)} L${f2(tx_ - rx * .45)} ${f2(ty + ry * .85)}" stroke="${c.hi}" stroke-width="${f2(rx * .22)}" opacity=".5"/>` : '') +
      `<ellipse cx="${f2(tx_)}" cy="${f2(ty)}" rx="${f2(rx)}" ry="${f2(ry)}" fill="${c.top}"/>`;
  }
  // плоская картинка в плоскости стены Y = yo (смотрит на зрителя слева): u вдоль X, v вниз
  wallY(xo, yo, zo, k = 1) { const [px, py] = this.p(xo, yo, zo); const s = this.s * k; return `matrix(${f2(ISO_C * s)} ${f2(0.5 * s)} 0 ${f2(s)} ${f2(px)} ${f2(py)})`; }
  // плоскость стены X = xo (смотрит направо): u вдоль −Y (на экране вправо-вверх), v вниз
  wallX(xo, yo, zo, k = 1) { const [px, py] = this.p(xo, yo, zo); const s = this.s * k; return `matrix(${f2(ISO_C * s)} ${f2(-0.5 * s)} 0 ${f2(s)} ${f2(px)} ${f2(py)})`; }
  // плоскость земли Z = zo: u вдоль X, v вдоль Y
  floor(xo, yo, zo, k = 1) { const [px, py] = this.p(xo, yo, zo); const s = this.s * k; return `matrix(${f2(ISO_C * s)} ${f2(0.5 * s)} ${f2(-ISO_C * s)} ${f2(0.5 * s)} ${f2(px)} ${f2(py)})`; }
  // объект «стоит» в точке (фигурки людей, деревья): масштаб в мм на единицу рисунка
  at(X, Y, Z, inner, k = 1) { const [px, py] = this.p(X, Y, Z); return `<g transform="translate(${f2(px)} ${f2(py)}) scale(${f2(this.s * k)})">${inner}</g>`; }
}
