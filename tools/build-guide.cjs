// Builds docs/STRATEGY-OS-Product-User-Guide.pdf from real screenshots (Chromium print).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '..'); const shot = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'docs/screenshots/ar', n + '.png')).toString('base64');
const T = { impl: ['✅ مُنفَّذ ومُختبر', '#166534'], demo: ['🧪 تجريبي (محاكاة)', '#92400e'], fut: ['🔜 مستقبلي', '#475569'] };
const ch = [
 ['مقدمة: إيه هو STRATEGY OS؟', null, 'impl', ['منصة لإدارة التسويق والإبداع لأكتر من عميل في مكان واحد: من الفهم (بيزنس/جمهور/منافسين) للاستراتيجية للمحتوى للإنتاج للاختبار للتعلّم.', 'النسخة دي <b>واجهة تجريبية (Front-end demo)</b>: كل البيانات وهمية ومتخزنة في المتصفح فقط. مفيش سيرفر ولا تسجيل دخول ولا ذكاء اصطناعي حقيقي.']],
 ['التشغيل والتنقل العام', 'dashboard', 'impl', ['الشريط الجانبي فيه قسم الوكالة وقسم العميل. فوق: اختيار العميل، البحث (Ctrl+K)، الشهر/السنة، الإنشاء السريع، الإشعارات، اللغة، الثيم.', 'اختصارات: <code>g d</code> لوحة التحكم، <code>g c</code> العملاء، <code>g t</code> المهام، <code>?</code> قائمة الاختصارات.']],
 ['لوحة تحكم الوكالة', 'dashboard', 'impl', ['مؤشرات سريعة (عملاء نشطين، ميزانية، قيد الإنتاج، موافقات معلقة، مهام متأخرة) ورسوم الحالة وضغط الشغل على الفريق. الفلاتر بتتحفظ حتى بعد الريفريش.']],
 ['العملاء ومعالج إضافة عميل', 'clients', 'impl', ['قائمة العملاء بحالاتهم، مع إضافة عميل جديد بمعالج خطوات، ونسخ وأرشفة. كل عميل ليه مساحة عمل معزولة تماماً.']],
 ['نظرة عامة على العميل', 'overview', 'impl', ['ملخص الأهداف والتقدم والمحتوى والحملات الجارية للعميل المختار.']],
 ['Business Intelligence', 'business', 'impl', ['ملف البيزنس: العرض، الأهداف، SWOT، نقاط البيع. بيتعدل من نفس الصفحة.']],
 ['Audience Intelligence', 'audience', 'impl', ['شرائح الجمهور، الألم، الاعتراضات، لغة العميل، مصدر المعلومة ودرجة الثقة.']],
 ['المنافسين', 'competitors', 'impl', ['تحليل المنافسين: الموقع، نقاط القوة والضعف، فرص التمايز.']],
 ['الاستراتيجية السنوية / الربعية / الشهرية', 'plans-annual', 'impl', ['أهداف ومؤشرات ومزيج محتوى لكل مستوى، مع التحقق من مزيج المحتوى وتوليد مسودة الشهر الجاي.']],
 ['Social Strategy', 'social', 'impl', ['المنصات، الأدوار، الإيقاع، والـ KPIs لكل منصة.']],
 ['محرك الاستراتيجية الإبداعية', 'creative', 'impl', ['السلسلة: Insight → Pillar → Topic → Angle → Concept → Hook → Script → Asset → Test → Result → Learning. أربع عروض: شجرة، جدول، Kanban، معرض. درجة الأولوية بتتحسب من أوزان تقدر تعدلها.']],
 ['مكتبة المحتوى', 'content', 'impl', ['كل قطعة محتوى بكود تلقائي (مثال ELV-CR-001) وحالة ومنصة وصيغة ومعاينة.']],
 ['التقويم', 'calendar', 'impl', ['عرض سنوي/شهري/أسبوعي/قائمة. السحب والإفلات بالماوس لتغيير التاريخ، وعلى الموبايل بتستخدم "نقل إلى".']],
 ['لوحة الإنتاج (11 مرحلة)', 'production', 'impl', ['Kanban من مخزن الأفكار لحد النشر والتقييم، مع تنبيه التأخير ودرج تفاصيل المهمة.']],
 ['الحملات', 'campaigns', 'impl', ['ميزانية، هدف، فترة، وربط بالمحتوى والاختبارات. الأرقام بتتدخل يدوي.']],
 ['اختبار الكرييتيف', 'testing', 'impl', ['المقاييس الناقصة بتظهر <b>N/A</b> مش صفر. اقتراح القرار محتاج حد أدنى (5000 ظهور و15 نتيجة) وبيقارن ROAS وتكلفة الليد المؤهل — <b>مش CTR أو CPL لوحدهم</b>، ومفيش "فائز" تلقائي: القرار بيد الإنسان.']],
 ['التحليلات', 'analytics', 'impl', ['رسوم الأداء حسب القناة والكرييتيف والفترة.']],
 ['التعلّم والقرارات', 'learning', 'impl', ['كل اختبار بيتحول لدرس مسجّل وقرار (Scale / Iterate / Stop) بسبب مكتوب.']],
 ['الأصول', 'assets', 'impl', ['مكتبة روابط للأصول (مفيش رفع ملفات في النسخة دي).']],
 ['التقارير والطباعة', 'reports', 'impl', ['قوالب تقارير بتتولد من بيانات العميل، فقرات قابلة للتعديل، وحفظ وطباعة/PDF عن طريق نافذة طباعة المتصفح.']],
 ['المهام والموافقات والأداء (الوكالة)', 'tasks', 'impl', ['عرض موحد لكل العملاء للمهام والموافقات المعلقة وأداء الفريق.']],
 ['الفريق والصلاحيات', 'team', 'demo', ['١٢ عضو وهمي. مصفوفة الصلاحيات ومبدّل المستخدم للعرض فقط — <b>مش أمان حقيقي</b>.']],
 ['مساعد الذكاء الاصطناعي', 'ai', 'demo', ['واجهة تجريبية: الردود قوالب جاهزة من بيانات العميل المختار فقط، ومعلّمة بوضوح. جاهزة لربطها بـ endpoint حقيقي لاحقاً.']],
 ['الإعدادات والنسخ الاحتياطي', 'settings', 'impl', ['اللغة والثيم وتصدير JSON وإعادة ضبط البيانات التجريبية.']],
 ['حدود النسخة والخطوات الجاية', null, 'fut', ['<b>غير متاح حالياً:</b> تسجيل دخول، قاعدة بيانات مشتركة، تكامل مع منصات الإعلانات، رفع ملفات، تعليقات، إشعارات بريد، ذكاء اصطناعي حقيقي.', '<b>الخطوة التالية:</b> ربط Supabase عبر الـ repository الجاهز، ثم الصلاحيات الحقيقية، ثم التكاملات.']],
];
const eleven = ch.length; // case study appended
const toc = ch.map((c, i) => `<li><span>${i + 1}. ${c[0]}</span></li>`).join('') + `<li><span>${eleven + 1}. دراسة حالة: ELEVEN من الفكرة للتعلّم</span></li>`;
const pages = ch.map((c, i) => `<section class="pg"><h2><i>${i + 1}</i>${c[0]}</h2><span class="tag" style="color:${T[c[2]][1]};border-color:${T[c[2]][1]}">${T[c[2]][0]}</span>${c[3].map((p) => `<p>${p}</p>`).join('')}${c[1] ? `<img src="${shot(c[1])}">` : ''}</section>`).join('');
const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
@page{size:A4;margin:16mm 14mm}*{box-sizing:border-box}body{font-family:'IBM Plex Sans Arabic','Noto Sans Arabic',sans-serif;color:#202124;font-size:12.5pt;line-height:1.8;margin:0}
.cover{height:262mm;display:flex;flex-direction:column;justify-content:center;background:#451851;color:#fff;padding:20mm;margin:-16mm -14mm;height:297mm;page-break-after:always}
.cover h1{font-size:34pt;margin:0}.cover p{color:#EFE0CB;font-size:15pt}.cover small{color:#AE6B61;margin-top:30mm}
h2{color:#451851;font-size:18pt;border-bottom:2px solid #AE6B61;padding-bottom:4px;display:flex;gap:10px;align-items:center}h2 i{font-style:normal;background:#451851;color:#fff;border-radius:50%;min-width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-size:12pt}
.pg{page-break-after:always;break-inside:avoid}.tag{display:inline-block;border:1px solid;border-radius:12px;padding:0 10px;font-size:10pt;margin:6px 0}
img{width:100%;border:1px solid #E5E7EB;border-radius:8px;margin-top:8px}code{direction:ltr;background:#F1F1F4;padding:0 4px;border-radius:4px}
.toc{page-break-after:always}.toc li{border-bottom:1px dotted #bbb;padding:3px 0;list-style:none}.toc ul{padding:0}
table{width:100%;border-collapse:collapse;font-size:11pt}td,th{border:1px solid #E5E7EB;padding:5px 8px;text-align:right}th{background:#EFE0CB}
</style></head><body>
<div class="cover"><h1>STRATEGY OS</h1><p>Marketing &amp; Creative Intelligence</p><p>دليل المنتج والمستخدم — النسخة التجريبية v0.9</p><small>كل البيانات والأسماء في الدليل وهمية للعرض فقط</small></div>
<section class="toc"><h2>الفهرس</h2><ul>${toc}</ul></section>
${pages}
<section class="pg"><h2><i>${eleven + 1}</i>دراسة حالة: ELEVEN (برنامج لإدارة المشاريع — بيانات وهمية)</h2>
<table><tr><th>الخطوة</th><th>اللي بيحصل في النظام</th><th>الصفحة</th></tr>
<tr><td>١. الفهم</td><td>ملف البيزنس + شرائح الجمهور (مثلاً: ضغط على ربحية المشاريع) + المنافسين</td><td>Business / Audience</td></tr>
<tr><td>٢. التخطيط</td><td>خطة سنوية وربعية وشهرية مع مزيج المحتوى</td><td>Annual / Quarterly / Monthly</td></tr>
<tr><td>٣. الإبداع</td><td>محاور: "التحكم في ربحية المشروع"، "التشغيل بدون فوضى"، "الإثبات والتبنّي" ← مواضيع ← زوايا ← أفكار وهوكس</td><td>Creative Strategy</td></tr>
<tr><td>٤. الإنتاج</td><td>المحتوى يتحول لمهام تمشي على Kanban ١١ مرحلة وتتجدول في التقويم</td><td>Content / Production / Calendar</td></tr>
<tr><td>٥. الحملات والاختبار</td><td>حملة تتربط باختبارات كرييتيف؛ المقاييس الناقصة N/A؛ اقتراح قرار بشروط حد أدنى</td><td>Campaigns / Testing</td></tr>
<tr><td>٦. التعلّم</td><td>تسجيل الدرس والقرار ثم دخوله في خطة الشهر الجاي</td><td>Learning / Reports</td></tr></table>
<img src="${shot('creative')}"><p style="font-size:10pt;color:#73717A">لقطة حقيقية من النسخة التجريبية لمحرك الاستراتيجية الإبداعية لعميل ELEVEN.</p></section>
</body></html>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(html, { waitUntil: 'load' }); await p.pdf({ path: path.join(root, 'docs/STRATEGY-OS-Product-User-Guide.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true }); await b.close(); console.log('ok'); })();
