#!/usr/bin/env python3
"""Generate 3-page Clinical Precision design philosophy canvas at 300 DPI."""
import os
from PIL import Image, ImageDraw, ImageFont

CANVAS_WIDTH_IN = 11.0
CANVAS_HEIGHT_IN = 14.0
DPI = 300
WIDTH = int(CANVAS_WIDTH_IN * DPI)
HEIGHT = int(CANVAS_HEIGHT_IN * DPI)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Clinical Precision palette
CLINICAL_BLUE = (37, 99, 251)       # #2563eb
CLINICAL_GREEN = (5, 150, 105)      # #059669
WARNING_AMBER = (217, 119, 6)       # #d97706
DARK_SLATE = (30, 41, 61)           # #1e293b
MUTED_SLATE = (148, 157, 175)       # #949aa0
WHITE = (255, 255, 255)
BLACK = (17, 24, 39)                # #111827
LIGHT_BG = (248, 250, 253)          # #f8fafc

# Font paths (fallback to system fonts)
FONT_DIR = os.path.join(BASE_DIR, "fonts")
WIN_FONTS = r"C:\Windows\Fonts"

def get_font(preferred_names, fallback_path, size):
    """Try preferred font files, fall back to system font."""
    for name in preferred_names:
        path = os.path.join(FONT_DIR, name)
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    # Fallbacks: Arial, Segoe UI, Times New Roman, Consola
    for fb in fallback_path:
        full = os.path.join(WIN_FONTS, fb)
        if os.path.exists(full):
            try:
                return ImageFont.truetype(full, size)
            except Exception:
                pass
    # Last resort: default font
    return ImageFont.load_default()

def px(pt):
    """Convert pt to px at 300 DPI."""
    return max(1, int(pt * 300 / 72))

def draw_centered_text(draw, text, bbox_x, font, fill, y_offset=0):
    """Draw text centered horizontally within bbox_x."""
    bbox = draw.textbbox((0, 0), text, font=font)
    w = bbox[2] - bbox[0]
    x = (bbox_x[0] + bbox_x[1]) / 2 - w / 2
    draw.text((x, y_offset), text, fill=fill, font=font)

# ---- Font definitions (with fallbacks) ----
# Headline: Tektur → fallback to Arial Bold
def font_headline_lg():
    return get_font(["Tektur-Medium.ttf"], ["arialbd.ttf", "segoeuib.ttf"], px(56))

def font_headline_md():
    return get_font(["Tektur-Regular.ttf"], ["arialbd.ttf", "segoeuib.ttf"], px(36))

# Body: Work Sans → fallback to Segoe UI / Arial
def font_body_bold(size_pt=14):
    return get_font(["WorkSans-Bold.ttf"], ["segoeui.ttf", "arial.ttf"], px(size_pt))

def font_body_reg(size_pt=12):
    return get_font(["WorkSans-Regular.ttf"], ["segoeui.ttf", "arial.ttf"], px(size_pt))

def font_body_italic(size_pt=12):
    return get_font(["WorkSans-Italic.ttf"], ["ariali.ttf", "consola.ttf"], px(size_pt))

# Accent: Young Serif → fallback to Times New Roman
def font_accent(size_pt=16):
    return get_font(["YoungSerif-Regular.ttf"], ["times.ttf", "seriff.ttf"], px(size_pt))

