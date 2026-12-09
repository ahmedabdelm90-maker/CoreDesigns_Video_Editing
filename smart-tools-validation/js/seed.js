/* Demo data generator — DEMO ONLY. All people/contacts are fictional (example.com / 0000 numbers). Excluded from production. */
(function () {
  function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const MODS = {
    pains: {
      owner: { scatter: 2.2, tasks: 1.7, approvals: 1.2, reports: 1.2 }, manager: { tasks: 2.2, reports: 1.7, approvals: 1.3 },
      strategist: { strategy: 2.4, research: 1.9, audience: 1.8, understand: 1.5 }, buyer: { diagnose: 2.6, reports: 1.9, audience: 1.2 },
      creator: { ideas: 2.6, brief: 1.6, audience: 1.3 }, social: { ideas: 1.9, approvals: 2, brief: 1.4 }, freelancer: { brief: 2, approvals: 1.5, scatter: 1.4, reports: 1.2 }, other: {},
    },
    feats: {
      owner: { f_ops: 2.2, f_portal: 1.8, f_workspace: 1.6, f_reports: 1.5 }, manager: { f_ops: 2.4, f_reports: 1.8, f_approvals: 1.4 },
      strategist: { f_strategy: 2.4, f_market: 2, f_audience: 2, f_kb: 1.5 }, buyer: { f_perf: 2.8, f_reports: 1.8 },
      creator: { f_topics: 2.6, f_calendar: 2, f_ai: 1.4 }, social: { f_calendar: 2.2, f_approvals: 2, f_topics: 1.5 },
      freelancer: { f_workspace: 1.8, f_brief: 1.8, f_approvals: 1.6, f_ai: 1.4 }, other: {},
    },
    clients: { owner: [0, 0.3, 1.5, 3, 3], manager: [0, 0.5, 3, 2, 1], strategist: [0.1, 2, 3, 1, 0.3], buyer: [0, 2, 3, 1, 0.3], creator: [0.3, 3, 2, 0.5, 0.1], social: [0.3, 3, 2, 0.5, 0.1], freelancer: [0.1, 3, 3, 0.8, 0.2], other: [1, 1, 1, 1, 1] },
    rating: { owner: 4.3, manager: 4.1, strategist: 4.2, buyer: 3.8, creator: 3.7, social: 3.8, freelancer: 4.0, other: 3.3 },
    price: { owner: { p500: 0.6, p1000: 1.4, p2000: 2.4, depends: 1.4, no: 0.5 }, manager: { p1000: 1.5, p2000: 1.3 }, strategist: { p1000: 1.2, depends: 1.3 }, buyer: { p500: 1.2, p1000: 1.2 }, creator: { p500: 1.7, no: 1.4 }, social: { p500: 1.8, no: 1.4 }, freelancer: { p500: 1.7, no: 1.3, p2000: 0.4 }, other: {} },
  };
  const BASE = {
    role: { owner: 11, manager: 5, strategist: 6, buyer: 5, creator: 5, social: 6, freelancer: 12, other: 1 },
    tools: { sheets: 7, notion: 4, clickup: 4, ai: 6, whatsapp: 7, custom: 1, none: 1.5, other: 0.5 },
    pains: { brief: 5, understand: 3, scatter: 6, research: 4, audience: 3, strategy: 4, ideas: 4, diagnose: 3, tasks: 5, approvals: 4, reports: 4, other: 0.4 },
    ai: { reexplain: 7, generic: 6, accuracy: 4, prompt: 3, disconnected: 5, refs: 4, organize: 5, style: 4, other: 0.4 },
    feats: { f_workspace: 6, f_brief: 5, f_market: 4, f_audience: 4, f_strategy: 4, f_topics: 4, f_calendar: 4, f_perf: 3, f_ai: 6, f_kb: 3, f_ops: 4, f_portal: 3, f_approvals: 3.5, f_reports: 3, other: 0.3 },
    block: { price: 6, usability: 3, aiaccuracy: 4, privacy: 4, integration: 3, migration: 4, enough: 2.5, support: 2, other: 0.3 },
    price: { p500: 30, p1000: 28, p2000: 14, depends: 18, no: 10 },
    src: { fb_groups: 30, wa_groups: 25, linkedin: 18, paid: 8, direct: 10, referral: 6, other: 3 },
  };
  const NAMES = ['منى سامي', 'كريم عادل', 'هالة فؤاد', 'ياسر منصور', 'نادين رشدي', 'عمر الشريف', 'سلمى حسن', 'طارق نبيل', 'دينا مراد', 'أحمد زكي', 'ريم عاطف', 'بسمة جلال', 'شادي وجيه', 'رنا فاروق', 'مازن صبحي', 'لمياء كمال', 'هاني سعد', 'إيمان ناجي', 'وليد حمدي', 'سارة عوض'];
  const COMPANIES = ['استوديو ألفا (تجريبي)', 'بيتا ماركتنج (تجريبي)', 'جاما للتسويق (تجريبي)', 'دلتا ميديا (تجريبي)', 'أوميجا كريتيف (تجريبي)'];
  const TEXTS = [
    'نفسي أرفع بريف العميل مرة واحدة والسيستم يفهمه ويبني منه كل حاجة.', 'عايز مساعد AI يفتكر كل تفاصيل كل عميل ومش أكرر الشرح.', 'متابعة موافقات العملاء على المحتوى بتاخد وقت كبير جدًا.',
    'تقارير الأداء الشهرية لازم تبقى شبه أوتوماتيك.', 'محتاج مكان واحد لكل بيانات العملاء بدل الشيتات والواتساب.', 'أفكار وزوايا تسويقية مبنية على جمهور العميل الفعلي مش عامة.',
    'سهولة الاستخدام والسعر المناسب للفريلانسر.', 'تحليل المنافسين بشكل سريع ومنظم.', 'خصوصية بيانات العملاء مهمة جدًا بالنسبة لي.', 'ربط التقويم بخطة المحتوى وتتبع التنفيذ.',
    'لو فيه تكامل مع Meta Ads هيفرق معايا كتير.', 'بوابة بسيطة لصاحب البيزنس يتابع منها الشغل.', 'عايز أحافظ على أسلوبي في الكتابة مع كل عميل.', 'تنظيم المهام بين أعضاء الفريق.',
  ];

  ST.makeSeed = function () {
    const R = rng(20260915);
    const now = Date.now(), DAY = 86400000;
    const pick = (w, mods) => { const e = Object.entries(w).map(([k, v]) => [k, v * ((mods && mods[k]) || 1)]); const t = e.reduce((s, x) => s + x[1], 0); let r = R() * t; for (const [k, v] of e) { r -= v; if (r <= 0) return k; } return e[0][0]; };
    const pickN = (w, n, mods) => { const o = {}; Object.assign(o, w); const out = []; for (let i = 0; i < n && Object.keys(o).length; i++) { const k = pick(o, mods); out.push(k); delete o[k]; } return out; };
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const cl = ['c0', 'c1_3', 'c4_10', 'c11_20', 'c20p'], hrs = ['h5', 'h5_10', 'h10_20', 'h20_30', 'h30p'];
    const out = [];
    const TOTAL = 56, INCOMPLETE = 9;
    for (let i = 0; i < TOTAL; i++) {
      const role = pick(BASE.role);
      const ci = pick(Object.fromEntries(MODS.clients[role].map((v, k) => [k, v + 0.001])));
      const hi = clamp(Math.round(+ci * 0.8 + (R() * 2 - 1) + 0.3), 0, 4);
      const complete = i >= INCOMPLETE;
      const age = Math.pow(R(), 1.6) * 44; // skew to recent
      const startedAt = now - age * DAY - R() * DAY * 0.5;
      const dur = 130 + R() * 260 + (R() < 0.08 ? 400 : 0);
      const src = pick(BASE.src);
      const dev = pick(src === 'wa_groups' || src === 'fb_groups' ? { mobile: 80, desktop: 15, tablet: 5 } : { mobile: 45, desktop: 48, tablet: 7 });
      const ans = { q1: role, q2: cl[+ci] };
      if (role === 'other') ans.q1_other = 'مستشار مبيعات (تجريبي)';
      const stopAt = complete ? 12 : 2 + Math.floor(R() * 8);
      const tools = pickN(BASE.tools, 1 + Math.floor(R() * 3));
      if (stopAt >= 3) ans.q3 = tools.includes('none') ? ['none'] : tools;
      if (stopAt >= 4) ans.q4 = pickN(BASE.pains, 1 + Math.floor(R() * 3), MODS.pains[role]);
      if (stopAt >= 5) ans.q5 = hrs[hi];
      if (stopAt >= 6) { const z = R(); ans.q6 = z < 0.06 ? ['no_ai'] : z < 0.12 ? ['none_problem'] : pickN(BASE.ai, 1 + Math.floor(R() * 3)); }
      let rating = 0;
      if (stopAt >= 7) ans.q7 = pickN(BASE.feats, 2 + Math.floor(R() * 4), MODS.feats[role]);
      if (stopAt >= 8) { rating = clamp(Math.round(MODS.rating[role] + (R() + R() - 1) * 1.3), 1, 5); ans.q8 = rating; }
      if (stopAt >= 9) { ans.q9 = R() < 0.1 ? ['none'] : pickN(BASE.block, 1 + Math.floor(R() * 3)); }
      if (stopAt >= 10) { const m = Object.assign({}, MODS.price[role]); ans.q10 = pick(BASE.price, m); }
      if (stopAt >= 11) { const bias = rating >= 4 ? 1.8 : rating <= 2 ? 0.3 : 1; ans.q11 = pick({ yes_real: 28 * bias, yes_explore: 32 * bias, maybe: 22, no: 10 / bias }); }
      if (stopAt >= 12 && R() < 0.55) ans.q12 = TEXTS[Math.floor(R() * TEXTS.length)];
      const interested = ST.INTERESTED.includes(ans.q11);
      let contact = {};
      if (complete && R() < (interested ? 0.8 : 0.25)) {
        const ni = Math.floor(R() * NAMES.length);
        contact.name = NAMES[ni]; if (R() < 0.35) contact.company = COMPANIES[Math.floor(R() * COMPANIES.length)];
        const num = String(1000 + i * 37).padStart(4, '0');
        if (R() < 0.75) contact.whatsapp = '+2010000' + num;
        if (R() < 0.6 || !contact.whatsapp) contact.email = 'demo.user' + (i + 1) + '@example.com';
        contact.consent = R() < (interested ? 0.8 : 0.3);
      }
      const u = ST.CHANNEL_UTM[src];
      const utm = src === 'direct' ? {} : { source: u[0], medium: u[1], campaign: 'validation_wave1', content: R() < 0.5 ? 'post_a' : 'post_b' };
      const r = {
        id: 'R-' + String(i + 1).padStart(4, '0'), demo: true, versionId: 'v1', status: complete ? 'complete' : 'incomplete',
        startedAt, completedAt: complete ? startedAt + dur * 1000 : null, source: src, utm, referrer: src === 'referral' ? 'partner.example' : '', device: dev,
        answers: ans, contact, beta: { stage: 'interested', notes: [], tags: [], priority: 'medium', owner: '', contactedAt: null, followUpAt: null },
      };
      const consented = contact.consent && (contact.whatsapp || contact.email);
      if (complete && interested && consented) {
        r.beta.stage = pick({ interested: 38, contacted: 22, link_sent: 12, started: 9, fb_progress: 6, fb_done: 4, ended: 2, paid: 1, not_now: 4 });
        r.beta.priority = pick({ high: 3, medium: 5, low: 2 });
        if (r.beta.stage !== 'interested') { r.beta.contactedAt = startedAt + 2 * DAY; r.beta.owner = 'فريق المنتج (تجريبي)'; r.beta.notes.push({ t: startedAt + 2 * DAY, by: 'النظام (تجريبي)', text: 'ملاحظة تجريبية: تم التواصل الأولي.' }); }
        if (R() < 0.3) r.beta.tags.push('عميل محتمل قوي');
      }
      out.push(r);
    }
    return out.sort((a, b) => a.startedAt - b.startedAt).map((r, i) => Object.assign(r, { id: 'R-' + String(i + 1).padStart(4, '0') }));
  };
})();
