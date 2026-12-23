#!/bin/sh
# Smaller copies of the big pictures for phones (App.tsx picks them under 700px).
# Run from hero-prototype/ after changing one of the originals. Needs cwebp (brew install webp).
set -e
cd public/images
small() { cwebp -quiet -m 6 -alpha_q 85 -q "$3" -resize "$2" 0 "$1.webp" -o "$1-s.webp"; }
small w-float 900 82
for i in 1 2 3 4 5 6; do small "mist-$i" 720 70; done
small wojtek-board 480 82
small peaks 1160 72
# the powder frames at half size
mkdir -p powder-s
python3 -c "
import json
for i, f in enumerate(json.load(open('../../src/powder-meta.json'))['frames']): print(f'p-{i:02d}.webp', max(2, round(f[2] / 2)))
" | xargs -P 4 -L 1 sh -c 'cwebp -quiet -m 6 -q 76 -alpha_q 85 -resize "$1" 0 "powder/$0" -o "powder-s/$0"'
