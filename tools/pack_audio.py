#!/usr/bin/env python3
"""Bundle baked voice clips into a few "pack" files per work and language.

Why: fewer requests on slow mobile / WeChat connections, and hosts that cap the number of
files per site. Each clip is a complete mp3; a pack is clips concatenated byte-for-byte, so
the player fetches a pack once, slices [o, o+n) and decodes that slice.

Packs follow script order (the manifest's insertion order), so the clips of one scene
tend to share a pack: lazy loading stays roughly per scene.

usage: python3 tools/pack_audio.py [--kb 420]     (run after tools/bake_tts.py)
Output: assets/audio/<work>/<lang>-NN.mp3 and p/o/n fields in assets/audio/<work>/manifest.json.
The per-clip files in assets/audio/<work>/<lang>/ are the bake cache and are not shipped.
"""
import os, json, glob, argparse
ap = argparse.ArgumentParser(); ap.add_argument('--kb', type=int, default=420); ap.add_argument('--out', default='assets/audio')
args = ap.parse_args()
total_files = 0
for mpath in sorted(glob.glob(os.path.join(args.out, '*', 'manifest.json'))):
    wdir = os.path.dirname(mpath); man = json.load(open(mpath, encoding='utf8'))
    for old in glob.glob(os.path.join(wdir, '*-[0-9][0-9].mp3')): os.remove(old)
    for lang, clips in man.items():
        k, buf = 0, bytearray()
        def flush(k, buf):
            global total_files
            with open(os.path.join(wdir, f'{lang}-{k:02d}.mp3'), 'wb') as f: f.write(buf)
            total_files += 1
        for cid, m in clips.items():
            data = open(os.path.join(wdir, lang, m['f']), 'rb').read()
            if buf and len(buf) + len(data) > args.kb * 1024:
                flush(k, buf); k += 1; buf = bytearray()
            m['p'] = f'{lang}-{k:02d}.mp3'; m['o'] = len(buf); m['n'] = len(data)
            buf += data
        if buf: flush(k, buf)
        print(f'{os.path.basename(wdir)}/{lang}: {len(clips)} clips -> {k + 1} packs')
    json.dump(man, open(mpath, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('pack files:', total_files)
