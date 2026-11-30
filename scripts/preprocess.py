"""
핏매치 전처리: 한국체육산업개발 스포츠센터 강좌정보 CSV → 웹 서비스용 JSON

사용법:
    python scripts/preprocess.py raw/올림픽수영장_강좌정보.csv raw/일산스포츠센터_강좌정보.csv \
        --desc raw/스포츠센터_강좌설명.csv --out web/data [--today 2026-11-30]

입력 형식 (공공데이터포털 파일데이터, CP949):
    일련번호,강좌번호,강좌서브번호,시작월,강좌코드명,강좌명,시작종료시간,정원,요일,강습반,강좌금액,시작종료일자,링크주소
    한 행은 "강좌 1개 × 1개월"이다. 같은 강좌번호가 매달 새 행(강좌서브번호 증가)으로 쌓인다.

출력:
    courses.json   지금 신청·운영 중인 강좌 (강좌번호별 최신 1행)
    trend.json     센터별 연도(또는 월)별 · 종목별 개설 강좌 수
    descriptions.json  종목 설명 (스포츠센터 강좌 정보 파일)
    stats.json     요약 통계
"""
import argparse, csv, io, json, re, sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

CENTERS = [("수영장", "올림픽수영장"), ("일산", "일산올림픽스포츠센터"), ("분당", "분당올림픽스포츠센터"),
           ("테니스", "올림픽테니스장"), ("공원", "올림픽공원스포츠센터")]

# 강좌코드명·강좌명 → 서비스 종목 (위에서부터 먼저 맞는 것)
SPORTS = [
    ("특강", ["방학특강", "쥬니어특강", "주니어특강", "방특", "특별강습"]),
    ("아쿠아", ["아쿠아"]),
    ("수영", ["수영", "수구", "아티스틱", "싱크로", "올림픽주니어", "자유형", "영법", "접영", "평영", "배영", "잠영", "오픈 턴", "스타트", "다이빙"]),
    ("필라테스", ["필라테스"]),
    ("요가", ["요가"]),
    ("자세교정", ["S.N.P.E", "SNPE", "메디핏", "스트레칭", "자세"]),
    ("헬스", ["헬스", "PT", "웨이트"]),
    ("그룹운동", ["피규어로빅", "스피닝", "바이크", "에어로빅", "바디펌프", "다이어트", "스텝", "서킷", "순환운동", "TRX", "트램폴린", "점핑", "바디", "타바타", "크로스", "HIIT"]),
    ("댄스", ["댄스", "모델워킹", "줌바", "발레", "벨리", "방송", "K-POP", "케이팝", "라틴"]),
    ("러닝", ["러닝", "달리기"]),
    ("골프", ["골프"]), ("스쿼시", ["스쿼시"]), ("배드민턴", ["배드민턴"]), ("탁구", ["탁구"]),
    ("테니스", ["테니스"]), ("농구", ["농구"]), ("빙상", ["스케이트", "피겨", "아이스하키"]),
    ("당구", ["당구"]), ("승마", ["승마"]), ("사이클", ["로드사이클", "사이클"]), ("축구", ["축구", "풋살"]),
    ("무도", ["검도", "합기도", "태권도", "주짓수", "복싱"]),
    ("교양", ["가요", "노래", "음악", "미술", "바둑", "실버건강"]),
    ("워킹", ["워킹", "노르딕"]), ("인라인", ["인라인", "롤러"]),
]
DAY_CH = "월화수목금토일"


