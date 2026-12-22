"""The Coming Soon page's picture (Variant J), from the owner's approved picture.
brewing-original.webp is that picture with its words on it. This takes the words, logo, button and pause button out, and carries
the wall on to the left so the picture fills a wide screen: web/media/cafe/brewing.webp (3263 x 1252: 1500 px of wall, the original 1603, then 160 px more
on the right; the page's scene box is the last 1763 px).  Run:  python3 -B assets/source/coming-soon/make.py"""
import pathlib
import numpy as np
from PIL import Image, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'web' / 'media' / 'cafe' / 'brewing.webp'
a = np.asarray(Image.open(HERE / 'brewing-original.webp').convert('RGB')).astype(np.float32)
H, W = a.shape[:2]
# What comes out (x0, y0, x1, y1): logo, dots and "Coming soon", headline, button, email, pause button.
BOX = [(84, 40, 210, 160), (232, 80, 552, 120), (88, 450, 760, 756), (88, 768, 452, 862), (88, 1158, 270, 1200), (1450, 1142, 1520, 1212)]
mask = np.zeros((H, W), bool)
for x0, y0, x1, y1 in BOX: mask[y0:y1, x0:x1] = True

def smooth(img, m, times):
    for _ in range(times):
        avg = (np.roll(img, 1, 0) + np.roll(img, -1, 0) + np.roll(img, 1, 1) + np.roll(img, -1, 1)) / 4
        img[m] = avg[m]
    return img

def fill(img, m, level):
    """Each hole is filled from its edges, coarse to fine."""
    if level == 0 or min(img.shape[:2]) < 40:
        out = img.copy(); out[m] = img[~m].mean(axis=0); return smooth(out, m, 400)
    h2, w2 = img.shape[0] // 2, img.shape[1] // 2
    im, mm = img[:h2 * 2, :w2 * 2], m[:h2 * 2, :w2 * 2]
    keep = (~mm).astype(np.float32)[..., None]
    s = (im * keep).reshape(h2, 2, w2, 2, 3).sum((1, 3)); n = keep.reshape(h2, 2, w2, 2, 1).sum((1, 3))
    low = fill(np.where(n > 0, s / np.maximum(n, 1), 0), n[..., 0] == 0, level - 1)
    out = img.copy(); out[:h2 * 2, :w2 * 2][mm] = np.repeat(np.repeat(low, 2, 0), 2, 1)[mm]
    return smooth(out, m, 60)

clean = fill(a, mask, 6)
rng = np.random.default_rng(7)
clean[mask] += rng.normal(0, .4, (H, W, 1))[mask]            # the picture's own faint grain
clean = clean[:1252]; H = 1252                               # the last rows are the screenshot's border
# The wall and table carried on to the left: each row keeps the colour it has at the picture's left edge.
EXT, k = 1500, 9
edge = np.pad(clean[:, :14].mean(axis=1), ((k, k), (0, 0)), mode='edge')
edge = np.stack([np.convolve(edge[:, i], np.ones(2 * k + 1) / (2 * k + 1), mode='valid') for i in range(3)], 1)
t = np.linspace(0, 1, 60)[None, :, None]
clean[:, :60] = edge[:, None, :] * (1 - t) + clean[:, :60] * t  # no seam where the two meet
ext = np.repeat(edge[:, None, :], EXT, axis=1) + np.random.default_rng(3).normal(0, .35, (H, EXT, 1))
# 160 px more on the right: the last 46 columns (clear of the cup's handle), mirrored and drawn out
strip = Image.fromarray(np.clip(clean[:, :-47:-1], 0, 255).astype(np.uint8)).resize((160, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
more = np.asarray(strip).astype(np.float32)
Image.fromarray(np.clip(np.concatenate([ext, clean, more], axis=1), 0, 255).astype(np.uint8)).save(OUT, quality=86, method=6)
print(OUT, Image.open(OUT).size)
