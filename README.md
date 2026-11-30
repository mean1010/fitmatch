# 핏매치 (FitMatch)

한국체육산업개발(주) 스포츠센터 강좌를 내 일정·예산·운동 목표에 맞춰 찾아주는 웹/앱(PWA) 서비스입니다.
2026년도 한국체육산업개발 공공데이터 활용 경진대회 출품작.

## 폴더

```
web/                  배포하는 서비스 (정적 웹, 서버 불필요)
  index.html, app.js  화면
  data/               전처리된 데이터 (courses.json, trend.json, descriptions.json, stats.json)
  manifest.webmanifest, sw.js, icon*  홈 화면 설치(PWA)용
scripts/
  preprocess.py       공공데이터포털 CSV → web/data/*.json
raw/                  공공데이터포털에서 받은 원본 CSV
```

## 사용 데이터

| 구분 | 데이터 | 포털 번호 |
|---|---|---|
| 기관 | 한국체육산업개발주식회사_올림픽수영장 강좌정보 | 15101610 |
| 기관 | 한국체육산업개발주식회사_일산스포츠센터 강좌정보 | 15114776 |
| 기관 | 한국체육산업개발주식회사_스포츠센터 강좌 정보 | 15147992 |
| 기관 | 한국체육산업개발주식회사_스포츠센터 이벤트 정보 | 15098997 |
| 기관 | 한국체육산업개발주식회사_온라인 강습 동영상 | 15119388 |
| 기관 | 한국체육산업개발주식회사_올림픽스포츠센터 강좌정보 | 15110953 |
| 기관 | 한국체육산업개발주식회사_분당스포츠센터 강좌정보 | 15118652 |
| 타기관 | 행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수 | 포털 검색 |
| 타기관 | 서울올림픽기념국민체육진흥공단_국민체력100 측정 결과 (파일, 2026.9.15.) | 포털 검색 |

## 데이터 갱신

포털에서 새 CSV를 받아 `raw/`에 같은 이름으로 넣고 `sh scripts/run_all.sh` 를 실행하거나, 직접:

```bash
python scripts/preprocess.py raw/올림픽수영장_강좌정보.csv raw/일산스포츠센터_강좌정보.csv \
  --desc raw/스포츠센터_강좌설명.csv --events raw/스포츠센터_이벤트정보.csv \
  --videos raw/온라인강습동영상.csv --out web/data
```

### 국민체력100 기준값

`python scripts/fitness_norms.py raw/국민체력100_file.csv` → `web/data/fitness_norms.json` (run_all.sh에 포함)


파일 이름에 센터 이름(수영장, 일산, 분당 등)이 들어가야 센터가 구분됩니다.
분당·올림픽공원스포츠센터 강좌정보가 개방되면 같은 명령에 파일만 추가하면 됩니다.

## 로컬에서 보기

```bash
cd web && python -m http.server 8000
# 브라우저에서 http://localhost:8000
```
(index.html을 더블클릭하면 데이터를 못 불러옵니다. 꼭 서버로 여세요.)

## 배포

`main` 브랜치에 올리면 GitHub Actions(`.github/workflows/pages.yml`)가 `web` 폴더를 GitHub Pages로 배포합니다.
처음 한 번만 저장소 Settings → Pages → Source를 **GitHub Actions**로 바꿔주세요.

서비스 주소: https://mean1010.github.io/fitmatch/

휴대폰에서 이 주소를 열고 "홈 화면에 추가"하면 앱처럼 설치됩니다.
