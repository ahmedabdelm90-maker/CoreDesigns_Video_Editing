#!/usr/bin/env python3
"""Pipeline: TTS -> tempo -> transcribe -> align script to words -> spec JSON.
Usage: build.py voice N... | build.py spec N..."""
import json, os, re, subprocess, sys, difflib, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from specs import REELS

D = os.path.dirname(os.path.abspath(__file__))
INSTR = "تكلم باللهجة المصرية العامية الطبيعية زي صانع محتوى مصري محترف بيشرح بيزنس على ريلز. نبرة واثقة ودافية وحماسية بشكل هادي، إيقاع سريع شوية، وقفات قصيرة عند النقط، وتأكيد على الأرقام."
ORD = {1: 'الأول', 2: 'التاني', 3: 'التالت', 4: 'الرابع', 5: 'الخامس', 6: 'السادس', 7: 'السابع', 8: 'التامن', 9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر'}

def phrases(r):
    out = []
    for si, s in enumerate(r['scenes']):
        for pi, ph in enumerate(s['say']): out.append((si, pi, ph))
    out.append(('outro', 0, r['outro']['say']))
    return out

def script_text(r):
    lines, cur = [], None
    for si, pi, ph in phrases(r):
        if si != cur: lines.append(ph); cur = si
        else: lines[-1] += ' ' + ph
    return '\n'.join(lines)

def post(url, body=None, files=None):
    if files is None:
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer x'})
        return urllib.request.urlopen(req, timeout=600).read()

def dur(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).decode())

def voice(n):
    r = REELS[n]; raw = f'{D}/v/raw{n:02d}.wav'; os.makedirs(f'{D}/v', exist_ok=True)
    if not os.path.exists(raw):
        audio = post('https://api.openai.com/v1/audio/speech', dict(model='gpt-4o-mini-tts', voice='onyx', input=script_text(r), response_format='wav', instructions=INSTR))
        open(raw, 'wb').write(audio)
    d = dur(raw); tempo = min(max(1.07, d / (79.0 if n == 1 else 59.0)), 1.13)
    out = f'{D}/v/voice{n:02d}.wav'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', f'atempo={tempo:.4f},loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', out], check=True)
    tr = subprocess.check_output(['curl', '-s', 'https://api.openai.com/v1/audio/transcriptions', '-H', 'Authorization: Bearer x', '-F', f'file=@{out}', '-F', 'model=whisper-1', '-F', 'language=ar', '-F', 'response_format=verbose_json', '-F', 'timestamp_granularities[]=word'])
    open(f'{D}/v/tr{n:02d}.json', 'wb').write(tr)
    return n, round(d, 1), round(tempo, 3), round(dur(out), 1)

AR = str.maketrans({'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ؤ': 'و', 'ئ': 'ي'})
def norm(w):
    w = re.sub(r'[\u064B-\u0652\u0640]', '', w).translate(AR)
    w = re.sub(r'[^\w]', '', w)
    return w

def align(stoks, wwords):
    a = [norm(x) for x in stoks]; b = [norm(x['word']) for x in wwords]
    times = [None] * len(a)
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1): times[i1 + k] = wwords[j1 + k]['start']
        elif tag == 'replace' and (i2 - i1) == (j2 - j1):
            for k in range(i2 - i1): times[i1 + k] = wwords[j1 + k]['start']
        elif tag == 'replace':
            for k in range(i2 - i1): times[i1 + k] = wwords[j1 + int(k * (j2 - j1) / (i2 - i1))]['start']
    known = [i for i, t in enumerate(times) if t is not None]
    for i in range(len(times)):
        if times[i] is None:
            prev = max([k for k in known if k < i], default=None); nxt = min([k for k in known if k > i], default=None)
            if prev is None: times[i] = times[nxt] if nxt is not None else 0
            elif nxt is None: times[i] = times[prev] + 0.3 * (i - prev)
            else: times[i] = times[prev] + (times[nxt] - times[prev]) * (i - prev) / (nxt - prev)
    for i in range(1, len(times)): times[i] = max(times[i], times[i - 1])
    return times

def spec(n):
    r = REELS[n]; tr = json.load(open(f'{D}/v/tr{n:02d}.json'))
    words = tr['words']; total = dur(f'{D}/v/voice{n:02d}.wav') + 0.8
    ph = phrases(r); toks, owner = [], []
    for idx, (si, pi, text) in enumerate(ph):
        for w in text.split(): toks.append(w); owner.append(idx)
    times = align(toks, words)
    pstart, ptoks = {}, {}
    for i, o in enumerate(owner):
        pstart.setdefault(o, times[i]); ptoks.setdefault(o, []).append((toks[i], times[i]))
    key = {(si, pi): idx for idx, (si, pi, _) in enumerate(ph)}
    def at(si, b, w):
        idx = key[(si, b)]
        if w:
            nw = norm(w)
            for tok, t in ptoks[idx]:
                if nw and nw in norm(tok): return t
            print(f'  ! reel {n} scene {si}: word "{w}" not found in phrase {b}')
        return pstart[idx]
    scenes = []
    for si, s in enumerate(r['scenes']):
        t0 = 0 if si == 0 else max(0, pstart[key[(si, 0)]] - 0.15)
        items, last = [], -1
        for it in s['items']:
            it = dict(it); t = at(si, it.pop('_b', 0), it.pop('_w', None))
            if it['k'] in ('card', 'bar', 'step', 'row', 'chips') and t <= last + 0.12: t = last + 0.18
            it['t'] = round(t, 3); last = t
            if '_tw' in it or '_tb' in it:
                it['tb'] = round(at(si, it.pop('_tb', 0), it.pop('_tw', None)), 3)
            if it['k'] == 'chips':
                lt = -1
                for c in it['list']:
                    ct = at(si, c.pop('_b'), c.pop('_w')); ct = max(ct, lt + 0.15); c['t'] = round(ct, 3); lt = ct
            if it.get('then'):
                for x in it['then']:
                    x['t'] = round(at(si, x.pop('_b', x.pop('b', 0)), x.pop('_w', x.pop('w', None))), 3)
            items.append(it)
        scenes.append(dict(t0=round(t0, 3), items=items, gap=s.get('gap')))
    ot = pstart[key[('outro', 0)]] - 0.15
    for i, s in enumerate(scenes): s['t1'] = round(scenes[i + 1]['t0'] if i + 1 < len(scenes) else ot, 3)
    otoks = ptoks[key[('outro', 0)]]
    def ow(w): return next((t for tok, t in otoks if norm(w) in norm(tok)), ot + 1)
    out = dict(chn=r['chn'], total=round(total, 2), scenes=scenes,
               outro=dict(t=round(ot, 3), tl=round(ow('دليل'), 3), tlogo=round(ow('سمارت'), 3), k='الفصل ' + ORD[n], title=r['title'], paras=r['outro']['paras'],
                          line=f'الفصل {r["chn"]} من دليل <span class="cu">«عميلك فين؟»</span>'))
    json.dump(out, open(f'{D}/v/spec{n:02d}.json', 'w'), ensure_ascii=False, indent=1)
    return n, out['total'], [s['t0'] for s in scenes], ot

if __name__ == '__main__':
    mode, ns = sys.argv[1], [int(x) for x in sys.argv[2:]]
    if mode == 'voice':
        with ThreadPoolExecutor(6) as ex:
            for res in ex.map(voice, ns): print('voice', res, flush=True)
    else:
        for n in ns: print('spec', spec(n))
