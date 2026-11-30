#!/bin/sh
# 공공데이터포털에서 받은 파일로 서비스 데이터를 다시 만든다 (프로젝트 폴더에서 실행)
python3 scripts/preprocess.py \
  raw/올림픽수영장_강좌정보.csv raw/일산스포츠센터_강좌정보.csv \
  raw/분당스포츠센터_강좌정보.csv raw/올림픽공원스포츠센터_강좌정보.csv \
  --desc raw/스포츠센터_강좌설명.csv --events raw/스포츠센터_이벤트정보.csv \
  --videos raw/온라인강습동영상.csv --population raw/주민등록인구_연령별.csv \
  --out web/data "$@"
python3 scripts/fitness_norms.py raw/국민체력100_file.csv
