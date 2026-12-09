/* Admin: shell, auth (demo), filters, overview, responses, shared helpers */
(function () {
  const e = ST.esc, A = ST.A, C = ST.C; const ADM = (ST.adm = { acts: {}, inputs: {}, pages: {} });
  const ic = (n) => '<i data-lucide="' + n + '"></i>';
  const S = () => ST.S.adm;
  const can = (p) => !!(S().auth && ST.ROLES[S().auth.role].p.includes(p));
  const L = (q, o) => ST.store.optLabel(q, o);
  Object.assign(ADM, { S, can, ic });
  ADM.showContact = () => can('contacts') && !S().resp.hideContact;
  ADM.who = () => (S().auth ? S().auth.name : '');
  ADM.chName = (id) => (ST.CHANNELS.find((c) => c[0] === id) || [0, id])[1];

  ADM.NAV = [
    ['overview', 'نظرة عامة', 'layout-dashboard'], ['responses', 'جميع الإجابات', 'table-2'], ['audience', 'تحليل الجمهور', 'users'], ['pains', 'تحليل المشاكل', 'alert-triangle'], ['ai', 'تحليل الذكاء الاصطناعي', 'sparkles'],
    ['features', 'أولويات الخصائص', 'list-checks'], ['pricing', 'تحليل التسعير', 'banknote'], ['beta', 'المستخدمون التجريبيون', 'user-plus'], ['insights', 'Smart Insights', 'lightbulb'], ['traffic', 'مصادر المشاركة و UTM', 'share-2'],
    ['reports', 'التقارير والتصدير', 'file-down'], ['builder', 'إدارة الاستطلاع', 'settings-2', 'builder'], ['settings', 'الإعدادات', 'settings', 'settings'],
  ];
  const NOFILTER = ['builder', 'settings'];

  ADM.cx = () => { const st = ST.store.state; const ss = A.filterAll(st.responses, S().F, st.settings); const rs = A.done(ss); return { st, ss, rs, k: A.kpis(ss), all: st.responses.filter((r) => !(st.settings.hideDemo && r.demo)) }; };
  ADM.exp = async (label, ss, withContact) => {
    if (!can('export')) return ST.toast('دورك لا يملك صلاحية التصدير.', true);
    if (!ss.length) return ST.toast('لا توجد بيانات لتصديرها ضمن هذا النطاق.', true);
    if (!ST.xlsx.available()) return ST.toast('مكتبة ExcelJS لم تُحمَّل (تتطلب اتصالًا بـ cdnjs). التصدير سيعمل عند فتح الصفحة بشكل طبيعي.', true);
    ST.toast('جاري تجهيز ملف Excel…');
    const r = await ST.xlsx.download({ ss, withContact: withContact && can('contacts'), filtersText: A.filtersText(S().F), scopeLabel: label });
    ST.toast(r.msg, !r.ok); if (r.ok) { ST.store.log('export_xlsx', label + ' (' + ss.length + ')', ADM.who()); ST.store.save(); }
  };
  ADM.confirm = (title, body, ok, data, danger, okLabel) => { ST.S.modal = { type: 'confirm', title, body, ok, data, danger, okLabel }; ST.render(true); };
  ADM.acts.modalOk = () => { const m = ST.S.modal; ST.S.modal = null; if (m && m.ok) ADM.acts[m.ok](m.data); ST.render(true); };

  // ---------------- login ----------------
  function login() {
    return '<div class="pub"><div class="brandrow"><div class="logo"><i></i>SMART TOOLS</div><span class="badge demo">Admin</span></div><div class="login"><h1>تسجيل دخول الإدارة</h1><p style="color:var(--mute);font-size:14px;margin-top:4px">لوحة Market Validation — SMART TOOLS</p>' +
      '<div class="fld"><label for="lg_e">البريد الإلكتروني</label><input id="lg_e" class="inp ltr" type="email" autocomplete="username"></div><div class="fld"><label for="lg_p">كلمة المرور</label><input id="lg_p" class="inp ltr" type="password" autocomplete="current-password"></div>' +
      '<div class="cta-row"><button class="btn pri" data-act="adm.loginReal">تسجيل الدخول</button><button class="btn ghost" data-act="adm.forgot">نسيت كلمة المرور؟</button></div>' +
      '<div class="warnbox">' + ic('lock') + '<div>المصادقة الحقيقية (Supabase Auth + RLS) غير متصلة في المعاينة، لذلك لا يتم قبول بريد/كلمة مرور هنا. استخدم الدخول التجريبي أدناه.</div></div>' +
      '<h3 style="margin-top:22px;font-size:15px;color:var(--p)">' + ic('flask-conical') + ' Demo Admin Access <span class="badge demo">للمعاينة فقط — يُعطَّل في الإنتاج</span></h3><div class="roles">' +
      Object.entries(ST.ROLES).map(([id, r]) => '<button data-act="adm.demoLogin" data-a="' + id + '"><span><b>' + e(r.label) + '</b><small>' + e(r.desc) + '</small></span>' + ic('log-in') + '</button>').join('') + '</div></div></div>';
  }
  ADM.acts.loginReal = () => ST.toast('تسجيل الدخول الحقيقي يتطلب Supabase Auth — غير متصل في المعاينة. استخدم Demo Admin Access.', true);
  ADM.acts.forgot = () => ST.toast('استعادة كلمة المرور تعتمد على Supabase Auth (بريد إلكتروني) — غير متاحة في المعاينة.', true);
  ADM.acts.demoLogin = (el) => { S().auth = { role: el.dataset.a, name: 'Demo ' + ST.ROLES[el.dataset.a].label }; S().page = 'overview'; ST.render(true); };
  ADM.acts.logout = () => { S().auth = null; S().mobileSide = false; ST.render(true); };
  ADM.acts.go = (el) => { S().page = el.dataset.a; S().mobileSide = false; S().filtersOpen = false; S().drawer = null; ST.S.drawer = null; ST.render(true); window.scrollTo({ top: 0 }); };
  ADM.acts.toggleSide = () => { S().col = !S().col; ST.render(true); };
  ADM.acts.mobileSide = () => { S().mobileSide = !S().mobileSide; ST.render(true); };
  ADM.acts.toggleFilters = () => { S().filtersOpen = !S().filtersOpen; ST.render(true); };
  ADM.acts.resetFilters = () => { S().F = A.defaultFilters(); ST.render(true); };
  ADM.inputs.filter = (el) => { S().F[el.dataset.a] = el.value; S().resp.page = 1; ST.render(true); };

  // ---------------- shell ----------------
  ADM.view = () => {
    if (!S().auth) return login();
    const nav = ADM.NAV.filter((n) => can(n[3] || 'read')); const pg = S().page; const meta = ADM.NAV.find((n) => n[0] === pg) || ADM.NAV[0];
    const allowed = can(meta[3] || 'read'); const cx = ADM.cx();
    const side = '<aside class="side ' + (S().col ? 'col' : '') + (S().mobileSide ? ' open' : '') + '"><div class="sh"><b>SMART TOOLS</b><button class="ic" data-act="adm.toggleSide" aria-label="طي القائمة">' + ic(S().col ? 'chevrons-left' : 'chevrons-right') + '</button></div><nav>' +
      nav.map((n) => '<button class="' + (pg === n[0] ? 'on' : '') + '" data-act="adm.go" data-a="' + n[0] + '" title="' + e(n[1]) + '">' + ic(n[2]) + '<span>' + e(n[1]) + '</span></button>').join('') + '</nav><div class="who"><b>' + e(S().auth.name) + '</b>' + e(ST.ROLES[S().auth.role].desc) + '<br><button class="btn ghost sm" style="color:var(--cream);margin-top:6px;padding-inline:0" data-act="adm.logout">' + ic('log-out') + ' تسجيل الخروج</button></div></aside>';
    const body = !allowed ? unauthorized() : (ADM.pages[pg] || (() => ''))(cx);
    const demoN = cx.ss.filter((r) => r.demo).length;
    return '<div class="adm">' + side + '<main class="main"><div class="top"><div style="display:flex;gap:10px;align-items:flex-start"><button class="btn sec sm menu-btn" data-act="adm.mobileSide" aria-label="القائمة">' + ic('menu') + '</button><div><h1>' + e(meta[1]) + '</h1><p>' + e(DESC[pg] || '') + '</p></div></div><div class="chips">' +
      (demoN ? '<span class="badge demo">' + ic('flask-conical') + ' يحتوي على Demo Data (' + demoN + ')</span>' : '') + '<span class="badge">' + e(ST.ROLES[S().auth.role].label) + '</span></div></div>' +
      (allowed && !NOFILTER.includes(pg) ? fbar() : '') + body + '</main></div>';
  };
  const DESC = {
    overview: 'مؤشرات الأداء الرئيسية للاستطلاع — تُحسب مباشرة من الإجابات.', responses: 'إدارة كل المشاركات: بحث، فلترة، تفاصيل، حذف وتصدير.', audience: 'من هم المشاركون؟ قارن الشرائح مع إظهار حجم العينة.', pains: 'ما المشاكل التي يتكرر ذكرها؟ (التكرار لا يعني الشدة).',
    ai: 'مشاكل استخدام الذكاء الاصطناعي وعلاقتها بالخصائص المطلوبة.', features: 'حوّل الطلب إلى Roadmap — الجهد والأثر تقييم يدوي من الإدارة.', pricing: 'نوايا الدفع المعلنة — ليست مبيعات مؤكدة.', beta: 'CRM مصغّر للمهتمين بالتجربة.',
    insights: 'استنتاجات Rule-Based محسوبة من البيانات (ليست ذكاءً اصطناعيًا).', traffic: 'تتبع مصادر المشاركة ومولّد روابط UTM.', reports: 'معاينة التقارير وتصديرها.', builder: 'إدارة الاستطلاع بالكامل دون تعديل الكود.', settings: 'الخصوصية، الأدوار، سجل التدقيق.',
  };
  function unauthorized() { return '<div class="card" style="text-align:center;padding:50px 20px">' + ic('shield-x') + '<h2 style="color:var(--p);margin-top:10px">ليست لديك صلاحية الوصول لهذه الصفحة</h2><p style="color:var(--mute)">دورك الحالي: ' + e(ST.ROLES[S().auth.role].label) + '. الحماية الفعلية في الإنتاج تتم عبر RLS على الخادم وليس بإخفاء الأزرار.</p></div>'; }

  function fbar() {
    const F = S().F; const c = ST.store.published().config;
    const sel = (k, label, opts) => '<div class="f"><span>' + label + '</span><select data-change="adm.filter" data-a="' + k + '"><option value="">الكل</option>' + opts.map((o) => '<option value="' + e(o[0]) + '" ' + (F[k] === o[0] ? 'selected' : '') + '>' + e(o[1]) + '</option>').join('') + '</select></div>';
    const q = (id, ex) => (c.questions.find((x) => x.id === id) || { options: [] }).options.filter((o) => !ex || !o.other).map((o) => [o.id, o.label]);
    return '<div class="fbar ' + (S().filtersOpen ? 'open' : '') + '"><button class="btn sec sm tog" data-act="adm.toggleFilters">' + ic('sliders-horizontal') + ' الفلاتر</button><div class="f"><span>الفترة</span><select data-change="adm.filter" data-a="period">' + [['all', 'جميع الفترات'], ['today', 'اليوم'], ['7', 'آخر 7 أيام'], ['30', 'آخر 30 يومًا'], ['custom', 'فترة مخصصة']].map((o) => '<option value="' + o[0] + '" ' + (F.period === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      (F.period === 'custom' ? '<div class="f"><span>من</span><input type="date" value="' + e(F.from) + '" data-change="adm.filter" data-a="from"></div><div class="f"><span>إلى</span><input type="date" value="' + e(F.to) + '" data-change="adm.filter" data-a="to"></div>' : '') +
      sel('role', 'طبيعة العمل', q('q1')) + sel('clients', 'عدد العملاء', q('q2')) + sel('source', 'مصدر المشاركة', ST.CHANNELS) + sel('beta', 'الاهتمام بالتجربة', [['yes', 'نعم'], ['maybe', 'ربما'], ['no', 'لا']]) + sel('price', 'النطاق السعري', q('q10')) +
      '<button class="btn ghost sm" data-act="adm.resetFilters">إعادة ضبط</button></div>';
  }

  // ---------------- overview ----------------
  ADM.pages.overview = (cx) => {
    const k = cx.k, rs = cx.rs; const rt = k.rating;
    if (!cx.ss.length) return '<div class="empty">لا توجد مشاركات ضمن الفلاتر الحالية.</div>';
    const kp = [
      C.kpi('إجمالي المشاركين (بدأوا)', k.started), C.kpi('الاستطلاعات المكتملة', k.complete), C.kpi('غير المكتملة', k.incomplete), C.kpi('Completion Rate', ST.fp(k.rate), k.complete + ' ÷ ' + k.started), C.kpi('متوسط وقت الإكمال', k.avgTime == null ? null : ST.dur(k.avgTime)),
      C.kpi('المهتمون بالتجربة', k.interested, 'نعم (إجابتان)'), C.kpi('مهتمون وافقوا على التواصل', k.interestedConsent, k.interestedValid + ' بوسيلة صالحة'), C.kpi('نسبة المهتمين', ST.fp(k.interestRate), 'ربما: ' + k.maybe + ' (' + ST.fp(k.maybeRate) + ')'),
      C.kpi('متوسط تقييم الفائدة', rt ? ST.r5(rt.avg) : null, rt ? 'n=' + rt.n : ''), C.kpi('أكثر شريحة مشاركة', k.topRole && k.topRole.label, k.topRole && ST.fp(k.topRole.pct), { s: 1 }), C.kpi('أكثر مشكلة تكرارًا', k.topPain && k.topPain.label, k.topPain && ST.fp(k.topPain.pct), { s: 1 }),
      C.kpi('أكثر خاصية مطلوبة', k.topFeature && k.topFeature.label, k.topFeature && ST.fp(k.topFeature.pct), { s: 1 }), C.kpi('أكثر نطاق سعري اختيارًا', k.topPrice && k.topPrice.label, k.topPrice && ST.fp(k.topPrice.pct), { s: 1 })];
    const segI = A.segGroups().map((g) => { const sub = rs.filter(g.fn); const kk = A.kpis(sub); return { label: g.label + ' (n=' + sub.length + ')', pct: kk.interestRate, text: ST.fp(kk.interestRate) }; }).filter((x) => x.pct != null);
    const recent = cx.ss.slice().sort((a, b) => A.at(b) - A.at(a)).slice(0, 6);
    return '<div class="kpis">' + kp.join('') + '</div>' + C.lowN(rs.length) +
      '<div class="g2"><div class="card"><h3>المشاركات عبر الزمن (آخر 30 يومًا)</h3><div class="sub">مكتمل مقابل بدأ الاستطلاع</div>' + C.line(A.series(cx.ss, 30), { second: true }) + '</div>' +
      '<div class="card"><h3>قمع المشاركة</h3><div class="sub">من بدأ الاستطلاع إلى وسيلة تواصل صالحة بموافقة</div>' + C.funnel([{ label: 'بدأوا', v: k.started }, { label: 'أكملوا', v: k.complete }, { label: 'مهتمون بالتجربة', v: k.interested }, { label: 'وافقوا على التواصل', v: k.interestedConsent }, { label: 'وسيلة تواصل صالحة', v: k.interestedValid }]) + '</div></div>' +
      '<div class="g3"><div class="card"><h3>توزيع طبيعة العمل</h3><div class="sub">n=' + A.dist(rs, 'q1').n + '</div>' + C.donut(A.ranked(rs, 'q1').map((x) => ({ label: x.label, value: x.count }))) + '</div>' +
      '<div class="card"><h3>أكثر المشاكل تكرارًا</h3><div class="sub">اختيار متعدد — قد يتجاوز المجموع 100%</div>' + C.rankBars(A.ranked(rs, 'q4', { exclude: ['other'] }).slice(0, 6)) + '</div>' +
      '<div class="card"><h3>أكثر الخصائص طلبًا</h3><div class="sub">اختيار متعدد — حد أقصى 5</div>' + C.rankBars(A.ranked(rs, 'q7', { exclude: ['other'] }).slice(0, 6), { cls: 't2' }) + '</div></div>' +
      '<div class="g2"><div class="card"><h3>مقارنة: نسبة الاهتمام بالتجربة حسب الشريحة</h3><div class="sub">الشرائح ذات العينة الصغيرة تُقرأ بحذر</div>' + C.bars(segI) + '</div><div class="card"><h3>أحدث المشاركات</h3><div class="tw"><table class="tbl"><thead><tr><th>ID</th><th>التاريخ</th><th>الشريحة</th><th>الحالة</th></tr></thead><tbody>' +
      recent.map((r) => '<tr><td><a href="#" data-act="adm.openResp" data-a="' + r.id + '">' + r.id + '</a></td><td>' + e(ST.dt(A.at(r))) + '</td><td>' + e(r.answers.q1 ? L('q1', r.answers.q1) : '—') + '</td><td>' + statusBadge(r) + '</td></tr>').join('') + '</tbody></table></div></div></div>';
  };
  const statusBadge = (r) => '<span class="badge ' + (r.status === 'complete' ? 'ok' : 'mute') + '">' + (r.status === 'complete' ? 'مكتمل' : 'غير مكتمل') + '</span>' + (r.demo ? ' <span class="badge demo">Demo</span>' : '');
  ADM.statusBadge = statusBadge;

  // ---------------- responses ----------------
  const COLS = [['id', 'Response ID'], ['at', 'تاريخ التسجيل'], ['name', 'الاسم'], ['role', 'طبيعة العمل'], ['clients', 'عدد العملاء'], ['rating', 'تقييم الفائدة'], ['price', 'النطاق السعري'], ['beta', 'الاهتمام بالتجربة'], ['wa', 'الواتساب'], ['mail', 'البريد'], ['consent', 'موافقة التواصل'], ['src', 'المصدر'], ['status', 'الحالة']];
  const ORD = { clients: ['c0', 'c1_3', 'c4_10', 'c11_20', 'c20p'], price: ['p500', 'p1000', 'p2000', 'depends', 'no'] };
  function getter(k, r) { const a = r.answers; const c = r.contact || {}; return { id: r.id, at: A.at(r), name: c.name || '', role: a.q1 ? L('q1', a.q1) : '', clients: ORD.clients.indexOf(a.q2), rating: a.q8 || 0, price: ORD.price.indexOf(a.q10), beta: a.q11 || '', wa: c.whatsapp || '', mail: c.email || '', consent: c.consent ? 1 : 0, src: r.source, status: r.status }[k]; }
  function respRows(cx) {
    const R = S().resp; const q = R.q.trim().toLowerCase(); const sc = ADM.showContact();
    let rows = cx.ss.filter((r) => (!R.status || r.status === R.status) && (!R.consent || (R.consent === 'yes') === !!(r.contact && r.contact.consent)));
    if (q) rows = rows.filter((r) => [r.id, r.answers.q12, sc && r.contact && [r.contact.name, r.contact.company, r.contact.email, r.contact.whatsapp].join(' '), r.answers.q1 && L('q1', r.answers.q1)].join(' ').toLowerCase().includes(q));
    rows.sort((a, b) => { const x = getter(R.sort, a), y = getter(R.sort, b); return (x > y ? 1 : x < y ? -1 : 0) * R.dir; });
    return rows;
  }
  ADM.pages.responses = (cx) => {
    const R = S().resp; const rows = respRows(cx); const PS = 10; const pages = Math.max(1, Math.ceil(rows.length / PS)); R.page = Math.min(R.page, pages); const pg = rows.slice((R.page - 1) * PS, R.page * PS); const sc = ADM.showContact();
    const m = (v) => (sc ? e(v || '—') : '<span style="color:var(--mute)">••••</span>');
    const allSel = pg.length && pg.every((r) => R.sel.includes(r.id));
    return '<div class="card"><div class="tools"><input id="rs_q" class="inp" placeholder="بحث: ID، اسم، نص…" value="' + e(R.q) + '" data-input="adm.rq">' +
      '<select data-change="adm.rstat"><option value="">كل الحالات</option><option value="complete" ' + (R.status === 'complete' ? 'selected' : '') + '>مكتمل</option><option value="incomplete" ' + (R.status === 'incomplete' ? 'selected' : '') + '>غير مكتمل</option></select>' +
      '<select data-change="adm.rcons"><option value="">الموافقة: الكل</option><option value="yes" ' + (R.consent === 'yes' ? 'selected' : '') + '>وافق على التواصل</option><option value="no" ' + (R.consent === 'no' ? 'selected' : '') + '>لم يوافق</option></select>' +
      '<button class="btn sec sm" data-act="adm.hideContact">' + ic(R.hideContact ? 'eye' : 'eye-off') + (R.hideContact ? ' إظهار بيانات التواصل' : ' إخفاء بيانات التواصل') + '</button>' + (!can('contacts') ? '<span class="badge warn">' + ic('lock') + ' بيانات التواصل غير متاحة لدورك</span>' : '') + '</div>' +
      '<div class="tools"><button class="btn sec sm" data-act="adm.expSel" ' + (R.sel.length ? '' : 'disabled') + '>' + ic('download') + ' تصدير المحدد (' + R.sel.length + ')</button><button class="btn sec sm" data-act="adm.expFil">' + ic('download') + ' تصدير المفلتر (' + rows.length + ')</button><button class="btn sec sm" data-act="adm.expAll">' + ic('download') + ' تصدير الكل</button>' +
      (can('delete') ? '<button class="btn dan sm" data-act="adm.delSel" ' + (R.sel.length ? '' : 'disabled') + '>' + ic('trash-2') + ' حذف المحدد</button>' : '') + '</div>' +
      '<div class="tw"><table class="tbl"><thead><tr><th><input type="checkbox" ' + (allSel ? 'checked' : '') + ' data-change="adm.rselAll" aria-label="تحديد الصفحة"></th>' + COLS.map((c) => '<th class="sortable" data-act="adm.rsort" data-a="' + c[0] + '">' + c[1] + (R.sort === c[0] ? (R.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '<th></th></tr></thead><tbody>' +
      (pg.length ? pg.map((r) => { const a = r.answers, c = r.contact || {}; return '<tr class="' + (R.sel.includes(r.id) ? 'sel' : '') + '"><td><input type="checkbox" ' + (R.sel.includes(r.id) ? 'checked' : '') + ' data-change="adm.rsel" data-a="' + r.id + '" aria-label="تحديد"></td><td><a href="#" data-act="adm.openResp" data-a="' + r.id + '">' + r.id + '</a></td><td>' + e(ST.dt(A.at(r))) + '</td><td>' + m(c.name) + '</td><td>' + e(a.q1 ? L('q1', a.q1) : '—') + '</td><td>' + e(a.q2 ? L('q2', a.q2) : '—') + '</td><td class="c">' + (a.q8 || '—') + '</td><td>' + e(a.q10 ? L('q10', a.q10) : '—') + '</td><td>' + e(a.q11 ? L('q11', a.q11) : '—') + '</td><td class="ltr">' + m(c.whatsapp) + '</td><td class="ltr">' + m(c.email) + '</td><td class="c">' + (c.consent ? '✓' : '—') + '</td><td>' + e(ADM.chName(r.source)) + '</td><td>' + statusBadge(r) + '</td><td><button class="btn ghost sm" data-act="adm.openResp" data-a="' + r.id + '">عرض</button></td></tr>'; }).join('') : '<tr><td colspan="16"><div class="empty">لا توجد نتائج مطابقة</div></td></tr>') + '</tbody></table></div>' +
      '<div class="pager"><span>' + rows.length + ' نتيجة • صفحة ' + R.page + ' من ' + pages + '</span><span><button class="btn sec sm" data-act="adm.rpage" data-a="-1" ' + (R.page <= 1 ? 'disabled' : '') + '>السابق</button> <button class="btn sec sm" data-act="adm.rpage" data-a="1" ' + (R.page >= pages ? 'disabled' : '') + '>التالي</button></span></div></div>';
  };
  ADM.inputs.rq = (el) => { S().resp.q = el.value; S().resp.page = 1; ST.render(true); };
  ADM.inputs.rstat = (el) => { S().resp.status = el.value; S().resp.page = 1; ST.render(true); };
  ADM.inputs.rcons = (el) => { S().resp.consent = el.value; S().resp.page = 1; ST.render(true); };
  ADM.inputs.rsel = (el) => { const s = S().resp.sel; const i = s.indexOf(el.dataset.a); if (el.checked && i < 0) s.push(el.dataset.a); if (!el.checked && i >= 0) s.splice(i, 1); ST.render(true); };
  ADM.inputs.rselAll = (el) => { const cx = ADM.cx(); const R = S().resp; const PS = 10; const pg = respRows(cx).slice((R.page - 1) * PS, R.page * PS).map((r) => r.id); R.sel = el.checked ? Array.from(new Set(R.sel.concat(pg))) : R.sel.filter((x) => !pg.includes(x)); ST.render(true); };
  ADM.acts.rsort = (el) => { const R = S().resp; const k = el.dataset.a; if (R.sort === k) R.dir *= -1; else { R.sort = k; R.dir = 1; } ST.render(true); };
  ADM.acts.rpage = (el) => { S().resp.page += +el.dataset.a; ST.render(true); };
  ADM.acts.hideContact = () => { S().resp.hideContact = !S().resp.hideContact; ST.render(true); };
  ADM.acts.expSel = () => { const R = S().resp; const cx = ADM.cx(); ADM.exp('المشاركات المحددة', cx.all.filter((r) => R.sel.includes(r.id)), ADM.showContact()); };
  ADM.acts.expFil = () => { const cx = ADM.cx(); ADM.exp('البيانات المفلترة', respRows(cx), ADM.showContact()); };
  ADM.acts.expAll = () => { const cx = ADM.cx(); ADM.exp('جميع البيانات', cx.all, ADM.showContact()); };
  ADM.acts.delSel = () => { const ids = S().resp.sel.slice(); if (!ids.length) return; ADM.confirm('حذف ' + ids.length + ' مشاركة؟', 'سيتم حذف الإجابات وبيانات التواصل نهائيًا. لا يمكن التراجع. (يُسجَّل الإجراء في سجل التدقيق.)', 'delIds', ids, true, 'حذف نهائي'); };
  ADM.acts.delOne = (el) => ADM.confirm('حذف المشاركة ' + el.dataset.a + '؟', 'سيتم حذف الإجابات وبيانات التواصل نهائيًا (حذف بيانات مشارك بناءً على طلبه).', 'delIds', [el.dataset.a], true, 'حذف نهائي');
  ADM.acts.delIds = (ids) => { if (!can('delete')) return ST.toast('لا تملك صلاحية الحذف.', true); ST.store.deleteResponses(ids, ADM.who()); S().resp.sel = S().resp.sel.filter((x) => !ids.includes(x)); ST.S.drawer = null; ST.toast('تم حذف ' + ids.length + ' مشاركة'); };
  ADM.acts.openResp = (el) => { ST.S.drawer = { type: 'resp', id: el.dataset.a }; ST.render(true); };

  ADM.respDrawer = (id) => {
    const r = ST.store.getResponse(id); if (!r) return '<div class="empty">المشاركة غير موجودة</div>';
    const v = ST.store.versionById(r.versionId); const qs = (v ? v.config : ST.store.published().config).questions; const sc = ADM.showContact(); const c = r.contact || {};
    return '<div class="dh"><div><h2>' + e(r.id) + ' ' + statusBadge(r) + '</h2><div class="sticky-sub">إصدار الاستطلاع: ' + e(r.versionId) + '</div></div><button class="btn sec sm" data-act="closeDrawer">إغلاق</button></div>' +
      '<div class="card"><div class="qa"><b>التاريخ</b>' + e(ST.dt(A.at(r))) + '</div><div class="qa"><b>المصدر</b>' + e(ADM.chName(r.source)) + ' — UTM: ' + e([(r.utm || {}).source, (r.utm || {}).medium, (r.utm || {}).campaign].filter(Boolean).join(' / ') || '—') + '</div><div class="qa"><b>الجهاز • المدة</b>' + e(r.device) + ' • ' + (r.completedAt ? ST.dur((r.completedAt - r.startedAt) / 1000) : 'غير مكتمل') + '</div></div>' +
      '<div class="card mt"><h3>بيانات التواصل</h3>' + (sc ? '<div class="qa"><b>الاسم / الشركة</b>' + e([c.name, c.company].filter(Boolean).join(' — ') || '—') + '</div><div class="qa ltr"><b>الواتساب</b>' + e(c.whatsapp || '—') + '</div><div class="qa ltr"><b>البريد</b>' + e(c.email || '—') + '</div>' : '<div class="empty">محجوبة (لا صلاحية أو تم الإخفاء)</div>') + '<div class="qa"><b>الموافقة على التواصل</b>' + (c.consent ? 'نعم' : 'لا') + '</div></div>' +
      '<div class="card mt"><h3>الإجابات</h3>' + qs.map((q, i) => { const a = r.answers[q.id]; const val = !ST.has(a) ? '<span style="color:var(--mute)">— لم تُجب</span>' : q.type === 'rating' ? a + ' / 5 — ' + e((q.scaleLabels || [])[a - 1] || '') : Array.isArray(a) ? a.map((x) => e(L(q.id, x))).join('، ') : q.options.length ? e(L(q.id, a)) : e(a); return '<div class="qa"><b>' + e(q.id.toUpperCase() + ' — ' + q.label) + '</b>' + val + (r.answers[q.id + '_other'] ? ' <em>(' + e(r.answers[q.id + '_other']) + ')</em>' : '') + '</div>'; }).join('') + '</div>' +
      '<div class="tools mt"><button class="btn sec sm" data-act="adm.indiv" data-a="' + e(r.id) + '">' + ic('file-text') + ' تقرير المشاركة (PDF/HTML)</button>' + (can('delete') ? '<button class="btn dan sm" data-act="adm.delOne" data-a="' + e(r.id) + '">' + ic('trash-2') + ' حذف بيانات المشارك</button>' : '') + '</div>';
  };
  ADM.acts.indiv = (el) => { S().rep.type = 'individual'; S().rep.resp = el.dataset.a; ST.S.drawer = null; S().page = 'reports'; ST.render(true); };
})();