# ---- Page 1 ----
def draw_page_1():
    """Clinical Precision Overview"""
    img = Image.new("RGB", (WIDTH, HEIGHT), WHITE)
    draw = ImageDraw.Draw(img)
    m = WIDTH // 20

    # Header
    draw.text((m, m * 2), "CLINICAL PRECISION", fill=BLACK, font=font_headline_lg())
    draw.text((m, m * 2 + px(64)), "Design Philosophy for FisioFlow", fill=MUTED_SLATE, font=font_body_reg(14))

    # Color system section
    pal_y = m * 4
    draw.text((m, pal_y), "COLOR SYSTEM", fill=DARK_SLATE, font=font_body_bold(16))
    pal_y += px(32)

    swatch_h = px(44)
    swatches = [
        (CLINICAL_BLUE, "#2563eb", "Clinical Blue"),
        (CLINICAL_GREEN, "#059669", "Clinical Green"),
        (WARNING_AMBER, "#d97706", "Warning Amber"),
    ]
    for i, (color, hex_val, label) in enumerate(swatchches := swatches):
        sx = m
        sy = pal_y + i * (swatch_h + px(16))
        draw.rounded_rectangle([sx, sy, sx + px(96), sy + swatch_h], fill=color, radius=px(4))
        draw.text((sx + px(112), sy + swatch_h // 2 - px(8)), f"{label}  {hex_val}", fill=DARK_SLATE, font=font_body_reg(14))

    # Core tenets
    tenet_y = pal_y + len(swatchches) * (swatch_h + px(16)) + px(48)

    tenets = [
        ("1", "Clinical Clarity Over Aesthetic Perfection",
         "Every pixel must serve clinical purpose. The interface\nmust make the right choice obvious in under 2 seconds."),
        ("2", "Surgical Information Architecture",
         "Primary action always visible. Progressive disclosure.\nInformation density tuned for speed."),
        ("3", "Color as Clinical Signal",
         "Colors encode meaning, not mood. Blue = proceed,\ngreen = success, amber = caution. Never decorative."),
    ]

    for i, (num, title, desc) in enumerate(tenets):
        block_y = tenet_y + i * px(136)
        cx, cy = m + px(28), block_y + px(16)
        r = px(28)
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CLINICAL_BLUE)
        draw.text((cx - px(6), cy - px(8)), num, fill=WHITE, font=font_body_bold(24))
        draw.text((m + px(72), block_y), title, fill=DARK_SLATE, font=font_body_bold(18))
        draw.text((m + px(72), block_y + px(28)), desc, fill=MUTED_SLATE, font=font_body_reg(14))

    # Footer note
    draw.text((m, HEIGHT - m * 3), "manifesto  /  design-philosophy/clinical-precision.md",
              fill=MUTED_SLATE, font=font_body_reg(12))

    img.save(os.path.join(BASE_DIR, "canvas-01-clinical-precision-overview.png"),
             "PNG", dpi=(DPI, DPI))
    print("Saved canvas-01")

# ---- Page 2 ----
def draw_page_2():
    """Exercise Media Gallery — Three View Modes"""
    img = Image.new("RGB", (WIDTH, HEIGHT), WHITE)
    draw = ImageDraw.Draw(img)
    m = WIDTH // 20

    draw.text((m, m * 2), "EXERCISE MEDIA GALLERY", fill=BLACK, font=font_headline_lg())
    draw.text((m, m * 2 + px(64)), "Three View Modes — iPhone Photos Pattern Language", fill=MUTED_SLATE, font=font_body_reg(14))

    panel_w = (WIDTH - m * 2 - px(32)) // 3
    modes = [
        ("GRID VIEW",
         "Justified layout\nMaximize scanning throughput\nMinimum width 120px\nClick thumbnail → detail",
         CLINICAL_BLUE),
        ("CAROUSEL VIEW",
         "Horizontal scroll\nPartial peek of neighbors\nFixed height\nEmphasize one primary item",
         CLINICAL_GREEN),
        ("DETAIL VIEW",
         "Full-screen lightbox\nPinch to zoom\nMetadata panel (right on desktop)\nBackspace to close",
         WARNING_AMBER),
    ]

    for i, (title, desc, color) in enumerate(modes):
        x0 = m + i * (panel_w + px(16))
        y0 = m * 5
        panel_h = px(380)

        # Color accent bar
        draw.rectangle([x0, y0, x0 + panel_w, y0 + px(8)], fill=color)
        draw.text((x0, y0 + px(20)), title, fill=DARK_SLATE, font=font_body_bold(20))

        desc_lines = desc.split("\n")
        for j, line in enumerate(desc_lines):
            draw.text((x0, y0 + px(52) + j * px(28)), line, fill=MUTED_SLATE, font=font_body_reg(14))

        # Visual representation
        if i == 0:  # Grid: dots
            grid_y = y0 + px(172)
            for row in range(3):
                for col in range(4):
                    gx = x0 + px(24) + col * px(24)
                    gy = grid_y + row * px(24)
                    draw.ellipse([gx - px(6), gy - px(6), gx + px(6), gy + px(6)], fill=color)
        elif i == 1:  # Carousel: bars
            car_y = y0 + px(172)
            for k in range(4):
                cx = x0 + px(24) + k * px(28)
                ch = px(44) if k == 1 else px(34)
                draw.rectangle([cx, car_y, cx + px(60), car_y + ch], fill=color)
        elif i == 2:  # Detail: frame
            det_y = y0 + px(172)
            draw.rectangle([x0 + px(24), det_y, x0 + px(84), det_y + px(60)], outline=color, width=3)
            draw.line([x0 + px(84), det_y, x0 + px(84), det_y + px(60)], fill=color, width=3)

    draw.text((m, HEIGHT - m * 3), "Inspired by iPhone Photos / Google Photos interaction grammar",
              fill=MUTED_SLATE, font=font_body_reg(12))

    img.save(os.path.join(BASE_DIR, "canvas-02-media-gallery-view-modes.png"),
             "PNG", dpi=(DPI, DPI))
    print("Saved canvas-02")

# ---- Page 3 ----
def draw_page_3():
    """Clinical Workflow & Interaction Grammar"""
    img = Image.new("RGB", (WIDTH, HEIGHT), WHITE)
    draw = ImageDraw.Draw(img)
    m = WIDTH // 20

    draw.text((m, m * 2), "CLINICAL WORKFLOW", fill=BLACK, font=font_headline_lg())
    draw.text((m, m * 2 + px(64)), "Browse  \u2192  Select  \u2192  Navigate  \u2192  Act  \u2192  Compare  \u2192  Return",
              fill=MUTED_SLATE, font=font_body_reg(14))

    # Workflow diagram
    steps_x = m + px(20)
    steps_y = m * 6
    arrow_gap = px(44)
    step_h = px(60)

    steps = [
        ("BROWSE", "Grid view, scan library"),
        ("SELECT", "Tap thumbnail \u2192 detail view"),
        ("NAVIGATE", "Swipe | arrow keys | PgUp/PgDn"),
        ("ACT", "Download \u2022 Share \u2022 Set primary"),
        ("COMPARE", "Slider view before/after"),
        ("RETURN", "Backspace \u2022 click backdrop"),
    ]

    for i, (step, desc) in enumerate(steps):
        y = steps_y + i * (step_h + arrow_gap)
        draw.rounded_rectangle([steps_x, y, steps_x + px(210), y + step_h],
                               outline=CLINICAL_BLUE, width=2, radius=px(4))
        draw.text((steps_x + px(16), y + px(10)), step, fill=CLINICAL_BLUE, font=font_body_bold(20))
        draw.text((steps_x + px(16), y + px(36)), desc, fill=MUTED_SLATE, font=font_body_reg(12))

        if i < len(steps) - 1:
            ay = y + step_h + px(4)
            cx = steps_x + px(105)
            draw.polygon(
                [(cx - px(8), ay), (cx + px(8), ay), (cx, ay + px(14))],
                fill=MUTED_SLATE
            )
            draw.line([cx, ay, cx, ay + px(14)], fill=MUTED_SLATE, width=2)

    # Keyboard shortcuts section
    ks_x = m + px(300)
    ks_y = steps_y
    draw.text((ks_x, ks_y - px(24)), "KEYBOARD SHORTCUTS", fill=DARK_SLATE, font=font_body_bold(20))

    shortcuts = [
        ("\u2190 \u2192", "Navigate media"),
        ("Space", "Play / pause video"),
        ("Ctrl+A", "Select all"),
        ("Del", "Delete selected"),
        ("Ctrl+F", "Search library"),
        ("Esc", "Close / exit selection"),
    ]

    for j, (key, action) in enumerate(shortcuts):
        sy = ks_y + j * px(48)
        draw.rounded_rectangle([ks_x, sy, ks_x + px(90), sy + px(38)],
                               fill=CLINICAL_GREEN, radius=px(3))
        draw.text((ks_x + px(16), sy + px(8)), key, fill=WHITE, font=font_body_reg(14))
        draw.text((ks_x + px(104), sy + px(8)), action, fill=DARK_SLATE, font=font_body_reg(14))

    # Selection mode callout
    sel_y = ks_y + len(shortcuts) * px(48) + px(40)
    draw.text((ks_x, sel_y), "SELECTION MODE", fill=DARK_SLATE, font=font_body_bold(20))
    draw.text((ks_x, sel_y + px(36)),
              "Trigger: Long-press (mobile) \u2022 Shift+Click (desktop)",
              fill=MUTED_SLATE, font=font_body_reg(14))
    draw.text((ks_x, sel_y + px(56)),
              "Actions: Select All \u2022 Download Selected \u2022 Add to Protocol",
              fill=MUTED_SLATE, font=font_body_reg(14))

    draw.text((m, HEIGHT - m * 3), "Design Philosophy: Clinical Precision  \u2022  300 DPI print quality",
              fill=MUTED_SLATE, font=font_body_reg(12))

    img.save(os.path.join(BASE_DIR, "canvas-03-clinical-workflow.png"),
             "PNG", dpi=(DPI, DPI))
    print("Saved canvas-03")

if __name__ == "__main__":
    draw_page_1()
    draw_page_2()
    draw_page_3()
    print("All canvas pages generated at 300 DPI.")
