/* Analytics engine — every number is computed from responses. No hard-coded results. Missing → null → "غير متاح". */
(function () {
  const A = (ST.A = {});
  const L = (q, o) => ST.store.optLabel(q, o);
  A.MIN_N = 10; // below this, comparisons are flagged as small samples

  A.validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());
  A.normPhone = (p) => String(p || '').replace(/[\s\-()]/g, '');
  A.validPhone = (p) => /^\+\d{8,15}$/.test(A.normPhone(p));
  A.validContact = (r) => !!(r.contact && (A.validPhone(r.contact.whatsapp) || A.validEmail(r.contact.email)));
  A.canContact = (r) => !!(r.contact && r.contact.consent && A.validContact(r));
  A.interested = (r) => ST.INTERESTED.includes(r.answers.q11);
  A.isDone = (r) => r.status === 'complete';
  A.done = (rs) => rs.filter(A.isDone);
  A.at = (r) => r.completedAt || r.startedAt;

  A.defaultFilters = () => ({ period: 'all', from: '', to: '', role: '', clients: '', source: '', beta: '', price: '' });
  A.filtersText = (F) => {
    const p = [];
    const pl = { today: 'اليوم', 7: 'آخر 7 أيام', 30: 'آخر 30 يومًا', custom: 'فترة مخصصة ' + (F.from || '…') + ' → ' + (F.to || '…') };
    if (F.period !== 'all') p.push('الفترة: ' + pl[F.period]);
    if (F.role) p.push('طبيعة العمل: ' + L('q1', F.role));
    if (F.clients) p.push('عدد العملاء: ' + L('q2', F.clients));
    if (F.source) p.push('المصدر: ' + (ST.CHANNELS.find((c) => c[0] === F.source) || [0, F.source])[1]);
    if (F.beta) p.push('الاهتمام بالتجربة: ' + { yes: 'نعم', maybe: 'ربما', no: 'لا' }[F.beta]);
    if (F.price) p.push('النطاق السعري: ' + L('q10', F.price));
    return p.length ? p.join(' | ') : 'بدون فلاتر';
  };

  // returns sessions (complete + incomplete) after demo-hide and filters
  A.filterAll = (all, F, settings) => {
    const now = Date.now(); const sod = new Date(); sod.setHours(0, 0, 0, 0);
    let from = 0, to = Infinity;
    if (F.period === 'today') from = sod.getTime();
    else if (F.period === '7') from = now - 7 * 86400000;
    else if (F.period === '30') from = now - 30 * 86400000;
    else if (F.period === 'custom') { if (F.from) from = new Date(F.from + 'T00:00:00').getTime(); if (F.to) to = new Date(F.to + 'T23:59:59').getTime(); }
    return all.filter((r) => {
      if (settings && settings.hideDemo && r.demo) return false;
      const t = A.at(r); if (t < from || t > to) return false;
      const a = r.answers;
      if (F.role && a.q1 !== F.role) return false;
      if (F.clients && a.q2 !== F.clients) return false;
      if (F.source && r.source !== F.source) return false;
      if (F.price && a.q10 !== F.price) return false;
      if (F.beta === 'yes' && !A.interested(r)) return false;
      if (F.beta === 'maybe' && a.q11 !== 'maybe') return false;
      if (F.beta === 'no' && a.q11 !== 'no') return false;
      return true;
    });
  };

  // ---- distributions
  A.dist = (rs, qid) => {
    const ans = rs.filter((r) => ST.has(r.answers[qid])); const counts = {};
    ans.forEach((r) => { const v = r.answers[qid]; (Array.isArray(v) ? v : [v]).forEach((x) => { counts[x] = (counts[x] || 0) + 1; }); });
    return { n: ans.length, counts };
  };
  A.ranked = (rs, qid, opts) => {
    opts = opts || {}; const d = A.dist(rs, qid); const ex = opts.exclude || [];
    const ids = Object.keys(d.counts).filter((k) => !ex.includes(k));
    if (opts.all) ST.store.configs().forEach((c) => { const q = c.questions.find((x) => x.id === qid); q && q.options.forEach((o) => { if (!ex.includes(o.id) && !ids.includes(o.id)) ids.push(o.id); }); });
    return ids.map((id) => ({ id, label: L(qid, id), count: d.counts[id] || 0, pct: ST.pct(d.counts[id] || 0, d.n), n: d.n })).sort((a, b) => b.count - a.count);
  };
  A.top = (rs, qid, exclude) => A.ranked(rs, qid, { exclude })[0] || null;
  A.avgRating = (rs) => { const v = rs.map((r) => r.answers.q8).filter((x) => typeof x === 'number' && x >= 1 && x <= 5); return v.length ? { avg: v.reduce((s, x) => s + x, 0) / v.length, n: v.length } : null; };
  A.group = (rs, fn) => rs.filter(fn);
  A.segGroups = () => ST.SEG_IDS.map((id) => ({ id, label: L('q1', id), fn: (r) => r.answers.q1 === id }));
  A.optGroups = (qid, ids) => ids.map((id) => ({ id, label: L(qid, id), fn: (r) => r.answers[qid] === id }));
  A.clientGroups = () => A.optGroups('q2', ['c0', 'c1_3', 'c4_10', 'c11_20', 'c20p']);
  A.hoursGroups = () => A.optGroups('q5', ['h5', 'h5_10', 'h10_20', 'h20_30', 'h30p']);
  A.priceGroups = () => A.optGroups('q10', ['p500', 'p1000', 'p2000', 'depends', 'no']);
  A.ratingGroups = () => [{ id: 'lo', label: 'تقييم 1–3', fn: (r) => r.answers.q8 >= 1 && r.answers.q8 <= 3 }, { id: 'hi', label: 'تقييم 4–5', fn: (r) => r.answers.q8 >= 4 }];

  // matrix of option % within each group (share of group members who answered qid and picked the option)
  A.matrix = (rs, qid, groups, exclude) => {
    const rows = A.ranked(rs, qid, { exclude, all: false });
    const gd = groups.map((g) => { const sub = rs.filter(g.fn); return Object.assign({}, g, { sub, d: A.dist(sub, qid) }); });
    return {
      cols: gd.map((g) => ({ id: g.id, label: g.label, n: g.d.n })),
      rows: rows.map((o) => ({ id: o.id, label: o.label, total: o, cells: gd.map((g) => ({ count: g.d.counts[o.id] || 0, n: g.d.n, pct: ST.pct(g.d.counts[o.id] || 0, g.d.n) })) })),
    };
  };

  // ---- KPIs
  A.kpis = (ss) => {
    const done = A.done(ss); const started = ss.length;
    const durs = done.map((r) => (r.completedAt - r.startedAt) / 1000).filter((x) => x > 0 && isFinite(x));
    const q11 = A.dist(done, 'q11'); const intr = done.filter(A.interested);
    const rating = A.avgRating(done);
    const maybe = done.filter((r) => r.answers.q11 === 'maybe').length;
    return {
      started, complete: done.length, incomplete: started - done.length, rate: ST.pct(done.length, started),
      avgTime: durs.length ? durs.reduce((s, x) => s + x, 0) / durs.length : null,
      interested: intr.length, interestedConsent: intr.filter((r) => r.contact && r.contact.consent).length, interestedValid: intr.filter(A.canContact).length,
      interestRate: ST.pct(intr.length, q11.n), maybe, maybeRate: ST.pct(maybe, q11.n), q11n: q11.n,
      rating, topRole: A.top(done, 'q1'), topPain: A.top(done, 'q4', ['other']), topFeature: A.top(done, 'q7', ['other']), topPrice: A.top(done, 'q10'),
    };
  };

  // ---- time series (completed per day)
  A.series = (ss, days) => {
    const out = []; const sod = new Date(); sod.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const s = sod.getTime() - i * 86400000, e = s + 86400000;
      out.push({ t: s, label: new Date(s).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }), y: ss.filter((r) => A.isDone(r) && A.at(r) >= s && A.at(r) < e).length, started: ss.filter((r) => r.startedAt >= s && r.startedAt < e).length });
    }
    return out;
  };

  // ---- features
  A.features = (rs, priorities) => {
    const r = A.ranked(rs, 'q7', { exclude: ['other'], all: true }); const d = A.dist(rs, 'q7');
    const segs = A.segGroups();
    return r.map((f, i) => {
      const bySeg = segs.map((g) => { const sub = rs.filter(g.fn); const dd = A.dist(sub, 'q7'); return { id: g.id, label: g.label, n: dd.n, pct: ST.pct(dd.counts[f.id] || 0, dd.n) }; }).filter((x) => x.n >= 5 && x.pct != null).sort((a, b) => b.pct - a.pct);
      const p = (priorities && priorities[f.id]) || {};
      return { id: f.id, label: f.label, votes: f.count, pct: f.pct, n: d.n, rank: i + 1, bySeg, effort: p.effort || null, impact: p.impact || null, status: p.status || 'unassigned' };
    });
  };
  A.PRIORITY = [['unassigned', 'غير مصنف'], ['mvp', 'MVP Features'], ['high', 'High Priority'], ['medium', 'Medium Priority'], ['low', 'Low Priority'], ['future', 'Future Features']];

  // ---- pricing estimate (explicit method, never presented as fact)
  A.priceEstimate = (rs) => {
    const d = A.dist(rs, 'q10'); let s = 0, c = 0;
    Object.keys(ST.PRICE_MID).forEach((k) => { s += (d.counts[k] || 0) * ST.PRICE_MID[k]; c += d.counts[k] || 0; });
    return c ? { avg: s / c, n: c, excluded: d.n - c, total: d.n } : null;
  };

  // ---- themes for open text (keyword rules, NOT AI)
  const THEMES = [['تقارير وأداء', ['تقرير', 'تقارير', 'أداء']], ['موافقات العملاء', ['موافق']], ['سياق وذاكرة الـAI', ['AI', 'يفتكر', 'يفهم', 'أسلوب', 'بريف']], ['تنظيم وبيانات ومهام', ['مكان واحد', 'بيانات', 'مهام', 'تقويم', 'تنظيم', 'متابعة']],
    ['سعر وسهولة', ['سعر', 'سهولة', 'بسيط']], ['أفكار وتحليل ومنافسين', ['أفكار', 'زوايا', 'منافس', 'تحليل']], ['خصوصية', ['خصوصية']], ['تكامل مع أدوات', ['تكامل', 'ربط', 'Meta']]];
  A.theme = (t) => { const m = THEMES.filter(([, ks]) => ks.some((k) => String(t).includes(k))).map((x) => x[0]); return m.length ? m : ['غير مصنف']; };
  A.feedback = (rs) => rs.filter((r) => ST.has(r.answers.q12)).map((r) => ({ r, text: r.answers.q12, themes: A.theme(r.answers.q12) }));
  A.themeCounts = (fb) => { const c = {}; fb.forEach((f) => f.themes.forEach((t) => { c[t] = (c[t] || 0) + 1; })); return Object.entries(c).map(([label, count]) => ({ label, count, pct: ST.pct(count, fb.length), n: fb.length })).sort((a, b) => b.count - a.count); };

  // ---- traffic
  A.traffic = (ss) => ST.CHANNELS.map(([id, label]) => {
    const sub = ss.filter((r) => r.source === id); const done = A.done(sub); const k = A.kpis(sub);
    return { id, label, started: sub.length, complete: done.length, rate: ST.pct(done.length, sub.length), interested: k.interested, topRole: A.top(done, 'q1'), topClients: A.top(done, 'q2'), topPrice: A.top(done, 'q10'), priceDist: A.ranked(done, 'q10') };
  });

  // ================= table builders (shared by UI, XLSX and report) =================
  // cell types: string | number | {pct: 0..100|null} | {date: ms}
  const P = (v) => ({ pct: v == null ? null : v });
  const T = (A.T = {});
  T.cellText = (c) => (c && typeof c === 'object' ? (c.pct !== undefined ? ST.fp(c.pct) : c.date !== undefined ? ST.dt(c.date) : '') : c == null || c === '' ? '—' : typeof c === 'number' ? ST.fmt(c, 2) : c);
  T.dist = (rs, qid, ex) => ({ headers: ['الاختيار', 'عدد المشاركين', 'النسبة % من المجيبين'], rows: A.ranked(rs, qid, { exclude: ex }).map((x) => [x.label, x.count, P(x.pct)]), n: A.dist(rs, qid).n });
  T.matrix = (rs, qid, groups, ex, title) => {
    const m = A.matrix(rs, qid, groups, ex);
    return { headers: [title || 'الاختيار'].concat(m.cols.map((c) => c.label + ' (n=' + c.n + ')')), rows: m.rows.map((r) => [r.label].concat(r.cells.map((c) => P(c.pct)))), matrix: m };
  };
  T.audience = (rs) => {
    const rows = A.segGroups().map((g) => {
      const sub = rs.filter(g.fn); const k = A.kpis(sub);
      return [g.label, sub.length, P(ST.pct(sub.length, rs.length)), k.rating ? +k.rating.avg.toFixed(2) : 'غير متاح', P(k.interestRate), (A.top(sub, 'q2') || {}).label || 'غير متاح', (A.top(sub, 'q5') || {}).label || 'غير متاح', (A.top(sub, 'q4', ['other']) || {}).label || 'غير متاح', (A.top(sub, 'q7', ['other']) || {}).label || 'غير متاح', (A.top(sub, 'q10') || {}).label || 'غير متاح'];
    });
    return { headers: ['الشريحة', 'حجم العينة', 'نسبة من العينة', 'متوسط التقييم', 'نسبة الاهتمام بالتجربة', 'عدد العملاء الأشيع', 'الوقت الأسبوعي الأشيع', 'أكثر مشكلة', 'أكثر خاصية', 'أكثر نطاق سعري'], rows };
  };
  T.features = (rs, pr) => {
    const f = A.features(rs, pr); const st = Object.fromEntries(A.PRIORITY);
    return { headers: ['الخاصية', 'عدد الأصوات', 'نسبة الطلب %', 'الترتيب', 'الطلب حسب الشريحة (الأعلى)', 'جهد التنفيذ المقدّر (إدخال يدوي 1–5)', 'الأثر المتوقع (إدخال يدوي 1–5)', 'حالة الأولوية'],
      rows: f.map((x) => [x.label, x.votes, P(x.pct), x.rank, x.bySeg.slice(0, 2).map((s) => s.label + ' ' + s.pct.toFixed(0) + '% (n=' + s.n + ')').join(' • ') || 'غير متاح (عينة صغيرة)', x.effort || 'لم يُقيَّم', x.impact || 'لم يُقيَّم', st[x.status]]), n: f.length ? f[0].n : 0 };
  };
  T.beta = (ss, withContact) => {
    const leads = A.done(ss).filter(A.interested); const stg = Object.fromEntries(ST.STAGES);
    const h = ['Response ID', 'طبيعة العمل', 'عدد العملاء', 'النطاق السعري', 'أهم الخصائص المطلوبة', 'اهتمام بالتجربة', 'موافقة على التواصل', 'وسيلة تواصل صالحة', 'المرحلة', 'الأولوية', 'المسؤول', 'تاريخ التواصل', 'موعد المتابعة', 'Tags'];
    if (withContact) h.push('الاسم', 'الواتساب', 'البريد');
    return { headers: h, rows: leads.map((r) => {
      const row = [r.id, L('q1', r.answers.q1), L('q2', r.answers.q2), r.answers.q10 ? L('q10', r.answers.q10) : 'غير متاح', (r.answers.q7 || []).map((x) => L('q7', x)).join('، '), L('q11', r.answers.q11), r.contact && r.contact.consent ? 'نعم' : 'لا', A.validContact(r) ? 'نعم' : 'لا', stg[r.beta.stage], { high: 'عالية', medium: 'متوسطة', low: 'منخفضة' }[r.beta.priority] || '', r.beta.owner || '', r.beta.contactedAt ? { date: r.beta.contactedAt } : '', r.beta.followUpAt ? { date: r.beta.followUpAt } : '', (r.beta.tags || []).join('، ')];
      if (withContact) { const ok = r.contact && r.contact.consent; row.push(ok ? r.contact.name || '' : 'محجوب (بدون موافقة)', ok ? r.contact.whatsapp || '' : '', ok ? r.contact.email || '' : ''); }
      return row; }) };
  };
  T.traffic = (ss) => ({ headers: ['القناة', 'بدأوا الاستطلاع', 'أكملوا', 'Completion Rate', 'مهتمون بالتجربة', 'أكثر طبيعة عمل', 'أكثر عدد عملاء', 'أكثر نطاق سعري'],
    rows: A.traffic(ss).map((t) => [t.label, t.started, t.complete, P(t.rate), t.interested, t.topRole ? t.topRole.label : 'غير متاح', t.topClients ? t.topClients.label : 'غير متاح', t.topPrice ? t.topPrice.label : 'غير متاح']) });
  T.feedback = (rs) => ({ headers: ['Response ID', 'التاريخ', 'طبيعة العمل', 'الإجابة المفتوحة', 'التصنيف (كلمات مفتاحية)'], rows: A.feedback(rs).map((f) => [f.r.id, { date: A.at(f.r) }, L('q1', f.r.answers.q1), f.text, f.themes.join('، ')]) });
  T.raw = (ss, withContact) => {
    const cfg = ST.store.published().config; const qs = cfg.questions.filter((q) => q.enabled);
    const h = ['Response ID', 'تاريخ التسجيل'].concat(withContact ? ['الاسم', 'اسم الشركة', 'رقم الواتساب', 'البريد الإلكتروني'] : []).concat(['الموافقة على التواصل', 'مصدر المشاركة', 'UTM Source', 'UTM Medium', 'UTM Campaign', 'UTM Content', 'UTM Term', 'Referrer', 'الجهاز', 'مدة الإكمال (ثانية)', 'حالة الاستطلاع', 'إصدار الاستطلاع', 'Demo']).concat(qs.map((q) => q.id.toUpperCase() + ' — ' + q.label));
    const ch = Object.fromEntries(ST.CHANNELS);
    return { headers: h, rows: ss.map((r) => {
      const row = [r.id, { date: A.at(r) }];
      if (withContact) { const c = r.contact || {}; row.push(c.name || '', c.company || '', c.whatsapp || '', c.email || ''); }
      row.push(r.contact && r.contact.consent ? 'نعم' : 'لا', ch[r.source] || r.source, (r.utm || {}).source || '', (r.utm || {}).medium || '', (r.utm || {}).campaign || '', (r.utm || {}).content || '', (r.utm || {}).term || '', r.referrer || '', r.device, r.completedAt ? Math.round((r.completedAt - r.startedAt) / 1000) : '', r.status === 'complete' ? 'مكتمل' : 'غير مكتمل', r.versionId, r.demo ? 'Demo' : '');
      qs.forEach((q) => { const v = r.answers[q.id]; row.push(!ST.has(v) ? '' : q.type === 'rating' ? v : Array.isArray(v) ? v.map((x) => L(q.id, x)).join('، ') : q.type === 'long' || q.type === 'short' ? v : L(q.id, v) + (r.answers[q.id + '_other'] ? ' (' + r.answers[q.id + '_other'] + ')' : '')); });
      return row; }) };
  };

  // ================= Insights (rule-based, not AI) =================
  const JTBD = { brief: 'عندما أستلم عميلًا جديدًا، أريد الحصول على بريف مكتمل وواضح، لأبدأ العمل دون إعادة أسئلة.', understand: 'عندما أبدأ مع بيزنس جديد، أريد فهمه بعمق وبسرعة، لأبني قرارات صحيحة.', scatter: 'عندما تتعدد أدواتي، أريد جمع بيانات كل عميل في مكان واحد، لأتوقف عن البحث والتنقل.',
    research: 'عندما أبني استراتيجية، أريد بحثًا منظمًا عن السوق والمنافسين، لأوفّر ساعات من العمل اليدوي.', audience: 'عندما أخطط للمحتوى، أريد جمهورًا وبرسونا واضحة، لأتحدث بما يهم العميل.', strategy: 'عندما أقدّم خدمة للعميل، أريد بناء استراتيجية متكاملة بخطوات واضحة، لأرفع جودة التسليم.',
    ideas: 'عندما أحتاج أفكارًا جديدة، أريد زوايا تسويقية مبنية على سياق البيزنس، لأتجنب التكرار والعمومية.', diagnose: 'عندما تضعف النتائج، أريد معرفة السبب بسرعة، لأتحرك بقرار مبني على بيانات.', tasks: 'عندما يكبر الفريق، أريد تنظيم المهام والمتابعة، لأضمن التنفيذ دون ضغط.',
    approvals: 'عندما أرسل محتوى للعميل، أريد مسار موافقات واضحًا، لأتوقف عن مطاردة الردود.', reports: 'عندما ينتهي الشهر، أريد تقارير جاهزة ومتابعة للأداء، لأثبت قيمة شغلي للعميل.' };
  const ANGLE = { brief: '"ابدأ كل عميل ببريف مكتمل بدل الرسائل المتفرقة"', scatter: '"كل عملائك… في مساحة واحدة بدل 5 أدوات"', approvals: '"موافقات المحتوى بدون مطاردة العميل على الواتساب"', tasks: '"فريقك ومهامه ومتابعاته في منظومة واحدة"', reports: '"تقارير الأداء جاهزة بدل ليلة التجميع اليدوي"', ideas: '"أفكار وزوايا مبنية على بيزنس عميلك الحقيقي"', strategy: '"من فهم البيزنس إلى الاستراتيجية في مسار واحد"', research: '"بحث منافسين وسوق منظم في ساعات لا أيام"', audience: '"برسونا واضحة تبني عليها كل محتوى"', understand: '"افهم أي بيزنس بعمق من اليوم الأول"', diagnose: '"اعرف لماذا ضعفت النتائج وماذا تفعل بعدها"' };
  const OBJ = { price: 'وضّح القيمة مقابل الوقت الموفَّر، وفكّر في باقات حسب عدد العملاء بدل سعر واحد.', usability: 'قدّم Onboarding مبسطًا ونماذج جاهزة، واختبر سهولة الاستخدام مع المستخدمين الأوائل.', aiaccuracy: 'اعرض مصادر المخرجات وسمح بالمراجعة والتعديل، ولا تعد بنتائج مضمونة.', privacy: 'اشرح بوضوح عزل بيانات كل عميل وسياسة الاحتفاظ والحذف.', integration: 'حدّد التكاملات الأهم (الواتساب، Sheets، Meta) كأولوية بعد الـMVP.', migration: 'جهّز استيراد من Sheets/CSV ومعالج نقل بيانات مبسّط.', enough: 'ركّز على ما لا تغطيه الأدوات الحالية: الترابط وسياق البيزنس.', support: 'خطط لدعم فني واضح أثناء النسخة التجريبية (قناة واتساب/مجتمع).' };
  const CH = Object.fromEntries(ST.CHANNELS);

  A.insights = (rs) => {
    const n = rs.length; const out = []; const cap = n < A.MIN_N ? 'العينة الكلية (' + n + ') أقل من ' + A.MIN_N + ' — لا تُبنى عليها قرارات.' : '';
    const add = (cat, o) => { const nn = o.n == null ? n : o.n; out.push(Object.assign({}, o, { cat, n: nn, ok: nn >= A.MIN_N, limit: ((o.limit || '') + ' ارتباط وليس سببية، والعينة ليست بالضرورة ممثلة للسوق.').trim() })); };
    if (!n) return out;
    const roles = A.ranked(rs, 'q1'); const pains = A.ranked(rs, 'q4', { exclude: ['other'] }); const ai = A.ranked(rs, 'q6', { exclude: ['other', 'none_problem', 'no_ai'] }); const feats = A.ranked(rs, 'q7', { exclude: ['other'] });
    const blk = A.ranked(rs, 'q9', { exclude: ['other', 'none'] }); const k = A.kpis(rs);
    const f = (x) => x.label + ' (' + ST.fp(x.pct) + '، ' + x.count + ' من ' + x.n + ')';
    add('Primary Customer Segments', { title: 'الشرائح الأكثر مشاركة', conclusion: roles.slice(0, 2).map((x) => x.label).join(' و') + ' هما الأكثر مشاركة في العينة.', support: roles.slice(0, 3).map(f).join(' • '), segment: roles[0].label, rec: 'ابدأ بالتواصل واختبار الرسائل مع هذه الشرائح أولًا، مع جمع عينات أكبر من الشرائح الأقل تمثيلًا.', limit: 'المشاركة لا تعني بالضرورة الجاهزية للشراء.' });
    // ICP: segment with highest interest × rating among n>=5
    const segStats = A.segGroups().map((g) => { const sub = rs.filter(g.fn); const kk = A.kpis(sub); return { g, n: sub.length, ir: kk.interestRate, rt: kk.rating && kk.rating.avg }; }).filter((x) => x.n >= 5 && x.ir != null && x.rt);
    if (segStats.length) { const b = segStats.sort((a, c) => c.ir * c.rt - a.ir * a.rt)[0]; add('Ideal Customer Profile Hypotheses', { title: 'فرضية العميل المثالي', conclusion: 'تظهر شريحة «' + b.g.label + '» بأعلى مزيج من الاهتمام بالتجربة (' + ST.fp(b.ir) + ') ومتوسط الفائدة (' + b.rt.toFixed(2) + ' من 5).', support: 'حجم العينة n=' + b.n, n: b.n, segment: b.g.label, rec: 'اعتبرها فرضية ICP أولى وتحقق منها بمقابلات قصيرة قبل الإطلاق.', limit: 'تم استبعاد الشرائح ذات n<5.' }); }
    else add('Ideal Customer Profile Hypotheses', { title: 'فرضية العميل المثالي', conclusion: 'بيانات غير كافية: لا توجد شريحة بحجم عينة ≥ 5.', support: '—', n: 0, segment: '—', rec: 'استمر في جمع الإجابات.', limit: '' });
    const pe = roles.slice(0, 2).map((x) => { const sub = rs.filter((r) => r.answers.q1 === x.id); return { x, sub, c: A.top(sub, 'q2'), p: A.top(sub, 'q4', ['other']), t: A.top(sub, 'q3', ['other']) }; });
    add('Buyer Personas', { title: 'مسودة Buyer Personas', conclusion: pe.map((p) => '«' + p.x.label + '»: يدير غالبًا ' + (p.c ? p.c.label : 'غير متاح') + '، أكثر مشكلة ' + (p.p ? p.p.label : 'غير متاح') + '، أداته الأشيع ' + (p.t ? p.t.label : 'غير متاح')).join(' — '), support: pe.map((p) => p.x.label + ' n=' + p.sub.length).join(' • '), n: Math.min.apply(null, pe.map((p) => p.sub.length)), segment: pe.map((p) => p.x.label).join(' / '), rec: 'حوّلها إلى Personas كاملة بعد مقابلات نوعية.', limit: 'مسودة مبنية على استبيان مغلق فقط.' });
    add('Jobs To Be Done', { title: 'Jobs To Be Done المرتبطة بأكثر المشاكل', conclusion: pains.slice(0, 3).map((p) => JTBD[p.id] || p.label).join(' | '), support: pains.slice(0, 3).map(f).join(' • '), n: pains[0].n, segment: 'الكل', rec: 'اختبر صياغات الـJTBD في رسائل الإعلانات والمقابلات.', limit: 'تكرار المشكلة لا يعني شدتها (لا يقيس الاستبيان الشدة).' });
    add('Key Pain Points', { title: 'أكثر المشاكل تكرارًا', conclusion: pains.slice(0, 3).map((p) => p.label).join(' • '), support: pains.slice(0, 5).map(f).join(' • '), n: pains[0].n, segment: 'الكل', rec: 'ابنِ رسائل القيمة حول المشاكل الأعلى تكرارًا ثم تحقق من شدتها في المقابلات.', limit: 'السؤال محدود بثلاث اختيارات، فالنسب لا تعني شدة.' });
    const aiN = A.dist(rs, 'q6').n; const noai = ST.pct(A.dist(rs, 'q6').counts.no_ai || 0, aiN);
    add('Customer Needs', { title: 'احتياجات مرتبطة بمشاكل الذكاء الاصطناعي', conclusion: ai.length ? 'أكثر مشاكل الـAI: ' + ai.slice(0, 3).map((a) => a.label).join(' • ') : 'لا توجد بيانات كافية عن مشاكل الـAI.', support: ai.slice(0, 4).map(f).join(' • ') + (noai != null ? ' • لا يستخدمون AI: ' + ST.fp(noai) : ''), n: aiN, segment: 'الكل', rec: 'اربط مساعد الـAI بسياق كل عميل (مساحة العمل) للتعامل مع إعادة الشرح والعمومية.', limit: 'الإجابات ذاتية.' });
    add('Product Demand', { title: 'الطلب على الخصائص', conclusion: 'أعلى الخصائص طلبًا: ' + feats.slice(0, 3).map((x) => x.label).join(' • '), support: feats.slice(0, 5).map(f).join(' • ') + ' • الاهتمام بالتجربة ' + ST.fp(k.interestRate) + ' • متوسط الفائدة ' + (k.rating ? k.rating.avg.toFixed(2) : 'غير متاح'), n: feats[0].n, segment: 'الكل', rec: 'استخدم الطلب كمدخل مع تقييم الجهد والأثر (يدويًا) لتحديد الـMVP.', limit: 'نسب الاختيار المتعدد قد يتجاوز مجموعها 100%.' });
    add('Marketing Angles', { title: 'زوايا تسويقية مقترحة', conclusion: pains.slice(0, 3).map((p) => ANGLE[p.id] || '"' + p.label + '"').join(' • '), support: pains.slice(0, 3).map(f).join(' • '), n: pains[0].n, segment: 'الكل', rec: 'اختبر الزوايا في إعلانات صغيرة / منشورات المجتمعات قبل الاعتماد.', limit: 'زوايا مقترحة غير مختبرة.' });
    add('Value Proposition Recommendations', { title: 'توصية Value Proposition', conclusion: 'التركيز على: «' + pains[0].label + '» + «' + (ai[0] ? ai[0].label : 'ربط الذكاء الاصطناعي بسياق البيزنس') + '» ضمن رسالة: أدر أعمالك التسويقية كبيزنس متكامل.', support: f(pains[0]) + (ai[0] ? ' • ' + f(ai[0]) : ''), n: pains[0].n, segment: 'الكل', rec: 'اعرض النظام كمنظومة مترابطة والـAI كطبقة داعمة، وليس كمنتج الذكاء الاصطناعي فقط.', limit: '' });
    add('Objection Handling', { title: 'الاعتراضات المتوقعة', conclusion: blk.length ? blk.slice(0, 3).map((b) => b.label + ' → ' + (OBJ[b.id] || '')).join(' || ') : 'لا توجد اعتراضات كافية للتحليل.', support: blk.slice(0, 4).map(f).join(' • '), n: blk.length ? blk[0].n : 0, segment: 'الكل', rec: 'جهّز ردودًا واضحة في صفحة الإطلاق والمحادثات.', limit: '' });
    add('MVP Priorities', { title: 'أولويات الـMVP المقترحة من الطلب', conclusion: feats.slice(0, 5).map((x) => x.label).join(' • '), support: feats.slice(0, 5).map(f).join(' • '), n: feats[0].n, segment: 'الكل', rec: 'قيّم الجهد والأثر يدويًا من صفحة أولويات الخصائص قبل التثبيت.', limit: 'لا يوجد تقدير للجهد داخل نتائج الاستبيان.' });
    const pr = A.ranked(rs, 'q10'); const prN = pr.length ? pr[0].n : 0; const pd = A.dist(rs, 'q10').counts;
    add('Pricing Hypotheses', { title: 'فرضيات التسعير', conclusion: pr.length ? 'النطاق الأكثر اختيارًا: «' + pr[0].label + '» (' + ST.fp(pr[0].pct) + '). يعتمد على الخصائص/العملاء: ' + ST.fp(ST.pct(pd.depends || 0, prN)) + '، غير مستعد: ' + ST.fp(ST.pct(pd.no || 0, prN)) + '.' : 'لا توجد بيانات تسعير.', support: pr.map(f).join(' • '), n: prN, segment: 'الكل', rec: 'صمّم باقات تجريبية حسب عدد العملاء واختبرها بعرض فعلي — الإجابات ليست مبيعات مؤكدة.', limit: 'نية دفع معلنة وليست دفعًا فعليًا.' });
    add('Product Positioning Recommendations', { title: 'توصية التموضع', conclusion: 'تموضع: «Marketing Business Operating System» — وضوح، سيطرة، نمو' + (noai != null && noai < 20 ? ' — معظم العينة تستخدم الـAI فعلًا، فاجعله طبقة داعمة.' : '.'), support: 'مستخدمو AI: ' + (noai != null ? ST.fp(100 - noai) : 'غير متاح') + ' • أكثر أداة: ' + ((A.top(rs, 'q3', ['other']) || {}).label || 'غير متاح'), n: A.dist(rs, 'q3').n, segment: 'الكل', rec: 'لا تقدمه كـChatbot أو CRM أو أداة مهام فقط.', limit: '' });
    const tr = A.traffic(rs).filter((t) => t.complete >= 5 && t.started >= 5).sort((a, b) => (b.interested / b.complete) - (a.interested / a.complete));
    add('Go-to-Market Recommendations', tr.length ? { title: 'توصية الإطلاق', conclusion: 'أعلى نسبة اهتمام بالتجربة بين المكتملين جاءت من «' + tr[0].label + '» (' + tr[0].interested + ' من ' + tr[0].complete + ').', support: tr.slice(0, 3).map((t) => t.label + ': مكتمل ' + t.complete + '، مهتم ' + t.interested).join(' • '), n: tr[0].complete, segment: tr[0].topRole ? tr[0].topRole.label : '—', rec: 'ركّز الجهد على القناة الأقوى مع متابعة جودة المشاركين، وجرّب قنوات جديدة بروابط UTM مستقلة.', limit: 'القنوات ذات n<5 مستبعدة.' } : { title: 'توصية الإطلاق', conclusion: 'بيانات غير كافية: لا توجد قناة بعينة ≥ 5 مكتملة.', support: '—', n: 0, segment: '—', rec: 'وزّع روابط UTM مختلفة لكل قناة.', limit: '' });
    out.forEach((i) => { if (cap && !i.cap) i.cap = cap; });
    return out;
  };
})();
