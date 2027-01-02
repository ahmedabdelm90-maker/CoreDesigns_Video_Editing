// ---------- B: order stack ----------
for (let i = 0; i < 8; i++) $('stack').insertAdjacentHTML('beforeend', `<div class="mini" id="mk${i}" style="bottom:${40 + i * 62}px">أوردر جديد<i></i></div>`);
// ---------- D: funnel rows ----------
const FR = [[1000, 'أوردر متسجّل', 21.44], [700, 'اتأكد', 23.42], [600, 'اتشحن', 24.80], [500, 'استلم', 26.14]];
const FY = [470, 680, 890, 1100];
FR.forEach(([v, l], i) => $('frows').insertAdjacentHTML('beforeend',
  `<div class="frow" id="fr${i}" style="top:${FY[i]}px"><div class="fill" id="ff${i}"></div><div class="fn" id="fn${i}">0</div><div class="fl">${l}</div></div>`));
const RATES = [['70%', 'تأكيد', '700 ÷ 1000', 28.14], ['≈86%', 'شحن من المؤكد', '600 ÷ 700', 31.22], ['≈83%', 'تسليم من المشحون', '500 ÷ 600', 34.86]];
const LOSS = [['300', 'وقفوا قبل التأكيد', 36.90], ['100', 'قبل الشحن', 38.56], ['100', 'لسه ماستلموش', 39.76]];
RATES.forEach(([p, l, f], i) => $('frows').insertAdjacentHTML('beforeend',
  `<div class="rate" id="ra${i}" style="top:${FY[i] + 118}px">↓ <b>${p}</b> ${l} <span class="small" dir="ltr">(${f})</span></div>`));
LOSS.forEach(([n, l], i) => $('frows').insertAdjacentHTML('beforeend',
  `<div class="loss" id="lo${i}" style="top:${FY[i] + 118}px"><b>−${n}</b> ${l}</div>`));
// ---------- G: 100 open orders ----------
for (let i = 0; i < 100; i++) $('gdots').insertAdjacentHTML('beforeend', `<div class="gd" id="gd${i}" style="left:${(i % 10) * 50 + 7}px;top:${Math.floor(i / 10) * 50 + 7}px"></div>`);
// ---------- J: big journey map ----------
const JL = ['الإعلان', 'التصفح', 'المنتج', 'الأوردر', 'التأكيد', 'الشحن', 'الاستلام'];
const jx = i => 40 + 820 * i / 6;
$('jmap').insertAdjacentHTML('beforeend', `<div style="position:absolute;left:40px;right:40px;top:80px;height:4px;background:rgba(238,223,204,.3)"></div>`);
JL.forEach((l, i) => $('jmap').insertAdjacentHTML('beforeend', `<div class="jn" id="jn${i}" style="right:${jx(i)}px"></div><div class="jl" style="right:${jx(i)}px">${l}</div>`));
$('jpin').style.right = (90 + jx(4)) + 'px'; $('jwhy').style.right = (90 + jx(4)) + 'px';
// ---------- L: audiences ----------
let s2 = 11; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 40; i++) { const a = r2() * 6.283, rr = 60 * Math.sqrt(r2()); $('aud1').insertAdjacentHTML('beforeend', `<i id="au1${i}" style="left:${170 + rr * Math.cos(a)}px;top:${160 + rr * Math.sin(a)}px"></i>`); }
for (let i = 0; i < 40; i++) $('aud2').insertAdjacentHTML('beforeend', `<i id="au2${i}" style="left:${10 + r2() * 310}px;top:${10 + r2() * 300}px;opacity:.75"></i>`);
$('aud1').insertAdjacentHTML('afterbegin', `<div style="position:absolute;left:88px;top:78px;width:180px;height:180px;border-radius:50%;border:3px solid var(--c)"></div>`);
// ---------- HUD ----------
const MAPL = ['الإعلان', 'التصفح', 'المنتج', 'الأوردر', 'التأكيد', 'الشحن', 'الاستلام'];
const MW = 900, mx = i => 30 + (MW - 60) * i / 6;
MAPL.forEach((l, i) => $('mnodes').insertAdjacentHTML('beforeend',
  `<div class="mn" id="mn${i}" style="right:${mx(i)}px"></div><div class="ml" id="ml${i}" style="right:${mx(i)}px">${l}</div>`));
