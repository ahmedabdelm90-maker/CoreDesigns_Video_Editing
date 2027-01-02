# Ep02 captions: Egyptian spelling fixes + automatic chunking -> captions.json + SRT
import json, os
here = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(here, '..', 'src', 'transcript_whisper.json')))['words']
fix = {'أردار': 'أوردر', 'أردارات': 'أوردرات', 'الأردارات': 'الأوردرات', 'للأردارات': 'الأوردرات', 'انت': 'إنت',
       'معي': 'معايا', 'الإعلام': 'الإعلان', 'فعالية': 'فعلية', 'إجمال': 'إجمالي', 'العملة': 'العملاء',
       'النتك': 'الناتج', 'طوقات': 'توقعات', 'ومن': 'من', 'بتواصل': 'بتوصّل', 'ومسبب': 'وسبّب', 'لسا': 'لسه',
       'لك': 'لك', 'اقسم': 'اقسم', 'عالداشبورد،': 'عالداشبورد،'}
merge2 = {('ميديا', 'باير'): 'Media Buyer', ('الميديا', 'باير'): 'الـ Media Buyer', ('فايك', 'أردارز'): 'Fake Orders',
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
for i, w in enumerate(words): w['end'] = words[i+1]['start'] if i+1 < len(words) else 120.1
key = {'2،', 'ماكملش', 'شراء؟', 'صافي', 'أرباحك', 'أقل', 'احسبها', '700', '600', '500', '70%', '86%', '83%', '300',
       'و100', '50%', 'فعلية', 'مؤهلين', 'Fake Orders', 'بسرعة', 'المتفق', 'سبب', 'مرتجع', 'متابعة', 'بمليون', 'مليون',
       'ونص', 'اقسم', 'التالية', 'بدأت', 'مية', 'دفعة', 'الأسباب', 'توقعات', 'مباشر', 'عام', 'الجاي', 'SMART TOOLS'}
BB = {'ولا', 'هل', 'لو', 'قبل', 'يعني', 'كده', 'بس', 'على', 'واضرب', 'لإن', 'ومعرفة', 'وخلي', 'ممكن', 'وتحسين', 'وبراند',
      'وعشان', 'اقسم', 'وتأكد', 'بدل', 'ودي', 'المشروحة', 'ده', 'واتشحن', 'واستلم', 'ونسبة', 'و100', 'بنفس', 'وتبدأ'}
chunks, cur = [], []
for i, w in enumerate(words):
    nxt = words[i+1] if i+1 < len(words) else None
    cur.append(w)
    brk = (nxt is None or w['w'][-1] in '،؟' or len(cur) >= 4 or nxt['start'] - w['start'] > 0.9 and len(cur) >= 2
           or (nxt['w'] in BB and len(cur) >= 2))
    if brk: chunks.append(cur); cur = []
# merge orphan single words forward/backward
k = 0
while k < len(chunks):
    if len(chunks[k]) == 1 and k > 0 and len(chunks[k-1]) <= 3 and chunks[k][0]['start'] - chunks[k-1][-1]['start'] < 1.2:
        chunks[k-1] += chunks.pop(k); continue
    k += 1
caps = [{'start': c[0]['start'], 'end': c[-1]['end'], 'words': [{'w': x['w'], 'at': x['start'], 'k': x['w'].strip('،؟') in key or x['w'] in key} for x in c]} for c in chunks]
for i in range(len(caps) - 1):
    caps[i]['end'] = min(caps[i]['end'], caps[i+1]['start'])
    if caps[i]['end'] - caps[i]['start'] > 2.4: caps[i]['end'] = caps[i]['words'][-1]['at'] + 0.8
caps[-1]['end'] = 120.2
json.dump(caps, open(os.path.join(here, 'captions.json'), 'w'), ensure_ascii=False)
def ts(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); mi, ms = divmod(ms, 60000); se, ms = divmod(ms, 1000)
    return f"{h:02}:{mi:02}:{se:02},{ms:03}"
with open(os.path.join(here, '..', 'out', 'REEL02_captions_ar.srt'), 'w', encoding='utf-8') as f:
    for i, c in enumerate(caps, 1):
        f.write(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{' '.join(x['w'] for x in c['words'])}\n\n")
for c in caps: print(f"{c['start']:6.2f} {c['end']:6.2f}", ' '.join(x['w'] for x in c['words']))
