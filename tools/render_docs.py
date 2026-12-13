#!/usr/bin/env python3
"""Render docs/*.md to readable standalone HTML (static hosts often serve .md as a download).
usage: pip install markdown && python3 tools/render_docs.py"""
import os, re, glob, markdown
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = """
:root{color-scheme:light}
body{margin:0;background:#f3efe6;color:#2b2925;font:17px/1.85 "Noto Serif SC","Source Han Serif SC","Songti SC","STSong",Georgia,serif;-webkit-text-size-adjust:100%}
main{max-width:760px;margin:0 auto;padding:max(48px,env(safe-area-inset-top)) max(22px,env(safe-area-inset-right)) max(80px,env(safe-area-inset-bottom)) max(22px,env(safe-area-inset-left))}
nav{font-size:14px;letter-spacing:.08em;margin-bottom:40px;opacity:.7}
nav a{margin-right:1.2em}
h1{font-size:30px;line-height:1.35;font-weight:600;margin:0 0 .6em}
h2{font-size:22px;margin:2.2em 0 .6em;padding-top:.6em;border-top:1px solid #d9d1c1}
h3{font-size:18px;margin:1.8em 0 .4em}
a{color:#8a3b2b;text-decoration-thickness:1px;text-underline-offset:3px}
blockquote{margin:1.2em 0;padding:.2em 1.1em;border-left:2px solid #b9ad97;color:#5a554c}
code{font:0.86em/1.5 ui-monospace,Menlo,Consolas,monospace;background:#e8e2d5;padding:.1em .35em;border-radius:3px}
pre{background:#2b2925;color:#ece6da;padding:16px 18px;overflow:auto;border-radius:4px;line-height:1.5}
pre code{background:none;color:inherit;padding:0}
table{border-collapse:collapse;width:100%;font-size:15px;line-height:1.6;margin:1.2em 0;display:block;overflow-x:auto}
th,td{border-bottom:1px solid #d9d1c1;padding:.5em .7em;text-align:left;vertical-align:top}
th{font-weight:600;border-bottom-color:#9c917c}
hr{border:0;border-top:1px solid #d9d1c1;margin:2.5em 0}
@media (max-width:640px){body{font-size:16px}th,td{min-width:9em}th:first-child,td:first-child{min-width:6em}}
"""
NAV = '<nav><a href="../index.html">← 目录</a><a href="01-research.html">研究</a><a href="02-architecture.html">架构</a><a href="03-findings.html">实测与方向</a></nav>'
for p in sorted(glob.glob(os.path.join(root, 'docs', '*.md'))):
    src = open(p, encoding='utf8').read()
    src = re.sub(r'\]\((\d\d-[\w-]+)\.md\)', r'](\1.html)', src)
    title = re.search(r'^# (.+)$', src, re.M).group(1)
    body = markdown.markdown(src, extensions=['tables', 'fenced_code'])
    html = f'<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>{title}</title><style>{CSS}</style></head>\n<body><main>{NAV}\n{body}\n</main></body></html>\n'
    open(p[:-3] + '.html', 'w', encoding='utf8').write(html)
    print('wrote', os.path.relpath(p[:-3] + '.html', root))
