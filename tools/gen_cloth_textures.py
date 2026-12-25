"""Generate crisp procedural PBR cloth & surface textures (albedo, normal, roughness)
for the V3 character (cotton jersey tee, diagonal indigo denim twill, ribbed collar,
pebbled leather boots, rubber tread sole). Saved to site/public/media/man/textures/.
"""
import math
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   "site", "public", "media", "man", "textures")
os.makedirs(OUT, exist_ok=True)
S = 1024


def height_to_normal(h, strength=2.6):
    gx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    gy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(gx * gx + gy * gy + nz * nz)
    n = np.stack([-gx * inv, -gy * inv, nz * inv], axis=-1)
    return Image.fromarray(((n * 0.5 + 0.5).clip(0, 1) * 255).astype(np.uint8), "RGB")


def save_rgb(arr, name):
    Image.fromarray((arr.clip(0, 1) * 255).astype(np.uint8), "RGB").save(os.path.join(OUT, name))


def save_gray(arr, name):
    Image.fromarray((arr.clip(0, 1) * 255).astype(np.uint8), "L").save(os.path.join(OUT, name))


def fbm(s, seed=0, octaves=4):
    rng = np.random.default_rng(seed)
    out = np.zeros((s, s), np.float32)
    amp = 1.0
    tot = 0.0
    for o in range(octaves):
        k = max(4, s // (2 ** (octaves - o)))
        grid = rng.random((k, k)).astype(np.float32)
        up = np.asarray(Image.fromarray((grid * 255).astype(np.uint8)).resize((s, s), Image.BICUBIC), np.float32) / 255.0
        out += up * amp
        tot += amp
        amp *= 0.5
    return out / tot


def main():
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    u = xx / S
    v = yy / S

    # ---------------------------------------------------- 1. Cotton Jersey Tee (signature indigo/violet liquid print)
    # Fine jersey interlock weave (vertical wales + tiny V-loops)
    wale = 0.5 + 0.5 * np.sin(xx * 2 * math.pi / 6.0)
    course = 0.5 + 0.5 * np.sin(yy * 2 * math.pi / 5.0 + np.sin(xx * 2 * math.pi / 6.0) * 0.7)
    macro = fbm(S, seed=11, octaves=4)
    tee_h = (wale * 0.48 + course * 0.36 + macro * 0.16).astype(np.float32)

    # Signature moody liquid swirl print over deep indigo cotton
    n1 = fbm(S, seed=21, octaves=4)
    n2 = fbm(S, seed=31, octaves=4)
    swirl = np.sin((u * 4.5 + v * 3.0 + n1 * 2.2) * math.pi) * 0.5 + 0.5
    swirl2 = np.cos((v * 5.0 - u * 2.5 + n2 * 2.0) * math.pi) * 0.5 + 0.5
    c_base = np.array([0.21, 0.15, 0.64], np.float32)     # deep indigo-violet #3B2BB0-ish
    c_dark = np.array([0.11, 0.08, 0.36], np.float32)     # shadow indigo
    c_mag = np.array([0.78, 0.19, 0.52], np.float32)      # subtle magenta liquid accent
    c_lav = np.array([0.52, 0.38, 0.88], np.float32)      # soft lavender ripple
    tee_col = c_dark[None, None, :] * (1 - swirl[..., None]) + c_base[None, None, :] * swirl[..., None]
    mag_mask = np.clip((swirl2 - 0.62) * 3.2, 0, 1) * (0.45 + 0.55 * n1)
    lav_mask = np.clip((swirl - 0.58) * 2.4, 0, 1) * (1 - mag_mask) * 0.65
    tee_col = tee_col * (1 - mag_mask[..., None]) + c_mag[None, None, :] * mag_mask[..., None]
    tee_col = tee_col * (1 - lav_mask[..., None]) + c_lav[None, None, :] * lav_mask[..., None]
    # Multiply weave micro-shading into albedo so close-ups look genuinely woven
    tee_col *= (0.86 + 0.22 * tee_h[..., None])
    # Subtle soft drape fold shadow bands
    folds = 0.92 + 0.08 * np.sin((v * 9.0 + n2 * 1.4) * math.pi)
    tee_col *= folds[..., None]
    save_rgb(tee_col, "tee_albedo.png")
    height_to_normal(tee_h, strength=3.4).save(os.path.join(OUT, "tee_normal.png"))
    save_gray(0.80 + 0.14 * (1 - tee_h), "tee_rough.png")

    # ---------------------------------------------------- 2. Indigo Denim Twill (with fade, whiskers & stitching)
    # Authentic 3/1 diagonal twill weave
    twill = np.sin((xx * 1.0 + yy * 1.0) * 2 * math.pi / 7.0) * 0.5 + 0.5
    slub_v = fbm(S, seed=41, octaves=3)
    slub_h = np.roll(slub_v, 17, axis=1) * 0.35 + fbm(S, seed=43, octaves=3) * 0.65
    # Warp threads (indigo) vs weft specks (pale cotton)
    weft = ((twill > 0.72) & (np.sin(yy * 2 * math.pi / 4.0) > 0.1)).astype(np.float32) * 0.55
    denim_h = (twill * 0.58 + slub_v * 0.24 + weft * 0.18).astype(np.float32)

    d_deep = np.array([0.11, 0.14, 0.48], np.float32)
    d_mid = np.array([0.21, 0.28, 0.72], np.float32)
    d_fade = np.array([0.46, 0.54, 0.86], np.float32)
    d_thread = np.array([0.74, 0.78, 0.90], np.float32)
    # Vertical indigo dye streaks + knee/thigh wear fade
    streak = fbm(S, seed=55, octaves=4)
    knee_fade = np.exp(-((v - 0.52) / 0.18) ** 2) * np.exp(-((u - 0.5) / 0.28) ** 2) * 0.55
    fade_amt = np.clip(0.28 + 0.45 * streak + knee_fade, 0, 1)
    jeans_col = d_deep[None, None, :] * (1 - fade_amt[..., None]) + d_mid[None, None, :] * fade_amt[..., None]
    jeans_col = jeans_col * (1 - knee_fade[..., None] * 0.5) + d_fade[None, None, :] * (knee_fade[..., None] * 0.5)
    # Weft flecks peeking through twill
    jeans_col = jeans_col * (1 - weft[..., None] * 0.22) + d_thread[None, None, :] * (weft[..., None] * 0.22)
    # Gold double-stitched side seam near u=0.04 & u=0.96
    seam_mask = ((np.abs(u - 0.03) < 0.004) | (np.abs(u - 0.97) < 0.004)) & (np.sin(yy * 2 * math.pi / 14.0) > -0.25)
    jeans_col[seam_mask] = np.array([0.90, 0.68, 0.26], np.float32)
    jeans_col *= (0.85 + 0.24 * denim_h[..., None])
    save_rgb(jeans_col, "jeans_albedo.png")
    height_to_normal(denim_h, strength=4.2).save(os.path.join(OUT, "jeans_normal.png"))
    save_gray(0.84 + 0.12 * (1 - denim_h), "jeans_rough.png")

    # ---------------------------------------------------- 3. Ribbed Collar Knit
    rib = 0.5 + 0.5 * np.sin(xx * 2 * math.pi / 16.0)
    rib_micro = 0.5 + 0.5 * np.sin(yy * 2 * math.pi / 6.0)
    col_h = (rib * 0.78 + rib_micro * 0.22).astype(np.float32)
    c_rib = np.array([0.66, 0.64, 0.92], np.float32) * (0.76 + 0.30 * col_h[..., None])
    save_rgb(c_rib, "collar_albedo.png")
    height_to_normal(col_h, strength=4.8).save(os.path.join(OUT, "collar_normal.png"))

    # ---------------------------------------------------- 4. Pebbled Boot Leather
    peb = fbm(S, seed=77, octaves=5)
    grain_hi = np.sin(xx * 0.65 + peb * 8.0) * np.cos(yy * 0.65 + peb * 8.0) * 0.5 + 0.5
    boot_h = (peb * 0.55 + grain_hi * 0.45).astype(np.float32)
    b_col = np.array([0.08, 0.06, 0.15], np.float32) * (0.72 + 0.55 * boot_h[..., None])
    save_rgb(b_col, "boot_albedo.png")
    height_to_normal(boot_h, strength=3.2).save(os.path.join(OUT, "boot_normal.png"))
    save_gray(0.38 + 0.26 * (1 - boot_h), "boot_rough.png")

    # ---------------------------------------------------- 5. Rubber Cupsole Tread
    tread = ((np.sin(yy * 2 * math.pi / 18.0) > -0.1) & (np.sin(xx * 2 * math.pi / 26.0) > -0.2)).astype(np.float32)
    sole_col = np.array([0.89, 0.15, 0.25], np.float32) * (0.82 + 0.24 * tread[..., None])
    save_rgb(sole_col, "sole_albedo.png")
    height_to_normal(tread * 0.7 + peb * 0.3, strength=4.0).save(os.path.join(OUT, "sole_normal.png"))

    print("Generated PBR textures in", OUT)
    for f in sorted(os.listdir(OUT)):
        print(" ", f, os.path.getsize(os.path.join(OUT, f)) // 1024, "KB")


if __name__ == "__main__":
    main()
