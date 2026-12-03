import type { Rec } from '@/types';
import { b } from '@/lib/utils';

/**
 * DEMONSTRATION DATA — fictional furniture business (TREE Furniture). Prices, costs, volumes and targets are invented.
 * Five independent offers with different pricing models, audiences, objectives and angles.
 */
const CID = 'c_tree'; const stamp = '2026-12-01T09:00:00.000Z';
const id = (k: string) => `${CID}_${k}`;
const base = (k: string, extra: Record<string, any>, order: number): Rec => ({ id: id(k), clientId: CID, demo: true, order, createdAt: stamp, updatedAt: stamp, ...extra }) as Rec;

export function treeOffers() {
  const offerCategories = [
    base('cat_living', { name: b('Living room', 'غرف المعيشة'), description: b('Ready-made seating and living room collections', 'قطع الجلوس ومجموعات المعيشة الجاهزة') }, 1),
    base('cat_bedroom', { name: b('Bedroom', 'غرف النوم'), description: b('Bedroom collections', 'مجموعات غرف النوم') }, 2),
    base('cat_custom', { name: b('Custom & services', 'تصنيع مخصص وخدمات'), description: b('Made-to-order work and delivery services', 'تصنيع حسب الطلب وخدمات التوصيل') }, 3),
  ];
  const offers = [
    base('off_sofa', {
      name: b('Ready-made corner sofas', 'ركنات جاهزة'), kind: 'product', categoryId: id('cat_living'), subcategory: b('L-shaped corner sofas', 'ركنات حرف L'), status: 'active',
      description: b('Solid-wood-frame corner sofas, in stock in 3 fabrics. (Demonstration data)', 'ركنات بهيكل خشب طبيعي، متوفرة بـ 3 أقمشة. (بيانات تجريبية)'),
      pricingModel: 'fixed', fixedPrice: 28500, paymentMethods: ['cash', 'card', 'installments'], installments: b('Up to 24 months via partner banks (demo)', 'حتى 24 شهر عبر بنوك شريكة (تجريبي)'), guarantees: b('5-year frame warranty', 'ضمان 5 سنين على الهيكل'),
      refundPolicy: b('Exchange within 14 days if unused', 'استبدال خلال 14 يوم لو غير مستخدم'), promotions: b('Free delivery in Cairo & Giza', 'توصيل مجاني للقاهرة والجيزة'),
      unitCost: 17000, variableCosts: 1500, opCosts: 600, targetCac: 1800, financialConfidential: 'yes',
      audienceIds: [id('a1'), id('a2')], idealCustomer: b('Couples and families furnishing a living room who want a durable showpiece.', 'أزواج وعائلات بيجهزوا ريسبشن وعايزين قطعة تعيش.'),
      problemsSolved: b('Sofas that sag or lose shape within 2 years.', 'كنب بيهبط ويفقد شكله في سنتين.'), motivations: [b('Durability', 'الاستحمال'), b('Looks like the photos', 'شكله زي الصور')], objections: [b('Price vs. cheaper imports', 'السعر مقابل المستورد الأرخص'), b('Fabric looks different at home', 'القماش بيبان مختلف في البيت')],
      awareness: 'solution', decisionTime: b('2–3 weeks, usually a showroom visit', '2–3 أسابيع غالباً بعد زيارة الشو روم'),
      valueProp: b('A corner sofa built to outlast the lease: solid-wood frame, 5-year warranty.', 'ركنة تعيش أكتر من الإيجار: هيكل خشب طبيعي وضمان 5 سنين.'), differentiation: b('Visible frame construction and in-stock fabrics.', 'هيكل مرئي وأقمشة متوفرة بالمخزون.'),
      functionalBenefits: [b('Modular corner', 'ركنة قابلة للتعديل')], emotionalBenefits: [b('Pride in the living room', 'فخر بالريسبشن')], competitorIds: [id('k1')],
      advantages: [b('Solid wood frame', 'هيكل خشب طبيعي')], weaknesses: [b('Limited fabric range', 'اختيارات أقمشة محدودة')],
      monthlySales: 18, monthlyRevenue: 513000, aov: 28500, convRate: 3.2, salesChannels: ['showroom', 'website', 'whatsapp'], deliveryTime: b('7–10 days (in stock)', '7–10 أيام (متوفر)'), geography: b('Cairo, Giza, Alexandria', 'القاهرة والجيزة والإسكندرية'), peakPeriods: b('Pre-Ramadan, wedding season', 'قبل رمضان وموسم الأفراح'),
      priority: 'high', roles: ['hero', 'bestSeller'], targetSales: 28, targetRevenue: 798000, targetLeads: 260, targetQualified: 120, targetCpa: 1800, targetRoas: 6, adBudget: 60000, channels: ['facebook', 'instagram', 'tiktok'], funnelStage: 'conversion', formats: ['demo', 'ugc', 'carousel'],
      testimonials: [b('"Same as the showroom — even better." (demo)', '"زي الشو روم وأحسن." (تجريبي)')], faq: [b('Can I change the fabric? Yes, from 3 options.', 'ينفع أغيّر القماش؟ أيوه من 3 اختيارات.')],
      variants: [
        { id: 'v1', color: b('Stone grey', 'رمادي حجري'), material: b('Linen blend', 'كتان مخلوط'), model: 'L-220', sku: 'TRF-SOFA-GR', price: 28500, cost: 17000, stock: 6 },
        { id: 'v2', color: b('Sand', 'رملي'), material: b('Velvet', 'قطيفة'), model: 'L-220', sku: 'TRF-SOFA-SD', price: 30500, cost: 18200, stock: 3 },
        { id: 'v3', color: b('Olive', 'زيتي'), material: b('Linen blend', 'كتان مخلوط'), model: 'L-260', sku: 'TRF-SOFA-OL', price: 33500, cost: 20100, stock: null },
      ],
    }, 1),
    base('off_set', {
      name: b('Ready-made living room sets', 'أطقم ريسبشن جاهزة'), kind: 'bundle', categoryId: id('cat_living'), status: 'active', includedOfferIds: [id('off_sofa')],
      description: b('Sofa + armchairs + tables bundles at a bundle discount. (Demonstration data)', 'باقات كنبة + فوتيه + ترابيزات بخصم الباقة. (بيانات تجريبية)'),
      pricingModel: 'discounted', originalPrice: 62000, discountedPrice: 54900, paymentMethods: ['cash', 'installments'], promotions: b('12% bundle saving', 'توفير 12% على الباقة'),
      unitCost: 36000, variableCosts: 2800, targetCac: 3500, financialConfidential: 'yes', audienceIds: [id('a1')],
      idealCustomer: b('Newlyweds furnishing a full living room in one purchase.', 'عرسان بيجهزوا ريسبشن كامل في مرة واحدة.'), problemsSolved: b('Mismatched pieces and multiple suppliers.', 'قطع مش متناسقة وأكتر من مورد.'),
      objections: [b('Total price', 'السعر الإجمالي')], awareness: 'product', valueProp: b('One coordinated living room, delivered and assembled.', 'ريسبشن متناسق كامل بيوصل ويتركب.'),
      monthlySales: 6, monthlyRevenue: 329400, aov: 54900, priority: 'medium', roles: ['premium', 'upsell'], targetSales: 10, targetRevenue: 549000, targetCpa: 3500, targetRoas: 5, adBudget: 30000, channels: ['facebook', 'instagram'], funnelStage: 'consideration', formats: ['igc', 'carousel'], salesChannels: ['showroom', 'whatsapp'],
    }, 2),
    base('off_bed', {
      name: b('Bedroom furniture', 'غرف نوم'), kind: 'product', categoryId: id('cat_bedroom'), status: 'seasonal', description: b('Winter bedroom collection in 3 finishes. (Demonstration data)', 'كولكشن غرف نوم الشتاء بـ 3 تشطيبات. (بيانات تجريبية)'),
      pricingModel: 'range', minPrice: 32000, maxPrice: 85000, paymentMethods: ['cash', 'installments'], priority: 'medium', roles: ['seasonalOffer', 'entry'], targetSales: 8, adBudget: 25000, channels: ['facebook', 'instagram'], funnelStage: 'consideration',
      idealCustomer: b('Home upgraders replacing a bedroom set.', 'ناس بتجدد غرفة النوم.'), objections: [b('Delivery & assembly worries', 'القلق من التوصيل والتركيب')], salesChannels: ['showroom'],
      variants: [{ id: 'v1', color: b('Walnut', 'جوز'), material: b('Solid beech', 'زان طبيعي'), model: 'Classic', sku: 'TRF-BED-WL', price: 48000, cost: null, stock: 2 }, { id: 'v2', color: b('Natural oak', 'سنديان طبيعي'), material: b('Oak veneer', 'قشرة سنديان'), model: 'Modern', sku: 'TRF-BED-OK', price: 32000, cost: null, stock: 4 }],
    }, 3),
    base('off_custom', {
      name: b('Custom furniture manufacturing', 'تصنيع أثاث مخصص'), kind: 'service', categoryId: id('cat_custom'), status: 'active', description: b('Made-to-measure furniture designed with the customer. (Demonstration data)', 'أثاث على المقاس بيتصمم مع العميل. (بيانات تجريبية)'),
      pricingModel: 'quotation', quotationNote: b('Quote after a site visit and a 3D design; 50% deposit.', 'عرض سعر بعد زيارة الموقع وتصميم 3D، ودفعة مقدمة 50%.'), avgQuote: 70000, paymentMethods: ['transfer', 'cash'],
      unitCost: 42000, variableCosts: 3500, targetCac: 4500, financialConfidential: 'yes', audienceIds: [id('a2')], idealCustomer: b('Home owners with non-standard spaces or specific tastes.', 'ملاك عندهم مساحات خاصة أو ذوق محدد.'),
      problemsSolved: b('Ready-made pieces that do not fit the space.', 'قطع جاهزة مش بتناسب المساحة.'), objections: [b('Long lead time', 'مدة التسليم طويلة'), b('Fear of a different final result', 'الخوف من نتيجة مختلفة')], awareness: 'problem',
      valueProp: b('Furniture drawn to your space, built by our own workshop.', 'أثاث مرسوم لمساحتك ومصنّع في ورشتنا.'), productionCapacity: b('4 projects / month', '4 مشاريع في الشهر'), deliveryTime: b('4–6 weeks', '4–6 أسابيع'), opLimits: b('Workshop capacity caps growth', 'طاقة الورشة بتحدد النمو'),
      monthlySales: 3, monthlyRevenue: 210000, priority: 'high', roles: ['premium', 'highMargin'], targetSales: 4, targetRevenue: 280000, targetLeads: 40, targetQualified: 12, targetCpa: 4500, adBudget: 20000, channels: ['instagram', 'youtube'], funnelStage: 'consideration', formats: ['educational', 'caseStudy'],
      packages: [
        { id: 'p1', name: b('Single piece', 'قطعة واحدة'), included: b('Design, build, delivery', 'تصميم وتصنيع وتوصيل'), excluded: b('Installation of fittings', 'تركيب الإكسسوارات'), price: 28000, timeline: b('3–4 weeks', '3–4 أسابيع'), audience: b('First-time custom buyers', 'أول تجربة تصنيع مخصص'), terms: b('50% deposit', 'مقدم 50%') },
        { id: 'p2', name: b('Full room', 'غرفة كاملة'), included: b('3D design, build, delivery, installation', 'تصميم 3D وتصنيع وتوصيل وتركيب'), excluded: b('Wall finishing', 'تشطيب الحوائط'), price: 85000, timeline: b('5–6 weeks', '5–6 أسابيع'), audience: b('Home upgraders', 'مجددي البيوت'), terms: b('50% deposit, 30% on delivery', 'مقدم 50% و30% عند التسليم') },
      ],
    }, 4),
    base('off_deliv', {
      name: b('Furniture delivery & installation', 'توصيل وتركيب الأثاث'), kind: 'service', categoryId: id('cat_custom'), status: 'active', description: b('Delivery, assembly and placement by the TREE team. (Demonstration data)', 'توصيل وتركيب وتوزيع بواسطة فريق TREE. (بيانات تجريبية)'),
      pricingModel: 'fixed', fixedPrice: 2500, paymentMethods: ['cash', 'card'], unitCost: 1600, targetCac: 0, financialConfidential: 'no', audienceIds: [id('a1'), id('a2')], idealCustomer: b('Any buyer worried about delivery and assembly.', 'أي مشتري قلقان من التوصيل والتركيب.'),
      problemsSolved: b('Damaged pieces and badly assembled furniture.', 'قطع بتتكسر وتركيب وحش.'), valueProp: b('Delivered and assembled in 3 hours by the team that built it.', 'بيوصل وبيتركب في 3 ساعات بنفس الفريق اللي صنّعه.'),
      priority: 'low', roles: ['crossSell', 'entry'], targetSales: 30, targetRevenue: 75000, channels: ['facebook'], funnelStage: 'conversion', formats: ['ugc'], deliveryCapacity: b('10 installations / day', '10 تركيبات في اليوم'), salesChannels: ['showroom', 'phone'],
    }, 5),
  ];
  const revenueStreams = [
    base('rs_ready', { name: b('Ready-made furniture sales', 'مبيعات الأثاث الجاهز'), model: 'sale', offerIds: [id('off_sofa'), id('off_set'), id('off_bed')], recurrence: 'oneTime', currentRevenue: 842400, targetRevenue: 1100000, growthPriority: 'high', notes: b('Demonstration figures', 'أرقام تجريبية') }, 1),
    base('rs_custom', { name: b('Custom manufacturing projects', 'مشاريع التصنيع المخصص'), model: 'project', offerIds: [id('off_custom')], recurrence: 'oneTime', currentRevenue: 210000, targetRevenue: 280000, growthPriority: 'high' }, 2),
    base('rs_service', { name: b('Delivery & installation fees', 'رسوم التوصيل والتركيب'), model: 'service', offerIds: [id('off_deliv')], recurrence: 'oneTime', currentRevenue: 45000, targetRevenue: 75000, growthPriority: 'low' }, 3),
  ];
  return { offerCategories, offers, revenueStreams };
}

