// Planchas isométricas. Cada face é projetada no plano a 30 graus.
import { writeFileSync } from 'node:fs';
const K = '#212121',
  W = '#fff',
  Y = '#ffbc1d',
  T = 'none',
  d = 0.57735;
const tag = (name, attr, body = '') => '<' + name + ' ' + attr + '>' + body + '</' + name + '>';
const group = (x, y, body, s = 1, flip = false) =>
  tag('g', 'transform="translate(' + x + ' ' + y + ') scale(' + (flip ? -s : s) + ' ' + s + ')"', body);
const path = (p, fill = T, stroke = K, w = 1, attr = '') =>
  '<path d="' + p + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + w + '" ' + attr + '/>';
const line = (p, c = K, w = 1, dash = '') => path(p, T, c, w, dash ? 'stroke-dasharray="' + dash + '"' : '');
const el = (x, y, rx, ry, f = W, c = K, w = 1) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  rx +
  '" ry="' +
  ry +
  '" fill="' +
  f +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/>';
const rect = (x, y, w, h, f = W, c = K, b = 1) =>
  path('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'Z', f, c, b);
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const face = (x, y, right, body) =>
  tag('g', 'transform="matrix(1 ' + (right ? d : -d) + ' 0 1 ' + x + ' ' + y + ')"', body);
const top = (x, y, body) => tag('g', 'transform="matrix(1 -0.57735 1 0.57735 ' + x + ' ' + y + ')"', body);
function box(x, y, a, b, h, roof = W, left = K, right = W, edge = K) {
  return group(
    x,
    y,
    top(0, 0, rect(0, 0, a, b, roof, edge)) +
      face(0, 0, true, rect(0, 0, b, h, left, edge)) +
      face(b, b * d, false, rect(0, 0, a, h, right, edge)),
  );
}
const tick = (x, y, s = 1) => group(x, y, line('M0 7l6 6L19 0', K, 3.5), s);
function bill(x, y, s = 1, right = true) {
  return group(
    x,
    y,
    face(
      0,
      0,
      right,
      rect(6, -6, 99, 122, W) +
        rect(0, 0, 99, 122, W) +
        rect(10, 10, 53, 7, K) +
        repeat(3, (i) =>
          group(
            10,
            28 + i * 29,
            rect(0, 0, 22, 22, Y) +
              tick(3, 5, 0.83) +
              rect(31, 1, 45, 4, K) +
              rect(31, 11, i === 1 ? 41 : 30, 3, K),
          ),
        ),
    ),
    s,
  );
}
function graph(x, y, s = 1) {
  return group(
    x,
    y,
    face(
      0,
      0,
      false,
      rect(0, 0, 129, 125) +
        repeat(3, (i) => rect(9 + i * 40, 80 - i * 30, 30, 36 + i * 30, Y)) +
        line('M10 35V12m6 0h16m-16 6h8', K, 3) +
        line('M20 38L54 38 77 18H107m-8-7 8 7-8 7', K, 2),
    ),
    s,
  );
}
function check(x, y, s = 1) {
  return group(
    x,
    y,
    face(0, 0, false, rect(5, -5, 47, 47, W) + rect(0, 0, 47, 47, W) + tick(9, 13, 1.55)),
    s,
  );
}
function packs(x, y, s = 1, edge = K) {
  return group(
    x,
    y,
    box(0, 0, 39, 39, 42, Y, K, Y, edge) +
      top(0, 0, rect(16, 0, 8, 39, W)) +
      face(39, 39 * d, false, rect(16, 0, 8, 42, W)),
    s,
  );
}
function truck(x, y, s = 1, flip = false, edge = K, small = false) {
  const a = small ? 70 : 137;
  const wheels = [12, a - 8, a + 26]
    .map((i) =>
      group(i, 60 + i * d, el(3, -1, 10, 13, K, edge) + el(0, 0, 10, 13, K, edge) + el(0, 0, 4, 6, W)),
    )
    .join('');
  return group(
    x,
    y,
    box(0, 0, 42, a, 54, W, K, W, edge) +
      face(0, 0, true, rect(0, 18, a, 8, Y, K) + line('M0 47h' + a, W)) +
      top(
        0,
        0,
        repeat(3, (i) => line('M0 ' + (18 + i * 20) + 'h42', '#bebebe', 0.7)),
      ) +
      group(
        a,
        a * d,
        face(
          0,
          0,
          true,
          path('M0 0H19L32 21H46V54H0Z', W, edge) +
            path('M4 6H17L25 21H4Z', K) +
            rect(5, 27, 7, 2, K) +
            line('M31 23V53', K),
        ) +
          top(0, 0, rect(0, 0, 42, 19)) +
          path('M19 11L61 -13 74 15 32 39Z', W) +
          path('M25 13L61 -8 70 12 33 33Z', K) +
          top(32, 39, rect(0, 0, 42, 14, W)) +
          face(
            46,
            47.1,
            false,
            rect(0, 0, 42, 33, W, edge) +
              rect(4, 6, 34, 18, K) +
              rect(6, 26, 8, 4, Y) +
              rect(28, 26, 8, 4, Y),
          ),
      ) +
      wheels,
    s,
    flip,
  );
}
function warehouse(x, y, s = 1) {
  return group(
    x,
    y,
    box(0, 0, 110, 88, 82, W, K, W, W) +
      top(
        0,
        0,
        repeat(4, (i) => line('M' + (9 + i * 26) + ' 0v88', '#bebebe', 0.8)),
      ) +
      box(48, 1, 38, 38, 10, Y, K, Y) +
      face(
        88,
        88 * d,
        false,
        repeat(3, (i) => rect(8 + i * 34, 13, 25, i === 1 ? 68 : 40, K)),
      ) +
      box(29, 88, 23, 36, 23, W, K, W, W),
    s,
  );
}
function crane(x, y, s = 1, edge = K) {
  return group(
    x,
    y,
    line(
      'M8 199V25l111-64L220 22v165M8 48l110-64 102 60M8 70 92 26V197M120-39V-94L-13 1M120-94 260-12M86 43 185-14',
      edge,
      2,
    ) +
      box(115, -94, 6, 6, 132, W, K, W, edge) +
      box(-7, -8, 12, 267, 15, W, K, W, edge) +
      face(
        -7,
        -8,
        true,
        repeat(15, (i) => line('M' + i * 17 + ' 0l17 15', W)),
      ) +
      line('M50 43v56m57-25v55', edge, 1.5) +
      box(36, 103, 33, 78, 39, Y, Y, Y, edge) +
      face(
        36,
        103,
        true,
        repeat(10, (i) => line('M' + (5 + i * 7) + ' 3v33', K, 0.8)),
      ) +
      box(142, 148, 48, 57, 44, W, K, W, edge) +
      box(142, 104, 48, 57, 44, Y, K, Y, edge),
    s,
  );
}
function pin(x, y, s = 1) {
  return group(
    x,
    y,
    face(0, 0, false, path('M0 25A24 24 0 1 1 48 25Q48 42 24 77Q0 42 0 25Z', Y) + el(24, 24, 9, 9, K)),
    s,
  );
}
function calendar(x, y) {
  return face(
    x,
    y,
    false,
    rect(0, 0, 88, 69) +
      rect(0, 0, 88, 15, Y) +
      repeat(3, (i) => repeat(5, (j) => rect(6 + j * 16, 21 + i * 15, 11, 10, i === 1 && j === 2 ? Y : W))) +
      line('M14 -5v12M74 -5v12', K, 3),
  );
}
function chip(x, y, s = 1) {
  return group(
    x,
    y,
    box(0, 0, 68, 68, 10, Y, K, Y) +
      top(
        0,
        0,
        rect(10, 10, 48, 48, Y) +
          repeat(5, (i) => line('M' + (14 + i * 10) + ' -9v18m0 50v18M-9 ' + (14 + i * 10) + 'h18m50 0h18')) +
          line('M23 43V25h13v10h10V20M32 50v-8h12', K, 2) +
          el(23, 43, 3, 3, K) +
          el(44, 42, 3, 3, K),
      ),
    s,
  );
}
function stage() {
  return (
    line('M9 330 439 81 861 332 439 595Z', W, 0.95, '4 9') +
    [
      [8, 330],
      [861, 332],
      [439, 595],
    ]
      .map(([x, y]) => el(x, y, 8, 4, W, W))
      .join('') +
    path('M259 104 439 1 618 104V331L439 434 259 331Z', K, W) +
    line('M268 324V111L439 13 609 111V324', W, 0.75, '4 7') +
    line('M439 2V210', W, 0.85) +
    box(228, 333, 211, 211, 27, W, K, W, W) +
    top(
      228,
      333,
      rect(19, 19, 173, 173, K, W) +
        line('M0 12h97v-12M198 0v79h13M0 197h98v14M196 211v-86h15', K, 0.75) +
        repeat(4, (i) => el(16 + i * 57, 202, 4, 4, W, K)),
    ) +
    line('M240 345l214 123v14m-186-106v-12l76 44v15m0-16 46 27v12m105-15v14l43-25v-15m57-32v21', W, 0.8) +
    line('M515 423v12l46-27v-12m18-10v12l48-27v-12', K, 0.9) +
    repeat(8, (i) => {
      let x = 286 + i * 42,
        y = 321 + Math.min(i, 7 - i) * 18;
      return line('M' + x + ' ' + y + 'v-132', W, 0.8) + el(x, y, 2, 2, W, W);
    }) +
    graph(307, 147, 1.04) +
    bill(467, 156, 1.03) +
    check(357, 267, 0.96) +
    face(450, 43, true, rect(0, 0, 35, 32) + line('M5 17q4 -9 12 0t12 0')) +
    face(
      537,
      87,
      true,
      rect(0, 0, 45, 48) + path('M31 15c-2-7-16-6-16 1 0 8 16 5 16 13s-14 9-17 2M22 5v36', T, K, 2),
    ) +
    face(461, 99, true, rect(0, 0, 30, 26) + line('M15 20V6m-6 6 6-6 6 6', K, 2)) +
    line('M165 253l86 50m380-2 89-51M255 453l54-32m242 37-36-21', W) +
    path('M242 302l9 1-4-8M299 421h10l-5 8M713 250h7l-3 6', W, W) +
    warehouse(54, 158) +
    crane(644, 147, 0.92, W) +
    truck(101, 391, 0.87, false, W, true) +
    truck(756, 405, 1.18, true, W) +
    packs(257, 534, 0.66, W) +
    box(335, 487, 44, 30, 24, W, K, W, W) +
    box(414, 567, 33, 26, 10, W, K, W, W) +
    box(153, 342, 23, 22, 38, W, K, W, W) +
    box(769, 416, 31, 32, 50, Y, K, Y, W)
  );
}
function room(x, y, contents) {
  return group(
    x,
    y,
    path('M0 0 102-59 204 0V118L102 177 0 118Z', W) +
      line('M102-59V59M0 118 102 59 204 118M5 116V4L102-52 199 4V116', K, 1, '4 5') +
      line('M0 0V118l102 59', K, 4) +
      contents,
  );
}
function issue() {
  return (
    room(
      53,
      130,
      graph(15, 9, 0.56) +
        bill(117, -27, 0.64) +
        box(57, 110, 51, 55, 6) +
        top(57, 110, rect(13, 10, 25, 35, Y)) +
        check(89, 66, 0.68),
    ) +
    room(306, 130, calendar(8, 12) + pin(143, -1, 0.75) + packs(47, 78, 1.15) + packs(120, 101, 0.6)) +
    room(178, 339, bill(118, -31, 0.6) + check(27, 22, 1) + truck(24, 74, 0.63) + packs(139, 92, 0.65)) +
    line('M280 277V258L249 240M280 258 311 240', K)
  );
}
function tariff() {
  const island = (x, y, object) =>
    group(x, y, box(0, 0, 109, 109, 14) + top(0, 0, rect(9, 9, 91, 91, T, K, 0.65)) + object);
  return (
    line('M100 185 491 408M491 185 107 405', K, 2) +
    island(1, 184, bill(69, -86, 0.7) + check(36, -18, 0.7)) +
    island(382, 184, packs(52, -36) + pin(132, -63)) +
    island(1, 405, truck(42, -43, 0.74) + check(140, -54, 0.62)) +
    island(382, 405, graph(56, -42, 0.87) + box(100, 14, 39, 32, 5)) +
    box(212, 297, 88, 88, 19) +
    chip(232, 273) +
    repeat(4, (i) => box(175 + (i % 2) * 221, 237 + Math.floor(i / 2) * 127, 10, 10, 11, Y, K, Y))
  );
}
function returns() {
  return (
    box(68, 434, 232, 232, 30) +
    top(
      68,
      434,
      rect(16, 16, 200, 200, T, K) +
        repeat(4, (i) => rect(5 + (i % 2) * 211, 5 + Math.floor(i / 2) * 211, 12, 12, Y)),
    ) +
    el(300, 433, 81, 46) +
    chip(232, 423) +
    line('M126 430V103L301 2 476 103V430L301 530Z', K, 1, '3 8') +
    line('M175 137 296 218 415 135M174 137V316L300 238V380M300 238l116 70v-173M174 316 300 380 416 308') +
    calendar(151, 120) +
    graph(254, 221, 0.81) +
    bill(374, 67, 0.7) +
    packs(141, 271, 0.92) +
    bill(393, 218, 0.83) +
    check(210, 124, 0.86)
  );
}
function movement() {
  return (
    el(303, 296, 245, 142, T, K).replace('<ellipse', '<ellipse stroke-dasharray="4 7"') +
    el(303, 296, 173, 100, T, K).replace('<ellipse', '<ellipse stroke-dasharray="4 7"') +
    repeat(
      3,
      (i) =>
        el(303, 338 - i * 26, 108, 62, K) +
        path('M195 ' + (320 - i * 26) + 'v18a108 62 0 0 0 216 0v-18Z', W) +
        el(303, 320 - i * 26, 108, 62, i === 2 ? W : K),
    ) +
    chip(235, 258) +
    truck(253, 65, 0.98, true) +
    bill(422, 90, 0.92) +
    check(466, 175, 1.04) +
    packs(67, 348, 1.08) +
    packs(146, 378, 0.85) +
    box(394, 434, 85, 86, 10) +
    top(394, 434, line('M5 55h34V22h42M29 1v82M44 39h40')) +
    pin(457, 347, 1.23)
  );
}
function svg(file, w, h, art) {
  const body =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" stroke-linejoin="round" stroke-linecap="round">' +
    art +
    '</svg>';
  writeFileSync('public/images/' + file + '.svg', body.replace(/(\d+\.\d{3})\d+/g, '$1') + '\n');
}
svg('operacao', 1920, 1322, group(0, 0, stage(), 2.149));
svg('conferencia', 560, 585, issue());
svg('tarifa', 601, 600.23, tariff());
svg('retorno', 601, 601, returns());
svg('movimentacao', 601, 601, movement());
svg(
  'financas',
  260,
  363,
  graph(63, 160) + box(49, 234, 63, 67, 8) + top(49, 234, rect(9, 9, 44, 44, Y)) + check(152, 196, 0.8),
);
svg('logistica', 260, 363, crane(45, 130, 0.74) + truck(53, 241, 0.61));
svg('compras', 260, 363, bill(85, 78) + calendar(46, 208) + check(146, 227, 0.86));
svg(
  'direcao',
  260,
  363,
  box(28, 210, 101, 102, 13) +
    top(28, 210, line('M11 15h35v56h43M46 41h40', K, 2)) +
    pin(36, 157, 0.85) +
    pin(143, 106, 0.94) +
    warehouse(119, 197, 0.52),
);
