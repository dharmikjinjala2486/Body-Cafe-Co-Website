"""Create smaller Experimental-only image candidates; originals and other variants stay intact.

Run when deploy/experimental-image-sources.json or its source pictures change.
Pillow is an authoring dependency, not required by the hosted build.
"""
from pathlib import Path
import json
import re
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'web/media/experimental'
OUT.mkdir(exist_ok=True)
manifest = {}
totals = [0, 0]
for src in json.loads((ROOT / 'deploy/experimental-image-sources.json').read_text()):
    source = ROOT / src.lstrip('/')
    with Image.open(source) as original:
        widths = []
        totals[0] += source.stat().st_size
        for width in (160, 480, 800):
            if width >= original.width:
                continue
            dest = OUT / (source.stem + '-' + str(width) + '.webp')
            image = original.copy()
            image.thumbnail((width, round(original.height * width / original.width)), Image.Resampling.LANCZOS)
            image.save(dest, 'WEBP', quality=86, method=6)
            widths.append(image.width)
            if width == 160:
                totals[1] += dest.stat().st_size
        manifest[src] = {'width': original.width, 'widths': widths}
script = ROOT / 'web/experimental-e.js'
text = script.read_text()
text = re.sub(r'// BEGIN EXPERIMENTAL IMAGE VARIANTS\n.*?// END EXPERIMENTAL IMAGE VARIANTS',
              '// BEGIN EXPERIMENTAL IMAGE VARIANTS\n  var IMAGE_VARIANTS = ' + json.dumps(manifest, separators=(',', ':')) + ';\n  // END EXPERIMENTAL IMAGE VARIANTS', text, flags=re.S)
script.write_text(text)
print(f'{len(manifest)} sources; originals {totals[0]:,} bytes; 160px candidates {totals[1]:,} bytes')
