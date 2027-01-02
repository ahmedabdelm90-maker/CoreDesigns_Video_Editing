// ---------- audiences ----------
let s2 = 5; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 36; i++) $('au1').insertAdjacentHTML('beforeend', `<i id="a1d${i}" style="left:${12 + r2() * 330}px;top:${12 + r2() * 200}px"></i>`);
for (let i = 0; i < 36; i++) { const a = r2() * 6.283, rr = 52 * Math.sqrt(r2()); $('au2').insertAdjacentHTML('beforeend', `<i id="a2d${i}" style="left:${177 + rr * Math.cos(a)}px;top:${108 + rr * Math.sin(a)}px;background:var(--cl)"></i>`); }
$('au2').insertAdjacentHTML('afterbegin', `<div style="position:absolute;left:115px;top:45px;width:140px;height:140px;border-radius:50%;border:3px solid var(--c)"></div>`);
// ---------- table ----------
const ROWS = [['أوردرات', ['200', ''], ['125', '']], ['تكلفة الأوردر', ['50 ج', '10,000 ÷ 200'], ['80 ج', '10,000 ÷ 125']], ['استلم', ['80', ''], ['100', '']], ['تكلفة الأوردر<br>المستلم', ['125 ج', '10,000 ÷ 80'], ['100 ج', '10,000 ÷ 100']]];
const TY = [530, 680, 830, 980];
const VT = [[45.86, 53.84], [47.64, 56.18], [50.46, 58.72], [70.44, 73.40]];
ROWS.forEach(([k, a, b], i) => $('tbl').insertAdjacentHTML('beforeend',
  `<div class="tb" id="tr${i}" style="top:${TY[i]}px"><div class="k">${k}</div><div class="v" id="v${i}a" style="left:270px"><b>${a[0]}</b><span>${a[1]}</span></div><div class="v" id="v${i}b" style="left:10px"><b class="cop">${b[0]}</b><span>${b[1]}</span></div></div>`));
[['hl1', 1], ['hl2', 2], ['hl3', 3]].forEach(([id, r]) => $(id).style.top = (TY[r] - 8) + 'px');
$('bst1').style.top = '1120px'; $('bst2').style.top = '1120px';
// ---------- open-loop flow ----------
const FL = [['الإعلان', 116.5, 1], ['ضغط', 118.5, 1], ['الموقع', 120.7, 1], ['شراء', 119.9, 0]];
FL.forEach(([l, , ok], i) => $('lflow').insertAdjacentHTML('beforeend',
  `<div id="fl${i}" style="position:absolute;right:${i * 235}px;top:0;width:200px;text-align:center"><div style="margin:0 auto;width:96px;height:96px;border-radius:50%;border:4px solid ${ok ? 'var(--i)' : 'var(--c)'};background:${ok ? 'var(--i)' : 'transparent'};color:${ok ? 'var(--p)' : 'var(--cl)'};font-weight:800;font-size:50px;line-height:90px">${ok ? '✓' : '×'}</div><div style="margin-top:10px;font-weight:700;font-size:32px">${l}</div></div>`));
// ---------- HUD ----------
const MAPL = ['الإعلان', 'التصفح', 'المنتج', 'الأوردر', 'التأكيد', 'الشحن', 'الاستلام'];
const MW = 900, mx = i => 30 + (MW - 60) * i / 6;
MAPL.forEach((l, i) => $('mnodes').insertAdjacentHTML('beforeend',
  `<div class="mn" id="mn${i}" style="right:${mx(i)}px"></div><div class="ml" id="ml${i}" style="right:${mx(i)}px">${l}</div>`));
