"""Чертае радарната диаграма от docs/portfolio/niva.json.

Употреба: python3 scripts/radar.py [вход.json] [изход.svg]
Редът на числата е по стълбове от 1 до 5, а нивата са от 1 до 4.
"""
import json
import math
import sys

source = sys.argv[1] if len(sys.argv) > 1 else "docs/portfolio/niva.json"
target = sys.argv[2] if len(sys.argv) > 2 else "docs/portfolio/radar.svg"
levels = json.load(open(source, encoding="utf-8"))

for name, values in levels.items():
    if len(values) != 5 or any(v not in (1, 2, 3, 4) for v in values):
        sys.exit(f"Попълнете пет нива от 1 до 4 за „{name}“ в {source}")

PILLARS = ["1. Основи и стек", "2. Архитектури", "3. Процеси и AI", "4. Квантови", "5. Отговорност"]
STYLE = {"заявено": ("#9A5B00", "10 6"), "потвърдено": ("#2B2118", ""), "цел": ("#1F6F8B", "3 5")}
CX, CY, STEP = 350, 300, 50


def point(axis, level):
    angle = math.radians(-90 + 72 * axis)
    return CX + level * STEP * math.cos(angle), CY + level * STEP * math.sin(angle)


def polygon(values, style):
    corners = " ".join("%.1f,%.1f" % point(i, v) for i, v in enumerate(values))
    return f'<polygon points="{corners}" fill="none" {style}/>'


out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 620" font-family="Arial, sans-serif" font-size="17">',
       '<rect width="700" height="620" fill="#FBF6EC"/>']
out += [polygon([n] * 5, 'stroke="#D9C7A6"') for n in (1, 2, 3, 4)]
for i, label in enumerate(PILLARS):
    x, y = point(i, 4)
    out.append(f'<line x1="{CX}" y1="{CY}" x2="{x:.1f}" y2="{y:.1f}" stroke="#D9C7A6"/>')
    x, y = point(i, 4.45)
    anchor = "middle" if abs(x - CX) < 5 else "start" if x > CX else "end"
    out.append(f'<text x="{x:.1f}" y="{y + 5:.1f}" text-anchor="{anchor}" fill="#2B2118">{label}</text>')
for k, (name, values) in enumerate(levels.items()):
    color, dash = STYLE[name]
    line = f'stroke="{color}" stroke-width="3" stroke-dasharray="{dash}"'
    out.append(polygon(values, line))
    x = 130 + 170 * k
    out.append(f'<line x1="{x}" y1="580" x2="{x + 40}" y2="580" {line}/><text x="{x + 50}" y="586" fill="#2B2118">{name}</text>')
out.append("</svg>")
open(target, "w", encoding="utf-8").write("\n".join(out))
print(target)
