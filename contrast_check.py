#!/usr/bin/env python3
"""
Simple WCAG contrast checker for this workspace.
- Reads CSS variables from styles.css (:root)
- Scans .css and .html files for CSS rule blocks and inline style attributes
- For each rule, if both color and background(-color) appear, computes contrast ratio
- Reports items with contrast ratio < 4.5 (normal text)

Run: python scripts/contrast_check.py
"""
import re
from pathlib import Path
import math

root = Path(__file__).resolve().parent.parent
styles_path = root / 'styles.css'

# Color parsing
hex_re = re.compile(r"#([0-9a-fA-F]{3,6})\b")
rgba_re = re.compile(r"rgba?\s*\(([^)]+)\)")
var_re = re.compile(r"var\(--([a-zA-Z0-9-_]+)(?:\s*,\s*([^\)]+))?\)")


def hex_to_rgba(h):
    h = h.lstrip('#')
    if len(h) == 3:
        r = int(h[0]*2, 16)
        g = int(h[1]*2, 16)
        b = int(h[2]*2, 16)
        return (r, g, b, 1)
    elif len(h) == 6:
        r = int(h[0:2], 16)
        g = int(h[2:4], 16)
        b = int(h[4:6], 16)
        return (r, g, b, 1)
    return None


def rgba_str_to_tuple(s):
    parts = [p.strip() for p in s.split(',')]
    try:
        r = int(parts[0])
        g = int(parts[1])
        b = int(parts[2])
        a = float(parts[3]) if len(parts) > 3 else 1.0
        return (r, g, b, a)
    except Exception:
        return None


def parse_color(value, var_map, _seen=None):
    if not value:
        return None
    if _seen is None:
        _seen = set()
    value = value.strip()
    # var()
    m = var_re.search(value)
    if m:
        name = m.group(1)
        fallback = m.group(2)
        if name in _seen:
            return None
        _seen.add(name)
        if name in var_map:
            return parse_color(var_map[name], var_map, _seen)
        elif fallback:
            return parse_color(fallback, var_map, _seen)
        else:
            return None
    # rgba
    m = rgba_re.search(value)
    if m:
        t = rgba_str_to_tuple(m.group(1))
        return t
    # hex
    m = hex_re.search(value)
    if m:
        return hex_to_rgba(m.group(0))
    # named colors? limited support
    named = {
        'white': (255,255,255,1),
        'black': (0,0,0,1)
    }
    if value.lower() in named:
        return named[value.lower()]
    return None


def srgb_to_linear(c):
    c = c / 255.0
    if c <= 0.03928:
        return c / 12.92
    else:
        return ((c + 0.055) / 1.055) ** 2.4


def relative_luminance(rgba):
    r, g, b, a = rgba
    r_l = srgb_to_linear(r)
    g_l = srgb_to_linear(g)
    b_l = srgb_to_linear(b)
    return 0.2126 * r_l + 0.7152 * g_l + 0.0722 * b_l


def contrast_ratio(c1, c2):
    l1 = relative_luminance(c1)
    l2 = relative_luminance(c2)
    L1 = max(l1, l2)
    L2 = min(l1, l2)
    return (L1 + 0.05) / (L2 + 0.05)

# Read variables from styles.css
var_map = {}
if styles_path.exists():
    txt = styles_path.read_text(encoding='utf-8', errors='ignore')
    # find :root { ... }
    m = re.search(r":root\s*\{([^}]+)\}", txt, re.S)
    if m:
        body = m.group(1)
        for line in body.split(';'):
            line = line.strip()
            if not line:
                continue
            if ':' in line:
                k, v = line.split(':',1)
                k = k.strip().lstrip('--')
                v = v.strip()
                var_map[k] = v

# Helper: scan blocks in CSS-like content
rule_re = re.compile(r"([^{]+)\{([^}]+)\}")

failures = []
scanned = 0

for path in root.rglob('*'):
    if not path.is_file():
        continue
    if path.suffix.lower() not in ('.html', '.css'):
        continue
    txt = path.read_text(encoding='utf-8', errors='ignore')
    # Extract <style> blocks for html
    blocks = []
    if path.suffix.lower() == '.html':
        blocks += re.findall(r"<style[^>]*>([\s\S]*?)</style>", txt, re.I)
        # inline styles
        for m in re.finditer(r'style\s*=\s*"([^"]*)"', txt, re.I):
            decls = m.group(1)
            # find color/bg
            color = re.search(r'color\s*:\s*([^;]+)', decls)
            bg = re.search(r'background(?:-color)?\s*:\s*([^;]+)', decls)
            if color and bg:
                c = parse_color(color.group(1), var_map)
                b = parse_color(bg.group(1), var_map)
                if c and b:
                    scanned += 1
                    cr = contrast_ratio(c,b)
                    if cr < 4.5:
                        failures.append((str(path), 'inline style', decls.strip(), cr))
    # find css rules in file content
    for sel, decls in rule_re.findall(txt):
        sel = sel.strip()
        decls = decls.strip()
        color_m = re.search(r'color\s*:\s*([^;]+);?', decls)
        bg_m = re.search(r'background(?:-color)?\s*:\s*([^;]+);?', decls)
        if color_m and bg_m:
            c = parse_color(color_m.group(1), var_map)
            b = parse_color(bg_m.group(1), var_map)
            if c and b:
                scanned += 1
                try:
                    cr = contrast_ratio(c,b)
                except Exception:
                    continue
                if cr < 4.5:
                    failures.append((str(path), sel, decls[:120].replace('\n',' '), cr))

print(f"Scanned {scanned} candidate rule(s). Found {len(failures)} contrast failures (<4.5:1).\n")
if failures:
    for f in failures:
        print(f"File: {f[0]}\n selector/loc: {f[1]}\n decl (snippet): {f[2]}\n contrast ratio: {f[3]:.2f}\n---\n")
else:
    print('No obvious color/background contrast failures found (based on detectable rules).')

# Exit code 0
