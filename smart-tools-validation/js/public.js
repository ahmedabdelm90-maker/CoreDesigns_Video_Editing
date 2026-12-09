/* Public experience: landing → survey → contact → review → thanks */
(function () {
  const e = ST.esc; const Pub = (ST.pub = { acts: {} });
  const ic = (n) => '<i data-lucide="' + n + '"></i>';
  const nl2p = (t) => String(t || '').split(/\n\n+/).map((x) => '<p>' + e(x).replace(/\n/g, '<br>') + '</p>');
  const rich = (t) => String(t || '').split(/\n\n+/).map((b) => { b = b.trim(); const ls = b.split('\n');
    if (ls.every((l) => l.startsWith('- '))) return '<ul class="ticks">' + ls.map((l) => '<li>' + e(l.slice(2)) + '</li>').join('') + '</ul>';
    if (b.startsWith('> ')) return '<blockquote class="pull">' + e(b.slice(2)) + '</blockquote>';
    if (b.startsWith('## ')) return '<h3 class="prod">' + e(b.slice(3)).replace('NASAQ', '<span class="ltr">NASAQ</span>') + '</h3>';
    if (b.startsWith('** ')) return '<p class="em">' + e(b.slice(3)) + '</p>';
    return '<p>' + e(b).replace(/\n/g, '<br>') + '</p>'; });
  const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const cfg = () => ST.store.published().config;
  const link = () => { try { return location.href.split('#')[0]; } catch (x) { return ''; } };

  Pub.fresh = () => ({ screen: 'landing', i: 0, answers: {}, contact: { consent: false }, errors: {}, msg: '', submitting: false, sessionId: null, startedAt: null, saved: false, simSource: 'direct', last: null });
  Pub.steps = () => {
    const c = cfg(); const out = [];
    c.questions.filter((q) => q.enabled).forEach((q) => { out.push({ k: 'q', q }); if (q.id === c.introAfter) out.push({ k: 'intro' }); });
    out.push({ k: 'contact' }, { k: 'review' }); return out;
  };
  const device = () => { const w = window.innerWidth; return w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'; };

  function persist() {
    const P = ST.S.pub; if (!P.sessionId) return;
    ST.store.saveDraft({ sessionId: P.sessionId, startedAt: P.startedAt, i: P.i, answers: P.answers, contact: P.contact, simSource: P.simSource, versionId: ST.store.published().id });
    ST.store.updateResponse(P.sessionId, (r) => { if (r.status !== 'complete') r.answers = ST.clone(P.answers); });
    P.saved = true;
  }

  Pub.acts.start = (el) => {
    const P = ST.S.pub; const c = cfg(); if (c.status !== 'open') return;
    const fresh = el && el.dataset.a === 'fresh'; const d = fresh ? null : ST.store.loadDraft();
    if (d && ST.store.getResponse(d.sessionId) && ST.store.getResponse(d.sessionId).status !== 'complete') {
      Object.assign(P, { sessionId: d.sessionId, startedAt: d.startedAt, i: Math.min(d.i, Pub.steps().length - 1), answers: d.answers, contact: d.contact, simSource: d.simSource || 'direct' });
    } else {
      ST.store.clearDraft(); Object.assign(P, { answers: {}, contact: { consent: false }, i: 0, errors: {}, startedAt: Date.now() });
      const src = P.simSource; const u = ST.CHANNEL_UTM[src] || ['', ''];
      const r = { id: ST.store.nextId(), demo: false, versionId: ST.store.published().id, status: 'incomplete', startedAt: P.startedAt, completedAt: null, source: src, utm: src === 'direct' ? {} : { source: u[0], medium: u[1], campaign: 'preview_test', content: '', term: '' }, referrer: (document.referrer || '').slice(0, 120), device: device(), answers: {}, contact: {}, beta: { stage: 'interested', notes: [], tags: [], priority: 'medium', owner: '', contactedAt: null, followUpAt: null } };
      ST.store.addResponse(r); P.sessionId = r.id; persist();
    }
    P.screen = 'flow'; P.msg = ''; ST.render(true);
  };

  const hasAns = (q, a) => (q.type === 'rating' ? typeof a === 'number' : ST.has(a));
  function validateQ(q, P) {
    const a = P.answers[q.id];
    if (q.required && !hasAns(q, a)) return q.type === 'multi' ? 'اختر إجابة واحدة على الأقل للمتابعة.' : q.type === 'rating' ? 'اختر تقييمًا للمتابعة.' : 'هذا السؤال إجباري — من فضلك أجب للمتابعة.';
    if (ST.has(a) && q.type === 'email' && !ST.A.validEmail(a)) return 'صيغة البريد الإلكتروني غير صحيحة.';
    if (ST.has(a) && q.type === 'phone' && !ST.A.validPhone(a)) return 'اكتب الرقم مع كود الدولة، مثال: +201000000000';
    if (ST.has(a) && q.type === 'number' && isNaN(Number(a))) return 'اكتب رقمًا صحيحًا.';
    return '';
  }

  Pub.acts.next = () => {
    const P = ST.S.pub; const st = Pub.steps()[P.i]; P.msg = '';
    if (st.k === 'q') { const m = validateQ(st.q, P); if (m) { P.msg = m; return ST.render(true); } }
    if (st.k === 'contact') { const er = validateContact(P); P.errors = er; if (Object.keys(er).length) return ST.render(true); }
    P.i++; P.errors = {}; persist(); ST.render(true); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  Pub.acts.prev = () => { const P = ST.S.pub; P.msg = ''; if (P.i === 0) { P.screen = 'landing'; } else P.i--; persist(); ST.render(true); window.scrollTo({ top: 0 }); };
  Pub.acts.goto = (el) => { const P = ST.S.pub; P.i = +el.dataset.a; P.msg = ''; ST.render(true); window.scrollTo({ top: 0 }); };

  Pub.acts.pick = (el) => {
    const P = ST.S.pub; const q = Pub.steps().find((s) => s.k === 'q' && s.q.id === el.dataset.a).q; const o = q.options.find((x) => x.id === el.dataset.b); P.msg = '';
    if (q.type === 'single') { P.answers[q.id] = o.id; if (!o.other) delete P.answers[q.id + '_other']; }
    else {
      const cur = (P.answers[q.id] || []).slice();
      if (cur.includes(o.id)) cur.splice(cur.indexOf(o.id), 1);
      else if (o.exclusive) { cur.length = 0; cur.push(o.id); }
      else {
        const ex = q.options.filter((x) => x.exclusive).map((x) => x.id); const f = cur.filter((x) => !ex.includes(x));
        if (q.max && f.length >= q.max) { P.msg = 'وصلت للحد الأقصى (' + q.max + ' اختيارات). ألغِ اختيارًا لتختار غيره.'; return ST.render(true); }
        f.push(o.id); cur.length = 0; f.forEach((x) => cur.push(x));
      }
      P.answers[q.id] = cur; if (!cur.some((x) => (q.options.find((y) => y.id === x) || {}).other)) delete P.answers[q.id + '_other'];
    }
    persist(); ST.render(true);
  };
  Pub.acts.rate = (el) => { const P = ST.S.pub; P.answers[el.dataset.a] = +el.dataset.b; P.msg = ''; persist(); ST.render(true); };
  Pub.inputs = {
    ans: (el) => { const P = ST.S.pub; P.answers[el.dataset.a] = el.value; P.msg = ''; persist(); const s = document.getElementById('savedtag'); if (s) s.style.visibility = 'visible'; },
    other: (el) => { const P = ST.S.pub; P.answers[el.dataset.a + '_other'] = el.value; persist(); },
    contact: (el) => { const P = ST.S.pub; P.contact[el.dataset.a] = el.value; persist(); },
    consent: (el) => { const P = ST.S.pub; P.contact.consent = el.checked; P.errors = {}; persist(); ST.render(true); },
  };

  function validateContact(P) {
    const c = P.contact, er = {};
    if (ST.has(c.email) && !ST.A.validEmail(c.email)) er.email = 'صيغة البريد الإلكتروني غير صحيحة.';
    if (ST.has(c.whatsapp) && !ST.A.validPhone(c.whatsapp)) er.whatsapp = 'اكتب الرقم مع كود الدولة، مثال: +201000000000';
    if (c.consent && !ST.A.validPhone(c.whatsapp) && !ST.A.validEmail(c.email)) er.consent = 'للموافقة على التواصل، أدخل رقم واتساب أو بريدًا إلكترونيًا واحدًا على الأقل.';
    return er;
  }

  Pub.acts.submit = async () => {
    const P = ST.S.pub; if (P.submitting) return; // idempotent: no double submit
    const c = cfg(); for (const s of Pub.steps()) if (s.k === 'q') { const m = validateQ(s.q, P); if (m) { P.i = Pub.steps().indexOf(s); P.msg = m; return ST.render(true); } }
    const er = validateContact(P); if (Object.keys(er).length) { P.errors = er; P.i = Pub.steps().length - 2; return ST.render(true); }
    P.submitting = true; ST.render(true);
    try {
      await new Promise((r) => setTimeout(r, 0)); // production: await supabase.rpc('submit_survey', {idempotency_key})
      const cc = P.contact; const contact = { name: (cc.name || '').trim(), company: (cc.company || '').trim(), whatsapp: ST.A.normPhone(cc.whatsapp || ''), email: (cc.email || '').trim(), consent: !!cc.consent };
      const r = ST.store.updateResponse(P.sessionId, (r) => { if (r.status === 'complete') return; r.answers = ST.clone(P.answers); r.contact = contact; r.status = 'complete'; r.completedAt = Date.now(); });
      if (!r) throw new Error('session missing');
      ST.store.clearDraft(); P.last = ST.clone(r); P.screen = 'thanks'; P.submitting = false; ST.render(true); window.scrollTo({ top: 0 });
    } catch (x) { P.submitting = false; P.msg = 'تعذّر حفظ الإجابات. لم يتم الإرسال — حاول مرة أخرى.'; ST.render(true); }
  };
  Pub.acts.restart = () => { ST.S.pub = Object.assign(Pub.fresh(), { simSource: ST.S.pub.simSource }); ST.render(true); window.scrollTo({ top: 0 }); };
  Pub.acts.copyLink = async () => { const t = link(); try { await navigator.clipboard.writeText(t); ST.toast('تم نسخ رابط الاستطلاع'); } catch (x) { ST.toast('تعذّر النسخ تلقائيًا — انسخ الرابط يدويًا: ' + t, true); } };
  Pub.acts.copyShare = async () => { const t = 'شارك في استطلاع SMART TOOLS وساهم في بناء نظام إدارة الأعمال التسويقية: ' + link(); try { await navigator.clipboard.writeText(t); ST.toast('تم نسخ رسالة المشاركة للزملاء'); } catch (x) { ST.toast('تعذّر النسخ تلقائيًا', true); } };
  Pub.acts.privacy = () => { ST.S.modal = { type: 'privacy' }; ST.render(true); };

  // ---------------- views ----------------
  Pub.view = () => {
    const P = ST.S.pub; const c = cfg();
    const top = '<div class="brandrow"><div class="logo"><i></i>SMART TOOLS</div><span class="badge mute">' + ic('shield-check') + ' بدون حساب</span></div>';
    if (P.screen === 'thanks') return '<div class="pub">' + top + thanks(P, c) + '</div>';
    if (P.screen === 'flow') return flow(P, c, top);
    return '<div class="pub">' + top + landing(P, c) + '</div>';
  };

  const TABS = [['ws', 'مساحة العميل', 'briefcase'], ['strat', 'الاستراتيجية والمحتوى', 'target'], ['ai', 'المساعد الذكي', 'sparkles']];
  const skel = (w) => '<i class="sk" style="width:' + w + '%"></i>';
  function sysUI(P) {
    const tab = P.mock || 'ws'; const nav = ['مساحة العميل', 'البريف والبيزنس', 'السوق والمنافسين', 'الجمهور والبرسونا', 'الاستراتيجية', 'المحتوى والتقويم', 'المهام والفريق', 'الموافقات', 'التقارير'];
    let main = '';
    if (tab === 'ws') main = '<div class="s-h"><b>عميل تجريبي — اسم البيزنس</b><span class="badge">مساحة مستقلة</span></div><div class="s-cards">' + ['بيانات البيزنس', 'المنتجات والخدمات', 'الجمهور المستهدف', 'المنافسون'].map((x) => '<div class="s-c"><small>' + x + '</small>' + skel(80) + skel(55) + '</div>').join('') + '</div><div class="s-sec"><b>مراحل العمل مع العميل</b><div class="s-steps">' + ['فهم البيزنس', 'التحليل', 'الاستراتيجية', 'التنفيذ', 'المتابعة'].map((x, i) => '<span class="' + (i < 2 ? 'on' : '') + '">' + x + '</span>').join('') + '</div></div>';
    else if (tab === 'strat') main = '<div class="s-h"><b>خطة المحتوى</b><span class="badge">تقويم تجريبي</span></div><div class="s-cal">' + ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map((d, i) => '<div><small>' + d + '</small>' + (i % 3 === 0 ? '<em class="p1">Reel</em>' : i % 3 === 1 ? '<em class="p2">Post</em>' : '') + (i === 4 ? '<em class="p3">Story</em>' : '') + '</div>').join('') + '</div><div class="s-sec"><b>الموافقات</b>' + [['منشور تعريفي', 'بانتظار العميل'], ['ريل المنتج', 'تمت الموافقة'], ['ستوري العرض', 'مسودة']].map((x) => '<div class="s-row"><span>' + x[0] + '</span><span class="badge ' + (x[1] === 'تمت الموافقة' ? 'ok' : x[1] === 'مسودة' ? 'mute' : 'warn') + '">' + x[1] + '</span></div>').join('') + '</div>';
    else main = '<div class="s-h"><b>مساعد يفهم سياق هذا العميل</b><span class="badge">AI كطبقة داعمة</span></div><div class="s-chat"><div class="b u">اقترح زوايا تسويقية للمرحلة القادمة بناءً على جمهور العميل.</div><div class="b a"><small>يعتمد على: بريف العميل • الجمهور • المنافسين</small>' + skel(95) + skel(80) + skel(60) + '</div></div><div class="s-in">اكتب سؤالك… (واجهة توضيحية)</div>';
    return '<h2 class="sec-t">واجهة السيستم</h2><div class="mock"><div class="mh"><i></i><i></i><i></i><span class="ltr">NASAQ</span></div><div class="tabs">' + TABS.map((x) => '<button class="chip ' + (tab === x[0] ? 'on' : '') + '" data-act="pub.mock" data-a="' + x[0] + '">' + ic(x[2]) + ' ' + x[1] + '</button>').join('') + '</div><div class="mb"><div class="ms">' + nav.map((n, i) => '<span class="' + (i === (tab === 'ws' ? 0 : tab === 'strat' ? 5 : 4) ? 'on' : '') + '">' + n + '</span>').join('') + '</div><div class="mc">' + main + '</div></div><div class="mock-cap">تصور مبدئي لواجهة منتج قيد التطوير — البيانات توضيحية وليست من عميل حقيقي، والشكل والخصائص النهائية قد تختلف.</div></div>';
  }
  Pub.acts.mock = (el) => { ST.S.pub.mock = el.dataset.a; ST.render(true); };

  function landing(P, c) {
    const t = c.texts; const d = rich(t.description); const draft = ST.store.loadDraft(); const resumable = draft && ST.store.getResponse(draft.sessionId) && ST.store.getResponse(draft.sessionId).status !== 'complete';
    const open = c.status === 'open';
    return '<section class="hero"><div class="label">SMART TOOLS<br>' + e(t.label) + '</div><div class="eyebrow">' + e(t.eyebrow) + '</div><h1>' + e(t.headline) + '</h1>' +
      '<div class="lead">' + d.slice(0, 4).join('') + (d.length > 4 ? '<details class="more"><summary>' + ic('chevrons-down') + ' اقرأ باقي الفكرة</summary><div style="margin-top:10px">' + d.slice(4).join('') + '</div></details>' : '') + '</div>' +
      '<div class="support">' + e(t.supporting) + '</div>' +
      (open ? '<div class="cta-row"><button class="btn pri" data-act="pub.start">' + ic(resumable ? 'play' : 'arrow-left') + ' ' + (resumable ? 'استكمل من حيث توقفت' : e(t.cta)) + '</button>' + (resumable ? '<button class="btn sec" data-act="pub.start" data-a="fresh">ابدأ من جديد</button>' : '') + '</div>' : '<div class="warnbox mt">' + ic('pause-circle') + '<div>' + e(t.closedMsg) + '</div></div>') +
      '<div class="facts">' + lines(t.facts).map((f) => '<span>' + ic('check') + e(f) + '</span>').join('') + '</div></section>' +
      '<h2 class="sec-t">ثلاث قيم تحكم المنتج</h2><div class="vals"><div class="val"><b>Clarity</b><small>الوضوح</small><p>فهم أعمق لكل بيزنس وبياناته واستراتيجياته.</p></div><div class="val"><b>Control</b><small>السيطرة</small><p>إدارة العملاء والخدمات والمهام داخل منظومة مترابطة.</p></div><div class="val"><b>Growth</b><small>النمو</small><p>بناء أعمال تسويقية منظمة وقابلة للتوسع.</p></div></div>' +
      '<h2 class="sec-t">رحلة العمل داخل المنظومة</h2><div class="flow">' + ['Client Onboarding', 'Business Understanding', 'Market & Competitor Analysis', 'Audience & Personas', 'Marketing Strategy', 'Content & Service Planning', 'Execution & Collaboration', 'Client Management', 'Performance & Improvement'].map((s) => '<div>' + e(s) + '</div>').join('') + '</div>' +
      '<div class="ailayer">' + ic('sparkles') + '<span><b>AI Intelligence</b> — طبقة داعمة ومترابطة مع كل مراحل الرحلة، وليست المنتج بالكامل.</span></div>' +
      sysUI(P) + (open ? '<div class="cta-row"><button class="btn pri" data-act="pub.start">' + e(t.cta) + '</button></div>' : '') +
      '<div class="foot">SMART TOOLS — Clarity. Control. Growth. • <a href="#" data-act="pub.privacy">سياسة الخصوصية</a></div>';
  }

  function qBody(q, P) {
    const a = P.answers[q.id];
    if (q.type === 'single' || q.type === 'multi') {
      const multi = q.type === 'multi'; const sel = multi ? a || [] : a ? [a] : [];
      const exSel = multi && q.options.some((o) => o.exclusive && sel.includes(o.id));
      return '<div class="opts">' + q.options.map((o) => { const on = sel.includes(o.id); return '<button class="opt ' + (multi ? '' : 'rad ') + (on ? 'on' : '') + (exSel && !on && !o.exclusive ? ' dim' : '') + '" data-act="pub.pick" data-a="' + e(q.id) + '" data-b="' + e(o.id) + '" aria-pressed="' + on + '"><span class="ck">' + (on ? (multi ? '✓' : '●') : '') + '</span><span>' + e(o.label) + (o.exclusive ? ' <small style="color:var(--mute)">(اختيار حصري)</small>' : '') + '</span></button>'; }).join('') + '</div>' +
        (sel.some((x) => (q.options.find((y) => y.id === x) || {}).other) ? '<input class="otherin" placeholder="اكتب هنا…" value="' + e(P.answers[q.id + '_other'] || '') + '" data-input="pub.other" data-a="' + e(q.id) + '" maxlength="120">' : '');
    }
    if (q.type === 'rating') { const labels = q.scaleLabels || []; return '<div class="rate">' + [1, 2, 3, 4, 5].map((n) => '<button class="' + (a === n ? 'on' : '') + '" data-act="pub.rate" data-a="' + e(q.id) + '" data-b="' + n + '" aria-label="' + n + (labels[n - 1] ? ' — ' + e(labels[n - 1]) : '') + '">' + n + '</button>').join('') + '</div><div class="rate-lbl">' + (a ? a + ' — ' + e(labels[a - 1] || '') : 'اختر تقييمك') + '</div>'; }
    if (q.type === 'long') return '<textarea class="txt" placeholder="' + e(q.placeholder || '') + '" data-input="pub.ans" data-a="' + e(q.id) + '" maxlength="1500">' + e(a || '') + '</textarea>';
    const ty = { short: 'text', number: 'number', email: 'email', phone: 'tel' }[q.type] || 'text';
    return '<input class="txt ' + (ty === 'email' || ty === 'tel' ? 'ltr' : '') + '" type="' + ty + '" placeholder="' + e(q.placeholder || '') + '" value="' + e(a || '') + '" data-input="pub.ans" data-a="' + e(q.id) + '" maxlength="300">';
  }

  function flow(P, c, top) {
    const steps = Pub.steps(); const st = steps[P.i]; const qSteps = steps.filter((s) => s.k === 'q'); const total = qSteps.length;
    const qi = st.k === 'q' ? qSteps.findIndex((s) => s === st) + 1 : st.k === 'intro' ? qSteps.findIndex((s) => s.q.id === c.introAfter) + 1 : total;
    const pctDone = Math.round((P.i / steps.length) * 100);
    const secs = c.sections.filter((s) => qSteps.some((x) => x.q.section === s.id));
    let h = '<div class="pub">' + top + '<div class="sv-top"><div class="prog" role="progressbar" aria-valuenow="' + pctDone + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + Math.max(4, pctDone) + '%"></i></div><div class="steps"><span>' +
      (st.k === 'q' ? 'السؤال ' + qi + ' من ' + total : st.k === 'contact' ? 'بيانات التواصل (اختيارية)' : st.k === 'review' ? 'مراجعة الإجابات' : 'نبذة عن المنتج') + '</span><span class="dots">' + steps.map((s, i) => '<i class="' + (i < P.i ? 'on' : i === P.i ? 'cur' : '') + '"></i>').join('') + '</span><span id="savedtag" class="saved" style="visibility:' + (P.saved ? 'visible' : 'hidden') + '">' + ic('check-circle-2') + ' حُفظ تلقائيًا على جهازك</span></div></div>';
    if (st.k === 'q') {
      const q = st.q; const sec = c.sections.find((s) => s.id === q.section); const cnt = q.type === 'multi' ? (P.answers[q.id] || []).length : 0;
      h += '<div class="qcard" key="' + q.id + '"><div class="qsec">القسم ' + (secs.findIndex((s) => s.id === q.section) + 1) + ' من ' + secs.length + ' — ' + e(sec ? sec.title : '') + '</div><h2 class="qtitle"><span class="qnum">Q' + String(qi).padStart(2, '0') + ' · </span>' + e(q.label) + '</h2>' +
        '<div class="qhint">' + (q.required ? '<span class="badge">إجباري</span>' : '<span class="badge mute">اختياري</span>') + (q.type === 'multi' ? '<span>اختيار متعدد' + (q.max ? ' — الحد الأقصى ' + q.max : '') + '</span>' + (q.max ? '<span class="badge ' + (cnt >= q.max ? 'warn' : '') + ' num">' + cnt + '/' + q.max + '</span>' : '<span class="badge mute num">' + cnt + ' مختار</span>') : '') + (q.hint ? '<span>' + e(q.hint) + '</span>' : '') + '</div>' + qBody(q, P) + (P.msg ? '<div class="err" role="alert">' + ic('alert-circle') + e(P.msg) + '</div>' : '') + '</div>';
    } else if (st.k === 'intro') {
      const t = c.texts; h += '<div class="intro"><div class="label" style="color:var(--cream)">SMART TOOLS</div><h2 style="margin-top:8px">' + e(t.introHeadline) + '</h2>' + nl2p(t.introDesc).join('') + '<div class="fgrid">' + lines(t.introFeatures).map((f) => '<div>' + ic('check') + e(f) + '</div>').join('') + '</div><div class="essence">Clarity. Control. Growth.</div><div class="pvnote" style="background:rgba(255,255,255,.1);color:var(--cream)">منتج قيد التطوير — هذه الخصائص تصور مبدئي وليست وعدًا بالإطلاق.</div></div>';
    } else if (st.k === 'contact') {
      const cc = P.contact, er = P.errors;
      h += '<div class="qcard"><div class="qsec">بيانات التواصل — لا تُحسب ضمن الـ12 سؤالًا</div><h2 class="qtitle">تحب نتواصل معاك؟ (اختياري بالكامل)</h2><p class="qhint">يمكنك تخطي هذه الخطوة وإرسال إجاباتك دون أي بيانات شخصية.</p>' +
        [['name', 'الاسم بالكامل', 'text', ''], ['company', 'اسم الشركة إن وجد', 'text', ''], ['whatsapp', 'رقم الواتساب مع كود الدولة', 'tel', 'ltr'], ['email', 'البريد الإلكتروني', 'email', 'ltr']].map(([k, l, ty, cl]) => '<div class="fld"><label for="c_' + k + '">' + l + '</label><input id="c_' + k + '" class="inp ' + cl + '" type="' + ty + '" value="' + e(cc[k] || '') + '" data-input="pub.contact" data-a="' + k + '" ' + (k === 'whatsapp' ? 'placeholder="+201000000000"' : '') + ' maxlength="120" autocomplete="off">' + (er[k] ? '<div class="err">' + ic('alert-circle') + e(er[k]) + '</div>' : '') + '</div>').join('') +
        '<label class="chk"><input type="checkbox" ' + (cc.consent ? 'checked' : '') + ' data-change="pub.consent"><span>أوافق على التواصل معي بخصوص النسخة التجريبية والتحديثات المتعلقة بالمنتج.</span></label>' + (er.consent ? '<div class="err">' + ic('alert-circle') + e(er.consent) + '</div>' : '') +
        '<p class="qhint mt">نستخدم هذه البيانات فقط للتواصل بشأن المنتج، وتُحفظ منفصلة عن الإجابات التحليلية. <a href="#" data-act="pub.privacy">سياسة الخصوصية</a></p></div>';
    } else {
      const cc = P.contact;
      h += '<div class="qcard"><div class="qsec">قبل الإرسال</div><h2 class="qtitle">راجع إجاباتك</h2><div class="rv">' + qSteps.map((s, idx) => { const q = s.q; const a = P.answers[q.id]; const v = !hasAns(q, a) ? '<span style="color:var(--mute)">لم تُجب</span>' : q.type === 'rating' ? a + ' / 5 — ' + e((q.scaleLabels || [])[a - 1] || '') : Array.isArray(a) ? a.map((x) => e(ST.store.optLabel(q.id, x))).join('، ') : q.options.length ? e(ST.store.optLabel(q.id, a)) : e(a);
        return '<div class="row"><div><b>Q' + String(idx + 1).padStart(2, '0') + ' · ' + e(q.label) + '</b><span>' + v + (P.answers[q.id + '_other'] ? ' (' + e(P.answers[q.id + '_other']) + ')' : '') + '</span></div><button class="btn ghost sm" data-act="pub.goto" data-a="' + steps.indexOf(s) + '">تعديل</button></div>'; }).join('') +
        '<div class="row"><div><b>بيانات التواصل</b><span>' + (cc.name || cc.company || cc.whatsapp || cc.email ? e([cc.name, cc.company, cc.whatsapp, cc.email].filter(Boolean).join(' • ')) : 'لم تُدخل بيانات') + ' — الموافقة على التواصل: ' + (cc.consent ? 'نعم' : 'لا') + '</span></div><button class="btn ghost sm" data-act="pub.goto" data-a="' + (steps.length - 2) + '">تعديل</button></div></div>' +
        (P.msg ? '<div class="err" role="alert">' + ic('alert-circle') + e(P.msg) + '</div>' : '') + '<div class="pvnote">وضع المعاينة: الإجابة تُحفظ في متصفحك فقط وتظهر في لوحة الإدارة. في الإنتاج يُعرض النجاح بعد تأكيد الحفظ في قاعدة البيانات فقط.</div></div>';
    }
    const last = st.k === 'review';
    h += '</div><div class="nav"><div class="in"><button class="btn sec" data-act="pub.prev">' + ic('arrow-right') + ' السابق</button>' +
      (last ? '<button class="btn pri" data-act="pub.submit" ' + (P.submitting ? 'disabled' : '') + '>' + (P.submitting ? '<span class="spin"></span> جاري الإرسال…' : 'إرسال الإجابات ' + ic('send')) + '</button>' : '<button class="btn pri" data-act="pub.next">' + (st.k === 'intro' ? e(c.texts.introCta) : st.k === 'contact' ? 'مراجعة الإجابات' : 'التالي') + ' ' + ic('arrow-left') + '</button>') + '</div></div>';
    return h;
  }

  function thanks(P, c) {
    const t = c.texts; const r = P.last; const cond = r && ST.A.interested(r) && r.contact && r.contact.consent && ST.A.validContact(r);
    const msg = encodeURIComponent('شارك في استطلاع SMART TOOLS: ' + link());
    return '<div class="thanks"><svg class="check" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38"/><path d="M26 43l11 11 21-24"/></svg><h1>' + e(t.thanksHeadline) + '</h1><p>' + e(t.thanksDesc) + '</p>' + (cond ? '<p class="cond">' + e(t.thanksConditional) + '</p>' : '') +
      '<div class="acts"><button class="btn sec" data-act="pub.copyLink">' + ic('link') + ' نسخ رابط الاستطلاع</button><a class="btn wa" href="https://wa.me/?text=' + msg + '" target="_blank" rel="noopener">' + ic('message-circle') + ' مشاركة عبر WhatsApp</a><button class="btn sec" data-act="pub.copyShare">' + ic('users') + ' مشاركة مع الزملاء</button></div>' +
      '<div class="pvnote" style="max-width:520px;margin:22px auto 0">وضع المعاينة: تم حفظ إجابتك (' + e(r ? r.id : '') + ') في متصفحك وستظهر في لوحة الإدارة.</div><div class="acts"><button class="btn ghost" data-act="pub.restart">إجابة جديدة (للتجربة)</button></div></div>';
  }
})();
