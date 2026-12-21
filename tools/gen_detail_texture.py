#!/usr/bin/env python3
"""Generate a tileable micro-detail (grain) texture with numpy FFT filtering.

Output: 8-bit grayscale PNG, mean ~128. Used as close-range surface grain on asphalt/concrete
(src/wet-shader.js, `detail` option). Deterministic (fixed seed).
usage: gen_detail_texture.py OUT.png [size=256] [seed=7]
"""
import sys
import numpy as np
from PIL import Image

def make(size, seed):
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal((size, size))
    f = np.fft.fft2(noise)
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    radius = np.sqrt(fx * fx + fy * fy)
    radius[0, 0] = 1.0
    # 1/f^0.9 spectrum: coarse specks plus fine grain; periodic by construction, so it tiles seamlessly.
    f *= 1.0 / radius ** 0.9
    f[0, 0] = 0
    out = np.real(np.fft.ifft2(f))
    out = (out - out.mean()) / (out.std() * 5.0)
    return np.clip(128 + out * 127, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    path = sys.argv[1]
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 256
    seed = int(sys.argv[3]) if len(sys.argv) > 3 else 7
    Image.fromarray(make(size, seed), 'L').save(path, optimize=True)
    print(f'wrote {path} {size}x{size}')
