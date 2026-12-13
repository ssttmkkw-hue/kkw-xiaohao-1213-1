#!/usr/bin/env python3
"""Subset CJK fonts to the characters actually used (self-hosted, China-friendly).
usage: python3 tools/subset_fonts.py <font_src_dir>
Sources (OFL): NotoSerifSC[wght].ttf (google/fonts), LXGWWenKai-Regular.ttf (lxgw/LxgwWenKai), EBGaramond[wght].ttf + Italic."""
import sys, os, glob, io
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
src = sys.argv[1]; root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'assets', 'fonts')
chars = set()
for f in glob.glob(os.path.join(root, 'works', '**', '*.*'), recursive=True) + glob.glob(os.path.join(root, '*.html')):
    if f.endswith(('.js', '.html', '.json', '.css')): chars |= set(open(f, encoding='utf8').read())
# common punctuation + a base set of frequent characters so short free-text input still renders in the book face
chars |= set('，。、；：？！“”‘’《》（）——……·「」『』0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ ')
chars |= set('我你他她它们的了是在不有这个人上来到说要就去会对也和能那好过想看还没把被给让从向里吗呢吧啊哦嗯么什怎为因所以但如果可已经再又很太最都只每些点时候地方东西事情知道觉得喜欢需要帮助相信告诉问找走拿送打开关门')
text = ''.join(sorted(c for c in chars if ord(c) > 31))
def make(name, path, outname, wght=None, latin_only=False):
    f = TTFont(path)
    if wght and 'fvar' in f: f = instancer.instantiateVariableFont(f, {'wght': wght})
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['*']; opts.name_IDs = ['*']
    s = subset.Subsetter(opts)
    s.populate(text=''.join(c for c in text if ord(c) < 0x2E80) if latin_only else text)
    s.subset(f); f.flavor = 'woff2'; dst = os.path.join(out, outname); f.save(dst)
    print(outname, os.path.getsize(dst) // 1024, 'KB')
make('serif', os.path.join(src, 'NotoSerifSC.ttf'), 'fh-serif.woff2', wght=400)
make('hand', os.path.join(src, 'LXGWWenKai.ttf'), 'fh-hand.woff2')
make('garamond', os.path.join(src, 'EBGaramond.ttf'), 'eb-garamond.woff2', wght=420, latin_only=True)
make('garamond-i', os.path.join(src, 'EBGaramond-Italic.ttf'), 'eb-garamond-italic.woff2', wght=420, latin_only=True)
print(len(text), 'glyphs requested')
