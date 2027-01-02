# Ep02 captions: Egyptian spelling fixes + automatic chunking -> captions.json + SRT
import json, os
here = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(here, '..', 'src', 'transcript_fixed.json')))['words']
fix = {'الثاني': 'التاني', 'والثاني': 'والتاني', 'أنت': 'إنت', 'أنه': 'إن', 'أن': 'إن', 'قيمه': 'قيّمه', 'تقييمش': 'تقيّمش', 'بتقيم': 'بتقيّم', 'ويزبط': 'ويظبط', 'النتجة': 'الناتجة', 'النتج': 'الناتج', 'أربط': 'اربط', 'وإفين': 'وقف فين', 'سرقة': 'سرعة', 'فعلياً': 'فعليًا', 'طيب،': 'طيب،', 'أوضح': 'أوضح', 'تزبط': 'تظبط', 'أردار': 'أوردر', 'أردارات': 'أوردرات', 'الأردارات': 'الأوردرات', 'للأردارات': 'الأوردرات', 'انت': 'إنت',
       'معي': 'معايا', 'الإعلام': 'الإعلان', 'فعالية': 'فعلية', 'إجمال': 'إجمالي', 'العملة': 'العملاء',
       'النتك': 'الناتج', 'طوقات': 'توقعات', 'ومن': 'من', 'بتواصل': 'بتوصّل', 'ومسبب': 'وسبّب', 'لسا': 'لسه',
       'لك': 'لك', 'اقسم': 'اقسم', 'عالداشبورد،': 'عالداشبورد،'}
merge2 = {('جاب', 'لك'): 'جابلك', ('حقق', 'لك'): 'حققلك', ('أوضح', 'لك'): 'أوضحلك', ('ما', 'كملش'): 'ماكملش', ('Smart', 'Tools'): 'SMART TOOLS', ('10', '000'): '10,000', ('ميديا', 'باير'): 'Media Buyer', ('الميديا', 'باير'): 'الـ Media Buyer', ('فايك', 'أردارز'): 'Fake Orders',
          ('سمارت', 'تولز'): 'SMART TOOLS', ('ما', 'استلموش'): 'ماستلموش', ('ما', 'تسلمش'): 'ماتسلمش',
          ('ما', 'عندهاش'): 'ماعندهاش', ('بيجيب', 'لك'): 'بيجيبلك'}
words = []
for w in W:
    t = w['word'].strip()
    if t == '':  # whisper drops the % sign after numbers
        words[-1]['w'] += '%'; continue
    if words and (words[-1]['raw'], t) in merge2:
        words[-1]['w'] = merge2[(words[-1]['raw'], t)]; words[-1]['raw'] = None; continue
    words.append({'w': fix.get(t, t), 'raw': t, 'start': round(w['start'], 2)})
for w in words:
    if w['w'] in ('86%', '83%'): pass
for i, w in enumerate(words): w['end'] = words[i+1]['start'] if i+1 < len(words) else 128.2
key = {'مؤهلين', 'قليلة', 'ضعيفة', 'الإعلانية', '10,000', 'كبيرة', 'الخصم', 'محددة', 'واضحة', 'والقيمة', '200', '50', '80', '125', '100', 'أفضل', 'المستلم', 'مكلفك', 'أكتر', 'المناسب', 'توقعاته', 'اربط', 'الإلغاء', 'المسجل', 'وصافي', 'سرعة', 'العرض', '2،', 'ماكملش', 'شراء؟', 'صافي', 'أرباحك', 'أقل', 'احسبها', '700', '600', '500', '70%', '86%', '83%', '300',
       'و100', '50%', 'فعلية', 'مؤهلين', 'Fake Orders', 'بسرعة', 'المتفق', 'سبب', 'مرتجع', 'متابعة', 'بمليون', 'مليون',
       'ونص', 'اقسم', 'التالية', 'بدأت', 'مية', 'دفعة', 'الأسباب', 'توقعات', 'مباشر', 'عام', 'الجاي', 'SMART TOOLS'}
BB = {'ولا', 'هل', 'لو', 'قبل', 'يعني', 'كده', 'بس', 'على', 'واضرب', 'لإن', 'ومعرفة', 'وخلي', 'ممكن', 'وتحسين', 'وبراند',
      'وعشان', 'اقسم', 'وتأكد', 'بدل', 'ودي', 'المشروحة', 'ده', 'واتشحن', 'واستلم', 'ونسبة', 'و100', 'بنفس', 'وتبدأ'}
SEG = [x['start'] if x['start'] < 47.7 else x['start'] - 0.26 for x in json.load(open(os.path.join(here, '..', 'src', 'transcript_whisper.json')))['segments']]
SEG += [24.06, 51.32, 57.34, 64.50, 72.52, 85.04, 103.82, 115.66, 121.16]
segb = lambda t: any(abs(t - s) < 0.08 for s in SEG)
chunks, cur = [], []
for i, w in enumerate(words):
    nxt = words[i+1] if i+1 < len(words) else None
    cur.append(w)
    brk = (nxt is None or w['w'][-1] in '،؟' or len(cur) >= 4 or nxt['start'] - w['start'] > 0.9 and len(cur) >= 2
           or (nxt['w'] in BB and len(cur) >= 2) or segb(nxt['start']))
    if brk: chunks.append(cur); cur = []
# merge orphan single words: backward unless the word starts a sentence, then forward
k = 0
while k < len(chunks):
    if len(chunks[k]) == 1 and len(chunks) > 1:
        w0 = chunks[k][0]
        if k > 0 and not segb(w0['start']) and len(chunks[k-1]) <= 4 and w0['w'] not in ('ليه؟', 'التأكيد،'):
            chunks[k-1] += chunks.pop(k); continue
        if k + 1 < len(chunks) and w0['w'] in ('لو', 'طيب،'):
            chunks[k+1] = chunks[k] + chunks[k+1]; chunks.pop(k); continue
    k += 1
caps = [{'start': c[0]['start'], 'end': c[-1]['end'], 'words': [{'w': x['w'], 'at': x['start'], 'k': x['w'].strip('،؟') in key or x['w'] in key} for x in c]} for c in chunks]
for i in range(len(caps) - 1):
    caps[i]['end'] = min(caps[i]['end'], caps[i+1]['start'])
    if caps[i]['end'] - caps[i]['start'] > 2.4: caps[i]['end'] = caps[i]['words'][-1]['at'] + 0.8
caps[-1]['end'] = 128.3
json.dump(caps, open(os.path.join(here, 'captions.json'), 'w'), ensure_ascii=False)
def ts(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); mi, ms = divmod(ms, 60000); se, ms = divmod(ms, 1000)
    return f"{h:02}:{mi:02}:{se:02},{ms:03}"
with open(os.path.join(here, '..', 'out', 'REEL03_captions_ar.srt'), 'w', encoding='utf-8') as f:
    for i, c in enumerate(caps, 1):
        f.write(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{' '.join(x['w'] for x in c['words'])}\n\n")
for c in caps: print(f"{c['start']:6.2f} {c['end']:6.2f}", ' '.join(x['w'] for x in c['words']))
