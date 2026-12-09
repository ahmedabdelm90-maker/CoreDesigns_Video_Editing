/* SMART TOOLS — Survey definition (v1 approved) + shared utils.  Production: loaded from `survey_versions`. */
window.ST = window.ST || {};
(function () {
  const o = (id, label, extra) => Object.assign({ id, label }, extra || {});

  ST.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  ST.has = (v) => v != null && v !== '' && !(Array.isArray(v) && !v.length);
  ST.fmt = (n, d) => (n == null || isNaN(n) ? 'غير متاح' : Number(n).toLocaleString('en', { maximumFractionDigits: d == null ? 0 : d }));
  ST.pct = (a, b) => (b ? (a / b) * 100 : null);
  ST.fp = (v) => (v == null ? 'غير متاح' : '\u2066' + v.toFixed(1) + '%\u2069');
  ST.r5 = (v) => '\u2066' + v.toFixed(2) + ' / 5\u2069';
  ST.uid = (p) => (p || 'id') + '_' + Math.random().toString(36).slice(2, 9);
  ST.clone = (x) => JSON.parse(JSON.stringify(x));
  ST.dt = (t) => (t ? new Date(t).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  ST.d = (t) => (t ? new Date(t).toLocaleDateString('ar-EG-u-nu-latn', { dateStyle: 'medium' }) : '—');
  ST.dur = (s) => (s == null ? 'غير متاح' : Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') + ' د');

  ST.DEFAULT_CONFIG = {
    status: 'open',
    texts: {
      pageTitle: 'SMART TOOLS — استطلاع الأعمال التسويقية',
      label: 'MARKETING BUSINESS OS',
      eyebrow: 'مستقبل إدارة الأعمال التسويقية.',
      headline: 'مهاراتك التسويقية وحدها مش كفاية عشان تزود دخلك وتحقق حرية أكبر في وقتك!',
      description:
        'ممكن تكون صاحب شركة او Freelancers شاطر لكن طريقة إدارتك لشغلك هي اللي بتحدد قدرتك على النمو والتوسع.\n\nكل ما عدد عملائك بيزيد بتزيد معاه مسؤولياتك وتفاصيل كل بيزنس، والاستراتيجيات والمهام والمتابعات والموافقات.\n\nومع تشتت البيانات وتعدد الأدوات وعدم وجود نظام عمل متكامل، بتلاقي نفسك قدام تحدٍ حقيقي:\n\n> إزاي تستقبل عملاء أكتر وتزود دخلك وتحافظ على جودة خدماتك وتجربة عملائك، من غير ما يكون ده على حساب وقتك ومجهودك؟\n\n## عشان كده بنبني NASAQ | نَسَق\n\nنظام تشغيل متكامل للأعمال التسويقية يجمع بين التفكير الاستراتيجي والإدارة التشغيلية والذكاء الاصطناعي وإدارة العلاقة مع العملاء داخل منظومة واحدة مترابطة.\n\nمن أول فهم البيزنس وتحليل السوق والجمهور والمنافسين مرورًا ببناء الاستراتيجيات والتخطيط وصولًا للتنفيذ والمتابعة وإدارة العملاء.\n\nهدفنا مش مجرد إننا نساعدك تنظم شغلك لكن إننا نساعدك تدير أعمالك التسويقية كبيزنس متكامل قابل للنمو والتوسع بأقل قدر من التعقيد التشغيلي.\n\n- وضوح أكبر في اتخاذ القرارات.\n- سيطرة أفضل على أعمالك وعملائك.\n- وقت أقل في الإدارة والمتابعة.\n- قدرة أكبر على التوسع وزيادة الدخل.\n\n** إحنا مش بنبني مجرد أداة تسويقية إحنا بنبني نظام عمل للمسوّقين وشركات التسويق.\n\nوعشان نبني نظام يعكس احتياجاتك الحقيقية محتاجين نسمع تجربتك.',
      supporting: 'شاركنا رأيك من خلال 12 سؤالًا فقط وساهم في بناء نظام العمل التسويقي اللي تحتاجه فعلًا، وكن من أوائل المستخدمين للنسخة التجريبية من NASAQ.',
      cta: 'شارك برأيك وكن من أوائل المستخدمين.',
      facts: '12 سؤالًا\nحوالي 3–4 دقائق\nبدون إنشاء حساب\nإمكانية إبداء الاهتمام بالنسخة التجريبية',
      introHeadline: 'أدر أعمالك التسويقية كبيزنس متكامل.',
      introDesc:
        'SMART TOOLS هو نظام تشغيل متكامل للأعمال التسويقية، يجمع بيانات عملائك واستراتيجياتك وخدماتك داخل مساحة عمل واحدة، مدعومة بذكاء اصطناعي يفهم سياق كل بيزنس.\n\nمن فهم البيزنس إلى التنفيذ التسويقي، داخل منظومة واحدة تساعدك على تحقيق وضوح أكبر، وسيطرة أفضل، وقدرة أعلى على النمو.',
      introFeatures:
        'مساحة عمل مستقلة لكل عميل\nتحليل البريف والبيزنس\nتحليل السوق والمنافسين\nتحليل الجمهور وتحديد البرسونا\nبناء الاستراتيجيات التسويقية\nاستراتيجية وإدارة المحتوى\nمساعد ذكاء اصطناعي متخصص\nإدارة الخدمات والمهام\nإدارة العلاقة مع العملاء\nمتابعة المحتوى والموافقات',
      introCta: 'استكمل الاستطلاع.',
      thanksHeadline: 'شكرًا لأنك جزء من تطوير مستقبل الأعمال التسويقية.',
      thanksDesc: 'مشاركتك تساعدنا في بناء SMART TOOLS بالشكل الذي يتناسب مع الاحتياجات الحقيقية للمسوقين وشركات التسويق.',
      thanksConditional: 'سنتواصل معك عند إتاحة النسخة التجريبية، لتكون من أوائل المستخدمين المشاركين في تطوير السيستم.',
      closedMsg: 'الاستطلاع متوقف عن استقبال الإجابات حاليًا. شكرًا لاهتمامك.',
    },
    introAfter: 'q6',
    sections: [
      { id: 's1', title: 'التعرف على طبيعة عملك' },
      { id: 's2', title: 'المشاكل وطريقة العمل الحالية' },
      { id: 's3', title: 'تقييم فكرة السيستم' },
      { id: 's4', title: 'التسعير والتجربة' },
    ],
    questions: [
      { id: 'q1', section: 's1', type: 'single', label: 'ما طبيعة عملك الحالية؟', required: true, enabled: true, options: [
        o('owner', 'صاحب شركة تسويق'), o('manager', 'Marketing Manager'), o('strategist', 'Marketing Strategist'), o('buyer', 'Media Buyer'),
        o('creator', 'Content Creator / Strategist'), o('social', 'Social Media Specialist'), o('freelancer', 'Freelancer متعدد الخدمات'), o('other', 'أخرى', { other: true })] },
      { id: 'q2', section: 's1', type: 'single', label: 'كم عميلًا تدير حاليًا؟', required: true, enabled: true, options: [
        o('c0', 'لا يوجد عملاء حاليًا'), o('c1_3', '1–3 عملاء'), o('c4_10', '4–10 عملاء'), o('c11_20', '11–20 عميلًا'), o('c20p', 'أكثر من 20 عميلًا')] },
      { id: 'q3', section: 's2', type: 'multi', label: 'ما الأدوات التي تستخدمها حاليًا في إدارة شغلك؟', required: true, enabled: true, max: null, options: [
        o('sheets', 'Excel / Google Sheets'), o('notion', 'Notion'), o('clickup', 'ClickUp / Trello'), o('ai', 'ChatGPT / Claude'), o('whatsapp', 'WhatsApp'),
        o('custom', 'سيستم خاص بالشركة'), o('none', 'لا أستخدم أدوات ثابتة'), o('other', 'أخرى', { other: true })] },
      { id: 'q4', section: 's2', type: 'multi', label: 'ما أبرز المشاكل التي تواجهك أثناء العمل مع العملاء؟', required: true, enabled: true, max: 7, options: [
        o('brief', 'عدم الحصول على بريف واضح من العميل'), o('understand', 'صعوبة فهم البيزنس بشكل عميق'), o('scatter', 'تشتت بيانات العملاء بين أدوات مختلفة'),
        o('research', 'البحث وتحليل السوق والمنافسين'), o('audience', 'تحليل الجمهور وتحديد البرسونا'), o('strategy', 'بناء استراتيجية تسويقية متكاملة'),
        o('ideas', 'استخراج أفكار وزوايا تسويقية جديدة'), o('diagnose', 'تشخيص أسباب ضعف النتائج'), o('tasks', 'تنظيم المهام ومتابعة الفريق'),
        o('approvals', 'التواصل مع العملاء والحصول على الموافقات'), o('reports', 'إعداد التقارير ومتابعة الأداء'), o('other', 'أخرى', { other: true })] },
      { id: 'q5', section: 's2', type: 'single', label: 'كم ساعة تقضي أسبوعيًا في البحث والتحليل والتخطيط وتنظيم العمل؟', required: true, enabled: true, options: [
        o('h5', 'أقل من 5 ساعات'), o('h5_10', 'من 5 إلى 10 ساعات'), o('h10_20', 'أكثر من 10 إلى 20 ساعة'), o('h20_30', 'أكثر من 20 إلى 30 ساعة'), o('h30p', 'أكثر من 30 ساعة')] },
      { id: 'q6', section: 's2', type: 'multi', label: 'ما أبرز المشاكل التي تواجهك عند استخدام الذكاء الاصطناعي في شغلك؟', required: true, enabled: true, max: null, options: [
        o('reexplain', 'إعادة شرح تفاصيل البيزنس في كل محادثة'), o('generic', 'الحصول على إجابات عامة وغير مخصصة'), o('accuracy', 'عدم دقة التحليل والتوصيات'),
        o('prompt', 'صعوبة كتابة البرومبت المناسب'), o('disconnected', 'عدم ترابط المخرجات بين المهام المختلفة'), o('refs', 'عدم الاعتماد على مراجع تسويقية موثوقة'),
        o('organize', 'صعوبة تنظيم المحادثات لكل عميل'), o('style', 'عدم الحفاظ على أسلوبي وطريقة عملي'),
        o('none_problem', 'لا أواجه مشاكل', { exclusive: true }), o('no_ai', 'لا أستخدم الذكاء الاصطناعي', { exclusive: true }), o('other', 'أخرى', { other: true })] },
      { id: 'q7', section: 's3', type: 'multi', label: 'ما أهم الخصائص التي تحتاج إليها في السيستم؟', required: true, enabled: true, max: 5, options: [
        o('f_workspace', 'مساحة عمل مستقلة لكل عميل'), o('f_brief', 'تحليل البريف والبيزنس والمنتجات والخدمات'), o('f_market', 'تحليل السوق والمنافسين'),
        o('f_audience', 'تحليل الجمهور وتحديد البرسونا'), o('f_strategy', 'بناء الاستراتيجيات التسويقية'), o('f_topics', 'استخراج الـTopics والـMarketing Angles'),
        o('f_calendar', 'بناء خطة وتقويم المحتوى'), o('f_perf', 'تحليل الأداء وتشخيص المشاكل التسويقية'), o('f_ai', 'مساعد AI يفهم سياق كل بيزنس'),
        o('f_kb', 'مكتبة معرفية ومراجع تسويقية متخصصة'), o('f_ops', 'إدارة الخدمات والمهام والفريق'), o('f_portal', 'بوابة متابعة خاصة بصاحب البيزنس'),
        o('f_approvals', 'موافقات العملاء على المحتوى قبل النشر'), o('f_reports', 'إعداد التقارير والعقود'), o('other', 'أخرى', { other: true })] },
      { id: 'q8', section: 's3', type: 'rating', label: 'إلى أي مدى ترى أن السيستم يمكن أن يساعدك في تطوير طريقة شغلك؟', required: true, enabled: true,
        scaleLabels: ['غير مفيد بالنسبة لي', 'مفيد بشكل محدود', 'مفيد إلى حد ما', 'مفيد', 'مفيد جدًا'], options: [] },
      { id: 'q9', section: 's3', type: 'multi', label: 'ما الأسباب التي قد تمنعك من الاعتماد على السيستم؟', required: true, enabled: true, max: null, options: [
        o('price', 'ارتفاع سعر الاشتراك'), o('usability', 'صعوبة الاستخدام'), o('aiaccuracy', 'عدم دقة مخرجات الذكاء الاصطناعي'), o('privacy', 'خصوصية وأمان بيانات العملاء'),
        o('integration', 'عدم التكامل مع الأدوات الحالية'), o('migration', 'صعوبة نقل بيانات العملاء الحاليين'), o('enough', 'الأدوات الحالية كافية بالنسبة لي'),
        o('support', 'عدم وجود دعم فني مناسب'), o('none', 'لا توجد عوائق حاليًا', { exclusive: true }), o('other', 'أخرى', { other: true })] },
      { id: 'q10', section: 's4', type: 'single', label: 'إذا أثبت السيستم قدرته على تحسين جودة شغلك وتوفير وقتك ومجهودك في إدارة أعمالك التسويقية، فما قيمة الاشتراك الشهري المناسبة لك؟', required: true, enabled: true,
        hint: 'العملة: جنيه مصري (EGP)', options: [
        o('p500', 'من 500 إلى أقل من 1,000 جنيه'), o('p1000', 'من 1,000 إلى أقل من 2,000 جنيه'), o('p2000', 'من 2,000 إلى 3,000 جنيه'),
        o('depends', 'يعتمد على الخصائص المتاحة وعدد العملاء'), o('no', 'غير مستعد للاشتراك بهذه الأسعار حاليًا')] },
      { id: 'q11', section: 's4', type: 'single', label: 'هل ترغب في تجربة السيستم مجانًا قبل الإطلاق الرسمي؟', required: true, enabled: true, options: [
        o('yes_real', 'نعم، ومستعد لتجربته على عملاء حقيقيين ومشاركة الفيدباك'), o('yes_explore', 'نعم، أرغب في استكشاف السيستم أولًا'), o('maybe', 'ربما بعد مشاهدة فيديو توضيحي'), o('no', 'لا حاليًا')] },
      { id: 'q12', section: 's4', type: 'long', label: 'ما الخاصية أو المشكلة التي تتمنى أن يحلها السيستم وتجعلك تعتمد عليه بشكل يومي؟', required: false, enabled: true, placeholder: 'شاركنا رأيك ومقترحاتك بحرية...', options: [] },
    ],
  };

  // stable analytics keys (production: stored as question.analytics_key)
  ST.SEG_IDS = ['owner', 'manager', 'strategist', 'buyer', 'creator', 'social', 'freelancer'];
  ST.INTERESTED = ['yes_real', 'yes_explore'];
  ST.PRICE_MID = { p500: 750, p1000: 1500, p2000: 2500 }; // estimation only (range midpoints)
  ST.STAGES = [
    ['interested', 'مهتم بالتجربة'], ['contacted', 'تم التواصل'], ['link_sent', 'تم إرسال رابط التجربة'], ['started', 'بدأ استخدام السيستم'],
    ['fb_progress', 'جاري الحصول على الفيدباك'], ['fb_done', 'تم الحصول على الفيدباك'], ['ended', 'انتهت التجربة'], ['paid', 'تحول إلى عميل مدفوع'], ['not_now', 'غير مهتم حاليًا'],
  ];
  ST.CHANNELS = [
    ['fb_groups', 'Facebook Groups'], ['wa_groups', 'WhatsApp Groups'], ['linkedin', 'LinkedIn'], ['paid', 'Paid Ads'], ['direct', 'Direct Traffic'], ['referral', 'Referrals'], ['other', 'Other Sources'],
  ];
  ST.CHANNEL_UTM = { fb_groups: ['facebook', 'group'], wa_groups: ['whatsapp', 'community'], linkedin: ['linkedin', 'social'], paid: ['meta', 'paid_social'], direct: ['', ''], referral: ['partner', 'referral'], other: ['other', 'other'] };
  ST.ROLES = {
    super: { label: 'Super Admin', desc: 'كل الصلاحيات', p: ['read', 'contacts', 'export', 'delete', 'builder', 'beta', 'priorities', 'settings'] },
    analyst: { label: 'Research Analyst', desc: 'تحليل وتصدير بدون بيانات التواصل', p: ['read', 'export', 'priorities'] },
    beta: { label: 'Beta Users Manager', desc: 'إدارة المهتمين وبيانات التواصل', p: ['read', 'contacts', 'beta', 'export'] },
    viewer: { label: 'Read-Only Viewer', desc: 'قراءة فقط', p: ['read'] },
  };
  ST.PRIVACY_DEFAULT = 'نستخدم إجاباتك لفهم احتياجات المسوقين وتحسين تصميم SMART TOOLS. بيانات التواصل (الاسم، الواتساب، البريد) اختيارية، وتُحفظ منفصلة عن الإجابات التحليلية، ولا نستخدمها للتواصل إلا بموافقتك الصريحة. لا نبيع بياناتك ولا نشاركها مع أطراف خارجية. يمكنك طلب حذف بياناتك في أي وقت عبر التواصل معنا.';
})();