def read_csv(path):
    raw = Path(path).read_bytes()
    for enc in ("utf-8-sig", "cp949"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        sys.exit(f"인코딩을 읽을 수 없어요: {path}")
    return [{(k or "").strip(): (v or "").strip() for k, v in r.items()} for r in csv.DictReader(io.StringIO(text))]


def center_of(path):
    stem = Path(path).stem
    return next((v for k, v in CENTERS if k in stem), stem)


def sport_of(code, name):
    for text in (code, name):
        for sport, keys in SPORTS:
            if any(k.lower() in text.lower() for k in keys):
                return sport
    return "기타"


def parse_days(s):
    s = re.sub(r"\([^)]*\)", "", s or "")  # "(토)" 같은 선택 요일, "(방)" 표기는 정규 수업에서 뺀다
    return "".join(c for c in DAY_CH if c in s)


def parse_time(s):
    m = re.findall(r"(\d{1,2}):(\d{2})", s or "")
    t = [f"{int(h):02d}:{mm}" for h, mm in m]
    return (t + [None, None])[:2]


def num(s):
    d = re.sub(r"[^\d]", "", s or "")
    return int(d) if d else None


# 센터마다 열 이름이 달라서 같은 뜻의 열을 하나로 맞춘다
COLS = {
    "강좌번호": ["강좌번호", "강좌일련번호"], "강좌서브번호": ["강좌서브번호", "강좌서브일련번호"],
    "시작월": ["시작월", "시작월일", "수강월"], "강좌코드명": ["강좌코드명", "종목"], "강좌명": ["강좌명"],
    "시작종료시간": ["시작종료시간", "수강시간"], "정원": ["정원"], "요일": ["요일", "수강요일"],
    "강습반": ["강습반", "수강대상"], "강좌금액": ["강좌금액", "금액", "수강금액"],
    "시작일": ["시작일", "수강시작일"], "종료일": ["종료일", "수강종료일"], "링크주소": ["링크주소"],
}


def unify(r):
    o = {k: next((r[a] for a in al if a in r and r[a] != ""), "") for k, al in COLS.items()}
    o["시작종료일자"] = r.get("시작종료일자") or (f'{o["시작일"]}~{o["종료일"]}' if o["종료일"] else "")
    return o


def load(path, today):
    rows = [unify(r) for r in read_csv(path)]
    center = center_of(path)
    by_code = defaultdict(list)
    for r in rows:
        if r.get("강좌명"):
            by_code[r.get("강좌번호") or r["강좌명"]].append(r)
    current, hist = [], []
    for code, rs in by_code.items():
        rs.sort(key=lambda r: (r.get("시작월", ""), num(r.get("강좌서브번호")) or 0))
        first = rs[0].get("시작월", "")[:7]
        months = len({r.get("시작월", "")[:7] for r in rs})
        for r in rs:
            hist.append((center, r.get("시작월", "")[:7], sport_of(r.get("강좌코드명", ""), r["강좌명"]), code))
        last = rs[-1]
        period = last.get("시작종료일자", "")
        p_end = period[-10:] if "~" in period else ""
        if p_end < today:
            continue
        # 학교·기관 단체 계약 강좌는 개인이 신청하는 강좌가 아니라서 뺀다
        if "단체" in last["강좌명"]:
            continue
        # 종료일이 9999(무기한)여도 최근 12개월 안에 개설 기록이 없으면 운영이 끝난 것으로 본다
        y, m = int(today[:4]), int(today[5:7]) - 12
        while m <= 0:
            m += 12; y -= 1
        if last.get("시작월", "")[:7] < f"{y}-{m:02d}":
            continue
        st, et = parse_time(last.get("시작종료시간"))
        current.append({
            "center": center, "code": code, "name": re.sub(r"^[-*·.\s]+", "", re.sub(r"\s+", " ", last["강좌명"])).strip(),
            "kind": last.get("강좌코드명", ""), "sport": sport_of(last.get("강좌코드명", ""), last["강좌명"]),
            "days": parse_days(last.get("요일")), "daysRaw": last.get("요일", ""),
            "start": st, "end": et, "capacity": num(last.get("정원")), "price": num(last.get("강좌금액")),
            "target": last.get("강습반", ""), "since": first, "months": months,
            "period": period, "link": last.get("링크주소", ""),
        })
    return current, hist, {"file": Path(path).name, "center": center, "rows": len(rows), "courses": len(by_code)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--desc")
    ap.add_argument("--events", help="스포츠센터 이벤트 정보 CSV")
    ap.add_argument("--videos", help="온라인 강습 동영상 CSV")
    ap.add_argument("--population", help="행정안전부 연령별 주민등록 인구 CSV")
    ap.add_argument("--out", default="web/data")
    ap.add_argument("--today", default=date.today().isoformat())
    a = ap.parse_args()

    courses, hist, report = [], [], []
    for f in a.files:
        c, h, rep = load(f, a.today)
        courses += c; hist += h; report.append(rep)

    # 종목 설명·강좌 안내 링크 붙이기 (센터 + 강좌코드명이 설명 파일의 강좌명과 맞으면)
    descs = defaultdict(list)
    if a.desc:
        for r in read_csv(a.desc):
            descs[r.get("스포츠센터", "")].append({"name": r.get("강좌명", ""), "desc": r.get("강좌설명", ""), "link": r.get("링크주소", "")})
    def norm(s): return re.sub(r"[\s()·&.]", "", s or "").lower()
    for c in courses:
        cand = descs.get(c["center"], [])
        hit = next((d for d in cand if norm(d["name"]) == norm(c["kind"])), None) or \
              next((d for d in cand if norm(d["name"]) and (norm(d["name"]) in norm(c["kind"]) or norm(c["kind"]) in norm(d["name"]))), None)
        if hit:
            c["info"] = hit["link"]
            c["desc"] = hit["desc"][:140]

    # 추이: 센터별로 기간이 3년 이상이면 연도별, 아니면 월별
    trend = {}
    for center in sorted({h[0] for h in hist}):
        hs = [h for h in hist if h[0] == center and h[1] >= "2019"]
        years = sorted({h[1][:4] for h in hs})
        gran = "year" if len(years) >= 3 else "month"
        key = (lambda m: m[:4]) if gran == "year" else (lambda m: m)
        labels = sorted({key(h[1]) for h in hs})
        cnt = defaultdict(set)
        for _, m, sp, code in hs:
            cnt[(sp, key(m))].add(code)
        tot = Counter()
        for (sp, _), v in cnt.items():
            tot[sp] += len(v)
        series = {sp: [len(cnt.get((sp, l), ())) for l in labels] for sp, _ in tot.most_common()}
        trend[center] = {"granularity": gran, "labels": labels, "series": series}

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    w = lambda name, obj: (out / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    courses.sort(key=lambda c: (c["center"], c["start"] or "99"))
    w("courses.json", courses); w("trend.json", trend); w("descriptions.json", descs)
    # 이벤트: 센터별 최근 이벤트, 월별 이벤트 수
    events = {"recent": {}, "byMonth": [0] * 12, "total": 0, "active": []}
    if a.events:
        alias = {"일산스포츠센터": "일산올림픽스포츠센터", "분당스포츠센터": "분당올림픽스포츠센터", "올림픽스포츠센터": "올림픽공원스포츠센터"}
        ev = read_csv(a.events)
        events["total"] = len(ev)
        for r in ev:
            d = r.get("시작일") or r.get("등록일") or ""
            if len(d) >= 7:
                events["byMonth"][int(d[5:7]) - 1] += 1
            item = {"center": alias.get(r.get("스포츠센터", ""), r.get("스포츠센터", "")), "title": re.sub(r"&quot;", '"', r.get("제목", "")),
                    "start": r.get("시작일", ""), "end": r.get("종료일", ""), "date": r.get("등록일", ""), "link": r.get("홈페이지링크", "")}
            if item["start"] and item["end"] and item["start"] <= a.today <= item["end"]:
                events["active"].append(item)
            events["recent"].setdefault(item["center"], []).append(item)
        for k in events["recent"]:
            events["recent"][k] = sorted(events["recent"][k], key=lambda x: x["date"], reverse=True)[:4]
    w("events.json", events)

    # 온라인 강습 동영상: 강습 영상만 골라 종목별 조회수 상위 3편
    videos = {}
    if a.videos:
        skip = re.compile(r"접수|신청|행사|페스티벌|SUPPORT|집콕|욜드|탄\b|제\d탄|\d탄")
        for r in read_csv(a.videos):
            t = r.get("제목", "")
            if skip.search(t):
                continue
            sp = sport_of("", t)
            if sp == "기타":
                continue
            videos.setdefault(sp, []).append({"title": t, "views": num(r.get("조회수")) or 0, "link": r.get("링크주소", "")})
        # 강좌 종류(강좌코드명)와 이름이 맞는 영상만 강좌에 연결
        allv = sorted([v for vs in videos.values() for v in vs], key=lambda v: -v["views"])
        for c in courses:
            k = norm(c["kind"])
            hit = next((v for v in allv if k and (k in norm(v["title"]) or norm(v["title"].split("(")[0]) == k)), None)
            if hit:
                c["video"] = hit["link"]
        for k in videos:
            videos[k] = sorted(videos[k], key=lambda v: -v["views"])[:3]
    w("videos.json", videos)
    w("courses.json", courses)  # 영상 연결을 반영해 다시 저장

    # 주변 주민 연령 구성 vs 대상별 강좌 (센터 소재 시군구 기준)
    REGION = {"올림픽수영장": ("서울 송파구", lambda sd, sg: sd == "서울특별시" and sg == "송파구"),
              "올림픽공원스포츠센터": ("서울 송파구", lambda sd, sg: sd == "서울특별시" and sg == "송파구"),
              "분당올림픽스포츠센터": ("성남시 분당구", lambda sd, sg: "분당" in sg),
              "일산올림픽스포츠센터": ("고양시 일산동·서구", lambda sd, sg: "일산" in sg)}
    GROUPS = ["유아·어린이", "청소년", "성인", "시니어"]

    def age_group(c):
        n = c["name"] + c["kind"]
        if re.search(r"실버|시니어|장수|어르신|노인|경로", n): return "시니어"
        if re.search(r"어린이|유아|키즈", c["target"] + n): return "유아·어린이"
        if c["target"] == "청소년" or (re.search(r"청소년|주니어|쥬니어", n) and c["target"] in ("청소년", "")): return "청소년"
        return "성인"
    for c in courses:
        c["group"] = age_group(c)
    demo = {}
    if a.population:
        prow = list(csv.reader(io.StringIO(Path(a.population).read_bytes().decode("cp949", "replace"))))
        head = prow[0]
        ages = [(i, int(re.match(r"(\d+)", col).group(1))) for i, col in enumerate(head) if re.match(r"\d+세", col)]
        base = prow[1][1] if len(prow) > 1 else ""
        for center, (rname, match) in REGION.items():
            if center not in {c["center"] for c in courses}:
                continue
            pop = Counter()
            for row in prow[1:]:
                if not match(row[2], row[3]): continue
                for i, age in ages:
                    v = int((row[i] or "0").replace(",", ""))
                    pop["유아·어린이" if age <= 12 else "청소년" if age <= 18 else "성인" if age <= 64 else "시니어"] += v
            total = sum(pop.values()) or 1
            cc = Counter(c["group"] for c in courses if c["center"] == center)
            ctot = sum(cc.values()) or 1
            demo[center] = {"region": rname, "base": base, "population": total,
                            "groups": [{"group": g, "pop": pop[g], "popShare": round(pop[g] / total * 100, 1),
                                        "courses": cc[g], "courseShare": round(cc[g] / ctot * 100, 1),
                                        "per10k": round(cc[g] / pop[g] * 10000, 2) if pop[g] else None} for g in GROUPS]}
    w("demographics.json", demo)
    w("courses.json", courses)

    stats = {"generated": a.today, "files": report, "active": len(courses),
             "byCenter": Counter(c["center"] for c in courses), "bySport": Counter(c["sport"] for c in courses).most_common(),
             "unmatched": sorted({c["kind"] for c in courses if c["sport"] == "기타"}),
             "withInfo": sum(1 for c in courses if c.get("info")),
             "events": events["total"], "eventsActive": len(events["active"]), "videoSports": {k: len(v) for k, v in videos.items()}, "withVideo": sum(1 for c in courses if c.get("video"))}
    (out / "stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(stats, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