type Spec = 'brand' | string[]; // 'brand' or offer keys; 'cat:living' targets a category
const O = (...k: string[]) => k;
export const TREE_LINKS: Record<string, Record<string, Spec>> = {
  audiences: { a1: O('off_set', 'off_bed', 'off_sofa'), a2: O('off_sofa', 'off_custom', 'off_deliv') },
  insights: { i1: O('off_set'), i2: O('off_deliv'), i3: O('off_custom'), i4: 'brand' },
  competitors: { k1: O('cat:cat_living'), k2: 'brand' },
  plans: { pa: 'brand', pq4: O('off_sofa', 'off_set', 'off_custom'), pm11: O('off_sofa'), pm12: O('off_set', 'off_bed', 'off_deliv') },
  pillars: { p1: O('off_custom', 'off_sofa'), p2: 'brand', p3: O('off_set', 'off_bed') },
  topics: { t1: O('off_sofa'), t2: 'brand', t3: O('off_set') },
  angles: { an1: O('off_sofa'), an2: 'brand', an3: O('off_set', 'off_bed'), an4: O('off_deliv') },
  concepts: { cr1: O('off_sofa'), cr2: 'brand', cr3: O('off_set'), cr4: O('off_deliv'), cr5: O('off_sofa', 'off_set') },
  content: { c1: O('off_sofa'), c2: 'brand', c3: O('off_set'), c4: O('off_deliv'), c5: O('off_sofa', 'off_set'), c6: O('off_bed'), c7: O('off_custom'), c8: 'brand', c9: O('cat:cat_living') },
  campaigns: { ca1: O('off_sofa', 'off_set', 'off_bed'), ca_custom: O('off_custom') },
  tests: { ts1: O('off_sofa', 'off_set'), ts2: O('off_deliv', 'off_sofa') },
  learnings: { l1: O('off_sofa'), l2: 'brand', l3: O('off_deliv') },
};

