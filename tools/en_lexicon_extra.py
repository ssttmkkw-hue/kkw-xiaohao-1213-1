#!/usr/bin/env python3
"""Kokoro's English lexicon mode silently drops out-of-vocabulary words.
This builds a supplementary lexicon for every OOV word in the script:
inflections (-s, -'s, -ed, -ing, -ies), compounds, contractions, and hand-written names.
usage: python3 tools/en_lexicon_extra.py lines.json base_lexicon.txt > extra.txt"""
import sys, json, re
jobs = json.load(open(sys.argv[1]))
lex = {}
for l in open(sys.argv[2], encoding='utf8'):
    p = l.split()
    if p: lex.setdefault(p[0].lower(), p[1:])
NAMES = {  # approximate Mandarin names with English phonemes
    'zhiwei': 'ʤ ˈ ɜ ɹ w ˌ A', 'zhou': 'ʤ ˈ O', 'che': 'ʧ ˈ ʌ', 'lin': 'l ˈ ɪ n', 'shen': 'ʃ ˈ ʌ n', 'wei': 'w ˈ A',
    'a-che': 'ˈ ɑ ʧ ˌ ʌ', 'tidesound': 't ˈ I d s ˌ W n d', 'xingfu': 'ʃ ˈ ɪ ŋ f u', 'lived': 'l ˈ ɪ v d', 'qinghe': 'ʧ ˈ ɪ ŋ h ʌ',
}
VOICELESS = set('p t k f θ'.split()); SIB = set('s z ʃ ʒ ʧ ʤ'.split())
def plural(ph):
    last = [x for x in ph if x not in 'ˈˌ'][-1]
    return ph + (['ɪ', 'z'] if last in SIB else ['s'] if last in VOICELESS else ['z'])
def past(ph):
    last = [x for x in ph if x not in 'ˈˌ'][-1]
    return ph + (['ɪ', 'd'] if last in ('t', 'd') else ['t'] if last in VOICELESS | {'s', 'ʃ', 'ʧ'} else ['d'])
def g2p(w):
    w = w.lower().strip("'")
    if w in NAMES: return NAMES[w].split()
    if w in lex: return lex[w]
    for suf, fn in (("'s", plural), ("'ve", lambda p: p + ['v']), ("'d", lambda p: p + ['d']), ("'ll", lambda p: p + ['l'])):
        if w.endswith(suf):
            b = g2p(w[:-len(suf)])
            if b: return plural(b) if suf == "'s" else fn(b)
    if w.endswith('ies') and w[:-3] + 'y' in lex: return plural(lex[w[:-3] + 'y'])
    if w.endswith('ied') and w[:-3] + 'y' in lex: return lex[w[:-3] + 'y'] + ['d']
    if w.endswith('es') and w[:-2] in lex: return plural(lex[w[:-2]])
    if w.endswith('s') and w[:-1] in lex: return plural(lex[w[:-1]])
    if w.endswith('ed'):
        for b in (w[:-2], w[:-1], w[:-3] if len(w) > 4 and w[-3] == w[-4] else None):
            if b and b in lex: return past(lex[b])
    if w.endswith('ing'):
        for b in (w[:-3], w[:-3] + 'e'):
            if b in lex: return lex[b] + ['ɪ', 'ŋ']
    for i in range(3, len(w) - 2):  # compounds
        a, b = w[:i], w[i:]
        if a in lex and (b in lex or g2p(b)): return lex[a] + (lex.get(b) or g2p(b))
    return None
out = {}
for j in jobs:
    if j['lang'] != 'en': continue
    for word in re.findall(r"[A-Za-z][A-Za-z'\-]*", j['text'].replace('’', "'")):
        for w in ([word] + word.split('-')):
            k = w.lower().strip("'")
            if not k or k in lex or k in out: continue
            ph = g2p(k)
            if ph: out[k] = ph
            else: print('UNRESOLVED', k, file=sys.stderr)
for k, v in out.items(): print(k, ' '.join(v))
