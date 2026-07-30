#!/usr/bin/env python3
"""
crop_obstacles.py — NTA Runner asset tool
=========================================
Tightly crops the transparent (alpha = 0) padding from the obstacle
images so that ctx.drawImage() in game.js renders only the visible
artwork, with no wasted transparent border.

Assets processed:
  assets/8.png   — Telegram "Paper Leak" flying obstacle
  assets/10.png  — "100% Grace Marks" flying obstacle
  assets/6.png   — NEET paper ground obstacle
  assets/7.png   — Cash bribe ground obstacle

Originals are backed up as assets/<name>_original.png before overwriting.

Requirements:
  pip install Pillow

Usage:
  python3 crop_obstacles.py
  (run from the nta-runner/ directory)
"""

import os
import shutil
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    raise SystemExit(
        "Pillow is not installed. Run:  pip install Pillow"
    )

# ── Assets to process ────────────────────────────────────────────────────────
ASSETS_DIR = Path(__file__).parent / "assets"
FILES_TO_CROP = ["8.png", "10.png", "6.png", "7.png"]

# ── Optional: add a tiny margin so the icon doesn't feel clipped ────────────
MARGIN_PX = 4   # transparent pixels to leave on each side; set to 0 for exact


def crop_transparent(img: Image.Image, margin: int = 0) -> Image.Image:
    """
    Return a copy of *img* cropped to its bounding box (non-transparent
    pixels only), with an optional uniform *margin* of transparent padding
    added back on every side.

    Works on RGBA images.  RGB images are returned unchanged.
    """
    if img.mode != "RGBA":
        img = img.convert("RGBA")

    # getbbox() returns None only if the entire image is transparent.
    bbox = img.getbbox()
    if bbox is None:
        print("  Warning: Image is entirely transparent - skipped.")
        return img

    # Unpack tight bounding box
    left, upper, right, lower = bbox

    # Apply margin, clamped to image boundaries
    w, h = img.size
    left  = max(0,     left  - margin)
    upper = max(0,     upper - margin)
    right = min(w,     right + margin)
    lower = min(h,     lower + margin)

    cropped = img.crop((left, upper, right, lower))

    # Report savings
    orig_area    = w * h
    cropped_area = cropped.width * cropped.height
    saving_pct   = 100 * (1 - cropped_area / orig_area)
    print(
        f"  Original: {w}x{h}  ->  Cropped: {cropped.width}x{cropped.height}"
        f"  (saved {saving_pct:.1f}% of pixels)"
    )
    return cropped


def main():
    print("NTA Runner - Obstacle Image Crop Tool")
    print("=" * 42)

    for filename in FILES_TO_CROP:
        src_path = ASSETS_DIR / filename
        bak_path = ASSETS_DIR / (Path(filename).stem + "_original.png")

        print(f"\nProcessing: {filename}")

        if not src_path.exists():
            print(f"  Warning: File not found: {src_path} - skipping.")
            continue

        # ── Backup ────────────────────────────────────────────────────────────
        if not bak_path.exists():
            shutil.copy2(src_path, bak_path)
            print(f"  Backup saved -> {bak_path.name}")
        else:
            print(f"  Backup already exists ({bak_path.name}) - not overwriting.")

        # ── Crop ──────────────────────────────────────────────────────────────
        with Image.open(src_path) as img:
            cropped = crop_transparent(img, margin=MARGIN_PX)
            # Save with full PNG compression to keep file size minimal
            cropped.save(src_path, format="PNG", optimize=True)

        print(f"  Saved cropped image -> {filename}")

    print("\nDone! All obstacle images have been tightly cropped.")
    print("Originals are preserved as assets/*_original.png")
    print("\nNext steps:")
    print("  1. Reload the game in the browser.")
    print("  2. The obstacle icons will now render at their full OBS_SIZE")
    print("     without wasted transparent borders.")


if __name__ == "__main__":
    main()