function hud(t) {
  show('hud', t, 0.1, { dy: -16, dur: .5 });
  const lv = Array(7).fill(1);
  const focus = (a, b, nodes) => { if (t >= a && t < b) nodes.forEach(n => lv[n] = 2); };
  focus(0, 7.8, [0]); focus(9.12, 10.5, [0]); focus(10.56, 13.1, [4, 6]); focus(13.16, 44.0, [0]);
  focus(45.86, 50.4, [3]); focus(53.84, 56.1, [3]); focus(50.46, 51.3, [6]); focus(58.72, 59.3, [6]);
  focus(65.86, 80.6, [6]); focus(80.6, 92.5, [0]); focus(98.10, 98.7, [4]); focus(98.70, 100.4, [6]); focus(99.84, 100.4, [4]);
  focus(103.82, 108.4, [6]); focus(115.66, 200, [1, 2]);
  for (let i = 0; i < 7; i++) {
    const n = $('mn' + i), l = $('ml' + i);
    const pulse = t >= 126.88 && (i === 1 || i === 2) ? 1 + .25 * Math.abs(Math.sin((t - 126.88) * 4)) : lv[i] === 2 ? 1.15 : 1;
    n.style.borderColor = lv[i] === 2 ? '#B96A4B' : '#EEDFCC';
    n.style.background = lv[i] === 2 ? '#B96A4B' : '#EEDFCC';
    n.style.transform = `scale(${pulse})`;
    l.style.color = lv[i] === 2 ? '#D4906F' : '#EEDFCC';
    l.style.fontWeight = 700;
  }
  $('mprog').style.width = `${MW - 60}px`;
}
// ---------- main ----------
window.render = function (t) {
  $('glow').style.transform = `translate(${Math.sin(t * .23) * 60}px, ${Math.cos(t * .17) * 80}px)`;
  $('grain').style.transform = `translate(${(Math.floor(t * 12) % 4) * -3}px, ${(Math.floor(t * 12) % 3) * -3}px)`;
  const sc = [[0, 7.8], [7.8, 16.3], [16.3, 44.0], [44.0, 80.6], [80.6, 92.5], [92.5, 108.4], [108.4, 115.6], [115.6, 126.8], [126.8, 131]];
  const cur = sc.find(s => t >= s[0] && t < s[1]) || sc[sc.length - 1];
  let z = 1 + .03 * P(t, cur[0], cur[1] - cur[0]);
  for (const b of [0.54, 12.24, 47.64, 63.82, 70.44, 77.76, 80.64, 127.02]) z += .018 * Math.sin(Math.PI * P(t, b, .35));
  $('cam').style.transform = `scale(${z})`;
  // A
  scene('sA', t, 0, 7.8);
  show('a0', t, 0.0); show('a1', t, 0.54, { pop: 1, sc: .7 });
  show('aimg', t, 0.1, { dur: .7, dy: 60, sc: .94 }); $('aimgi').style.transform = `scale(${1.02 + .06 * P(t, 0, 8)})`;
  show('a2', t, 0.98); show('a3', t, 3.02); under('a3u', t, 3.66);
  // B
  scene('sB', t, 7.8, 16.36);
  show('b0', t, 7.86, { out: 13.0 });
  show('bk1', t, 9.12, { dy: 40, out: 13.0 }); show('bk2', t, 10.56, { dy: 40, out: 13.0 });
  show('b3', t, 13.16); show('bad', t, 14.1, { dy: 50, sc: .95 }); under('badu', t, 14.82);
  // C/D
  scene('sC', t, 16.3, 44.05);
  show('c0', t, 16.34, { out: 19.4 }); show('c1', t, 19.58); under('c1u', t, 20.32); show('c2', t, 22.06, { pop: 1, sc: .8 });
  show('ad1', t, 19.58, { dy: 50 }); show('ad2', t, 19.9, { dy: 50 });
  for (let i = 0; i < 36; i++) { show('a1d' + i, t, 25.78 + i * .01, { dy: 0, sc: .2, dur: .25 }); show('a2d' + i, t, 34.92 + i * .01, { dy: 0, sc: .2, dur: .25 }); }
  show('p11', t, 27.66, { dy: 14 }); show('p12', t, 30.24, { dy: 14 }); show('p13', t, 31.42, { dy: 14 });
  show('p21', t, 36.04, { dy: 14 }); show('p22', t, 37.82, { dy: 14 }); show('p23', t, 41.36, { dy: 14 });
  $('ad1').style.opacity *= (t > 32.7 && t < 44) ? .55 : 1; $('ad2').style.opacity *= (t > 19.9 && t < 32.7) ? .55 : 1;
  // E/F/G
  scene('sE', t, 44.0, 80.7);
  show('e0', t, 44.08, { out: 59.2 }); show('e1', t, 59.36, { out: 64.35 }); show('e2', t, 64.5, { out: 74.6 }); under('e2u', t, 66.7);
  show('e3', t, 74.76); under('e3u', t, 79.08); show('etag', t, 44.3, { out: 59.2 });
  show('h1', t, 44.08); show('h2', t, 51.32);
  ROWS.forEach((r, i) => {
    show('tr' + i, t, i === 3 ? 65.86 : (i === 0 ? 44.3 : VT[i][0] - .2), { dy: 20 });
    show(`v${i}a`, t, VT[i][0], { pop: 1, sc: .6, dy: 0 }); show(`v${i}b`, t, VT[i][1], { pop: 1, sc: .6, dy: 0 });
  });
  show('hl1', t, 60.78, { dy: 0, sc: 1.05, out: 64.4 }); show('bst1', t, 63.82, { pop: 1, sc: .6, dy: 0, out: 64.5 });
  show('hl3', t, 66.3, { dy: 0, sc: 1.05, out: 77.6 }); show('bst2', t, 74.76, { pop: 1, sc: .6, dy: 0 });
  show('hl2', t, 77.76, { dy: 0, sc: 1.05 });
  // H
  scene('sH', t, 80.6, 92.55);
  show('hq', t, 80.64, { pop: 1, sc: .5, out: 81.8 });
  show('h0', t, 82.0); under('h0u', t, 83.18); show('j0', t, 83.72, { dy: 20 }); $('j0').style.opacity *= .55;
  show('h1x', t, 85.04); show('j1', t, 86.70, { dy: 30 }); show('j2', t, 88.34, { dy: 30 }); show('j3', t, 89.88, { dy: 30 });
  // I
  scene('sI', t, 92.5, 108.45);
  show('i0', t, 92.58); show('isrc', t, 95.66, { pop: 1, sc: .85 });
  [['il1', 'ik1', 98.10], ['il2', 'ik2', 98.70], ['il3', 'ik3', 99.84]].forEach(([p, k, at]) => {
    const e = $(p); const L = 260; e.style.strokeDasharray = L; e.style.strokeDashoffset = L * (1 - eo(P(t, at - .3, .4)));
    show(k, t, at, { pop: 1, sc: .8, dy: 0 });
  });
  show('i4', t, 100.46); under('i4s', t, 103.44, .3);
  show('i5', t, 103.82); show('i6', t, 106.64);
  // K
  scene('sK', t, 108.4, 115.7);
  show('k0', t, 108.48); under('k0u', t, 110.64);
  show('kcov', t, 112.36, { dur: .6, dy: 80, sc: .9 }); show('k1', t, 114.52);
  // L
  scene('sL', t, 115.6, 126.9);
  show('lav', t, 115.66, { pop: 1, sc: .6 }); show('l0', t, 115.8);
  FL.forEach(([, at], i) => show('fl' + i, t, at, { pop: 1, sc: .6, dy: 0 }));
  show('l1', t, 121.16); show('l2', t, 122.76, { pop: 1, sc: .8 }); show('l3', t, 123.98, { pop: 1, sc: .8 }); show('l4', t, 125.44, { pop: 1, sc: .8 });
  // M
  scene('sM', t, 126.8, 999);
  show('m0', t, 126.88); show('m1', t, 127.02, { pop: 1, sc: .7 }); show('m2', t, 127.5); under('m2u', t, 128.2); show('mcov', t, 128.4, { dy: 30 });
  hud(t);
  caption(t);
};
window.ready = document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode())));
