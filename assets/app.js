/* ============================================================================
   요양원 비용 계산기 2026 — app.js
   외부 라이브러리 없음. 파일 하나로 계산·지역찾기·상담폼이 모두 동작합니다.

   ┌──────────────────────────────────────────────────────────────────────┐
   │  배포 전에 아래 CONFIG 값 3개만 채우면 됩니다.                        │
   │   1) SUBMIT_ENDPOINT  : 상담 신청을 받을 주소 (Formspree/Apps Script 등)│
   │   2) ADSENSE_CLIENT   : 애드센스 승인 후 ca-pub-... (없으면 광고 자리만)│
   │   3) CONSULT_PHONE    : 전화 상담 번호 (없으면 전화 버튼 숨김)          │
   └──────────────────────────────────────────────────────────────────────┘
   ========================================================================= */
(function () {
  'use strict';

  /* ======================= 1. 설정 (CONFIG) ======================= */
  var CONFIG = {
    /* ------------------------------------------------------------------
       [1] 상담 신청 수신 주소
       ------------------------------------------------------------------
       · Formspree(가장 쉬움, 무료 50건/월)
           https://formspree.io/f/xxxxxxxx   → SUBMIT_FORMAT: 'json'
       · Google Apps Script 웹앱 (스프레드시트에 쌓기)
           배포 → 웹앱 → 액세스: 모든 사용자
           https://script.google.com/macros/s/AKfycb.../exec
           → SUBMIT_FORMAT: 'no-cors'  (Apps Script는 CORS 응답을 주지 않음)
       · 자체 백엔드 / Netlify Function / Cloudflare Worker
           https://api.mysite.kr/consult   → SUBMIT_FORMAT: 'json'
       · 비워 두면 전송하지 않고 "수신 주소 미설정" 안내를 표시합니다.
       ------------------------------------------------------------------ */
    SUBMIT_ENDPOINT: '',
    SUBMIT_FORMAT: 'json',          // 'json' | 'form' | 'no-cors'

    /* [2] 구글 애드센스 — 승인 후 값 입력 */
    ADSENSE_CLIENT: '',             // 예: 'ca-pub-1234567890123456'
    ADSENSE_SLOTS: {                // 광고 단위 ID (숫자 10자리)
      top: '',
      mid: '',
      find: '',
      bottom: ''
    },
    SHOW_AD_PLACEHOLDER: true,      // 광고 미설정 시 점선 자리 표시

    /* [3] 전화 상담 번호 — 없으면 '' (숫자만, 예: '16000000') */
    CONSULT_PHONE: '',

    /* [4] 현재 위치 → 지역명 변환(역지오코딩) 서비스.
           좌표를 외부로 보내지 않으려면 '' 로 두세요. (그때는 지도 링크만 제공) */
    REVERSE_GEOCODE_URL: 'https://api.bigdatacloud.net/data/reverse-geocode-client',

    /* [5] 표기용 */
    SITE_NAME: '요양원 비용 계산기 2026',
    PRIVACY_VERSION: '2026-12-08'
  };

  /* ======================= 2. 전국 시·도 / 시·군·구 =======================
     2026년 12월 국민건강보험공단 "장기요양기관 찾기"의 지역 구분을 그대로
     옮겼습니다. (전남·광주 통합, 인천 검단구·서해구·영종구·제물포구,
      화성시 4개 구 등 2026년 기준 반영) */
  var REGIONS = [
    { name: '서울특별시', short: '서울', districts: ['강남구','강동구','강북구','강서구','관악구','광진구','구로구','금천구','노원구','도봉구','동대문구','동작구','마포구','서대문구','서초구','성동구','성북구','송파구','양천구','영등포구','용산구','은평구','종로구','중구','중랑구'] },
    { name: '전남광주통합특별시', short: '전남', gwangju: ['광산구','남구','동구','서구','북구'], districts: ['강진군','고흥군','곡성군','광산구','광양시','구례군','나주시','남구','담양군','동구','목포시','무안군','보성군','북구','서구','순천시','신안군','여수시','영광군','영암군','완도군','장성군','장흥군','진도군','함평군','해남군','화순군'] },
    { name: '부산광역시', short: '부산', districts: ['강서구','금정구','기장군','남구','동구','동래구','부산진구','북구','사상구','사하구','서구','수영구','연제구','영도구','중구','해운대구'] },
    { name: '대구광역시', short: '대구', districts: ['군위군','남구','달서구','달성군','동구','북구','서구','수성구','중구'] },
    { name: '인천광역시', short: '인천', districts: ['강화군','검단구','계양구','남동구','미추홀구','부평구','서해구','연수구','영종구','옹진군','제물포구'] },
    { name: '대전광역시', short: '대전', districts: ['대덕구','동구','서구','유성구','중구'] },
    { name: '울산광역시', short: '울산', districts: ['남구','동구','북구','울주군','중구'] },
    { name: '세종특별자치시', short: '세종', districts: [] },
    { name: '경기도', short: '경기', districts: ['가평군','고양시 덕양구','고양시 일산동구','고양시 일산서구','과천시','광명시','광주시','구리시','군포시','김포시','남양주시','동두천시','부천시 소사구','부천시 오정구','부천시 원미구','성남시 분당구','성남시 수정구','성남시 중원구','수원시 권선구','수원시 영통구','수원시 장안구','수원시 팔달구','시흥시','안산시 단원구','안산시 상록구','안성시','안양시 동안구','안양시 만안구','양주시','양평군','여주시','연천군','오산시','용인시 기흥구','용인시 수지구','용인시 처인구','의왕시','의정부시','이천시','파주시','평택시','포천시','하남시','화성시 동탄구','화성시 만세구','화성시 병점구','화성시 화성구'] },
    { name: '충청북도', short: '충북', districts: ['괴산군','단양군','보은군','영동군','옥천군','음성군','제천시','증평군','진천군','청주시 상당구','청주시 서원구','청주시 청원구','청주시 흥덕구','충주시'] },
    { name: '충청남도', short: '충남', districts: ['계룡시','공주시','금산군','논산시','당진시','보령시','부여군','서산시','서천군','아산시','예산군','천안시 동남구','천안시 서북구','청양군','태안군','홍성군'] },
    { name: '경상북도', short: '경북', districts: ['경산시','경주시','고령군','구미시','김천시','문경시','봉화군','상주시','성주군','안동시','영덕군','영양군','영주시','영천시','예천군','울릉군','울진군','의성군','청도군','청송군','칠곡군','포항시 남구','포항시 북구'] },
    { name: '경상남도', short: '경남', districts: ['거제시','거창군','고성군','김해시','남해군','밀양시','사천시','산청군','양산시','의령군','진주시','창녕군','창원시 마산합포구','창원시 마산회원구','창원시 성산구','창원시 의창구','창원시 진해구','통영시','하동군','함안군','함양군','합천군'] },
    { name: '제주특별자치도', short: '제주', districts: ['제주시','서귀포시'] },
    { name: '강원특별자치도', short: '강원', districts: ['강릉시','고성군','동해시','삼척시','속초시','양구군','양양군','영월군','원주시','인제군','정선군','철원군','춘천시','태백시','평창군','홍천군','화천군','횡성군'] },
    { name: '전북특별자치도', short: '전북', districts: ['고창군','군산시','김제시','남원시','무주군','부안군','순창군','완주군','익산시','임실군','장수군','전주시 덕진구','전주시 완산구','정읍시','진안군'] }
  ];

  /* ======================= 3. 계산 로직 =======================
     2026.1.1. 시행 고시 제44조 (현행 제2026-189호도 동일 금액) */
  var RATE = {
    nursing: {
      hi: { '1': 93070, '2': 86340, '3': 81540, '4': 81540, '5': 81540 },
      lo: { '1': 88520, '2': 82120, '3': 77540, '4': 77540, '5': 77540 }
    },
    group: { '1': 74590, '2': 69210, '3': 63800, '4': 63800, '5': 63800 },
    demNursing: {
      ga: { '2': 96950, '3': 89400, '4': 89400, '5': 89400 },
      na: { '2': 90160, '3': 83140, '4': 83140, '5': 83140 }
    },
    demGroup: { '2': 85790, '3': 79100, '4': 79100, '5': 79100 },
    daycare: {
      '3-6':   { '1': 41820, '2': 38720, '3': 35740, '4': 34120, '5': 32490, cog: 32490 },
      '6-8':   { '1': 56060, '2': 51930, '3': 47940, '4': 46300, '5': 44650, cog: 44650 },
      '8-10':  { '1': 69730, '2': 64590, '3': 59640, '4': 58010, '5': 56360, cog: 56360 },
      '10-13': { '1': 76820, '2': 71160, '3': 65750, '4': 64090, '5': 62460, cog: 56360 },
      '13+':   { '1': 82370, '2': 76310, '3': 70500, '4': 68860, '5': 67240, cog: 56360 }
    }
  };
  var LIMIT = { '1': 2512900, '2': 2331200, '3': 1528200, '4': 1409700, '5': 1208900, cog: 676320 };
  var COPAY = {
    facility: { normal: 0.20, r40: 0.12, r60: 0.08, free: 0 },
    home: { normal: 0.15, r40: 0.09, r60: 0.06, free: 0 }
  };
  var ROOM = { none: 0, twin: 180000, single: 300000 };
  var TYPE_NAME = { nursing: '노인요양시설', group: '노인요양공동생활가정', daycare: '주·야간보호' };
  var GRADE_NAME = { '1': '1등급', '2': '2등급', '3': '3등급', '4': '4등급', '5': '5등급', cog: '인지지원등급' };
  var DAY_BANDS = ['8-10', '10-13', '13+'];

  function dailyRate(s) {
    if (s.type === 'daycare') return RATE.daycare[s.band][s.grade] || 0;
    if (s.type === 'group') {
      if (s.dementia === 'on' && RATE.demGroup[s.grade]) return RATE.demGroup[s.grade];
      return RATE.group[s.grade] || 0;
    }
    if ((s.dementia === 'ga' || s.dementia === 'na') && s.grade !== '1') {
      var r = RATE.demNursing[s.dementia][s.grade];
      if (r) return r;
    }
    return RATE.nursing[s.staff][s.grade] || 0;
  }

  function compute(s) {
    var isDay = s.type === 'daycare';
    var pct = (isDay ? COPAY.home : COPAY.facility)[s.copay];
    var daily = dailyRate(s);
    var gross = daily * s.days;
    var covered = gross, excess = 0, limit = null, limitBoost = 0;

    if (isDay) {
      limit = LIMIT[s.grade];
      /* 고시 제13조⑦2호: 하루 8시간 이상 월 15일 이상 → 1·2등급 10%, 3~5등급 20% 증액 */
      if (s.days >= 15 && DAY_BANDS.indexOf(s.band) >= 0 && s.grade !== 'cog') {
        limitBoost = (s.grade === '1' || s.grade === '2') ? 0.10 : 0.20;
        limit = Math.round(limit * (1 + limitBoost));
      }
      covered = Math.min(gross, limit);
      excess = gross - covered;
    }

    var base = Math.round(covered * pct);
    var copay = base + excess;
    var support = covered - base;

    var food = s.foodDay * s.days;
    var snack = s.snackOn ? s.snackDay * s.days : 0;
    var room = isDay ? 0 : (s.room === 'custom' ? (s.roomCustom || 0) : ROOM[s.room]);
    var nonCovered = food + snack + room;
    var total = copay + nonCovered;

    return {
      isDay: isDay, daily: daily, gross: gross, covered: covered, excess: excess,
      base: base, copay: copay, support: support, pct: pct,
      food: food, snack: snack, room: room, nonCovered: nonCovered, total: total,
      limit: limit, limitBoost: limitBoost
    };
  }

  /* ======================= 4. 상태 ======================= */
  var state = {
    type: 'nursing', grade: '2', band: '8-10', copay: 'normal',
    days: 30, foodDay: 10500, snackOn: false, snackDay: 2000,
    room: 'none', roomCustom: 0, staff: 'hi', dementia: 'off', missingGrade: false
  };
  var DEFAULTS = { nursing: 10500, group: 10500, daycare: 5000 };

  /* ======================= 5. 유틸 ======================= */
  function $(id) { return document.getElementById(id); }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function wonShort(n) {
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '억 원';
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만 원';
    return won(n);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------------------------------------------------------------
     클립보드 API(navigator.clipboard)를 쓰지 않습니다.
     권한·보안 컨텍스트 문제로 실패하는 경우가 많아,
     execCommand 복사 → 실패하면 사용자가 길게 눌러 선택하도록 안내합니다.
     --------------------------------------------------------------- */
  function copyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function selectNode(el) {
    try {
      var range = document.createRange();
      range.selectNodeContents(el);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      return true;
    } catch (e) { return false; }
  }

  function onlyDigits(s) { return String(s).replace(/\D/g, ''); }

  /* ======================= 6. 계산기 렌더 ======================= */
  var lastTotal = -1;
  var lastRendered = null;
  var summaryOpen = false;
  var animToken = 0;

  function paint() {
    var s = state;
    var isDay = s.type === 'daycare';

    document.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      var cur = (k === 'days') ? String(s.days) : String(s[k]);
      el.setAttribute('aria-pressed', cur === v ? 'true' : 'false');
    });

    $('bandField').hidden = !isDay;
    $('roomBlock').hidden = isDay;
    $('dementiaNursing').hidden = s.type !== 'nursing';
    $('dementiaGroup').hidden = s.type !== 'group';
    $('snackBlock').hidden = !s.snackOn;
    $('roomCustomBlock').hidden = s.room !== 'custom';

    $('gradeNum').textContent = isDay ? '03' : '02';
    $('copayNum').textContent = isDay ? '04' : '03';
    $('daysNum').textContent = isDay ? '05' : '04';
    $('nonNum').textContent = isDay ? '06' : '05';

    document.querySelectorAll('[data-k="grade"]').forEach(function (el) {
      el.disabled = (!isDay && el.getAttribute('data-v') === 'cog');
    });

    $('typeNote').textContent = {
      nursing: '노인요양시설(요양원) · 요양보호사 2.1명당 1명 이상 배치 기준',
      group: '노인요양공동생활가정(10인 미만 소규모) · 요양보호사 배치와 무관하게 한 가지 수가',
      daycare: '주·야간보호(데이케어) · 재가급여라 본인부담률이 15%입니다'
    }[s.type];

    $('gradeNote').innerHTML = isDay
      ? '재가급여는 등급별 <b>월 한도액</b>이 있습니다. 인지지원등급은 주야간보호만 이용할 수 있습니다.'
      : (s.grade === 'cog'
        ? '<b>인지지원등급은 요양원·공동생활가정에 입소할 수 없습니다.</b> 주야간보호로 계산해 보세요.'
        : '3·4·5등급은 시설 수가가 같습니다.');

    $('daysLabel').textContent = isDay ? '한 달 이용 일수' : '한 달 입소 일수';
    $('daysHint').textContent = isDay ? '보통 주 5일이면 21~22일' : '월 중 입·퇴소는 실제 일수로';
    $('foodLabel').textContent = isDay ? '하루 식사·간식비' : '하루 식재료비';

    var table = isDay ? COPAY.home : COPAY.facility;
    document.querySelectorAll('[data-pct]').forEach(function (el) {
      var k = el.getAttribute('data-pct');
      el.textContent = Math.round(table[k] * 100) + '%';
    });

    $('days').value = s.days;
    $('food').value = s.foodDay;
    $('foodRange').value = Math.min(25000, s.foodDay);
    $('foodEcho').textContent = won(s.foodDay) + ' / 1일';
    $('snack').value = s.snackDay;
    $('snackOn').checked = s.snackOn;
    $('roomCustom').value = s.roomCustom;

    render(s);
  }

  function row(lead, amt, cls) {
    return '<div class="row ' + (cls || '') + '">' +
      '<span class="lead">' + lead + '</span>' +
      '<span class="dots"></span>' +
      '<span class="amt">' + amt + '</span></div>';
  }

  function render(s) {
    var r = compute(s);
    var pctLabel = Math.round(r.pct * 100) + '%';
    var sub = TYPE_NAME[s.type] + ' · ' + GRADE_NAME[s.grade] + ' · ' +
      (s.copay === 'free' ? '기초수급 0%' : s.copay === 'normal' ? '일반 ' + pctLabel
        : (s.copay === 'r40' ? '40% 감경 ' : '60% 감경 ') + pctLabel);
    $('billSub').textContent = sub;

    var h = '';
    h += '<div class="sect">급여 (공단이 정한 수가)</div>';
    h += row('1일 ' + won(r.daily) + ' × ' + s.days + '일', won(r.gross), 'big');
    h += row('공단 부담', '−' + won(r.support), 'minus');
    h += row('본인부담 ' + pctLabel + (r.limit ? ' (한도 내)' : ''), won(r.base), '');
    if (r.excess > 0) h += row('월 한도액 초과분 (전액 본인)', won(r.excess), 'mute');

    h += '<div class="sect">비급여 (전액 본인 · 시설마다 다름)</div>';
    if (r.food > 0) h += row('식대 ' + won(s.foodDay) + ' × ' + s.days + '일', won(r.food), '');
    if (r.snack > 0) h += row('간식 ' + won(s.snackDay) + ' × ' + s.days + '일', won(r.snack), '');
    if (r.room > 0) h += row(s.room === 'custom' ? '상급침실료(직접입력)' : (s.room === 'single' ? '1인실 상급침실료' : '2인실 상급침실료'), won(r.room), '');
    if (r.nonCovered === 0) h += row('비급여 없음', won(0), 'mute');
    h += '<p class="billnotice">식대·간식비·상급침실료는 요양원마다 금액이 모두 다릅니다. 위 금액은 참고용 평균치이며, <b>실제 비용은 입소 예정 시설의 비급여 안내표를 확인해 주세요.</b></p>';

    var totalCost = r.gross + r.nonCovered;
    var pubPct = totalCost > 0 ? Math.round(r.support / totalCost * 100) : 0;
    var mePct = totalCost > 0 ? 100 - pubPct : 0;
    h += '<div class="bar"><i class="pub" style="width:' + pubPct + '%"></i><i class="me" style="width:' + mePct + '%"></i></div>';
    h += '<div class="barlegend">' +
      '<span><i style="background:var(--green)"></i>공단 ' + pubPct + '%</span>' +
      '<span><i style="background:var(--amber)"></i>보호자 ' + mePct + '%</span>' +
      '</div>';

    if (r.limit) {
      h += '<div class="sect">월 한도액</div>';
      h += row('한도' + (r.limitBoost ? ' (' + Math.round(r.limitBoost * 100) + '% 증액)' : ''), won(r.limit), 'mute');
    }
    $('billBody').innerHTML = h;

    animateTotal($('total'), r.total);
    $('totalSub').textContent = s.days + '일 기준 · 1년이면 약 ' + wonShort(r.total * 12);
    $('peekNum').textContent = won(r.total);

    var notes = [];
    if (s.missingGrade) notes.push('등급이 아직 없다면 3~5등급 기준으로 계산했습니다.');
    if (s.grade === 'cog' && s.type !== 'daycare') notes.push('인지지원등급은 시설급여 대상이 아닙니다. 주야간보호로 다시 계산해 주세요.');
    if (r.excess > 0) notes.push('한도 초과 ' + won(r.excess) + '은 감경 없이 전액 본인부담입니다.');
    if (s.type === 'daycare' && r.limitBoost === 0 && s.days >= 15 && DAY_BANDS.indexOf(s.band) < 0)
      notes.push('하루 8시간 이상이면 한도가 10~20% 늘어납니다.');
    notes.push('2명이 나누면 1인당 월 ' + won(r.total / 2) + '입니다.');
    $('after').innerHTML = notes.map(function (n) { return '<p>· ' + n + '</p>'; }).join('');

    lastRendered = r;
    if (summaryOpen) $('summaryText').textContent = summaryText();
    updateConsultEstimate(r);
    save();
  }

  function animateTotal(el, to) {
    var from = lastTotal < 0 ? 0 : lastTotal;
    lastTotal = to;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || from === to) { el.textContent = won(to); return; }
    var my = ++animToken;
    var t0 = null, dur = 420;
    function step(t) {
      if (my !== animToken) return;
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = won(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = won(to);
    }
    requestAnimationFrame(step);
  }

  function stamp() {
    var el = $('seal');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  /* ---------- 요약 텍스트 (길게 눌러 복사) ---------- */
  function summaryText() {
    var s = state, r = lastRendered || compute(s);
    var pct = Math.round(r.pct * 100);
    var lines = [];
    lines.push('[2026 장기요양 비용 · 예상]');
    lines.push('이용: ' + TYPE_NAME[s.type] + ' · ' + GRADE_NAME[s.grade] +
      ' · ' + (s.copay === 'normal' ? '일반' : s.copay === 'free' ? '기초수급'
        : s.copay === 'r40' ? '40% 감경' : '60% 감경') + ' ' + pct + '% · ' + s.days + '일');
    lines.push('급여비용 ' + won(r.gross) + ' (공단 ' + won(r.support) + ' / 본인 ' + won(r.base) + ')');
    if (r.excess > 0) lines.push('한도 초과분 ' + won(r.excess));
    if (r.nonCovered > 0) {
      lines.push('비급여 ' + won(r.nonCovered) + ' (식대 ' + won(r.food) +
        (r.snack ? ' + 간식 ' + won(r.snack) : '') + (r.room ? ' + 침실 ' + won(r.room) : '') + ')');
    }
    lines.push('▶ 보호자 월 부담 ' + won(r.total));
    lines.push('※ 2026년 고시 수가 기준 예상치입니다. 식대·간식비·상급침실료는 시설마다 다르므로');
    lines.push('  입소 예정 시설의 비급여 안내표를 확인하세요. 실제 청구와 차이가 있을 수 있습니다.');
    return lines.join('\n');
  }

  function paintSummary() {
    var btn = $('summaryBtn');
    $('summaryBox').hidden = !summaryOpen;
    btn.textContent = summaryOpen ? '요약 텍스트 접기' : '요약 텍스트 보기';
    btn.setAttribute('aria-expanded', summaryOpen ? 'true' : 'false');
    if (summaryOpen) $('summaryText').textContent = summaryText();
  }

  /* ---------- 저장 ---------- */
  function save() {
    try { localStorage.setItem('ltc:v1', JSON.stringify(state)); } catch (e) { }
  }
  function load() {
    try {
      var raw = localStorage.getItem('ltc:v1');
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      Object.keys(state).forEach(function (k) { if (k in o) state[k] = o[k]; });
      if (state.type !== 'daycare' && state.grade === 'cog') state.grade = '5';
      if (state.dementia === 'on' && state.type !== 'group') state.dementia = 'off';
      if ((state.dementia === 'ga' || state.dementia === 'na') && state.type !== 'nursing') state.dementia = 'off';
    } catch (e) { }
  }

  /* ======================= 7. 계산기 이벤트 ======================= */
  function setDays(n) {
    if (isNaN(n)) n = 30;
    state.days = Math.max(1, Math.min(31, Math.round(n)));
  }

  var form = $('form');
  form.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-k]');
    if (btn) {
      var k = btn.getAttribute('data-k'), v = btn.getAttribute('data-v');
      if (k === 'days') { setDays(parseInt(v, 10)); }
      else if (k === 'type') {
        if (state.type === v) return;
        var prevDefault = DEFAULTS[state.type];
        state.type = v;
        if (state.foodDay === prevDefault) state.foodDay = DEFAULTS[v];
        if (v !== 'daycare' && state.grade === 'cog') state.grade = '5';
        if (v === 'daycare' && state.days === 30) state.days = 22;
        if (v !== 'daycare' && state.days === 22) state.days = 30;
        if (v === 'group') state.dementia = (state.dementia === 'on' ? 'on' : 'off');
        if (v !== 'nursing' && state.dementia !== 'on') state.dementia = 'off';
        if (v === 'nursing' && state.dementia === 'on') state.dementia = 'off';
        state.missingGrade = false;
      }
      else if (k === 'grade') { state.grade = v; state.missingGrade = false; }
      else if (k === 'copay') { state.copay = v; }
      else if (k === 'band') { state.band = v; }
      else if (k === 'room') { state.room = v; }
      else if (k === 'staff') { state.staff = v; }
      else if (k === 'dementia') { state.dementia = v; }
      paint(); stamp();
      return;
    }
    var act = e.target.closest('[data-act]');
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'daysDown') setDays(state.days - 1);
      else if (a === 'daysUp') setDays(state.days + 1);
      paint();
    }
  });

  $('days').addEventListener('input', function () {
    if (this.value === '') return;
    var n = parseInt(this.value, 10);
    if (isNaN(n)) return;
    state.days = Math.max(1, Math.min(31, n));
    paint();
  });

  $('food').addEventListener('input', function () {
    var n = parseInt(this.value, 10);
    state.foodDay = isNaN(n) ? 0 : Math.max(0, Math.min(100000, n));
    $('foodRange').value = Math.min(25000, state.foodDay);
    $('foodEcho').textContent = won(state.foodDay) + ' / 1일';
    render(state);
  });
  $('foodRange').addEventListener('input', function () {
    state.foodDay = parseInt(this.value, 10) || 0;
    $('food').value = state.foodDay;
    $('foodEcho').textContent = won(state.foodDay) + ' / 1일';
    render(state);
  });
  $('snackOn').addEventListener('change', function () {
    state.snackOn = this.checked; paint();
  });
  $('snack').addEventListener('input', function () {
    var n = parseInt(this.value, 10);
    state.snackDay = isNaN(n) ? 0 : Math.max(0, Math.min(50000, n));
    render(state);
  });
  $('roomCustom').addEventListener('input', function () {
    var n = parseInt(this.value, 10);
    state.roomCustom = isNaN(n) ? 0 : Math.max(0, Math.min(5000000, n));
    render(state);
  });

  $('summaryBtn').addEventListener('click', function () {
    summaryOpen = !summaryOpen;
    paintSummary();
    if (summaryOpen) {
      try { $('summaryBox').scrollIntoView({ block: 'nearest' }); } catch (e) { }
    }
  });

  $('selectAllBtn').addEventListener('click', function () {
    if (selectNode($('summaryText'))) toast('전체 선택했어요. 길게 눌러 복사하세요');
    else toast('텍스트를 길게 눌러 선택해 주세요');
  });

  /* ---------- 등급 체크 모달 ---------- */
  var gradeChecks = Array.prototype.slice.call(document.querySelectorAll('[data-chk]'));
  function updateChk() {
    var n = gradeChecks.filter(function (c) { return c.checked; }).length;
    var el = $('chkResult');
    if (n === 0) {
      el.innerHTML = '항목을 고르면 안내가 나옵니다.';
    } else if (n <= 2) {
      el.innerHTML = '<b>' + n + '개</b>를 골랐습니다.<br>지금은 집에서 가족이 돌보는 쪽을 먼저 알아보셔도 됩니다. 6개월 이상 이어지고 늘고 있다면 등급 신청을 검토해 보세요.';
    } else if (n <= 4) {
      el.innerHTML = '<b>' + n + '개</b>를 골랐습니다.<br>6개월 이상 이어졌다면 <b>등급 신청을 검토할 시점</b>입니다. 신청은 공단(1577-1000)이나 주민센터에서 할 수 있고, 판정까지 약 30일 걸립니다.';
    } else {
      el.innerHTML = '<b>' + n + '개</b>를 골랐습니다.<br>도움의 범위가 넓습니다. <b>등급 신청</b>과 함께 재가급여·시설급여 중 어느 쪽이 맞을지 상담을 받아 보시길 권합니다.';
    }
  }
  gradeChecks.forEach(function (c) { c.addEventListener('change', updateChk); });

  $('useEstimate').addEventListener('click', function () {
    state.grade = '3';
    state.missingGrade = true;
    closeModal($('sheet'));
    paint(); stamp();
    toast('등급 없이 계산했어요');
  });

  /* ---------- 하단 바 ---------- */
  var peek = $('peek');
  $('peekBtn').addEventListener('click', function () {
    $('bill').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var onCalc = document.querySelector('#panel-calc').hidden === false;
        peek.classList.toggle('show', onCalc && !en.isIntersecting);
      });
    }, { rootMargin: '0px 0px -40% 0px', threshold: 0 }).observe($('bill'));
  }

  /* ======================= 8. 탭 ======================= */
  var TABS = ['calc', 'find', 'info'];
  function showTab(name, updateHash) {
    if (TABS.indexOf(name) < 0) name = 'calc';
    TABS.forEach(function (t) {
      var btn = $('tab-' + t);
      var panel = $('panel-' + t);
      var on = (t === name);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      panel.hidden = !on;
    });
    if (updateHash) {
      try { history.replaceState(null, '', name === 'calc' ? location.pathname + location.search : '#' + name); } catch (e) { }
    }
    if (name === 'find') refreshFinderLinks();
    if (name !== 'calc') peek.classList.remove('show');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  document.querySelectorAll('[data-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () { showTab(btn.getAttribute('data-tab'), true); });
  });
  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-goto-find]');
    if (f) { showTab('find', true); }
  });

  /* =======================
     9. 가까운 요양원 찾기
     ======================= */
  var sidoSel = $('sido'), sigunguSel = $('sigungu');
  var picked = $('picked');
  var locBox = $('locBox');

  function fillSido(sel, placeholder) {
    sel.innerHTML = '<option value="">' + placeholder + '</option>' +
      REGIONS.map(function (r, i) { return '<option value="' + i + '">' + esc(r.name) + '</option>'; }).join('');
  }

  function fillSigungu(sel, regionIdx) {
    sel.innerHTML = '';
    if (regionIdx === '' || regionIdx === null) {
      sel.innerHTML = '<option value="">시·군·구 선택</option>';
      sel.disabled = true;
      return;
    }
    var r = REGIONS[Number(regionIdx)];
    if (!r || !r.districts.length) {
      sel.innerHTML = '<option value="">' + esc(r.name) + ' 전체</option>';
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    sel.innerHTML = '<option value="">전체</option>' +
      r.districts.map(function (d) { return '<option value="' + esc(d) + '">' + esc(d) + '</option>'; }).join('');
  }

  function regionQuery(sidoIdx, sigungu) {
    var r = REGIONS[Number(sidoIdx)];
    if (!r) return '요양원';
    var short = r.short;
    if (r.gwangju && sigungu && r.gwangju.indexOf(sigungu) >= 0) short = '광주';
    return '요양원 ' + short + (sigungu ? ' ' + sigungu : '');
  }

  function refreshFinderLinks() {
    var sidoIdx = sidoSel.value;
    var sigungu = sigunguSel.value;
    if (sidoIdx === '') {
      picked.hidden = true;
      $('nhisDesc').textContent = '전국 요양원의 평가등급·정원·급여종류·지정현황을 공단 공식 자료로 확인합니다.';
      $('naverDesc').textContent = '내 위치에서 가까운 순서로, 거리·운영시간·리뷰를 함께 봅니다.';
      $('kakaoDesc').textContent = '주변 요양원 목록과 전화번호, 길찾기를 한 번에 확인합니다.';
      $('linkNaver').href = 'https://map.naver.com/p/search/' + encodeURIComponent('요양원');
      $('linkKakao').href = 'https://map.kakao.com/?q=' + encodeURIComponent('요양원');
      return;
    }
    var r = REGIONS[Number(sidoIdx)];
    var place = r.name + (sigungu ? ' ' + sigungu : '');
    var q = regionQuery(sidoIdx, sigungu);

    picked.hidden = false;
    $('pickedName').textContent = place;
    $('regionName').textContent = place;
    $('pickedMeta').textContent = sigungu
      ? '지도에서 ' + q + ' 로 검색합니다. 공단 사이트에서는 시·도와 시·군·구를 직접 고르세요.'
      : r.name + ' 전체로 검색합니다. 시·군·구까지 고르면 더 정확합니다.';

    $('nhisDesc').textContent = '공단 사이트에서 시·도 「' + r.name + '」' +
      (sigungu ? ' → 시·군·구 「' + sigungu + '」' : '') +
      ' → 급여종류 「노인요양시설」을 고르고 검색하세요.';
    $('naverDesc').textContent = '「' + q + '」로 검색합니다. 거리·운영시간·리뷰를 함께 봅니다.';
    $('kakaoDesc').textContent = '「' + q + '」로 검색합니다. 전화번호·길찾기를 바로 확인합니다.';
    $('linkNaver').href = 'https://map.naver.com/p/search/' + encodeURIComponent(q);
    $('linkKakao').href = 'https://map.kakao.com/?q=' + encodeURIComponent(q);
    $('linkNhis').href = 'https://www.longtermcare.or.kr/npbs/r/a/201/selectLtcoSrch.web?menuId=npe0000002783&zoomSize=';
  }

  sidoSel.addEventListener('change', function () {
    fillSigungu(sigunguSel, sidoSel.value);
    refreshFinderLinks();
  });
  sigunguSel.addEventListener('change', refreshFinderLinks);

  $('clearRegion').addEventListener('click', function () {
    sidoSel.value = '';
    sigunguSel.innerHTML = '<option value="">시·군·구 선택</option>';
    sigunguSel.disabled = true;
    locBox.hidden = true;
    refreshFinderLinks();
    toast('지역을 초기화했어요');
  });

  $('copyRegion').addEventListener('click', function () {
    var text = $('regionName').textContent;
    if (copyText(text)) toast('지역명을 복사했어요: ' + text);
    else {
      if (selectNode($('regionName'))) toast('선택했어요. 길게 눌러 복사하세요');
      else toast('지역명을 길게 눌러 복사하세요');
    }
  });

  /* ---------- 현재 위치 ---------- */
  function setLocBox(html, isError) {
    locBox.hidden = false;
    locBox.innerHTML = html;
    if (isError) locBox.style.borderStyle = 'solid';
  }

  function matchRegion(principal, district) {
    if (!principal) return null;
    var p = String(principal).replace(/\s/g, '');
    var idx = -1;
    for (var i = 0; i < REGIONS.length; i++) {
      if (p === REGIONS[i].name || p === REGIONS[i].short) { idx = i; break; }
    }
    if (idx < 0) {
      /* 통합 전 이름(광주광역시·전라남도)도 통합 지역으로 연결 */
      if (p.indexOf('광주') >= 0 || p.indexOf('전남') >= 0 || p.indexOf('전라남도') >= 0) {
        idx = REGIONS.findIndex(function (r) { return r.name.indexOf('전남광주') === 0; });
      } else {
        idx = REGIONS.findIndex(function (r) { return p.indexOf(r.short) === 0 || p.indexOf(r.name) >= 0; });
      }
    }
    if (idx < 0) return null;

    var r = REGIONS[idx];
    var hit = '';
    if (district) {
      var d = String(district).replace(/\s/g, '');
      hit = r.districts.find(function (x) { return x.replace(/\s/g, '') === d; }) || '';
      if (!hit) {
        hit = r.districts.find(function (x) {
          var xs = x.split(' ');
          return xs[xs.length - 1] === d;
        }) || '';
      }
    }
    return { index: idx, district: hit };
  }

  $('useLocation').addEventListener('click', function () {
    if (!navigator.geolocation) {
      setLocBox('이 브라우저에서는 위치 기능을 쓸 수 없습니다. 지역을 직접 골라 주세요.', true);
      return;
    }
    setLocBox('<span class="spinner" aria-hidden="true"></span>현재 위치를 확인하고 있어요…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude;
      var coordTxt = lat.toFixed(4) + ', ' + lng.toFixed(4);
      var mapsUrl = 'https://www.google.com/maps/search/' + encodeURIComponent('요양원') + '/@' + lat + ',' + lng + ',14z';

      if (!CONFIG.REVERSE_GEOCODE_URL) {
        setLocBox('<b>현재 위치</b> ' + coordTxt + '<br>지역명 변환이 꺼져 있어 지도에서만 확인할 수 있습니다.<br><a href="' + mapsUrl + '" target="_blank" rel="noopener noreferrer">지도에서 내 주변 요양원 열기 →</a>');
        return;
      }

      var url = CONFIG.REVERSE_GEOCODE_URL +
        (CONFIG.REVERSE_GEOCODE_URL.indexOf('?') >= 0 ? '&' : '?') +
        'latitude=' + lat + '&longitude=' + lng + '&localityLanguage=ko';

      var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 9000);
      var fetchOpts = { headers: { 'Accept': 'application/json' } };
      if (ctrl) fetchOpts.signal = ctrl.signal;

      fetch(url, fetchOpts)
        .then(function (res) { if (!res.ok) throw new Error('http ' + res.status); return res.json(); })
        .then(function (data) {
          clearTimeout(timer);
          var sub = data.principalSubdivision || (data.city || '');
          var admin = (data.localityInfo && data.localityInfo.administrative) || [];
          var level6 = admin.filter(function (a) { return a.adminLevel === 6; }).map(function (a) { return a.name; })[0] || '';
          var m = matchRegion(sub, level6);
          if (!m) {
            setLocBox('<b>현재 위치</b> ' + coordTxt + '<br>주소는 ' + esc(sub || '확인되지 않음') + ' 근처입니다. 지역을 직접 고르면 더 정확합니다.<br><a href="' + mapsUrl + '" target="_blank" rel="noopener noreferrer">지도에서 내 주변 요양원 열기 →</a>');
            return;
          }
          sidoSel.value = String(m.index);
          fillSigungu(sigunguSel, m.index);
          if (m.district) sigunguSel.value = m.district;
          refreshFinderLinks();
          var label = REGIONS[m.index].name + (m.district ? ' ' + m.district : '');
          setLocBox('<b>현재 위치</b> ' + coordTxt + '<br>' + esc(label) + ' 근처로 확인되었습니다. 아래 링크가 이 지역으로 연결됩니다.<br><span style="font-size:11px;opacity:.85">좌표는 지역명 확인을 위해 외부 지오코딩 서비스로 전송됩니다.</span>');
          toast(label + ' 근처로 설정했어요');
        })
        .catch(function () {
          clearTimeout(timer);
          setLocBox('<b>현재 위치</b> ' + coordTxt + '<br>지역명을 자동으로 확인하지 못했습니다. 아래 지도에서 바로 확인하거나, 시·도를 직접 골라 주세요.<br><a href="' + mapsUrl + '" target="_blank" rel="noopener noreferrer">지도에서 내 주변 요양원 열기 →</a>');
        });
    }, function (err) {
      var msg = '위치를 가져오지 못했습니다.';
      if (err && err.code === 1) msg = '위치 권한이 거부되었습니다. 브라우저 설정에서 위치 접근을 허용하거나, 지역을 직접 골라 주세요.';
      else if (err && err.code === 3) msg = '위치 확인 시간이 초과되었습니다. 다시 시도하거나 지역을 직접 골라 주세요.';
      setLocBox(msg, true);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });

  /* ======================= 10. 상담 신청 ======================= */
  var consultModal = $('consult');
  var consultForm = $('consultForm');
  var consultState = { grade: '', when: 0 };
  var lastFocus = null;

  function openModal(el) {
    lastFocus = document.activeElement;
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
    var closeBtn = el.querySelector('.close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
  function closeModal(el) {
    el.classList.remove('open');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-open-consult]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      resetConsultForm();
      updateConsultEstimate(lastRendered);
      openModal(consultModal);
    });
  });
  $('closeConsult').addEventListener('click', function () { closeModal(consultModal); });
  $('openCheck').addEventListener('click', function () { openModal($('sheet')); });
  $('closeSheet').addEventListener('click', function () { closeModal($('sheet')); });
  $('consultDone').addEventListener('click', function () { closeModal(consultModal); });

  [consultModal, $('sheet')].forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m) closeModal(m); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = document.querySelector('.modal.open');
    if (open) closeModal(open);
  });

  /* 상담 폼 지역 선택 */
  fillSido($('cSido'), '시·도 선택');
  fillSido(sidoSel, '시·도 선택');
  $('cSido').addEventListener('change', function () {
    fillSigungu($('cSigungu'), $('cSido').value);
    if ($('cSido').value !== '') hideErr('errSido');
  });
  $('cSigungu').addEventListener('change', function () {
    /* 상담 폼에서 지역을 고르면 계산기 옆 '찾기' 탭도 같이 맞춰 둡니다 */
    if ($('cSido').value !== '') {
      sidoSel.value = $('cSido').value;
      fillSigungu(sigunguSel, $('cSido').value);
      if ($('cSigungu').value) sigunguSel.value = $('cSigungu').value;
      refreshFinderLinks();
    }
  });

  /* 등급·시기 칩 */
  document.querySelectorAll('[data-ck]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var k = chip.getAttribute('data-ck'), v = chip.getAttribute('data-cv');
      document.querySelectorAll('[data-ck="' + k + '"]').forEach(function (c) {
        c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
      });
      consultState[k] = v;
      hideErr(k === 'grade' ? 'errGrade' : 'errWhen');
    });
  });

  function updateConsultEstimate(r) {
    var box = $('consultEstimate');
    if (!box) return;
    if (!r) {
      box.textContent = '계산 결과가 아직 없습니다. 계산기에서 조건을 고르면 함께 전달됩니다.';
      return;
    }
    var s = state;
    box.innerHTML = '함께 전달될 계산 결과 · <b>' + won(r.total) + '</b> /월 (' +
      esc(TYPE_NAME[s.type]) + ' · ' + esc(GRADE_NAME[s.grade]) + ' · ' +
      (s.copay === 'normal' ? '일반' : s.copay === 'free' ? '기초수급' : s.copay === 'r40' ? '40% 감경' : '60% 감경') +
      ' ' + Math.round(r.pct * 100) + '% · ' + s.days + '일, 비급여 포함)';
  }

  function showErr(id, msg) {
    var el = $(id);
    if (el) { el.textContent = msg; el.style.minHeight = '16px'; }
  }
  function hideErr(id) {
    var el = $(id);
    if (el) { el.textContent = ''; el.style.minHeight = '0'; }
  }
  function markInvalid(el, bad) {
    if (el) el.setAttribute('aria-invalid', bad ? 'true' : 'false');
  }

  function formatPhone(v) {
    var d = onlyDigits(v).slice(0, 11);
    if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
    if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 9) return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
    return d;
  }
  $('cPhone').addEventListener('blur', function () {
    if (onlyDigits(this.value).length >= 9) this.value = formatPhone(this.value);
  });

  function resetConsultForm() {
    consultForm.reset();
    consultState = { grade: '', when: 0 };
    document.querySelectorAll('[data-ck]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
    ['errName', 'errPhone', 'errSido', 'errGrade', 'errWhen', 'errConsent'].forEach(hideErr);
    ['cName', 'cPhone', 'cSido', 'cConsent'].forEach(function (id) { markInvalid($(id), false); });
    consultForm.hidden = false;
    $('consultResult').hidden = true;
    var btn = $('cSubmit');
    btn.disabled = false;
    btn.textContent = '무료 상담 신청하기';
  }

  function validateConsult() {
    var ok = true;
    var name = $('cName').value.trim();
    if (name.length < 2 || name.length > 20 || /\d/.test(name)) {
      showErr('errName', '이름을 2자 이상 입력해 주세요.'); markInvalid($('cName'), true); ok = false;
    } else { hideErr('errName'); markInvalid($('cName'), false); }

    var digits = onlyDigits($('cPhone').value);
    if (digits.length < 9 || digits.length > 11) {
      showErr('errPhone', '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)'); markInvalid($('cPhone'), true); ok = false;
    } else { hideErr('errPhone'); markInvalid($('cPhone'), false); }

    if (!$('cSido').value) {
      showErr('errSido', '희망 지역의 시·도를 골라 주세요.'); markInvalid($('cSido'), true); ok = false;
    } else { hideErr('errSido'); markInvalid($('cSido'), false); }

    if (!consultState.grade) { showErr('errGrade', '어르신 등급을 골라 주세요. 모르시면 「잘 모름」을 선택하세요.'); ok = false; }
    if (!consultState.when) { showErr('errWhen', '희망 입소 시기를 골라 주세요.'); ok = false; }

    if (!$('cConsent').checked) {
      showErr('errConsent', '개인정보 수집·이용 동의가 필요합니다.'); markInvalid($('cConsent'), true); ok = false;
    } else { hideErr('errConsent'); markInvalid($('cConsent'), false); }

    if (!ok) {
      var first = consultForm.querySelector('[aria-invalid="true"]') ||
        consultForm.querySelector('.err:not(:empty)');
      if (first && first.focus) first.focus({ preventScroll: false });
    }
    return ok;
  }

  function consultPayload() {
    var sidoIdx = $('cSido').value;
    var r = REGIONS[Number(sidoIdx)] || { name: '', short: '' };
    var sigungu = $('cSigungu').value;
    var gradeMap = { '1': '1등급', '2': '2등급', '3': '3등급', '4': '4등급', '5': '5등급', cog: '인지지원등급', none: '등급 없음', unknown: '잘 모름' };
    var whenMap = { asap: '가능한 빨리', m1: '1개월 이내', m3: '1~3개월', later: '3개월 이후', undecided: '미정' };
    var est = lastRendered ? {
      monthlyTotal: lastRendered.total,
      facilityType: TYPE_NAME[state.type],
      grade: GRADE_NAME[state.grade],
      copay: state.copay,
      days: state.days,
      nonCovered: lastRendered.nonCovered
    } : null;

    return {
      type: 'yoyang_consult',
      name: $('cName').value.trim(),
      phone: formatPhone($('cPhone').value),
      region: { sido: r.name, sigungu: sigungu || '전체' },
      grade: gradeMap[consultState.grade] || '',
      moveIn: whenMap[consultState.when] || '',
      memo: $('cMemo').value.trim(),
      estimate: est,
      page: location.href,
      submittedAt: new Date().toISOString(),
      consent: {
        agreed: true,
        version: CONFIG.PRIVACY_VERSION,
        scope: '수집·이용 및 제휴 요양기관 제공'
      },
      company: $('cCompany').value  /* 허니팟: 값이 있으면 스팸 */
    };
  }

  function renderConsultResult(payload) {
    $('consultResultMsg').textContent = '담당자가 영업일 기준 1일 이내에 ' + payload.phone + '로 연락드립니다.';
    $('consultRecap').innerHTML =
      '<div><span class="k">보호자</span><b>' + esc(payload.name) + '</b></div>' +
      '<div><span class="k">연락처</span>' + esc(payload.phone) + '</div>' +
      '<div><span class="k">희망 지역</span>' + esc(payload.region.sido + ' ' + payload.region.sigungu) + '</div>' +
      '<div><span class="k">등급</span>' + esc(payload.grade) + '</div>' +
      '<div><span class="k">입소 시기</span>' + esc(payload.moveIn) + '</div>' +
      (payload.estimate ? '<div><span class="k">계산 결과</span>월 ' + won(payload.estimate.monthlyTotal) + ' (비급여 포함)</div>' : '');
    consultForm.hidden = true;
    $('consultResult').hidden = false;
    $('consultResult').scrollIntoView({ block: 'nearest' });
  }

  function consultFail(msg) {
    var btn = $('cSubmit');
    btn.disabled = false;
    btn.textContent = '다시 신청하기';
    $('consultDis').innerHTML = '<b>' + esc(msg) + '</b><br>잠시 후 다시 시도하시거나' +
      (CONFIG.CONSULT_PHONE ? ' <a href="tel:' + CONFIG.CONSULT_PHONE + '">전화(' + CONFIG.CONSULT_PHONE + ')로 문의</a>해 주세요.' : ' 전화로 문의해 주세요.');
  }

  consultForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateConsult()) return;

    var payload = consultPayload();
    if (payload.company) {  /* 허니팟에 값이 차 있으면 조용히 무시 */
      renderConsultResult(payload);
      return;
    }

    var btn = $('cSubmit');

    if (!CONFIG.SUBMIT_ENDPOINT) {
      consultFail('상담 접수 주소가 아직 설정되지 않았습니다. (운영자: assets/app.js 의 CONFIG.SUBMIT_ENDPOINT)');
      return;
    }

    btn.disabled = true;
    btn.textContent = '신청 중…';
    hideErr('errConsent');

    var opts;
    if (CONFIG.SUBMIT_FORMAT === 'form') {
      var fp = new FormData();
      fp.append('name', payload.name);
      fp.append('phone', payload.phone);
      fp.append('sido', payload.region.sido);
      fp.append('sigungu', payload.region.sigungu);
      fp.append('grade', payload.grade);
      fp.append('moveIn', payload.moveIn);
      fp.append('memo', payload.memo);
      fp.append('estimate', payload.estimate ? String(payload.estimate.monthlyTotal) : '');
      fp.append('page', payload.page);
      fp.append('_subject', '[요양원 상담] ' + payload.name + ' / ' + payload.region.sido + ' ' + payload.region.sigungu);
      opts = { method: 'POST', body: fp, headers: { 'Accept': 'application/json' } };
    } else if (CONFIG.SUBMIT_FORMAT === 'no-cors') {
      opts = {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      };
    } else {
      opts = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      };
    }

    fetch(CONFIG.SUBMIT_ENDPOINT, opts)
      .then(function (res) {
        /* no-cors 는 opaque 응답(res.ok=false, status=0)이지만 전송은 된 상태 */
        if (CONFIG.SUBMIT_FORMAT === 'no-cors') return null;
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res;
      })
      .then(function () {
        renderConsultResult(payload);
        try {
          /* 전환 측정: GA4/네이버/메타 픽셀이 설치되어 있으면 이벤트만 남깁니다 (수집 정보 없음) */
          if (typeof window.gtag === 'function') window.gtag('event', 'consult_submit', { source: 'yoyang_calc' });
        } catch (err) { }
      })
      .catch(function () {
        consultFail('신청을 보내지 못했습니다. 네트워크를 확인해 주세요.');
      });
  });

  /* ======================= 11. 광고 ======================= */
  function initAds() {
    var slots = document.querySelectorAll('.adslot');
    slots.forEach(function (slot) {
      if (!CONFIG.SHOW_AD_PLACEHOLDER && !CONFIG.ADSENSE_CLIENT) slot.style.display = 'none';
    });
    if (!CONFIG.ADSENSE_CLIENT || !window.adsbygoogle) return;

    document.querySelectorAll('.adslot').forEach(function (slot) {
      var key = slot.getAttribute('data-ad');
      var id = CONFIG.ADSENSE_SLOTS[key];
      if (!id) return;
      slot.style.minHeight = '0';
      slot.style.border = '0';
      slot.style.padding = '0';
      slot.innerHTML = '<ins class="adsbygoogle" style="display:block" data-ad-client="' +
        esc(CONFIG.ADSENSE_CLIENT) + '" data-ad-slot="' + esc(id) +
        '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { }
    });
  }

  /* ======================= 12. 부팅 ======================= */
  load();
  paint();
  stamp();
  fillSigungu(sigunguSel, '');
  fillSigungu($('cSigungu'), '');
  refreshFinderLinks();
  initAds();

  /* 전화 상담 번호가 설정되어 있으면 안내문에 표시 */
  if (CONFIG.CONSULT_PHONE) {
    $('consultDis').innerHTML = '신청 내용은 상담 목적으로만 사용되며, 상담 완료 후 1년간 보관 후 파기됩니다. ' +
      '전화 상담 <a href="tel:' + esc(CONFIG.CONSULT_PHONE) + '">' + esc(CONFIG.CONSULT_PHONE) + '</a>';
  }

  /* 해시(#find, #info)로 바로 열기 */
  if (location.hash === '#find' || location.hash === '#info') showTab(location.hash.slice(1), false);

})();