[[3, '1000'], [4, '700'], [5, '600'], [6, '500']].forEach(([i, v]) => $('mnodes').insertAdjacentHTML('beforeend', `<div class="mv" id="mv${i}" style="right:${mx(i)}px">${v}</div>`));
function hud(t) {
  show('hud', t, 0.1, { dy: -16, dur: .5 });
  const lv = Array(7).fill(t >= 20.6 ? 1 : 0);
  const focus = (a, b, nodes) => { if (t >= a && t < b) nodes.forEach(n => lv[n] = 2); };
  focus(14.2, 20.6, [0]); focus(15.32, 20.6, [4]); focus(16.18, 20.6, [5, 6]);
  focus(27.6, 29.0, [4]); focus(29.7, 32.5, [5]); focus(33.2, 36.2, [6]);
  focus(36.9, 38.5, [4]); focus(38.56, 39.7, [5]); focus(39.76, 41.1, [6]);
  focus(47.78, 54.4, [0, 3]); focus(54.5, 59.6, [4]); focus(59.66, 63.2, [5, 6]);
  focus(94.9, 100.5, [4]); focus(109.86, 200, [0]);
  for (let i = 0; i < 7; i++) {
    const n = $('mn' + i), l = $('ml' + i);
    const pulse = t >= 118.9 && i === 0 ? 1 + .25 * Math.abs(Math.sin((t - 118.9) * 4)) : lv[i] === 2 ? 1.15 : 1;
    n.style.borderColor = lv[i] === 2 ? '#B96A4B' : lv[i] === 1 ? '#EEDFCC' : 'rgba(238,223,204,.35)';
    n.style.background = lv[i] === 2 ? '#B96A4B' : lv[i] === 1 ? '#EEDFCC' : '#1c0424';
    n.style.transform = `scale(${pulse})`;
    l.style.color = lv[i] ? (lv[i] === 2 ? '#D4906F' : '#EEDFCC') : 'rgba(238,223,204,.55)';
    l.style.fontWeight = lv[i] ? 700 : 500;
  }
  FR.forEach(([, , at], k) => show('mv' + (k + 3), t, at, { dy: 8, out: 45.3 }));
  $('mprog').style.width = `${(MW - 60) * (t < 20.6 ? 0 : eo(P(t, 21.4, 5)))}px`;
}
// ---------- main ----------
window.render = function (t) {
  $('glow').style.transform = `translate(${Math.sin(t * .23) * 60}px, ${Math.cos(t * .17) * 80}px)`;
  $('grain').style.transform = `translate(${(Math.floor(t * 12) % 4) * -3}px, ${(Math.floor(t * 12) % 3) * -3}px)`;
  const sc = [[0, 5.9], [5.9, 12.9], [12.9, 20.6], [20.6, 41.1], [41.1, 45.4], [45.4, 63.2], [63.2, 68], [68, 73.2], [73.2, 82], [82, 94.2], [94.2, 100.5], [100.5, 109.8], [109.8, 118.9], [118.9, 123]];
  const cur = sc.find(s => t >= s[0] && t < s[1]) || sc[sc.length - 1];
  let z = 1 + .03 * P(t, cur[0], cur[1] - cur[0]);
  for (const b of [0.82, 11.76, 19.78, 41.88, 70.8, 79.72, 95.28, 119.42]) z += .018 * Math.sin(Math.PI * P(t, b, .35));
  $('cam').style.transform = `scale(${z})`;
  // A
  scene('sA', t, 0, 5.9);
  show('a0', t, 0.0); show('a1', t, 0.82, { pop: 1, sc: .7 });
  show('aimg', t, 0.1, { dur: .7, dy: 60, sc: .94 }); $('aimgi').style.transform = `scale(${1.02 + .06 * P(t, 0, 6)})`;
  show('a2', t, 1.62); show('a3', t, 2.76); under('a3u', t, 3.26);
  // B
  scene('sB', t, 5.9, 12.95);
  show('b0', t, 6.0);
  show('bp1', t, 8.0, { dy: 50 }); show('bp2', t, 10.0, { dy: 50 });
  for (let i = 0; i < 8; i++) show('mk' + i, t, 8.7 + i * .09, { dy: -40, dur: .3 });
  show('expl', t, 10.6, { dy: 0 }); show('expt', t, 10.6, { dy: 0 });
  $('pbar').style.transform = `scaleY(${eo(P(t, 10.8, .9))})`;
  show('pgap', t, 11.76, { dy: 0 }); show('pless', t, 11.8, { pop: 1, sc: .6, dy: 0 });
  // C
  scene('sC', t, 12.9, 20.62);
  show('c0', t, 12.92, { out: 16.7 }); show('c0b', t, 16.86, { out: 19.6 });
  [['r1', 14.2], ['r2', 15.32], ['r3', 16.18]].forEach(([id, at]) => {
    show(id, t, at, { dy: 40 }); $(id).style.opacity *= lerp(1, .35, eo(P(t, 17.76, .4)));
  });
  show('c4', t, 19.78, { pop: 1, sc: .8 }); under('c4u', t, 20.06);
  // D
  scene('sD', t, 20.6, 41.2);
  show('d0', t, 20.64, { out: 26.5 }); show('dtag', t, 21.5, { out: 26.5 });
  show('d1', t, 26.7, { out: 36.1 }); show('d2', t, 36.28);
  FR.forEach(([v, , at], i) => {
    show('fr' + i, t, at - .1, { dy: 30 });
    const k = eo(P(t, at, .6));
    $('ff' + i).style.transform = `scaleX(${k * v / 1000})`;
    $('fn' + i).textContent = Math.round(v * k);
  });
  RATES.forEach((r, i) => show('ra' + i, t, r[3], { pop: 1, sc: .7, dy: 0 }));
  LOSS.forEach((r, i) => show('lo' + i, t, r[2], { pop: 1, sc: .7, dy: 0 }));
  // D2
  scene('sD2', t, 41.1, 45.45);
  show('e0', t, 41.88, { pop: 1, sc: .6 }); show('e1', t, 42.3); show('e2', t, 42.72); show('e3', t, 43.98); under('e3u', t, 44.9);
  // E
  scene('sE', t, 45.4, 63.25);
  show('qav', t, 45.46, { pop: 1, sc: .6 }); show('q0', t, 45.6);
  show('q1', t, 47.78, { dy: 40 }); show('q1b', t, 50.9, { dy: 14 });
  show('q2', t, 54.5, { dy: 40 }); show('q3', t, 59.66, { dy: 40 });
  // F
  scene('sF', t, 63.2, 68.05);
  show('f1', t, 63.46, { pop: 1, sc: .85 }); show('fne', t, 65.34, { pop: 1, sc: .4, dy: 0 }); show('f2', t, 66.5, { pop: 1, sc: .85 });
  show('f3', t, 67.24); under('f3u', t, 67.66);
  // G
  scene('sG', t, 68.0, 73.25);
  show('g0', t, 68.06); show('g1', t, 70.58); under('g1s', t, 71.2, .3);
  for (let i = 0; i < 100; i++) {
    const e = $('gd' + i); show(e, t, 68.3 + (i % 10) * .02 + Math.floor(i / 10) * .04, { dy: 0, sc: .3, dur: .3 });
    const pk = Math.sin(Math.PI * P(t, 72.22 + (i % 10) * .03, .5));
    e.style.background = `rgba(185,106,75,${.6 * pk})`;
  }
  show('g2', t, 72.22, { pop: 1, sc: .7 });
  // H
  scene('sH', t, 73.2, 82.05);
  show('h0', t, 73.22); show('htag', t, 76.3);
  show('hb1', t, 76.2, { dy: 30 }); show('hb2', t, 78.46, { dy: 30 });
  const k1 = eo(P(t, 77.2, .8)), k2 = eo(P(t, 79.2, .9));
  $('hf1').style.transform = `scaleY(${k1})`; $('hf2').style.transform = `scaleY(${k2})`;
  $('hn1').style.top = `${620 - 380 * k1 - 80}px`; $('hn2').style.top = `${620 - 570 * k2 - 80}px`;
  $('hn1').textContent = Math.round(1000000 * k1).toLocaleString('en-US'); $('hn2').textContent = Math.round(1500000 * k2).toLocaleString('en-US');
  show('hcur', t, 80.3);
  // I
  scene('sI', t, 82.0, 94.25);
  show('i0', t, 82.0); show('ibox', t, 84.2, { dy: 30 });
  show('i1', t, 85.06); $('iline').style.transform = `scaleX(${eo(P(t, 87.0, .4))})`; show('i2', t, 87.54);
  show('i3', t, 89.74, { pop: 1, sc: .6 }); show('i4', t, 90.62); show('i5', t, 92.62, { pop: 1, sc: .8 });
  // J
  scene('sJ', t, 94.2, 100.6);
  show('j0', t, 94.2); under('j0u', t, 95.28); show('jmap', t, 94.4);
  for (let i = 0; i < 7; i++) { const e = $('jn' + i); const on = t >= 95.28 && i === 4; e.style.background = on ? '#B96A4B' : '#1c0424'; e.style.borderColor = on ? '#B96A4B' : '#EEDFCC'; }
  show('jpin', t, 95.28, { pop: 1, sc: .5, dy: -60 }); show('jwhy', t, 96.9, { dy: 20 });
  show('j1', t, 98.1); under('j1s', t, 99.96, .3); show('j2', t, 100.1, { dur: .3 });
  // K
  scene('sK', t, 100.5, 109.85);
  show('k0', t, 100.58); under('k0u', t, 102.58);
  show('kcov', t, 104.26, { dur: .6, dy: 80, sc: .9 }); show('k1', t, 106.18);
  // L
  scene('sL', t, 109.8, 118.95);
  show('l0', t, 109.86);
  show('l1', t, 112.14, { dy: 40 }); show('lor', t, 114.82, { pop: 1, sc: .5, dy: 0 }); show('l2', t, 114.94, { dy: 40 });
  for (let i = 0; i < 40; i++) { show('au1' + i, t, 113.0 + i * .012, { dy: 0, sc: .2, dur: .25 }); show('au2' + i, t, 116.14 + i * .012, { dy: 0, sc: .2, dur: .25 }); }
  show('l3', t, 116.88); under('l3u', t, 117.66);
  // M
  scene('sM', t, 118.9, 999);
  show('m0', t, 118.96); show('m1', t, 119.42, { pop: 1, sc: .7 }); show('m2', t, 119.7); under('m2u', t, 120.3);
  hud(t);
  caption(t);
};
window.ready = document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode())));