/** Adds demo scope links to c_tree records that have none yet (never overwrites a user's choice). */
export function applyTreeLinks(db: Record<string, Rec[]>) {
  for (const [col, map] of Object.entries(TREE_LINKS)) {
    db[col] = (db[col] ?? []).map((r) => {
      if (r.clientId !== CID || r.targetType) return r;
      const spec = map[r.id.replace(`${CID}_`, '')]; if (!spec) return r;
      if (spec === 'brand') return { ...r, targetType: 'brand' };
      const cat = spec.find((s) => s.startsWith('cat:'));
      return cat ? { ...r, targetType: 'category', offerCategoryId: id(cat.slice(4)) } : { ...r, targetType: 'offers', offerIds: spec.map(id) };
    });
  }
}

export function treeExtraCampaign(): Rec {
  return { id: id('ca_custom'), clientId: CID, name: b('Custom Furniture Inquiries', 'استفسارات التصنيع المخصص'), status: 'live', marketingObjective: 'leads', objective: b('Qualified custom-furniture inquiries', 'استفسارات تصنيع مخصص مؤهلة'), platform: 'instagram', audienceId: id('a2'), funnel: 'consideration', budget: 45000, startDate: '2026-11-10', endDate: '2027-01-10', offer: b('Free 3D design with a deposit', 'تصميم 3D مجاني مع المقدم'), t_leads: 40, t_cpl: 1100, a_spend: 31000, a_leads: 36, a_revenue: 140000, demo: true, createdAt: stamp, updatedAt: stamp } as Rec;
}
