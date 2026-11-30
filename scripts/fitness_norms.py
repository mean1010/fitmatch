"""
국민체력100 측정 결과 파일 → web/data/fitness_norms.json
연령대(10대~70대 이상)·성별마다 BMI, 상대악력(체중 대비 %), 심폐지구력(VO2max)의 분위수를 만든다.

사용법: python scripts/fitness_norms.py raw/국민체력100_file.csv
"""
import csv, json, sys
from pathlib import Path

src = sys.argv[1] if len(sys.argv) > 1 else "raw/국민체력100_file.csv"
rows = list(csv.DictReader(open(src, encoding="utf-8-sig")))


def num(v, lo, hi):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if lo <= x <= hi else None


def band(age):
    a = int(age)
    return "10대" if a < 20 else "70+" if a >= 70 else f"{a // 10 * 10}대"


acc = {}
for r in rows:
    sx = {"M": "남", "F": "여"}.get(r.get("성별(남녀)", ""))
    if not sx or not r.get("회원나이(세)"):
        continue
    k = f'{band(r["회원나이(세)"])}|{sx}'
    d = acc.setdefault(k, {"bmi": [], "grip": [], "vo2": []})
    h, w = num(r.get("신장(cm)"), 100, 220), num(r.get("체중(kg)"), 20, 200)
    if h and w:
        b = w / (h / 100) ** 2
        if 12 <= b <= 50:
            d["bmi"].append(b)
    g = num(r.get("악력(퍼센트)"), 5, 100)
    if g:
        d["grip"].append(g)
    v = num(r.get("심폐지구력(VO2max)"), 10, 80)
    if v:
        d["vo2"].append(v)


def deciles(a):
    a = sorted(a)
    return [round(a[min(len(a) - 1, int(len(a) * q / 10))], 1) for q in range(1, 10)] if len(a) >= 30 else None


out = {k: {"n": max(len(v) for v in d.values()), **{m: deciles(v) for m, v in d.items()}} for k, d in acc.items()}
p = Path(__file__).resolve().parent.parent / "web" / "data" / "fitness_norms.json"
p.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(rows), "건 →", len(out), "개 그룹")
for k in sorted(out):
    o = out[k]
    print(k, o["n"], "BMI중앙", o["bmi"] and o["bmi"][4], "상대악력중앙", o["grip"] and o["grip"][4], "VO2중앙", o["vo2"] and o["vo2"][4])
