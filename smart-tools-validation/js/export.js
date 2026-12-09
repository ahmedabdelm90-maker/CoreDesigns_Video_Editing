/* Export engine: real XLSX (ExcelJS) + printable HTML report (PDF in production via server-side render). */
(function () {
  const e = ST.esc, A = ST.A, T = A.T, C = ST.C;
  const L = (q, o) => ST.store.optLabel(q, o);

  // ---------- download via `downloads` capability ----------
  ST.dl = null; ST.dlState = 'pending';
  (async () => { try { if (window.claude && claude.use) { ST.dl = await claude.use('downloads'); } } catch (x) { ST.dl = null; } ST.dlState = ST.dl ? 'ok' : 'none'; if (ST.rerender) ST.rerender(); })();
  ST.saveFile = async (filename, data) => {
    if (!ST.dl) return { ok: false, msg: ST.dlState === 'pending' ? 'جاري تجهيز خاصية التحميل… حاول بعد لحظات.' : 'التحميل غير متاح في بيئة المعاينة هذه. سيعمل في نسخة Lovable/الإنتاج.' };
    try { const r = await ST.dl.save({ filename, data }); return { ok: true, msg: r.status === 'saved' ? 'تم حفظ الملف: ' + filename : 'تم تسليم الملف.' }; }
    catch (x) { return { ok: false, msg: x && x.code === 'declined' ? 'تم إلغاء التحميل.' : 'تعذّر حفظ الملف (' + ((x && x.code) || 'error') + ').' }; }
  };

  // ---------- Spreadsheet formula-injection guard ----------
  const safe = (v) => { if (typeof v !== 'string') return v; if (/^[=+\-@\t\r]/.test(v) && !/^\+\d[\d\s\-]{6,}$/.test(v)) return "'" + v; return v; };

  // ---------- XLSX ----------
  ST.xlsx = {
    available: () => !!window.ExcelJS,
    async build(ctx) {
      const X = window.ExcelJS; if (!X) throw new Error('ExcelJS غير محمّل (يتطلب اتصالًا بـ cdnjs).');
      const wb = new X.Workbook(); wb.creator = 'SMART TOOLS'; wb.created = new Date();
      const ss = ctx.ss, rs = A.done(ss); const v = ST.store.published();
      const meta = ['تاريخ التصدير: ' + ST.dt(Date.now()), 'الفلاتر المطبقة: ' + ctx.filtersText + (ctx.scopeLabel ? ' | النطاق: ' + ctx.scopeLabel : ''), 'إصدار الاستطلاع: v' + v.n, 'حجم العينة: ' + rs.length + ' مكتمل من ' + ss.length + ' جلسة', ss.some((r) => r.demo) ? '⚠ يحتوي على بيانات Demo — ليست بيانات حقيقية' : ''].filter(Boolean);
      const PUR = 'FF451851', CRM = 'FFEDDECA';
      function sheet(name, title, tables) {
        const ws = wb.addWorksheet(name, { views: [{ rightToLeft: true, state: 'frozen', ySplit: 3 + meta.length + 1 }], properties: { tabColor: { argb: PUR } } });
        const widths = [];
        const bump = (i, s) => { widths[i] = Math.min(60, Math.max(widths[i] || 10, String(s == null ? '' : s).length * 1.15 + 3)); };
        ws.addRow([title]).font = { bold: true, size: 15, color: { argb: PUR }, name: 'Calibri' };
        ws.addRow(['SMART TOOLS — Market Validation & Product Research']).font = { color: { argb: 'FFAE6B61' }, size: 10 };
        ws.addRow([]);
        meta.forEach((m) => { const r = ws.addRow([m]); r.font = { size: 10, color: { argb: 'FF6D6272' } }; });
        ws.addRow([]);
        let first = true, hdrRow = 0;
        tables.forEach((t) => {
          if (t.title) { const r = ws.addRow([t.title]); r.font = { bold: true, size: 12, color: { argb: PUR } }; }
          const hr = ws.addRow(t.headers); hr.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PUR } }; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true }; });
          t.headers.forEach((h, i) => bump(i, h));
          if (first) hdrRow = hr.number;
          t.rows.forEach((row) => {
            const r = ws.addRow(row.map((c) => (c && typeof c === 'object' ? (c.pct !== undefined ? (c.pct == null ? 'غير متاح' : c.pct / 100) : c.date !== undefined ? new Date(c.date) : '') : safe(c))));
            row.forEach((c, i) => { const cell = r.getCell(i + 1); cell.alignment = { horizontal: 'right', vertical: 'top', wrapText: true }; if (c && typeof c === 'object') { if (c.pct !== undefined && c.pct != null) cell.numFmt = '0.0%'; if (c.date !== undefined) cell.numFmt = 'yyyy-mm-dd hh:mm'; } bump(i, c && typeof c === 'object' ? 16 : c); });
          });
          if (first && t.rows.length) ws.autoFilter = { from: { row: hdrRow, column: 1 }, to: { row: hdrRow, column: t.headers.length } };
          first = false; ws.addRow([]);
        });
        ws.columns.forEach((c, i) => { c.width = widths[i] || 12; });
        return ws;
      }
      const k = A.kpis(ss);
      sheet('Executive Summary', 'الملخص التنفيذي', [{ headers: ['المؤشر', 'القيمة'], rows: [
        ['إجمالي المشاركين (بدأوا)', k.started], ['مكتمل', k.complete], ['غير مكتمل', k.incomplete], ['Completion Rate', { pct: k.rate }], ['متوسط وقت الإكمال', ST.dur(k.avgTime)],
        ['المهتمون بالتجربة', k.interested], ['المهتمون الموافقون على التواصل', k.interestedConsent], ['المهتمون بوسيلة تواصل صالحة وموافقة', k.interestedValid], ['نسبة المهتمين (Beta Interest Rate)', { pct: k.interestRate }], ['اختيار "ربما" (منفصل)', k.maybe],
        ['متوسط تقييم الفائدة', k.rating ? +k.rating.avg.toFixed(2) : 'غير متاح'], ['أكثر شريحة', k.topRole ? k.topRole.label : 'غير متاح'], ['أكثر مشكلة', k.topPain ? k.topPain.label : 'غير متاح'], ['أكثر خاصية', k.topFeature ? k.topFeature.label : 'غير متاح'], ['أكثر نطاق سعري', k.topPrice ? k.topPrice.label : 'غير متاح'],
        ['ملاحظة', 'نسب الاختيار المتعدد قد يتجاوز مجموعها 100%.']] }]);
      sheet('Raw Responses', 'الإجابات الخام', [T.raw(ss, ctx.withContact)]);
      sheet('Audience Analysis', 'تحليل الجمهور', [Object.assign({ title: 'مقارنة الشرائح' }, T.audience(rs)), Object.assign({ title: 'الأدوات حسب الشريحة (% داخل الشريحة)' }, T.matrix(rs, 'q3', A.segGroups(), [], 'الأداة')), Object.assign({ title: 'توزيع عدد العملاء' }, T.dist(rs, 'q2')), Object.assign({ title: 'الوقت الأسبوعي' }, T.dist(rs, 'q5'))]);
      sheet('Pain Points', 'تحليل المشاكل', [Object.assign({ title: 'ترتيب المشاكل (اختيار متعدد — حد أقصى 3)' }, T.dist(rs, 'q4')), Object.assign({ title: 'المشاكل حسب الشريحة' }, T.matrix(rs, 'q4', A.segGroups(), [], 'المشكلة')), Object.assign({ title: 'المشاكل حسب عدد العملاء' }, T.matrix(rs, 'q4', A.clientGroups(), [], 'المشكلة')), Object.assign({ title: 'المشاكل حسب الوقت الأسبوعي' }, T.matrix(rs, 'q4', A.hoursGroups(), [], 'المشكلة'))]);
      sheet('AI Challenges', 'تحليل مشاكل الذكاء الاصطناعي', [Object.assign({ title: 'مشاكل الذكاء الاصطناعي' }, T.dist(rs, 'q6')), Object.assign({ title: 'حسب الشريحة' }, T.matrix(rs, 'q6', A.segGroups(), [], 'المشكلة'))]);
      sheet('Feature Priorities', 'أولويات الخصائص', [T.features(rs, ST.store.state.priorities), Object.assign({ title: 'الطلب حسب الشريحة' }, T.matrix(rs, 'q7', A.segGroups(), ['other'], 'الخاصية'))]);
      const est = A.priceEstimate(rs);
      sheet('Pricing Analysis', 'تحليل التسعير', [Object.assign({ title: 'توزيع النطاقات السعرية' }, T.dist(rs, 'q10')), Object.assign({ title: 'التسعير حسب الشريحة' }, T.matrix(rs, 'q10', A.segGroups(), [], 'النطاق')), Object.assign({ title: 'التسعير حسب عدد العملاء' }, T.matrix(rs, 'q10', A.clientGroups(), [], 'النطاق')),
        { title: 'تقدير تقريبي (طريقة: منتصف النطاق 750/1500/2500 — يستبعد "يعتمد" و"غير مستعد" — ليس مبيعات)', headers: ['البند', 'القيمة'], rows: est ? [['متوسط تقديري (EGP)', Math.round(est.avg)], ['عدد الإجابات المستخدمة', est.n], ['إجابات مستبعدة (غير رقمية)', est.excluded]] : [['متوسط تقديري', 'غير متاح']] }]);
      sheet('Beta Users', 'المستخدمون التجريبيون', [T.beta(ss, ctx.withContact)]);
      sheet('Open-ended Feedback', 'الإجابات المفتوحة', [T.feedback(rs)]);
      sheet('Traffic Sources', 'مصادر المشاركة', [T.traffic(ss)]);
      return wb;
    },
    async download(ctx) {
      try { const wb = await this.build(ctx); const buf = await wb.xlsx.writeBuffer(); const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        return ST.saveFile('SMART-TOOLS-research-' + new Date().toISOString().slice(0, 10) + '.xlsx', blob); } catch (x) { return { ok: false, msg: 'تعذّر إنشاء ملف Excel: ' + x.message }; }
    },
  };

  // ---------- Report ----------
  ST.reportCSS = '@page{size:A4;margin:14mm}body{font-family:"IBM Plex Sans Arabic",Tajawal,sans-serif;color:#241D26;line-height:1.7;direction:rtl;background:#fff;margin:0;padding:16px}.rep{max-width:794px;margin:0 auto}.rep h1{color:#451851}.rep h2{color:#451851;font-size:18px;margin:22px 0 8px;border-bottom:2px solid #EDDECA;padding-bottom:4px;page-break-after:avoid}.cover{min-height:240px;background:#451851;color:#fff;border-radius:8px;padding:30px;margin-bottom:10px}.cover h1{color:#fff}.cover small{color:#EDDECA;letter-spacing:.15em}.meta{font-size:12px;color:#6d6272}table{border-collapse:collapse;width:100%;font-size:12px;margin:6px 0;page-break-inside:auto}th,td{border:1px solid #e9dfd0;padding:5px 8px;text-align:right}th{background:#f6efe5;color:#451851}tr{page-break-inside:avoid}.bars{display:grid;gap:6px}.bar{display:grid;grid-template-columns:38% 1fr auto;gap:8px;align-items:center;font-size:12px}.tr{height:10px;background:#f1eadf;border-radius:6px;overflow:hidden}.tr i{display:block;height:100%;background:#451851}.v{color:#6d6272;white-space:nowrap}.warnbox{background:#fdf0cf;border-radius:8px;padding:8px 12px;font-size:12px;margin:8px 0}.empty{color:#6d6272;font-size:12px}.heat td.h{text-align:center}.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.kpi{border:1px solid #e9dfd0;border-radius:8px;padding:8px}.kpi small{display:block;color:#6d6272;font-size:11px}.kpi b{color:#451851}.kpi em{display:none}.pgf{font-size:11px;color:#6d6272;text-align:center;margin-top:20px;border-top:1px solid #e9dfd0;padding-top:6px}.n-small{opacity:.6}.sticky-sub{font-size:11px;color:#6d6272}';

  ST.report = {
    TYPES: [['full', 'Full Market Research Report'], ['audience', 'Audience Analysis Report'], ['pains', 'Pain Points Report'], ['ai', 'AI Challenges Report'], ['features', 'Feature Priorities Report'], ['pricing', 'Pricing Report'], ['beta', 'Beta Users Report'], ['individual', 'Individual Response Report']],
    build(type, ctx) {
      const ss = ctx.ss, rs = A.done(ss), k = A.kpis(ss), v = ST.store.published(); const hasDemo = ss.some((r) => r.demo);
      const sec = (t, h) => '<h2>' + e(t) + '</h2>' + h;
      const p = (t) => '<p>' + e(t) + '</p>';
      const meta = '<div class="meta">تاريخ التصدير: ' + e(ST.dt(Date.now())) + ' • الفلاتر: ' + e(ctx.filtersText) + ' • حجم العينة: ' + rs.length + ' مكتمل من ' + ss.length + ' • إصدار الاستطلاع: v' + v.n + '</div>' + (hasDemo ? '<div class="warnbox"><b>Demo Data:</b> يحتوي هذا التقرير على بيانات تجريبية ولا يمثل نتائج حقيقية.</div>' : '');
      const cover = (title) => '<div class="cover"><small>SMART TOOLS</small><h1>' + e(title) + '</h1><div>Market Validation &amp; Product Research Report</div><p style="margin-top:30px;font-size:13px;opacity:.85">Clarity. Control. Growth.</p></div>' + meta;
      const MCQ = '<div class="sticky-sub">الأسئلة متعددة الاختيار: قد يتجاوز مجموع النسب 100%. النسبة = من المجيبين على السؤال.</div>';
      const roleBars = C.rankBars(A.ranked(rs, 'q1'));
      const body = {
        audience: () => sec('Audience Segmentation', C.table(T.audience(rs)) + roleBars) + sec('الأدوات حسب الشريحة', C.heat(A.matrix(rs, 'q3', A.segGroups(), []), { corner: 'الأداة' })) + sec('عدد العملاء', C.rankBars(A.ranked(rs, 'q2'))) + sec('الوقت الأسبوعي', C.rankBars(A.ranked(rs, 'q5'))),
        pains: () => sec('Current Workflow Challenges', C.rankBars(A.ranked(rs, 'q4')) + MCQ + '<div class="warnbox">تكرار المشكلة ليس دليلًا تلقائيًا على شدتها.</div>') + sec('المشاكل حسب الشريحة', C.heat(A.matrix(rs, 'q4', A.segGroups(), []), { corner: 'المشكلة' })) + sec('الأدوات الحالية', C.rankBars(A.ranked(rs, 'q3'))),
        ai: () => sec('AI Challenges', C.rankBars(A.ranked(rs, 'q6')) + MCQ) + sec('حسب الشريحة', C.heat(A.matrix(rs, 'q6', A.segGroups(), []), { corner: 'المشكلة' })),
        features: () => sec('Feature Demand', C.table(T.features(rs, ST.store.state.priorities)) + MCQ) + sec('الطلب حسب الشريحة', C.heat(A.matrix(rs, 'q7', A.segGroups(), ['other']), { corner: 'الخاصية' })),
        pricing: () => { const est = A.priceEstimate(rs); return sec('Pricing Intelligence', C.rankBars(A.ranked(rs, 'q10')) + '<div class="warnbox">إجابات التسعير ليست مبيعات مؤكدة.</div>' + (est ? '<p>تقدير تقريبي (منتصف النطاق، يستبعد الإجابات غير الرقمية): ' + Math.round(est.avg) + ' EGP — n=' + est.n + ' (مستبعد ' + est.excluded + ').</p>' : p('المتوسط التقديري: غير متاح'))) + sec('حسب الشريحة', C.heat(A.matrix(rs, 'q10', A.segGroups(), []), { corner: 'النطاق' })); },
        beta: () => sec('Beta Users Analysis', '<div class="kpis">' + C.kpi('مهتمون بالتجربة', k.interested) + C.kpi('وافقوا على التواصل', k.interestedConsent) + C.kpi('وسيلة تواصل صالحة + موافقة', k.interestedValid) + C.kpi('نسبة الاهتمام', ST.fp(k.interestRate)) + C.kpi('ربما (منفصل)', k.maybe) + '</div>' + C.table(T.beta(ss, false))),
      };
      if (type === 'individual') {
        const r = ctx.response; if (!r) return '<div class="empty">اختر مشاركة</div>';
        const cfg = ST.store.versionById(r.versionId) ? ST.store.versionById(r.versionId).config : v.config;
        return cover('Individual Response Report') + sec('الإجابة ' + r.id, '<table><tbody>' + '<tr><th>التاريخ</th><td>' + e(ST.dt(A.at(r))) + '</td></tr><tr><th>المصدر</th><td>' + e((ST.CHANNELS.find((c) => c[0] === r.source) || [0, r.source])[1]) + '</td></tr><tr><th>الحالة</th><td>' + (r.status === 'complete' ? 'مكتمل' : 'غير مكتمل') + '</td></tr>' +
          (ctx.withContact && r.contact ? '<tr><th>التواصل</th><td>' + e([r.contact.name, r.contact.company, r.contact.whatsapp, r.contact.email].filter(Boolean).join(' • ') || '—') + ' | موافقة: ' + (r.contact.consent ? 'نعم' : 'لا') + '</td></tr>' : '<tr><th>التواصل</th><td>محجوب</td></tr>') +
          cfg.questions.filter((q) => q.enabled).map((q) => { const a = r.answers[q.id]; return '<tr><th>' + e(q.id.toUpperCase() + ' — ' + q.label) + '</th><td>' + e(!ST.has(a) ? '—' : q.type === 'rating' ? a + ' / 5 — ' + (q.scaleLabels || [])[a - 1] : Array.isArray(a) ? a.map((x) => ST.store.optLabel(q.id, x)).join('، ') : q.options.length ? ST.store.optLabel(q.id, a) : a) + '</td></tr>'; }).join('') + '</tbody></table>');
      }
      if (type !== 'full') { const nm = Object.fromEntries(ST.report.TYPES)[type]; return cover(nm) + C.lowN(rs.length).replace(/<i[^>]*><\/i>/, '') + body[type]() + '<div class="pgf">SMART TOOLS — ' + e(nm) + ' — ' + e(ST.d(Date.now())) + '</div>'; }
      // full
      const ins = A.insights(rs).filter((i) => i.ok);
      const segs = A.traffic(ss);
      const fb = A.feedback(rs);
      const pri = A.features(rs, ST.store.state.priorities);
      const stg = Object.fromEntries(ST.STAGES); const stc = {}; A.done(ss).filter(A.interested).forEach((r) => { stc[r.beta.stage] = (stc[r.beta.stage] || 0) + 1; });
      return cover('Market Validation & Product Research Report') + C.lowN(rs.length).replace(/<i[^>]*><\/i>/, '') +
        sec('2. Executive Summary', '<div class="kpis">' + C.kpi('المشاركون', k.started) + C.kpi('مكتمل', k.complete) + C.kpi('Completion Rate', ST.fp(k.rate)) + C.kpi('نسبة الاهتمام بالتجربة', ST.fp(k.interestRate)) + C.kpi('متوسط الفائدة', k.rating ? ST.r5(k.rating.avg) : null) + C.kpi('أكثر خاصية', k.topFeature ? k.topFeature.label : null, null, { s: 1 }) + '</div>') +
        sec('3. Research Objectives', p('التحقق من احتياج السوق، تحديد الشرائح الأكثر اهتمامًا، فهم المشاكل وطرق العمل الحالية، تحليل مشاكل استخدام الذكاء الاصطناعي، تحديد الخصائص الأكثر طلبًا وأولويات الـMVP، اختبار التسعير المبدئي، فهم الاعتراضات، واستقطاب المستخدمين الأوائل.')) +
        sec('4. Survey Methodology', p('استطلاع إلكتروني من 12 سؤالًا في 4 أقسام + بيانات تواصل اختيارية (إصدار v' + v.n + '). التحليل للمشاركات المكتملة افتراضيًا. Completion Rate = المكتمل ÷ الجلسات التي بدأت. نسب الاختيار المتعدد = المختارون ÷ المجيبون.')) +
        sec('5. Sample Overview', '<p>الحجم: ' + rs.length + ' مكتمل من ' + ss.length + ' جلسة. الأجهزة:</p>' + C.bars(['mobile', 'desktop', 'tablet'].map((d) => { const c = ss.filter((r) => r.device === d).length; return { label: d, pct: ST.pct(c, ss.length), text: c + ' • ' + ST.fp(ST.pct(c, ss.length)) }; }))) +
        sec('6. Audience Segmentation', C.table(T.audience(rs))) +
        sec('7. Current Workflow Challenges', C.rankBars(A.ranked(rs, 'q4')) + MCQ + '<div class="warnbox">تكرار المشكلة ليس دليلًا تلقائيًا على شدتها.</div>' + '<p>الأدوات الحالية:</p>' + C.rankBars(A.ranked(rs, 'q3'))) +
        sec('8. AI Challenges', C.rankBars(A.ranked(rs, 'q6'))) +
        sec('9. Feature Demand', C.rankBars(A.ranked(rs, 'q7', { exclude: ['other'] }))) +
        sec('10. Pricing Intelligence', C.rankBars(A.ranked(rs, 'q10')) + '<div class="warnbox">إجابات التسعير ليست مبيعات مؤكدة.</div>') +
        sec('11. Beta Users Analysis', p('مهتمون: ' + k.interested + ' • موافقون على التواصل: ' + k.interestedConsent + ' • وسيلة صالحة وموافقة: ' + k.interestedValid + ' • "ربما": ' + k.maybe) + C.bars(ST.STAGES.map(([id, l]) => ({ label: l, pct: ST.pct(stc[id] || 0, k.interested), text: String(stc[id] || 0) })))) +
        sec('12. Traffic Sources', C.table(T.traffic(ss))) +
        sec('13. Open-ended Feedback', (fb.length ? C.rankBars(A.themeCounts(fb)) + '<div class="meta">تصنيف بالكلمات المفتاحية (ليس ذكاءً اصطناعيًا).</div><ul>' + fb.slice(0, 8).map((f) => '<li>«' + e(f.text) + '»</li>').join('') + '</ul>' : '<div class="empty">لا توجد إجابات مفتوحة</div>')) +
        sec('14. Key Findings', ins.length ? '<ul>' + ins.slice(0, 8).map((i) => '<li><b>' + e(i.title) + ':</b> ' + e(i.conclusion) + ' (n=' + i.n + ')</li>').join('') + '</ul>' : '<div class="empty">بيانات غير كافية</div>') +
        sec('15. Strategic Recommendations', ins.length ? '<ul>' + ins.slice(0, 8).map((i) => '<li>' + e(i.rec) + '</li>').join('') + '</ul>' : '<div class="empty">بيانات غير كافية</div>') +
        sec('16. Product Development Priorities', C.table({ headers: ['الخاصية', 'الطلب %', 'جهد (يدوي)', 'أثر (يدوي)', 'الحالة'], rows: pri.slice(0, 10).map((f) => [f.label, { pct: f.pct }, f.effort || 'لم يُقيَّم', f.impact || 'لم يُقيَّم', Object.fromEntries(A.PRIORITY)[f.status]]) })) +
        sec('17. Research Limitations', '<ul><li>العينة غير احتمالية وقد لا تمثل السوق بالكامل.</li><li>الاستطلاع لا يقيس شدة كل مشكلة بشكل مستقل.</li><li>إجابات التسعير نية معلنة وليست مبيعات.</li><li>الارتباطات ليست علاقات سببية.</li><li>الشرائح الصغيرة (n&lt;' + A.MIN_N + ') استرشادية.</li></ul>') +
        '<div class="pgf">SMART TOOLS — Market Validation &amp; Product Research — ' + e(ST.d(Date.now())) + '</div>';
    },
    doc(inner) { return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>SMART TOOLS Report</title><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet"><style>' + ST.reportCSS + '</style></head><body><div class="rep">' + inner + '</div></body></html>'; },
  };
})();
