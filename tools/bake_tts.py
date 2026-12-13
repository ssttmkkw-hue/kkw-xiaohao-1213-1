#!/usr/bin/env python3
"""Pre-generate voice clips for all works (offline, Kokoro via sherpa-onnx).

usage: node tools/extract_lines.mjs > lines.json
       python3 tools/bake_tts.py lines.json --models /path/to/models [--only fog-harbor] [--lang zh]

Output: assets/audio/<work>/<lang>/<id>.mp3  + assets/audio/<work>/manifest.json
Clips are cached by hash(text, voice, speed): editing one line re-bakes only that line.
"""
import sys, os, json, hashlib, subprocess, argparse, re
import numpy as np, soundfile as sf, sherpa_onnx

ap = argparse.ArgumentParser()
ap.add_argument('jobs'); ap.add_argument('--models', required=True)
ap.add_argument('--only'); ap.add_argument('--lang'); ap.add_argument('--out', default='assets/audio')
args = ap.parse_args()
jobs = json.load(open(args.jobs))
if args.only: jobs = [j for j in jobs if j['work'] == args.only]
if args.lang: jobs = [j for j in jobs if j['lang'] == args.lang]

def load(name):
    d = os.path.join(args.models, {'v11': 'kokoro-multi-lang-v1_1', 'v10': 'kokoro-multi-lang-v1_0'}[name]) + '/'
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
            model=d + 'model.onnx', voices=d + 'voices.bin', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data',
            dict_dir=d + 'dict', lexicon=EXTRA + d + 'lexicon-us-en.txt,' + d + 'lexicon-zh.txt'), num_threads=4),
        rule_fsts=d + 'date-zh.fst,' + d + 'number-zh.fst', max_num_sentences=1))
EXTRA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'en-lexicon-extra.txt') + ','
engines = {}

def clean(text, lang):
    t = text.replace('“', '').replace('”', '').replace('——', '，').replace('—', ', ' if lang == 'en' else '，')
    t = t.replace('……', '，').replace('...', ', ').replace('…', '，')
    t = t.replace('’', "'").replace('‘', "'")
    if lang == 'zh': t = t.replace('微—Wei', '微')
    else: t = re.sub(r'(?<=[A-Za-z])-(?=[A-Za-z])', ' ', t).replace('微', '')
    return t

def trim(x, sr, thr=0.008):
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx): return x
    a, b = max(0, idx[0] - int(0.03 * sr)), min(len(x), idx[-1] + int(0.12 * sr))
    return x[a:b]

manifests = {}
done = 0
for j in jobs:
    out_dir = os.path.join(args.out, j['work'], j['lang']); os.makedirs(out_dir, exist_ok=True)
    mpath = os.path.join(args.out, j['work'], 'manifest.json')
    if j['work'] not in manifests:
        manifests[j['work']] = json.load(open(mpath)) if os.path.exists(mpath) else {}
    man = manifests[j['work']].setdefault(j['lang'], {})
    h = hashlib.sha1(f"{j['text']}|{j['model']}|{j['sid']}|{j['speed']}".encode()).hexdigest()[:10]
    fname = f"{j['id']}.mp3"
    if man.get(j['id'], {}).get('h') == h and os.path.exists(os.path.join(out_dir, fname)):
        continue
    if j['model'] not in engines: engines[j['model']] = load(j['model'])
    tts = engines[j['model']]
    # synthesize sentence by sentence with natural pauses -> better prosody on long lines
    parts = [p for p in re.split(r'(?<=[。！？!?；;])\s*|(?<=[.!?])\s+', clean(j['text'], j['lang'])) if p.strip()]
    sr = 24000; chunks = []
    for p in parts:
        g = tts.generate(p, sid=j['sid'], speed=j['speed']); sr = g.sample_rate
        chunks.append(trim(np.array(g.samples, dtype=np.float32), sr))
        chunks.append(np.zeros(int(sr * (0.38 if j['lang'] == 'zh' else 0.3)), dtype=np.float32))
    x = np.concatenate(chunks[:-1]) if chunks else np.zeros(sr // 2, dtype=np.float32)
    peak = np.max(np.abs(x)) or 1; x = x / peak * 0.89
    fade = int(0.01 * sr); x[:fade] *= np.linspace(0, 1, fade); x[-fade:] *= np.linspace(1, 0, fade)
    wav = '/tmp/_bake.wav'; sf.write(wav, x, sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', os.path.join(out_dir, fname)], check=True)
    man[j['id']] = {'f': fname, 'd': round(len(x) / sr, 2), 'h': h}
    done += 1
    if done % 20 == 0:
        print(done, 'clips', flush=True)
        for w, m in manifests.items(): json.dump(m, open(os.path.join(args.out, w, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
for w, m in manifests.items(): json.dump(m, open(os.path.join(args.out, w, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('baked', done, 'new clips')
