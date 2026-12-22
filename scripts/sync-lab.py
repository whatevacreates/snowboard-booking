#!/usr/bin/env python3
"""Copy Gniazdo LAB from the gniazdolab repo (branch eva-ui) into this site's lab/ folder.

The LAB lives in tomchocho/gniazdolab under strona/gniazdolab/ and is served there at /gniazdolab/,
with Wojtek's photos at /gniazdo/img/. This site publishes it at /lab/ (on GitHub Pages under
/snowboard-booking/lab/), so every root path is made relative here and links to pages that only
exist on gniazdolab.com point there.

    python3 scripts/sync-lab.py [path to the gniazdolab clone]   (default: ../gniazdolab)

lab/ is replaced as a whole: edit the LAB in the gniazdolab repo, then run this again.
"""
import re
import shutil
import sys
from pathlib import Path

site = Path(__file__).resolve().parent.parent
repo = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else site.parent / 'gniazdolab'
src = repo / 'strona' / 'gniazdolab'
photos = repo / 'strona' / 'gniazdo' / 'img'
dst = site / 'lab'
if not (src / 'index.html').is_file():
    sys.exit(f'No LAB page at {src}')

shutil.rmtree(dst, ignore_errors=True)
# bt/ is the Blue Tomato partner version, served only on gniazdolab.com
shutil.copytree(src, dst, ignore=shutil.ignore_patterns('bt', '.DS_Store'))

# Wojtek's photos the page uses from /gniazdo/img/ go to lab/img/gniazdo/
html = (src / 'index.html').read_text('utf8')
used = sorted(set(re.findall(r'/gniazdo/img/([\w.-]+)', html)))
(dst / 'img' / 'gniazdo').mkdir(parents=True, exist_ok=True)
for name in used:
    shutil.copy2(photos / name, dst / 'img' / 'gniazdo' / name)

# only paths that start a value: right after a quote, a bracket, or a comma/space in a srcset
start = r'(?<=["\'(,\s])'
swaps = [
    (r'https://cholast\.com/gniazdolab/', 'https://gniazdolab.com/'),  # canonical and og tags, as build.mjs does
    (start + r'/gniazdo/(?!img/)', 'https://gniazdolab.com/gniazdo/'),  # the brand page exists only on gniazdolab.com
    (start + r'/gniazdo/img/', './img/gniazdo/'),
    (start + r'/gniazdolab/', './'),
]
for f in [dst / 'index.html', *dst.glob('*.js'), *dst.glob('*.css')]:
    text = f.read_text('utf8')
    new = text
    for a, b in swaps:
        new = re.sub(a, b, new)
    if new != text:
        f.write_text(new, 'utf8')

left = [f.name for f in dst.glob('*.*') if f.suffix in ('.html', '.js', '.css') and re.search(r'["\'(]/gniazdo', f.read_text('utf8'))]
print(f'lab/ updated from {src} ({len(used)} photos from /gniazdo/img/)')
if left:
    print('Root paths still left in:', ', '.join(left))
