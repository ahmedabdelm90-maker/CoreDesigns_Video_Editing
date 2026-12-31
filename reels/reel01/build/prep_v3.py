# Captions for voice v3 (Egyptian spelling, manual chunking by word counts) -> captions.json + SRT
import json, os
here = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(here, '..', 'src', 'transcript_whisper_v3.json')))['words']
fix = {'كم': 'كام', 'وكم': 'وكام', 'سمارتوولز': 'SMART TOOLS', 'تزود': 'تزوّد', 'كمل': 'كمّل',
       'تقسم': 'تقسّم', 'ألف': '1000', 'أنت': 'إنت', 'العملة؟': 'العملاء؟', 'حصلوهم': 'حصلّهم',
       'تأكد': 'اتأكد', 'تشخيص': 'التشخيص', 'بتضيع': 'بتضيّع', 'لها': 'ليها'}
words = []
for w in W:
    t = w['word']
    if t == 'لك' and words and words[-1]['w'] == 'جابت': words[-1]['w'] = 'جابتلك'; continue
    if t == 'تجهزش' and words and words[-1]['w'] == 'ما': words[-1]['w'] = 'ماتجهزش'; continue
    if words and words[-1]['w'] == 'الـ': words[-1]['w'] = 'الـ' + t; continue
    words.append({'w': fix.get(t, t), 'start': round(w['start'], 2)})
for i, w in enumerate(words): w['end'] = words[i+1]['start'] if i+1 < len(words) else 54.5
key = {'1000', '500', 'الـ500', 'استلموا', 'ميزانية', 'إيه؟', 'ألغى', 'ماتجهزش', 'فشلت', 'مختلف', 'لسبع',
       'مراحل', 'مرحلة', 'عميلك', 'فين', 'SMART TOOLS', 'بالأرقام', 'أكبر', 'العملاء؟', 'الجاي', 'هنحسبها'}
SPLIT = [4, 4, 2, 4, 3, 5, 2, 3, 2, 4, 4, 5, 3, 4, 4, 3, 4, 4, 1, 1, 2, 2, 1, 1, 1, 4, 2, 3, 3, 4, 4, 4, 3, 5, 4, 2, 3, 3]
caps, k = [], 0
for n in SPLIT:
    c = words[k:k+n]; k += n
    if not c: break
    caps.append({'start': c[0]['start'], 'end': c[-1]['end'], 'words': [{'w': x['w'], 'at': x['start'], 'k': x['w'] in key} for x in c]})
assert k >= len(words), (k, len(words), [w['w'] for w in words[k:]])
for i in range(len(caps) - 1):
    caps[i]['end'] = min(caps[i]['end'], caps[i+1]['start']) if caps[i+1]['start'] - caps[i]['end'] < 0.6 else caps[i]['end']
    if caps[i]['end'] - caps[i]['start'] > 0 and caps[i+1]['start'] - caps[i]['start'] < 1.6: caps[i]['end'] = caps[i+1]['start']
caps[-1]['end'] = 54.6
json.dump(caps, open(os.path.join(here, 'captions.json'), 'w'), ensure_ascii=False)
def ts(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); mi, ms = divmod(ms, 60000); se, ms = divmod(ms, 1000)
    return f"{h:02}:{mi:02}:{se:02},{ms:03}"
with open(os.path.join(here, '..', 'out', 'REEL01_captions_ar.srt'), 'w', encoding='utf-8') as f:
    for i, c in enumerate(caps, 1):
        f.write(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{' '.join(x['w'] for x in c['words'])}\n\n")
for c in caps: print(c['start'], c['end'], ' '.join(x['w'] for x in c['words']))
