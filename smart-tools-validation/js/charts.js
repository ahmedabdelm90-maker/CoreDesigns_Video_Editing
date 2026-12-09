/* Lightweight SVG/HTML charts (no external chart lib in preview; production uses Recharts). All values escaped. */
(function () {
  const e = ST.esc; const C = (ST.C = {});
  const PAL = ['#451851', '#AE6B61', '#743F53', '#8c6a94', '#d9b8a5', '#c7a76b', '#5d7d89', '#b9a7c0'];

  C.kpi = (label, value, sub, opt) => { opt = opt || {}; const na = value == null || value === 'غير متاح'; return '<div class="kpi' + (na ? ' na' : '') + '"><small>' + e(label) + '</small><b class="' + (opt.s ? 's' : '') + ' num">' + e(na ? 'غير متاح' : value) + '</b>' + (sub ? '<em>' + e(sub) + '</em>' : '') + '</div>'; };

  // items: [{label, pct, text}]  pct 0..100
  C.bars = (items, o) => {
    o = o || {}; if (!items.length) return '<div class="empty">لا توجد بيانات كافية</div>';
    const max = o.max || Math.max.apply(null, items.map((i) => i.pct || 0).concat([1]));
    return '<div class="bars">' + items.map((i) => '<div class="bar ' + (o.cls || '') + '"><div class="l">' + e(i.label) + '</div><div class="tr"><i style="width:' + Math.max(0, Math.min(100, ((i.pct || 0) / max) * 100)) + '%"></i></div><div class="v num">' + e(i.text != null ? i.text : ST.fp(i.pct)) + '</div></div>').join('') + '</div>';
  };
  C.rankBars = (ranked, o) => C.bars(ranked.map((x) => ({ label: x.label, pct: x.pct, text: x.count + ' • ' + ST.fp(x.pct) })), o);

  C.donut = (items) => {
    const tot = items.reduce((s, i) => s + i.value, 0); if (!tot) return '<div class="empty">لا توجد بيانات كافية</div>';
    let off = 0; const R = 54, CI = 2 * Math.PI * R;
    const arcs = items.map((i, k) => { const len = (i.value / tot) * CI; const s = '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + PAL[k % PAL.length] + '" stroke-width="22" stroke-dasharray="' + len + ' ' + (CI - len) + '" stroke-dashoffset="' + -off + '" transform="rotate(-90 70 70)"/>'; off += len; return s; }).join('');
    return '<div class="donut"><svg viewBox="0 0 140 140" role="img" aria-label="Donut chart">' + arcs + '<text x="70" y="68" text-anchor="middle" font-size="22" font-weight="700" fill="#451851">' + tot + '</text><text x="70" y="86" text-anchor="middle" font-size="10" fill="#6d6272">مشارك</text></svg><div class="legend">' +
      items.map((i, k) => '<div><i style="background:' + PAL[k % PAL.length] + '"></i>' + e(i.label) + '<span class="num">' + i.value + ' • ' + ST.fp((i.value / tot) * 100) + '</span></div>').join('') + '</div></div>';
  };

  C.line = (pts, o) => {
    o = o || {}; const W = 600, H = 190, pl = 30, pr = 10, pt = 14, pb = 28;
    const max = Math.max.apply(null, pts.map((p) => Math.max(p.y, o.second ? p.started : 0)).concat([1]));
    if (!pts.some((p) => p.y > 0 || (o.second && p.started > 0))) return '<div class="empty">لا توجد مشاركات في هذه الفترة</div>';
    const x = (i) => pl + (i * (W - pl - pr)) / Math.max(1, pts.length - 1), y = (v) => H - pb - (v / max) * (H - pb - pt);
    const path = (k) => pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join(' ');
    let g = ''; for (let i = 0; i <= 3; i++) { const v = (max * i) / 3; g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#efe6d9"/><text x="' + (pl - 6) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#8a7f8f">' + Math.round(v) + '</text>'; }
    const step = Math.ceil(pts.length / 6); const xl = pts.map((p, i) => (i % step === 0 ? '<text x="' + x(i) + '" y="' + (H - 8) + '" font-size="10" text-anchor="middle" fill="#8a7f8f">' + e(p.label) + '</text>' : '')).join('');
    return '<div class="line"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Line chart">' + g + xl +
      (o.second ? '<path d="' + path('started') + '" fill="none" stroke="#AE6B61" stroke-width="2" stroke-dasharray="4 3"/>' : '') +
      '<path d="' + path('y') + ' L' + x(pts.length - 1) + ' ' + (H - pb) + ' L' + x(0) + ' ' + (H - pb) + ' Z" fill="rgba(69,24,81,.08)"/><path d="' + path('y') + '" fill="none" stroke="#451851" stroke-width="2.5"/>' +
      pts.map((p, i) => '<circle cx="' + x(i) + '" cy="' + y(p.y) + '" r="3" fill="#451851"><title>' + e(p.label) + ': ' + p.y + '</title></circle>').join('') + '</svg>' +
      (o.second ? '<div class="sticky-sub">— مكتمل &nbsp; ┅ بدأ الاستطلاع</div>' : '') + '</div>';
  };

  C.funnel = (steps) => {
    const max = Math.max.apply(null, steps.map((s) => s.v).concat([1]));
    return '<div class="fun">' + steps.map((s, i) => '<div style="width:' + Math.max(28, (s.v / max) * 100) + '%;opacity:' + (1 - i * 0.12) + '">' + e(s.label) + ' — <b class="num">' + s.v + '</b>' + (i && steps[i - 1].v ? ' <small>(' + ST.fp(ST.pct(s.v, steps[i - 1].v)) + ' من السابق)</small>' : '') + '</div>').join('') + '</div>';
  };

  // heat matrix from ST.A.matrix output
  C.heat = (m, o) => {
    o = o || {}; if (!m.rows.length) return '<div class="empty">لا توجد بيانات كافية</div>';
    let h = '<div class="tw"><table class="tbl heat"><thead><tr><th>' + e(o.corner || '') + '</th>' + m.cols.map((c) => '<th class="c ' + (c.n < ST.A.MIN_N ? 'n-small' : '') + '">' + e(c.label) + '<br><small>n=' + c.n + (c.n < ST.A.MIN_N ? ' ⚠' : '') + '</small></th>').join('') + '</tr></thead><tbody>';
    m.rows.forEach((r) => { h += '<tr><td>' + e(r.label) + '</td>' + r.cells.map((c) => { const a = c.pct == null ? 0 : Math.min(1, c.pct / (o.scale || 60)); const small = c.n < ST.A.MIN_N; return '<td class="h ' + (small ? 'n-small' : '') + '" style="background:rgba(174,107,97,' + (a * 0.55).toFixed(2) + ');color:' + (a > 0.75 ? '#241D26' : 'inherit') + '" title="' + c.count + ' من ' + c.n + '">' + (c.pct == null ? '—' : c.pct.toFixed(0) + '%') + '</td>'; }).join('') + '</tr>'; });
    return h + '</tbody></table></div><div class="sticky-sub mt">⚠ = عينة أقل من ' + ST.A.MIN_N + ' مشاركين — تُقرأ كإشارة فقط. النسبة = من أجابوا داخل نفس الشريحة.</div>';
  };

  // generic table from {headers, rows}
  C.table = (t, o) => {
    o = o || {}; if (!t.rows.length) return '<div class="empty">لا توجد بيانات</div>';
    return '<div class="tw"><table class="tbl"><thead><tr>' + t.headers.map((h) => '<th>' + e(h) + '</th>').join('') + '</tr></thead><tbody>' + t.rows.map((r) => '<tr>' + r.map((c) => '<td class="num">' + e(ST.A.T.cellText(c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  };

  C.lowN = (n) => (n < ST.A.MIN_N ? '<div class="warnbox"><i data-lucide="alert-triangle"></i><div>حجم العينة ' + n + ' فقط (أقل من ' + ST.A.MIN_N + '). النتائج استرشادية ولا تُبنى عليها قرارات.</div></div>' : '');
})();
