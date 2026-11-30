(function () {
  'use strict';
  var DAYS = '월화수목금토일'.split('');
  var SLOTS = [['새벽', 5, 9], ['오전', 9, 12], ['오후', 12, 18], ['저녁', 18, 21], ['밤', 21, 24]];
  var GOALS = {
    '심폐지구력': ['수영', '러닝', '스쿼시', '그룹운동', '배드민턴', '농구'],
    '근력': ['헬스', '그룹운동', '필라테스', '무도'],
    '유연성·자세': ['자세교정', '요가', '필라테스', '댄스'],
    '체중 관리': ['그룹운동', '수영', '러닝', '댄스', '스쿼시', '아쿠아'],
    '관절 부담 적게': ['아쿠아', '수영', '자세교정', '요가', '필라테스'],
    '취미·사교': ['골프', '탁구', '댄스', '배드민턴', '교양']
  };
  var AGE_HINT = {
    '어린이': ['수영', '특강', '무도', '농구', '그룹운동'], '10대': ['수영', '농구', '무도', '특강'],
    '60대': ['아쿠아', '수영', '요가', '탁구'], '70+': ['아쿠아', '요가', '수영', '탁구']
  };

  var S = { demo: null, my: [], detail: null, courses: [], trend: null, events: null, videos: {}, notices: null, stats: null, norms: null, tab: 'find', page: 1,
    f: { centers: [], sport: '', target: '', days: [], slots: [], max: 0, q: '', sort: 'time' },
    m: { days: ['월', '수', '금'], from: 18, to: 22, budget: 0, sports: [] },
    fit: { age: '30대', sex: '여', goals: ['체중 관리'], grip: '', situp: '' }, ic: '' };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var won = function (n) { return n == null ? '금액 문의' : n.toLocaleString('ko-KR') + '원'; };
  var hr = function (t) { if (!t) return null; var p = t.split(':'); return +p[0] + (+p[1] || 0) / 60; };
  var uniq = function (a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); };
  var toggle = function (arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };
  var RECENT = '2026-09';

  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }

  Promise.all([getJSON('data/courses.json'), getJSON('data/stats.json'),
    getJSON('data/trend.json').catch(function () { return {}; }),
    getJSON('data/fitness_norms.json').catch(function () { return null; }),
    getJSON('data/events.json').catch(function () { return null; }),
    getJSON('data/videos.json').catch(function () { return {}; }),
    getJSON('data/demographics.json').catch(function () { return null; })])
    .then(function (r) {
      S.courses = r[0]; S.stats = r[1]; S.trend = r[2]; S.norms = r[3]; S.events = r[4]; S.videos = r[5] || {}; S.demo = r[6];
      S.courses.forEach(function (c, i) { c.id = c.center.slice(0, 2) + c.code; });
      try { S.my = JSON.parse(localStorage.getItem('fm-my') || '[]'); } catch (e) { S.my = []; } RECENT = monthsBefore(S.stats.generated, 3);
      S.ic = uniq(S.courses.map(function (c) { return c.center; }))[0] || '';
      var max = Math.max.apply(null, S.courses.map(function (c) { return c.price || 0; }).concat([0]));
      var pr = priceRange(); S.f.max = pr ? pr.hi : 0; S.m.budget = pr ? Math.min(pr.hi, 120000) : 0;
      $('#src').textContent = '운영 중 강좌 ' + S.courses.length.toLocaleString() + '개 · ' + S.stats.generated.slice(5).replace('-', '/') + ' 기준';
      S.tab = 'home';
      render();
    })
    .catch(function () {
      $('#src').textContent = '데이터를 불러오지 못했어요';
      var local = location.protocol === 'file:';
      $('#view').innerHTML = '<div class="panel empty"><h2>강좌 데이터를 불러오지 못했어요</h2>' +
        (local ? '<p>index.html 파일을 직접 열면 브라우저 보안 때문에 데이터를 읽을 수 없어요. web 폴더에서 <b>python -m http.server 8000</b>을 실행한 뒤 <b>http://localhost:8000</b>으로 열어주세요.</p>'
               : '<p>data 폴더(courses.json, stats.json)가 함께 올라갔는지 확인하고 새로고침해주세요.</p>') + '</div>';
    });

  function monthsBefore(d, n) { var y = +d.slice(0, 4), m = +d.slice(5, 7) - n; while (m <= 0) { m += 12; y--; } return y + '-' + (m < 10 ? '0' : '') + m; }
  function runFor(c) { var n = c.months || 0; return n >= 24 ? Math.floor(n / 12) + '년째 운영' : n >= 12 ? '1년 이상 운영' : ''; }
  function targets() { return uniq(S.courses.map(function (c) { return c.target; })); }
  function centers() { return uniq(S.courses.map(function (c) { return c.center; })); }
  function sports() {
    var cnt = {}; S.courses.forEach(function (c) { cnt[c.sport] = (cnt[c.sport] || 0) + 1; });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
  }
  function inSlot(c, slots) {
    if (!slots.length) return true; var h = hr(c.start); if (h == null) return false;
    return slots.some(function (n) { var s = SLOTS.filter(function (x) { return x[0] === n; })[0]; return h >= s[1] && h < s[2]; });
  }
  function dayHit(c, days) { if (!days.length) return true; return c.days.split('').some(function (d) { return days.indexOf(d) >= 0; }); }

  function card(c, why) {
    var run = runFor(c);
    var tags = '<span class="tag">' + esc(c.sport) + '</span>' +
      (c.since >= RECENT ? '<span class="tag new">최근 신설</span>' : '') + (run ? '<span class="tag long">' + run + '</span>' : '');
    var mine = S.my.indexOf(c.id) >= 0;
    return '<article class="card" data-open="' + esc(c.id) + '" tabindex="0"><div class="t">' + esc(c.name) + '</div><div class="p">' + won(c.price) + '<span class="muted" style="font-size:11px;font-family:var(--f)"> /월</span></div>' +
      '<div class="m"><span>' + esc(c.center.replace('올림픽스포츠센터', '스포츠센터')) + '</span><span class="num">' + esc(c.days || '요일 정보 없음') + ' ' + esc(c.start || '') + (c.end ? '–' + esc(c.end) : '') + '</span>' +
      (c.capacity ? '<span>정원 ' + c.capacity + '명</span>' : '') + (c.target ? '<span>' + esc(c.target) + '</span>' : '') + tags + '</div>' +
      (why ? '<div class="why">' + esc(why) + '</div>' : '') +
      '<div class="m">' + (c.info ? '<a href="' + esc(c.info) + '" target="_blank" rel="noopener">' + esc(c.kind) + ' 소개</a>' : '') +
      (c.video ? '<a href="' + esc(c.video) + '" target="_blank" rel="noopener">강습 영상</a>' : '') +
      '<a href="' + esc(c.link || 'https://www.ksponco.or.kr/spm') + '" target="_blank" rel="noopener">수강 신청</a>' +
      '<button class="add" data-add="' + esc(c.id) + '" aria-pressed="' + mine + '">' + (mine ? '시간표에 담김' : '+ 시간표에 담기') + '</button></div></article>';
  }
  function byId(id) { return S.courses.filter(function (c) { return c.id === id; })[0]; }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : 0; }
  var TODAY_DAY = '일월화수목금토'[new Date().getDay()];
  function shortC(n) { return n === '올림픽공원스포츠센터' ? '올림픽공원' : n.replace('올림픽스포츠센터', '') || n; }

  // ---------- 홈 ----------
  function vHome() {
    var cs = centers(), sp = {}, news = S.courses.filter(function (c) { return c.since >= RECENT; });
    S.courses.forEach(function (c) { if (c.sport !== '기타') sp[c.sport] = (sp[c.sport] || 0) + 1; });
    var spk = Object.keys(sp).sort(function (a, b) { return sp[b] - sp[a]; });
    var tonight = S.courses.filter(function (c) { return c.days.indexOf(TODAY_DAY) >= 0 && hr(c.start) >= 18; })
      .sort(function (a, b) { return a.start.localeCompare(b.start); });
    var seen = {}; tonight = tonight.filter(function (c) { if (seen[c.sport]) return false; seen[c.sport] = 1; return true; }).slice(0, 4);
    var quick = [['평일 저녁 강좌', 'q-eve'], ['주말 강좌', 'q-wkd'], ['어린이·청소년', 'q-kid'], ['10만 원 이하', 'q-cheap'], ['관절 부담 적은 운동', 'q-joint']];
    return '<section class="hero home"><span>한국체육산업개발 스포츠센터</span><b>지금 신청할 수 있는 강좌 <span class="num">' + S.courses.length.toLocaleString() + '</span>개</b>' +
      '<span>' + cs.length + '개 센터 · ' + spk.length + '개 종목 · 월 강좌금액 중앙값 ' + won(median(S.courses.map(function (c) { return c.price || 0; }))) + '</span>' +
      '<div class="chips">' + quick.map(function (q) { return '<button class="chip inv" data-quick="' + q[1] + '">' + q[0] + '</button>'; }).join('') + '</div></section>' +
      '<section class="grid2">' + cs.map(function (cn) {
        var a = S.courses.filter(function (c) { return c.center === cn; }), s2 = {};
        a.forEach(function (c) { s2[c.sport] = (s2[c.sport] || 0) + 1; });
        var top = Object.keys(s2).sort(function (x, y) { return s2[y] - s2[x]; }).slice(0, 3);
        var ev = S.events && (S.events.recent[cn] || [])[0];
        return '<div class="panel center"><h3>' + esc(cn) + '</h3><div class="big num">' + a.length + '<small>개 강좌</small></div>' +
          '<p class="muted">' + Object.keys(s2).length + '개 종목 · 월 중앙값 ' + won(median(a.map(function (c) { return c.price || 0; }))) + '</p>' +
          '<div class="chips">' + top.map(function (t) { return '<span class="tag">' + esc(t) + ' ' + s2[t] + '</span>'; }).join('') + '</div>' +
          (ev ? '<p class="note">최근 이벤트 · ' + esc(ev.title) + '</p>' : '') +
          '<button class="chip" data-quick="c:' + esc(cn) + '">이 센터 강좌 보기</button></div>';
      }).join('') + '</section>' +
      '<section class="panel"><h3>종목별 강좌 수</h3><div class="bars">' + spk.slice(0, 10).map(function (k) {
        return '<button class="barrow" data-quick="s:' + esc(k) + '"><span>' + esc(k) + '</span><i style="width:' + Math.round(sp[k] / sp[spk[0]] * 100) + '%"></i><b class="num">' + sp[k] + '</b></button>';
      }).join('') + '</div></section>' +
      (tonight.length ? '<section class="panel"><h3>오늘(' + TODAY_DAY + ') 저녁 수업이 있는 강좌</h3><div class="list">' + tonight.map(function (c) { return card(c); }).join('') + '</div></section>' : '') +
      '<section class="panel"><h3>최근 3개월 새로 열린 강좌 ' + news.length + '개</h3><div class="list">' + news.slice(0, 3).map(function (c) { return card(c); }).join('') + '</div></section>';
  }
  function quick(q) {
    S.f = { centers: [], sport: '', target: '', days: [], slots: [], max: (priceRange() || {}).hi || 0, q: '', sort: 'time' };
    if (q === 'q-eve') { S.f.days = ['월', '화', '수', '목', '금']; S.f.slots = ['저녁']; }
    else if (q === 'q-wkd') S.f.days = ['토', '일'];
    else if (q === 'q-kid') S.f.target = targets().filter(function (t) { return /어린이/.test(t); })[0] || '';
    else if (q === 'q-cheap') { S.f.max = 100000; S.f.sort = 'price'; }
    else if (q === 'q-joint') { S.tab = 'fit'; S.fit.goals = ['관절 부담 적게']; return; }
    else if (q.indexOf('c:') === 0) S.f.centers = [q.slice(2)];
    else if (q.indexOf('s:') === 0) S.f.sport = q.slice(2);
    S.tab = 'find';
  }

  // ---------- 강좌 상세 ----------
  function vDetail(c) {
    var sameSport = S.courses.filter(function (x) { return x.sport === c.sport && x.price; });
    var avg = median(sameSport.map(function (x) { return x.price; }));
    var diff = avg && c.price ? Math.round((c.price - avg) / avg * 100) : null;
    var alts = S.courses.filter(function (x) { return x.center === c.center && x.kind === c.kind && x.id !== c.id; })
      .sort(function (a, b) { return a.start.localeCompare(b.start); }).slice(0, 8);
    var other = S.courses.filter(function (x) { return x.center !== c.center && x.sport === c.sport; })
      .sort(function (a, b) { return (a.price || 1e9) - (b.price || 1e9); }).slice(0, 3);
    var mine = S.my.indexOf(c.id) >= 0;
    var run = c.months ? (c.months >= 12 ? Math.floor(c.months / 12) + '년 ' + (c.months % 12) + '개월' : c.months + '개월') : '-';
    return '<div class="sheet-bg" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="강좌 상세">' +
      '<button class="x" data-close aria-label="닫기">×</button>' +
      '<p class="muted">' + esc(c.center) + ' · ' + esc(c.kind) + '</p><h2>' + esc(c.name) + '</h2>' +
      '<div class="cmp"><div>요일·시간<b>' + esc(c.days) + '</b>' + esc(c.start) + '–' + esc(c.end || '') + '</div><div>월 강좌금액<b>' + won(c.price) + '</b>' +
        (diff == null ? '' : '종목 중앙값보다 ' + (diff === 0 ? '같음' : Math.abs(diff) + '% ' + (diff < 0 ? '저렴' : '높음'))) + '</div>' +
        '<div>정원·대상<b>' + (c.capacity || '-') + '명</b>' + esc(c.target) + '</div><div>운영 기간<b>' + run + '</b>' + esc(c.since) + '부터</div></div>' +
      (c.desc ? '<p>' + esc(c.desc) + (c.desc.length >= 140 ? '…' : '') + '</p>' : '') +
      '<div class="row">' + '<button class="add big" data-add="' + esc(c.id) + '" aria-pressed="' + mine + '">' + (mine ? '시간표에서 빼기' : '+ 내 시간표에 담기') + '</button>' +
        '<a class="btn" href="' + esc(c.link || 'https://www.ksponco.or.kr/spm') + '" target="_blank" rel="noopener">수강 신청</a>' +
        (c.video ? '<a class="btn ghost" href="' + esc(c.video) + '" target="_blank" rel="noopener">강습 영상</a>' : '') +
        (c.info ? '<a class="btn ghost" href="' + esc(c.info) + '" target="_blank" rel="noopener">종목 소개</a>' : '') + '</div>' +
      (alts.length ? '<h3>같은 강좌의 다른 시간 (' + alts.length + ')</h3><div class="chips">' + alts.map(function (x) {
        return '<button class="chip" data-open="' + esc(x.id) + '">' + esc(x.name) + ' · ' + esc(x.days) + ' · ' + won(x.price) + '</button>'; }).join('') + '</div>' : '') +
      (other.length ? '<h3>다른 센터의 ' + esc(c.sport) + ' 강좌</h3><div class="chips">' + other.map(function (x) {
        return '<button class="chip" data-open="' + esc(x.id) + '">' + esc(shortC(x.center)) + ' · ' + esc(x.name) + ' · ' + won(x.price) + '</button>'; }).join('') + '</div>' : '') +
      '</div>';
  }

  // ---------- 내 시간표 ----------
  function vMy() {
    var list = S.my.map(byId).filter(Boolean);
    if (!list.length) return '<section class="panel empty"><h2>내 시간표가 비어 있어요</h2><p>강좌 카드의 "+ 시간표에 담기"를 누르면 여기에 주간 시간표로 모여요. 겹치는 시간과 월 합계 비용도 계산해 드려요.</p>' +
      '<div class="row" style="justify-content:center"><button class="chip" data-tab="match">맞춤 추천 받기</button><button class="chip" data-tab="find">강좌 찾기</button></div></section>';
    var total = list.reduce(function (a, c) { return a + (c.price || 0); }, 0);
    var dur = function (c) { return (hr(c.end) || hr(c.start) + 1) - hr(c.start); };
    var open = list.filter(function (c) { return dur(c) > 3; });
    var all = list; list = list.filter(function (c) { return dur(c) <= 3; });
    var lo = 24, hi = 0; list.forEach(function (c) { lo = Math.min(lo, Math.floor(hr(c.start))); hi = Math.max(hi, Math.ceil(hr(c.end) || hr(c.start) + 1)); });
    if (!list.length) { lo = 6; hi = 22; }
    lo = Math.max(5, lo - 1); hi = Math.min(24, hi + 1);
    var conflicts = {};
    DAYS.forEach(function (d) {
      var ds = list.filter(function (c) { return c.days.indexOf(d) >= 0; });
      ds.forEach(function (a) { ds.forEach(function (b) { if (a !== b && hr(a.start) < (hr(b.end) || hr(b.start) + 1) && hr(b.start) < (hr(a.end) || hr(a.start) + 1)) { conflicts[a.id] = 1; } }); });
    });
    var nconf = Object.keys(conflicts).length, PX = 44;
    var grid = '<div class="tt" style="--rows:' + (hi - lo) + '"><div class="tt-h"></div>' + DAYS.map(function (d) { return '<div class="tt-h">' + d + '</div>'; }).join('');
    grid += '<div class="tt-times">'; for (var h = lo; h < hi; h++) grid += '<span style="top:' + (h - lo) * PX + 'px">' + h + '</span>'; grid += '</div>';
    DAYS.forEach(function (d) {
      grid += '<div class="tt-col" style="height:' + (hi - lo) * PX + 'px">';
      list.forEach(function (c, i) {
        if (c.days.indexOf(d) < 0) return;
        var t0 = hr(c.start), t1 = hr(c.end) || t0 + 1;
        grid += '<button class="tt-b c' + (i % 5) + (conflicts[c.id] ? ' bad' : '') + '" data-open="' + esc(c.id) + '" style="top:' + (t0 - lo) * PX + 'px;height:' + Math.max(18, (t1 - t0) * PX - 2) + 'px" title="' + esc(c.name) + '">' + esc(c.kind) + '</button>';
      });
      grid += '</div>';
    });
    grid += '</div>';
    return '<section class="hero"><span>내 시간표</span><b>' + all.length + '개 강좌 · 월 ' + won(total) + '</b><span>' +
      (nconf ? '시간이 겹치는 강좌가 ' + nconf + '개 있어요. 빨간 칸을 눌러 다른 시간으로 바꿔보세요.' : '겹치는 시간 없이 다닐 수 있어요.') + '</span></section>' +
      '<section class="panel">' + (open.length ? '<p class="muted">자유 이용 강좌(운영 시간 안에 언제든 이용): ' + open.map(function (c) {
        return '<button class="chip" data-open="' + esc(c.id) + '">' + esc(c.kind) + ' ' + esc(c.days) + ' ' + esc(c.start) + '–' + esc(c.end) + '</button>'; }).join(' ') + '</p>' : '') +
      '<div class="ttwrap">' + grid + '</div></section>' +
      '<div class="list">' + all.map(function (c) { return card(c, conflicts[c.id] ? '다른 강좌와 시간이 겹쳐요' : ''); }).join('') + '</div>';
  }
  function saveMy() { try { localStorage.setItem('fm-my', JSON.stringify(S.my)); } catch (e) {} }

  // ---------- 센터 비교 ----------
  function demoPanel(c0) {
    var d = S.demo && S.demo[c0]; if (!d) return '';
    var col = {'유아·어린이': '#2F9E73', '청소년': '#C99A2E', '성인': 'var(--pool)', '시니어': 'var(--lane)'};
    var bar = function (key) { return '<div class="stack">' + d.groups.map(function (g) { var v = g[key]; return v ? '<i style="width:' + v + '%;background:' + col[g.group] + '" title="' + g.group + ' ' + v + '%"></i>' : ''; }).join('') + '</div>'; };
    var sen = d.groups.filter(function (g) { return g.group === '시니어'; })[0], kid = d.groups.filter(function (g) { return g.group === '유아·어린이'; })[0];
    return '<section class="panel"><h3>주변 주민 연령 구성 vs 대상별 강좌 (' + esc(d.region) + ')</h3>' +
      '<div class="demo"><span>주민 ' + (d.population / 10000).toFixed(1) + '만 명</span>' + bar('popShare') + '<span>운영 중 강좌</span>' + bar('courseShare') + '</div>' +
      '<div class="legend">' + d.groups.map(function (g) { return '<span><i style="background:' + col[g.group] + '"></i>' + g.group + ' 주민 ' + g.popShare + '% · 강좌 ' + g.courseShare + '%</span>'; }).join('') + '</div>' +
      '<p>65세 이상은 주민의 <b>' + sen.popShare + '%</b>(' + sen.pop.toLocaleString() + '명)인데 시니어 전용 강좌는 <b>' + sen.courses + '개(' + sen.courseShare + '%)</b>예요. ' +
      '유아·어린이는 주민의 ' + kid.popShare + '%, 전용 강좌는 ' + kid.courses + '개예요.</p>' +
      '<p class="note">행정안전부 주민등록 인구(' + esc(d.base) + ') 기준. 강좌 대상은 강습반과 강좌명(실버·경로·어린이 등)으로 분류했고, 성인 강좌에는 누구나 듣는 공통 강좌가 포함돼요.</p></section>';
  }
  function vCompare() {
    var cs = centers(); if (cs.length < 2) return '';
    var multi = sports().filter(function (sp) { return cs.filter(function (cn) { return S.courses.some(function (c) { return c.center === cn && c.sport === sp; }); }).length >= 2; });
    if (!multi.length) return '';
    if (multi.indexOf(S.cmp) < 0) S.cmp = multi[0];
    var rows = cs.map(function (cn) {
      var a = S.courses.filter(function (c) { return c.center === cn && c.sport === S.cmp; });
      if (!a.length) return '<tr><th>' + esc(shortC(cn)) + '</th><td colspan="4" class="muted">없음</td></tr>';
      var t = a.map(function (c) { return c.start; }).sort();
      var ps = a.map(function (c) { return c.price || 0; }).filter(Boolean);
      var eve = a.filter(function (c) { return hr(c.start) >= 18; }).length, wkd = a.filter(function (c) { return /[토일]/.test(c.days); }).length;
      return '<tr><th>' + esc(shortC(cn)) + '</th><td>' + a.length + '개</td><td>' + (ps.length ? won(median(ps)) : '-') + '</td><td>' + t[0] + '–' + t[t.length - 1] + '</td><td>' + eve + ' / ' + wkd + '</td></tr>';
    }).join('');
    return '<section class="panel"><h3>같은 종목 센터 비교</h3><div class="chips">' + multi.map(function (sp) { return chip('cmp', sp, sp === S.cmp); }).join('') + '</div>' +
      '<div class="tablewrap"><table class="cmpt"><thead><tr><th>센터</th><th>강좌</th><th>월 중앙값</th><th>시작 시간</th><th>저녁 / 주말</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="note">저녁은 18시 이후 시작, 주말은 토·일에 수업이 있는 강좌 수예요.</p></section>';
  }


  // ---------- 강좌 찾기 ----------
  function priceRange() {
    var ps = S.courses.map(function (c) { return Number(c.price) || 0; }).filter(function (p) { return p > 0; });
    if (!ps.length) return null;
    var lo = Math.floor(Math.min.apply(null, ps) / 10000) * 10000, hi = Math.ceil(Math.max.apply(null, ps) / 10000) * 10000;
    return { lo: lo, hi: hi };
  }
  function priceLabel(v) { var r = priceRange(); return !r || v >= r.hi ? '제한 없음' : won(v) + ' 이하'; }
  function priceSlider(id, val, label) {
    var r = priceRange(); if (!r) return '';
    return '<label class="f" for="' + id + '"><span>' + label + ' <b class="num" id="' + id + 'v" style="color:var(--ink)">' + priceLabel(val) + '</b></span>' +
      '<input id="' + id + '" type="range" min="' + r.lo + '" max="' + r.hi + '" step="5000" value="' + Math.min(Math.max(val, r.lo), r.hi) + '"></label>';
  }
  function findResults() {
    var f = S.f;
    var rows = S.courses.filter(function (c) {
      return (!f.centers.length || f.centers.indexOf(c.center) >= 0) && (!f.sport || c.sport === f.sport) && (!f.target || c.target === f.target) &&
        dayHit(c, f.days) && inSlot(c, f.slots) && (c.price == null || !f.max || c.price <= f.max) &&
        (!f.q || (c.name + c.center + c.sport).toLowerCase().indexOf(f.q.toLowerCase()) >= 0);
    }).sort(f.sort === 'price' ? function (a, b) { return (a.price || 1e9) - (b.price || 1e9); }
      : function (a, b) { return (a.start || '99').localeCompare(b.start || '99'); });
    var shown = rows.slice(0, S.page * 30);
    return '<p class="count">' + rows.length.toLocaleString() + '개 강좌</p><div class="list">' +
      (shown.length ? shown.map(function (c) { return card(c); }).join('') : '<div class="panel empty">조건에 맞는 강좌가 없어요. 요일이나 시간대, 금액을 넓혀보세요.</div>') + '</div>' +
      (rows.length > shown.length ? '<button class="more" data-more>강좌 30개 더 보기</button>' : '');
  }
  function vFind() {
    var f = S.f;
    return '<section class="panel"><h2>강좌 찾기</h2>' +
      '<input id="q" type="search" placeholder="강좌명 검색 (예: 자유형, 필라테스)" value="' + esc(f.q) + '">' +
      '<h3>센터</h3><div class="chips">' + centers().map(function (c) { return chip('fc', c, f.centers.indexOf(c) >= 0); }).join('') + '</div>' +
      '<h3>요일</h3><div class="chips">' + DAYS.map(function (d) { return chip('fd', d, f.days.indexOf(d) >= 0); }).join('') + '</div>' +
      '<h3>시간대</h3><div class="chips">' + SLOTS.map(function (s) { return chip('fs', s[0], f.slots.indexOf(s[0]) >= 0, s[0] + ' ' + s[1] + '–' + s[2] + '시'); }).join('') + '</div>' +
      '<div class="row"><label class="f">종목<select id="sp"><option value="">전체 종목</option>' + sports().map(function (s) { return '<option' + (s === f.sport ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">대상<select id="tg"><option value="">전체 대상</option>' + targets().map(function (s) { return '<option' + (s === f.target ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">정렬<select id="so"><option value="time"' + (f.sort === 'time' ? ' selected' : '') + '>시작 시간순</option><option value="price"' + (f.sort === 'price' ? ' selected' : '') + '>낮은 가격순</option></select></label></div>' +
      priceSlider('mx', f.max, '월 강좌금액') + '</section>' +
      '<div id="fres">' + findResults() + '</div>';
  }
  function chip(group, v, on, label) { return '<button class="chip" data-g="' + group + '" data-v="' + esc(v) + '" aria-pressed="' + on + '">' + esc(label || v) + '</button>'; }

  // ---------- 맞춤 추천 ----------
  function scoreCourse(c, m, prefer) {
    var cd = c.days.split('').filter(Boolean); if (!cd.length) return null;
    var okDays = cd.filter(function (d) { return m.days.indexOf(d) >= 0; }).length / cd.length;
    var h0 = hr(c.start), h1 = hr(c.end) || (h0 != null ? h0 + 1 : null);
    if (h0 == null || okDays === 0) return null;
    var okTime = h0 >= m.from && h1 <= m.to;
    if (!okTime) return null;
    var r0 = priceRange(); if (m.budget && (!r0 || m.budget < r0.hi) && c.price != null && c.price > m.budget) return null;
    var s = okDays * 60 + (prefer.indexOf(c.sport) >= 0 ? 25 : 0) + Math.min((c.months || 0) / 6, 10) + (c.price != null ? 5 * (1 - c.price / (m.budget || c.price || 1)) : 0);
    var why = [];
    why.push(okDays === 1 ? '가능한 요일에 모두 수업' : '수업 요일 ' + Math.round(okDays * 100) + '% 가능');
    why.push(c.start + ' 시작, 내 시간 안');
    if (prefer.indexOf(c.sport) >= 0) why.push('선호 종목');
    if (runFor(c)) why.push(runFor(c));
    return { c: c, s: s, why: why.join(' · ') };
  }
  function matchResults() {
    var m = S.m;
    var res = S.courses.map(function (c) { return scoreCourse(c, m, m.sports); }).filter(Boolean)
      .sort(function (a, b) { return b.s - a.s; });
    var seen = {}, top = res.filter(function (r) { var k = r.c.center + r.c.name + r.c.start; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 12);
    return top.length ? '<section class="hero"><span>조건에 맞는 강좌</span><b class="num">' + res.length.toLocaleString() + '개</b><span>요일 일치, 관심 종목, 운영 기간 순으로 골랐어요.</span></section><div class="list">' +
        top.map(function (r) { return card(r.c, r.why); }).join('') + '</div>'
        : '<div class="panel empty">맞는 강좌가 없어요. 시간 범위를 넓히거나 요일을 더 골라보세요.</div>';
  }
  function vMatch() {
    var m = S.m;
    var hours = []; for (var h = 5; h <= 24; h++) hours.push(h);
    var opt = function (sel) { return hours.map(function (h) { return '<option value="' + h + '"' + (h === sel ? ' selected' : '') + '>' + h + ':00</option>'; }).join(''); };
    return seg('match') + '<section class="panel"><h2>내 일정에 맞는 강좌</h2><p class="muted">운동할 수 있는 요일·시간과 예산을 고르면 조건에 맞는 강좌를 골라 드려요.</p>' +
      '<h3>가능한 요일</h3><div class="chips">' + DAYS.map(function (d) { return chip('md', d, m.days.indexOf(d) >= 0); }).join('') + '</div>' +
      '<div class="row"><label class="f">이 시간부터<select id="mf">' + opt(m.from) + '</select></label><label class="f">이 시간까지<select id="mt">' + opt(m.to) + '</select></label></div>' +
      priceSlider('mb', m.budget, '월 예산') +
      '<h3>관심 종목 (선택)</h3><div class="chips">' + sports().slice(0, 14).map(function (s) { return chip('ms', s, m.sports.indexOf(s) >= 0); }).join('') + '</div></section>' +
      '<div id="mres">' + matchResults() + '</div>';
  }

  // ---------- 체력 맞춤 ----------
  function vFit() {
    var F = S.fit, score = {};
    F.goals.forEach(function (g) { (GOALS[g] || []).forEach(function (s, i) { score[s] = (score[s] || 0) + (6 - Math.min(i, 5)); }); });
    (AGE_HINT[F.age] || []).forEach(function (s) { score[s] = (score[s] || 0) + 3; });
    var avail = uniq(S.courses.filter(function (c) { return okT0(F, c.target); }).map(function (c) { return c.sport; }));
    var rec = Object.keys(score).filter(function (s) { return avail.indexOf(s) >= 0; }).sort(function (a, b) { return score[b] - score[a]; }).slice(0, 4);
    var cmp = fitPanel(F);
    var kid = F.age === '어린이', teen = F.age === '10대';
    var okT = function (t) { return kid ? /어린이/.test(t) : teen ? /청소년|전체/.test(t) : !/^(어린이|청소년)$/.test(t) && !(F.sex === '남' && /여성|주부/.test(t)); };
    var list = S.courses.filter(function (c) { return rec.indexOf(c.sport) >= 0 && okT(c.target); })
      .sort(function (a, b) { return rec.indexOf(a.sport) - rec.indexOf(b.sport) || (b.months || 0) - (a.months || 0); });
    var per = {}; list = list.filter(function (c) { per[c.sport] = (per[c.sport] || 0) + 1; return per[c.sport] <= 3; });
    var ages = ['어린이', '10대', '20대', '30대', '40대', '50대', '60대', '70+'];
    return seg('fit') + '<section class="panel"><h2>체력·목표에 맞는 종목</h2><p class="muted">연령대와 운동 목표를 고르면 어울리는 종목과 지금 열려 있는 강좌를 보여 드려요.</p>' +
      '<div class="row"><label class="f">연령대<select id="fa">' + ages.map(function (a) { return '<option' + (a === F.age ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">성별<select id="fx"><option' + (F.sex === '여' ? ' selected' : '') + '>여</option><option' + (F.sex === '남' ? ' selected' : '') + '>남</option></select></label></div>' +
      '<h3>운동 목표 (여러 개 선택)</h3><div class="chips">' + Object.keys(GOALS).map(function (g) { return chip('fgoal', g, F.goals.indexOf(g) >= 0); }).join('') + '</div>' + cmp + '</section>' +
      (rec.length ? '<section class="hero"><span>추천 종목</span><b>' + rec.map(esc).join(' · ') + '</b></section><div class="list">' + list.map(function (c) { return card(c, c.sport + ' 추천 강좌'); }).join('') + '</div>'
        : '<div class="panel empty">목표를 하나 이상 골라주세요.</div>') +
      vids(rec) +
      '<p class="note">종목 추천은 운동 목표별 일반적인 운동 유형을 기준으로 해요. 건강 상태가 걱정되면 전문가와 먼저 상담하세요.</p>';
  }

  function pctOf(dec, v) {
    if (!dec || v == null || isNaN(v)) return null;
    var i = 0; while (i < dec.length && v > dec[i]) i++;
    if (i === 0) return 5; if (i === dec.length) return 95;
    var lo = dec[i - 1], hi = dec[i];
    return Math.round(i * 10 + (hi > lo ? (v - lo) / (hi - lo) * 10 : 0));
  }
  function fitPanel(F) {
    var band = F.age === '어린이' ? null : F.age;
    var norm = band && S.norms && S.norms[band + '|' + F.sex];
    if (!norm) return S.norms ? '<p class="note">어린이는 국민체력100 비교 데이터가 없어요. 목표를 골라 종목을 추천받으세요.</p>' : '';
    var h = parseFloat(F.h), w = parseFloat(F.w), g = parseFloat(F.grip);
    var bmi = h && w ? w / Math.pow(h / 100, 2) : null, rg = g && w ? g / w * 100 : null;
    var pb = pctOf(norm.bmi, bmi), pg = pctOf(norm.grip, rg);
    var sug = [];
    if (pb != null && pb >= 70) sug.push('체중 관리');
    if (pg != null && pg <= 35) sug.push('근력');
    if (/60대|70/.test(F.age)) sug.push('관절 부담 적게');
    if (!sug.length && (pb != null || pg != null)) sug.push('심폐지구력');
    var card2 = function (label, val, unit, p, mid, hint) {
      return '<div>' + label + '<b>' + (val != null ? val.toFixed(1) + unit : '-') + '</b>' +
        (p != null ? '같은 연령대·성별 100명 중 ' + (p >= 50 ? '높은 쪽 ' + (100 - p) + '번째' : '낮은 쪽 ' + p + '번째') + '<br>' : '') +
        '<span class="muted">중앙값 ' + mid + unit + (hint ? ' · ' + hint : '') + '</span></div>';
    };
    var sexKeys = ['10대', '20대', '30대', '40대', '50대', '60대'];
    var vo = sexKeys.map(function (k) { var n = S.norms[k + '|' + F.sex]; return n && n.vo2 ? n.vo2[4] : null; });
    var mx = Math.max.apply(null, vo.filter(Boolean)), mn = Math.min.apply(null, vo.filter(Boolean));
    var bars = sexKeys.map(function (k, i) { var v = vo[i]; if (!v) return '';
      var hh = Math.round((v - mn * 0.8) / (mx - mn * 0.8) * 60);
      return '<g><rect x="' + (i * 56 + 14) + '" y="' + (72 - hh) + '" width="30" height="' + hh + '" rx="3" fill="' + (k === F.age ? 'var(--lane)' : 'var(--pool)') + '"/><text x="' + (i * 56 + 29) + '" y="' + (68 - hh) + '" text-anchor="middle">' + v + '</text><text x="' + (i * 56 + 29) + '" y="88" text-anchor="middle">' + k + '</text></g>'; }).join('');
    return '<h3>내 체력은 같은 연령대에서 어느 정도일까?</h3><p class="muted">국민체력100 간소화 체력측정 결과(합성 데이터) ' + norm.n.toLocaleString() + '건(' + esc(F.age) + ' ' + esc(F.sex) + ') 기준이에요. 키·몸무게만 넣어도 돼요.</p>' +
      '<div class="row"><label class="f">키(cm)<input id="fh" type="number" inputmode="decimal" value="' + esc(F.h || '') + '"></label><label class="f">몸무게(kg)<input id="fw" type="number" inputmode="decimal" value="' + esc(F.w || '') + '"></label><label class="f">악력(kg, 선택)<input id="fg" type="number" inputmode="decimal" value="' + esc(F.grip || '') + '"></label></div>' +
      '<div class="cmp">' + card2('BMI', bmi, '', pb, norm.bmi[4], '') + card2('상대악력(체중 대비)', rg, '%', pg, norm.grip[4], '근력 지표') + '</div>' +
      (sug.length ? '<div class="sug"><span>측정 결과로 고른 목표: <b>' + sug.join(' · ') + '</b></span><button class="chip" data-applygoals="' + esc(sug.join(',')) + '">이 목표로 추천 보기</button></div>' : '') +
      (vo.filter(Boolean).length > 2 ? '<h3>연령대별 심폐지구력 중앙값 (VO2max, ' + esc(F.sex) + ')</h3><div class="chart"><svg viewBox="0 0 350 94" role="img" aria-label="연령대별 심폐지구력">' + bars + '</svg></div>' : '');
  }
  function vids(rec) {
    var v = []; rec.forEach(function (s) { (S.videos[s] || []).slice(0, 2).forEach(function (x) { v.push([s, x]); }); });
    if (!v.length) return '';
    return '<section class="panel"><h3>등록 전에 영상으로 먼저 해보기</h3><p class="muted">한국체육산업개발 온라인 강습 영상이에요.</p><div class="list">' +
      v.slice(0, 6).map(function (p) { return '<a class="vid" href="' + esc(p[1].link) + '" target="_blank" rel="noopener"><span class="tag">' + esc(p[0]) + '</span><span>' + esc(p[1].title) + '</span><span class="num muted">조회 ' + p[1].views.toLocaleString() + '</span></a>'; }).join('') + '</div></section>';
  }
  function seg(on) { return '<div class="seg" role="tablist"><button data-tab="match" aria-pressed="' + (on === 'match') + '">내 일정으로</button><button data-tab="fit" aria-pressed="' + (on === 'fit') + '">운동 목표로</button></div>'; }
  function okT0(F, t) { return F.age === '어린이' ? /어린이/.test(t) : F.age === '10대' ? /청소년|전체/.test(t) : !/^(어린이|청소년)$/.test(t); }
  // ---------- 인사이트 ----------
  function vInsight() {
    var c0 = S.ic, act = S.courses.filter(function (c) { return c.center === c0; });
    var grid = {}, mx = 0;
    act.forEach(function (c) {
      var h = hr(c.start); if (h == null) return;
      var slot = SLOTS.filter(function (s) { return h >= s[1] && h < s[2]; })[0]; if (!slot) return;
      c.days.split('').forEach(function (d) { var k = d + slot[0]; grid[k] = (grid[k] || 0) + (c.capacity || 0); mx = Math.max(mx, grid[k]); });
    });
    var heat = '<table><tr><th></th>' + DAYS.map(function (d) { return '<th>' + d + '</th>'; }).join('') + '</tr>' + SLOTS.map(function (s) {
      return '<tr><th>' + s[0] + '</th>' + DAYS.map(function (d) {
        var v = grid[d + s[0]] || 0, a = mx ? v / mx : 0;
        return '<td style="background:color-mix(in srgb, var(--pool) ' + Math.round(a * 85 + (v ? 8 : 0)) + '%, var(--surface));color:' + (a > .5 ? 'var(--surface)' : 'var(--ink)') + '">' + v.toLocaleString() + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</table>';
    var eveTot = 0, morTot = 0;
    ['월', '화', '수', '목', '금'].forEach(function (d) { eveTot += grid[d + '저녁'] || 0; morTot += (grid[d + '새벽'] || 0) + (grid[d + '오전'] || 0); });
    var sp = {}; act.forEach(function (c) { sp[c.sport] = (sp[c.sport] || 0) + 1; });
    var spk = Object.keys(sp).sort(function (a, b) { return sp[b] - sp[a]; });
    var news = act.filter(function (c) { return c.since >= RECENT; });
    var t = (S.trend || {})[c0], chart = '';
    if (t && t.labels.length > 1) {
      var top = Object.keys(t.series).filter(function (k) { return k !== '기타'; }).slice(0, 5);
      var lab = t.granularity === 'year' ? t.labels : t.labels.map(function (l) { return +l.slice(5) + '월'; });
      chart = '<section class="panel"><h3>' + (t.granularity === 'year' ? '연도별' : '월별(' + t.labels[0].slice(0, 4) + ')') + ' 종목별 개설 강좌 수</h3><div class="chart">' +
        lineChart(lab, top.map(function (k) { return t.series[k]; })) + '</div><div class="legend">' +
        top.map(function (k, i) { return '<span><i style="background:' + COLORS[i] + '"></i>' + esc(k) + '</span>'; }).join('') + '</div></section>';
    }
    return '<section class="panel"><h2>강좌 공급 인사이트</h2><p class="muted">지금 운영 중인 강좌와 개설 이력을 센터별로 정리했어요. 센터 운영 담당자가 시간표를 짤 때 참고할 수 있어요.</p>' +
      '<div class="chips">' + centers().map(function (c) { return chip('ic', c, c === c0); }).join('') + '</div>' +
      '<div class="cmp"><div>운영 중 강좌<b>' + act.length + '개</b></div><div>가장 많은 종목<b>' + esc(spk[0] || '-') + '</b>' + (sp[spk[0]] || 0) + '개</div><div>최근 3개월 신설<b>' + news.length + '개</b></div></div></section>' +
      '<section class="panel"><h3>요일 × 시간대별 수강 정원 (명)</h3><div class="heat">' + heat + '</div>' +
      '<p>평일 저녁(18–21시) 정원은 주 <b class="num">' + eveTot.toLocaleString() + '명</b>, 평일 새벽·오전은 <b class="num">' + morTot.toLocaleString() + '명</b>이에요.</p></section>' + chart +
      demoPanel(c0) + vCompare() + evPanel(c0) +
      '<section class="panel"><h3>최근 3개월 새로 열린 강좌</h3><div class="list">' + (news.slice(0, 6).map(function (c) { return card(c); }).join('') || '<p class="muted">최근 신설 강좌가 없어요.</p>') + '</div></section>';
  }
  function evPanel(c0) {
    var out = '';
    var E = S.events; if (!E) return out;
    var mx = Math.max.apply(null, E.byMonth), best = E.byMonth.indexOf(mx) + 1;
    var bars = E.byMonth.map(function (v, i) { var h = mx ? Math.round(v / mx * 60) : 0;
      return '<g><rect x="' + (i * 30 + 6) + '" y="' + (70 - h) + '" width="18" height="' + h + '" rx="3" fill="' + (i + 1 === best ? 'var(--lane)' : 'var(--pool)') + '"/><text x="' + (i * 30 + 15) + '" y="86" text-anchor="middle">' + (i + 1) + '</text></g>'; }).join('');
    var rc = (E.recent[c0] || []);
    return out + '<section class="panel"><h3>회원 이벤트 (' + E.total + '건, 4개 센터 누적)</h3>' +
      (E.active.length ? '<p><b>지금 진행 중인 이벤트 ' + E.active.length + '건</b></p>' : '<p class="muted">지금 진행 중인 이벤트는 없어요. 이벤트는 ' + best + '월에 가장 많이 열렸어요(' + mx + '건).</p>') +
      '<div class="chart"><svg viewBox="0 0 360 92" role="img" aria-label="월별 이벤트 수">' + bars + '</svg></div>' +
      (rc.length ? '<h3>이 센터의 최근 이벤트</h3><div class="list">' + rc.map(function (e) { return '<a class="vid" href="' + esc(e.link) + '" target="_blank" rel="noopener"><span class="tag">이벤트</span><span>' + esc(e.title) + '</span><span class="num muted">' + esc(e.date) + '</span></a>'; }).join('') + '</div>' : '') + '</section>';
  }
  var COLORS = ['var(--pool)', 'var(--lane)', '#2F9E73', '#8A6BBE', '#C99A2E'];
  function lineChart(xs, ss) {
    var W = 360, H = 190, L = 30, R = 8, T = 8, B = 22, mx = 1;
    ss.forEach(function (s) { s.forEach(function (v) { mx = Math.max(mx, v); }); });
    var x = function (i) { return L + (W - L - R) * (xs.length < 2 ? 0 : i / (xs.length - 1)); };
    var y = function (v) { return T + (H - T - B) * (1 - v / mx); };
    var g = '';
    [0, Math.round(mx / 2), mx].forEach(function (v) { g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>'; });
    xs.forEach(function (yr, i) { if (i % Math.ceil(xs.length / 7) === 0 || i === xs.length - 1) g += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + yr + '</text>'; });
    ss.forEach(function (s, k) {
      g += '<polyline fill="none" stroke="' + COLORS[k] + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="' + s.map(function (v, i) { return x(i) + ',' + y(v); }).join(' ') + '"/>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="연도별 종목별 개설 강좌 수">' + g + '</svg>';
  }

  // ---------- 공통 ----------
  function render() {
    var v = { home: vHome, find: vFind, match: vMatch, fit: vFit, my: vMy, insight: vInsight }[S.tab] || vHome;
    $('#view').innerHTML = v();
    var navTab = S.tab === 'fit' ? 'match' : S.tab;
    document.querySelectorAll('nav button').forEach(function (b) { if (b.dataset.tab === navTab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    var cnt = document.getElementById('mycount'); if (cnt) { cnt.textContent = S.my.length || ''; cnt.hidden = !S.my.length; }
    renderSheet();
    bind();
  }
  function renderSheet() {
    var host = document.getElementById('sheet'); var c = S.detail && byId(S.detail);
    host.innerHTML = c ? vDetail(c) : ''; document.body.classList.toggle('noscroll', !!c);
    if (c) { var x = host.querySelector('.x'); if (x) x.focus(); }
  }
  function bind() {
    var on = function (id, ev, fn) { var e = document.getElementById(id); if (e) e.addEventListener(ev, fn); };
    on('q', 'input', function (e) { S.f.q = e.target.value; S.page = 1; part('fres', findResults); });
    on('sp', 'change', function (e) { S.f.sport = e.target.value; S.page = 1; render(); });
    on('tg', 'change', function (e) { S.f.target = e.target.value; S.page = 1; render(); });
    on('so', 'change', function (e) { S.f.sort = e.target.value; render(); });
    on('mx', 'input', function (e) { S.f.max = +e.target.value; S.page = 1; $('#mxv').textContent = priceLabel(S.f.max); part('fres', findResults); });
    on('mf', 'change', function (e) { S.m.from = +e.target.value; render(); });
    on('mt', 'change', function (e) { S.m.to = +e.target.value; render(); });
    on('mb', 'input', function (e) { S.m.budget = +e.target.value; $('#mbv').textContent = priceLabel(S.m.budget); part('mres', matchResults); });
    on('fa', 'change', function (e) { S.fit.age = e.target.value; render(); });
    on('fx', 'change', function (e) { S.fit.sex = e.target.value; render(); });
    on('fg', 'change', function (e) { S.fit.grip = e.target.value; render(); });
    on('fh', 'change', function (e) { S.fit.h = e.target.value; render(); });
    on('fw', 'change', function (e) { S.fit.w = e.target.value; render(); });
  }
  function part(id, fn) { var el = document.getElementById(id); if (el) el.innerHTML = fn(); }
  function keepFocus(id) {
    var el = document.getElementById(id), pos = el && el.selectionStart;
    render(); var n = document.getElementById(id);
    if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) {} }
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && S.detail) { S.detail = null; renderSheet(); }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('.card[data-open]')) { S.detail = e.target.dataset.open; renderSheet(); }
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('a')) return;
    var t = e.target.closest('[data-applygoals],[data-add],[data-open],[data-close],[data-quick],[data-tab],[data-g],[data-more]'); if (!t) return;
    if (t.hasAttribute('data-applygoals')) { S.fit.goals = t.dataset.applygoals.split(','); render(); return; }
    if (t.hasAttribute('data-add')) { e.stopPropagation(); var id = t.dataset.add; toggle(S.my, id); saveMy();
      var y = window.scrollY; render(); window.scrollTo(0, y); return; }
    if (t.hasAttribute('data-close')) { S.detail = null; renderSheet(); return; }
    if (t.hasAttribute('data-open')) { S.detail = t.dataset.open; renderSheet(); return; }
    if (t.hasAttribute('data-quick')) { quick(t.dataset.quick); S.detail = null; S.page = 1; render(); window.scrollTo(0, 0); return; }
    if (t.dataset.tab) { S.detail = null; S.tab = t.dataset.tab; try { localStorage.setItem('fm-tab', S.tab); } catch (x) {} render(); window.scrollTo(0, 0); return; }
    if (t.hasAttribute('data-more')) { S.page++; part('fres', findResults); return; }
    var g = t.dataset.g, v = t.dataset.v;
    ({ fc: function () { toggle(S.f.centers, v); }, fd: function () { toggle(S.f.days, v); }, fs: function () { toggle(S.f.slots, v); },
      md: function () { toggle(S.m.days, v); }, ms: function () { toggle(S.m.sports, v); },
      fgoal: function () { toggle(S.fit.goals, v); }, ic: function () { S.ic = v; }, cmp: function () { S.cmp = v; } })[g]();
    S.page = 1; render();
  });
})();
