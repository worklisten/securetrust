#!/usr/bin/env python3
"""
Normalize common color literals to CSS variables across the workspace.
Creates .bak backups for each file it changes and prints a summary.
Run: python scripts/normalize_colors.py
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
patterns = [
    # whites/opacity
    (re.compile(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.01\s*\)", re.I), 'var(--white-01)'),
    (re.compile(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.02\s*\)", re.I), 'var(--white-02)'),
    (re.compile(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.03\s*\)", re.I), 'var(--white-03)'),
    (re.compile(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.06\s*\)", re.I), 'var(--white-06)'),
    (re.compile(r"rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*0\.2\s*\)", re.I), 'var(--white-2)'),
    # blues (shadows/backgrounds)
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.03\s*\)", re.I), 'var(--blue-03)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.04\s*\)", re.I), 'var(--blue-04)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.06\s*\)", re.I), 'var(--blue-06)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.08\s*\)", re.I), 'var(--blue-08)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.10\s*\)", re.I), 'var(--blue-10)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.12\s*\)", re.I), 'var(--blue-12)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.18\s*\)", re.I), 'var(--blue-18)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.25\s*\)", re.I), 'var(--blue-25)'),
    (re.compile(r"rgba\(\s*62\s*,\s*194\s*,\s*255\s*,\s*0\.3\s*\)", re.I), 'var(--blue-30)'),
    # blacks
    (re.compile(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.1\s*\)", re.I), 'var(--black-10)'),
    (re.compile(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.15\s*\)", re.I), 'var(--black-15)'),
    (re.compile(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.2\s*\)", re.I), 'var(--black-20)'),
    (re.compile(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.3\s*\)", re.I), 'var(--black-30)'),
    (re.compile(r"rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\.5\s*\)", re.I), 'var(--black-50)'),
    # common hex -> variables
    (re.compile(r"#e8f6ff", re.I), 'var(--text-color)'),
    (re.compile(r"#666\b", re.I), 'var(--muted-gray)'),
    (re.compile(r"#999\b", re.I), 'var(--muted-gray)'),
    (re.compile(r"#4CAF50", re.I), 'var(--success)'),
    (re.compile(r"#dc3545", re.I), 'var(--danger)'),
    (re.compile(r"#ffc107", re.I), 'var(--warning)'),
    (re.compile(r"#031026\b", re.I), 'var(--bg-start)'),
    (re.compile(r"#031a36\b", re.I), 'var(--bg-end)'),
    (re.compile(r"#0066cc\b", re.I), 'var(--brand-blue-dark)'),
]

file_exts = ('.html', '.css', '.js')
changed_files = {}

for path in root.rglob('*'):
    if not path.is_file():
        continue
    if not path.suffix.lower() in file_exts:
        continue
    text = path.read_text(encoding='utf-8', errors='ignore')
    original = text
    for pattern, repl in patterns:
        text = pattern.sub(repl, text)
    if text != original:
        bak = path.with_suffix(path.suffix + '.bak')
        bak.write_text(original, encoding='utf-8')
        path.write_text(text, encoding='utf-8')
        # count replacements roughly
        changes = sum(1 for p, _ in patterns if p.search(original))
        changed_files[str(path.relative_to(root))] = changes

print('\nNormalization complete.')
if changed_files:
    print('Files changed:')
    for f, c in changed_files.items():
        print(f' - {f}: ~{c} patterns updated')
else:
    print('No files required changes.')

# Report remaining color literals (simple scan)
remains = {}
for path in root.rglob('*'):
    if path.suffix.lower() in file_exts:
        txt = path.read_text(encoding='utf-8', errors='ignore')
        found = re.findall(r"rgba\([^)]*\)|#([0-9a-fA-F]{3,6})\b", txt)
        if found:
            remains[str(path.relative_to(root))] = len(found)

print('\nRemaining color-like tokens (count per file):')
for f, c in sorted(remains.items(), key=lambda x: -x[1])[:50]:
    print(f' - {f}: {c}')

print('\nDone.')
