# Builds captions (Egyptian spelling, sentence-aware chunks) -> captions.json + SRT
import json, sys, os
here = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(here, '..', 'src', 'transcript_whisper.json')))
W = d['words']
fix = {'لك': None, 'كم': 'كام', 'وكم': 'وكام', 'أكثر': 'أكتر', 'سمارتوولز': 'SMART TOOLS',
       'واتساب': 'WhatsApp', 'وقرر': 'وقرّر', 'أن': 'إن', 'تزود': 'تزوّد', 'لهم': 'لهم',
       'الـ': 'الـ', 'كمل': 'كمّل', 'تقسم': 'تقسّم', 'فين': 'فين', 'ألف': '1000', 'أنت': 'إنت'}
words = []
for i, w in enumerate(W):
    t = w['word']
    if t == 'لك' and words and words[-1]['w'] == 'جابت':
        words[-1]['w'] = 'جابتلك'; words[-1]['end'] = w['end']; continue
    t = fix.get(t, t)
    words.append({'w': t, 'start': round(w['start'], 2), 'end': round(w['end'], 2)})
# merge "الـ" with next
m = []
for w in words:
    if m and m[-1]['w'] == 'الـ':
        m[-1] = {'w': 'الـ' + w['w'], 'start': m[-1]['start'], 'end': w['end']}; continue
    m.append(w)
words = m
key = {'1000', '500', 'الـ500', 'استلموا', 'ميزانية', 'إيه؟', 'ألغى', 'متجهزش', 'فشلت', 'مختلف',
       'رحلة', 'مرحلة', 'WhatsApp', 'مرتين', 'عميلك', 'فين', 'SMART TOOLS', 'وقرّر', 'احسبها',
       'أرباح', 'واقف', 'أكتر', 'الطلب'}
# chunking: break after punctuation, at sentence gaps, or max 4 words
chunks, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i+1] if i+1 < len(words) else None
    nb = nxt and (nxt['w'] in ('حصل', 'فلازم', 'تتابع') or (nxt['w'] == 'من' and i+2 < len(words) and words[i+2]['w'] == 'غير') or (nxt['w']=='من' and i+2 < len(words) and words[i+2]['w']=='SMART TOOLS'))
    brk = (w['w'].endswith('،') or w['w'].endswith('؟') or (len(cur) >= 4 and w['w'] not in ('فلوس','الشحنة')) or nxt is None or nb
           or nxt['start'] - w['end'] > 0.15 or w['w'] in ('ده', 'دلوقتي', 'نفسك', 'الشحن', 'متجهزش', 'فشلت', 'مختلف', 'واضحة', 'مرحلة', 'بعدها', 'مرتين', 'وقرّر', 'البيزنس', 'SMART TOOLS', 'فين'))
    if brk:
        chunks.append(cur); cur = []
# merge lone words (not stage names) into a neighbour
solo_ok = {'الإعلانات،','الإعلان،','التصفح،','التأكيد،','الشحن','والاستلام'}
k = 0
while k < len(chunks):
    c = chunks[k]
    if len(c) == 1 and c[0]['w'] not in solo_ok:
        if c[0]['w'] in ('فلازم',) and k+1 < len(chunks): chunks[k+1] = c + chunks[k+1]; chunks.pop(k); continue
        if k > 0 and len(chunks[k-1]) <= 4: chunks[k-1] += c; chunks.pop(k); continue
    k += 1
caps = []
for c in chunks:
    caps.append({'start': c[0]['start'], 'end': c[-1]['end'],
                 'words': [{'w': x['w'].rstrip('،'), 'at': x['start'], 'k': x['w'].rstrip('،') in key} for x in c]})
for i in range(len(caps) - 1):  # hold caption until next one if gap is short
    if caps[i+1]['start'] - caps[i]['end'] < 0.6: caps[i]['end'] = caps[i+1]['start']
json.dump(caps, open(os.path.join(here, 'captions.json'), 'w'), ensure_ascii=False)
def ts(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); mi, ms = divmod(ms, 60000); se, ms = divmod(ms, 1000)
    return f"{h:02}:{mi:02}:{se:02},{ms:03}"
with open(os.path.join(here, '..', 'out', 'REEL01_captions_ar.srt'), 'w', encoding='utf-8') as f:
    for i, c in enumerate(caps, 1):
        f.write(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{' '.join(x['w'] for x in c['words'])}\n\n")
print(len(caps)); [print(c['start'], ' '.join(x['w'] for x in c['words'])) for c in caps]
