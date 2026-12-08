/* =========================================================================
   요양·복지 계산기 — 공통 계산 모듈 (2026년 고시 기준)
   - 화면(HTML)과 계산식을 분리해 두어 숫자를 검산하기 쉽게 했습니다.
   - 모든 금액은 원 단위 정수로 반올림합니다.
   ========================================================================= */
(function (root) {
  'use strict';

  /* ------------------------- 2026년 기준 수치 ------------------------- */
  var R = {
    /* 시설급여 1일 수가 (고시 제44조·제74조, 2026.1.1 시행) */
    facility: {
      nursing:     { 1: 93070, 2: 86340, 3: 81540, 4: 81540, 5: 81540 },
      nursingLow:  { 1: 88520, 2: 82120, 3: 77540, 4: 77540, 5: 77540 },
      group:       { 1: 74590, 2: 69210, 3: 63800, 4: 63800, 5: 63800 },
      dementiaA:   { 2: 96950, 3: 89400, 4: 89400, 5: 89400 },
      dementiaB:   { 2: 90160, 3: 83140, 4: 83140, 5: 83140 }
    },
    /* 주·야간보호 1일 수가 (고시 제31조) — [3~6h, 6~8h, 8~10h, 10~13h, 13h+] */
    daycare: {
      1:   [41820, 56060, 69730, 76820, 82370],
      2:   [38720, 51930, 64590, 71160, 76310],
      3:   [35740, 47940, 59640, 65750, 70500],
      4:   [34120, 46300, 58010, 64090, 68860],
      5:   [32490, 44650, 56360, 62460, 67240],
      cog: [32490, 44650, 56360, 56360, 56360]
    },
    /* 방문요양 1회 수가 (고시 제18조) — 분류 가-1 ~ 가-8 */
    visit: [
      { key: '30',  label: '30분 이상',  fee: 17450 },
      { key: '60',  label: '60분 이상',  fee: 25320 },
      { key: '90',  label: '90분 이상',  fee: 34120 },
      { key: '120', label: '120분 이상', fee: 43430 },
      { key: '150', label: '150분 이상', fee: 50640 },
      { key: '180', label: '180분 이상', fee: 57020 },
      { key: '210', label: '210분 이상', fee: 63530 },
      { key: '240', label: '240분 이상', fee: 70080 }
    ],
    /* 재가급여 월 한도액 (고시 제13조①) */
    limits: { 1: 2512900, 2: 2331200, 3: 1528200, 4: 1409700, 5: 1208900, cog: 676320 },
    /* 본인부담률 */
    copay: {
      home:  { normal: 0.15, r40: 0.09, r60: 0.06, free: 0 },
      facil: { normal: 0.20, r40: 0.12, r60: 0.08, free: 0 }
    },
    /* 가족인 요양보호사 (고시 제23조) */
    family: { 60: 25320, 90: 34120 },
    /* 가족요양비 (고시 제79조) */
    familyAllowance: 240450,
    /* 복지용구 */
    welfare: { limit: 1600000 },
    /* 기초연금 (고시 제2026-156호) */
    pension: {
      base: 349700,
      addBase: 174850,       /* 부가연금액 = 기준연금액의 1/2 */
      singleStandard: 2470000,
      coupleStandard: 3952000,
      npFull: 524550,        /* 국민연금 150% */
      npCut: 699400,         /* 국민연금 200% */
      floorSingle: 34970,    /* 기준연금액의 10% */
      floorCoupleTotal: 69940,
      baseProperty: { metro: 135000000, city: 85000000, rural: 72500000 },
      laborDeduction: 1160000,
      financialDeduction: 20000000,
      conversionRate: 0.04
    }
  };

  function won(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }
  function num(v) {
    var n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function pct(v) { return Math.round(v * 1000) / 10; }

  /* --------------------- 1. 재가급여(방문+주야간) --------------------- */
  function homeCare(o) {
    o = o || {};
    var grade = String(o.grade || '3');
    var rate = R.copay.home[o.copay] !== undefined ? R.copay.home[o.copay] : 0.15;
    var visit = R.visit.find(function (v) { return v.key === String(o.visitMinutes || '60'); }) || R.visit[1];
    var visits = clamp(Math.round(num(o.visitCount)), 0, 31 * 3);
    var band = clamp(Math.round(num(o.daycareBand)), -1, 4);
    var days = clamp(Math.round(num(o.daycareDays)), 0, 31);

    var visitBenefit = visit.fee * visits;
    var daycareFee = (band >= 0 && R.daycare[grade]) ? R.daycare[grade][band] : 0;
    var daycareBenefit = daycareFee * days;
    var benefit = visitBenefit + daycareBenefit;

    var baseLimit = R.limits[grade] || R.limits['3'];
    var extra = 0;
    var extraLabel = '';
    if (days >= 15 && band >= 2) {
      if (o.dementia) { extra = baseLimit * 0.5; extraLabel = '치매전담실 15일·8시간 이상 +50%'; }
      else if (grade === '1' || grade === '2') { extra = baseLimit * 0.1; extraLabel = '주야간보호 15일·8시간 이상 +10%'; }
      else { extra = baseLimit * 0.2; extraLabel = '주야간보호 15일·8시간 이상 +20%'; }
    }
    var limit = baseLimit + extra;
    var covered = Math.min(benefit, limit);
    var excess = Math.max(0, benefit - limit);
    var coveredCopay = covered * rate;
    var total = coveredCopay + excess;

    return {
      grade: grade, rate: rate, visitFee: visit.fee, visitLabel: visit.label,
      visits: visits, visitBenefit: visitBenefit,
      daycareFee: daycareFee, daycareDays: days, daycareBenefit: daycareBenefit,
      benefit: benefit, baseLimit: baseLimit, extra: extra, extraLabel: extraLabel,
      limit: limit, covered: covered, excess: excess,
      coveredCopay: coveredCopay, copayTotal: total, govPay: covered - coveredCopay,
      usage: limit ? benefit / limit : 0,
      annualCopay: total * 12
    };
  }

  /* ------------------------- 2. 가족요양 ------------------------- */
  function familyCare(o) {
    o = o || {};
    var minutes = String(o.minutes || '60') === '90' ? 90 : 60;
    var days = clamp(Math.round(num(o.days)), 0, 31);
    var rate = R.copay.home[o.copay] !== undefined ? R.copay.home[o.copay] : 0.15;
    var unit = R.family[minutes];
    var benefit = unit * days;
    var copayAmt = benefit * rate;
    var overJob = num(o.otherHours) >= 160;
    return {
      minutes: minutes, unit: unit, days: days, rate: rate,
      benefit: benefit, copay: copayAmt, wageBudget: benefit - copayAmt,
      overJob: overJob, allowance: R.familyAllowance,
      max90: unit * 31
    };
  }

  /* ------------------------- 3. 복지용구 ------------------------- */
  function welfare(o) {
    o = o || {};
    var rate = R.copay.home[o.copay] !== undefined ? R.copay.home[o.copay] : 0.15;
    var used = Math.max(0, num(o.used));
    var available = Math.max(0, R.welfare.limit - used);
    var items = (o.items || []).map(function (it) {
      var price = Math.max(0, num(it.price));
      var months = it.months === null || it.months === undefined ? 1 : Math.max(1, Math.round(num(it.months)));
      var total = price * (it.rental ? months : 1);
      return { name: it.name, price: price, months: it.rental ? months : 1, rental: !!it.rental, total: total };
    });
    var spent = items.reduce(function (s, it) { return s + it.total; }, 0);
    var within = Math.min(spent, available);
    var excess = Math.max(0, spent - available);
    var copayWithin = within * rate;
    var copay = copayWithin + excess;
    return {
      rate: rate, used: used, available: available, items: items, spent: spent,
      within: within, excess: excess, copay: copay, gov: within - copayWithin,
      remaining: available - within, annualLimit: R.welfare.limit,
      annualCopayFull: R.welfare.limit * rate
    };
  }

  /* ------------------------- 4. 기초연금 ------------------------- */
  function pension(o) {
    o = o || {};
    var P = R.pension;
    var household = o.household === 'couple' ? 'couple' : 'single';
    var area = P.baseProperty[o.area] !== undefined ? o.area : ((o.area === 'rural') ? 'rural' : 'city');
    var work = Math.max(0, num(o.workIncome));
    var other = Math.max(0, num(o.otherIncome));
    var property = Math.max(0, num(o.property));
    var financial = Math.max(0, num(o.financial));
    var debt = Math.max(0, num(o.debt));

    var incomeEval = Math.max(0, 0.7 * (work - P.laborDeduction)) + other;
    var propertyBase = incomeEval;
    var propertyMonthly = Math.max(0,
      Math.max(0, property - P.baseProperty[area]) +
      Math.max(0, financial - P.financialDeduction) - debt
    ) * P.conversionRate / 12;
    var incomeAssessed = propertyBase + propertyMonthly;
    var standard = household === 'single' ? P.singleStandard : P.coupleStandard;

    /* 국민연금 연계 감액 (시행령 제10조) */
    var np = Math.max(0, num(o.nationalPension));
    var aPay = Math.max(0, num(o.aPay));
    var person = P.base;
    if (np > P.npFull) {
      var byA = Math.min(P.base, Math.max(0, P.base - (2 / 3) * aPay) + P.addBase);
      if (np <= P.npCut) {
        person = Math.min(P.base, Math.max(P.base * 2.5 - np, byA));
      } else {
        person = byA;
      }
    }

    /* 소득역전방지 감액 + 부부감액 */
    var amount, each, total;
    if (household === 'couple') {
      each = person * 0.8;
      total = each * 2;
      var capC = standard - incomeAssessed;
      if (total > capC) total = Math.max(capC, P.floorCoupleTotal);
      if (total > each * 2) total = each * 2;
      each = total / 2;
      amount = each;
    } else {
      amount = person;
      var capS = standard - incomeAssessed;
      if (amount > capS) amount = Math.max(capS, P.floorSingle);
      amount = Math.min(amount, person);
      total = amount;
      each = amount;
    }
    return {
      household: household, area: area, incomeEval: incomeEval,
      propertyMonthly: propertyMonthly, incomeAssessed: incomeAssessed,
      standard: standard, eligible: incomeAssessed <= standard,
      person: person, amount: amount, each: each, total: total,
      gap: standard - incomeAssessed, np: np
    };
  }

  /* ------------------------- 5. 연말정산 ------------------------- */
  function tax(o) {
    o = o || {};
    var gross = Math.max(0, num(o.gross));
    var ltc = Math.max(0, num(o.ltc));
    var ltcNoLimit = o.ltcNoLimit !== false;
    var senior = Math.max(0, num(o.seniorMedical));
    var general = Math.max(0, num(o.generalMedical));
    var generalBase = general + (ltcNoLimit ? 0 : ltc);
    var disabled = !!o.disabled;
    var ins = Math.max(0, num(o.disabilityInsurance));
    var marginal = [0.06, 0.15, 0.24, 0.35, 0.38, 0.40, 0.42, 0.45].indexOf(num(o.marginalRate)) >= 0 ? num(o.marginalRate) : 0.15;

    var threshold = gross * 0.03;
    var generalAfter = Math.max(0, generalBase - threshold);
    var thresholdLeft = Math.max(0, threshold - generalBase);
    var noLimit = Math.max(0, (ltcNoLimit ? ltc : 0) + senior - thresholdLeft);
    var generalCap = Math.min(generalAfter, 7000000);
    var base = generalCap + noLimit;
    var credit = base * 0.15;
    var insCredit = Math.min(ins, 1000000) * 0.15;
    var addDeduction = disabled ? 2000000 : 0;
    var addSaving = addDeduction * marginal;
    return {
      gross: gross, threshold: threshold, generalAfter: generalAfter,
      thresholdLeft: thresholdLeft, noLimit: noLimit, generalCap: generalCap,
      base: base, credit: credit, insCredit: insCredit,
      addDeduction: addDeduction, addSaving: addSaving,
      totalSaving: credit + insCredit + addSaving, marginal: marginal,
      ltc: ltc, ltcNoLimit: ltcNoLimit, senior: senior, general: general
    };
  }

  /* --------------------- 6. 요양원 vs 요양병원 vs 주야간 --------------------- */
  function careCompare(o) {
    o = o || {};
    var grade = String(o.grade || '2');
    var rateF = R.copay.facil[o.copay] !== undefined ? R.copay.facil[o.copay] : 0.2;
    var rateH = R.copay.home[o.copay] !== undefined ? R.copay.home[o.copay] : 0.15;
    var days = clamp(Math.round(num(o.days)), 1, 31);
    var facilityDaily = (R.facility.nursing[grade] || R.facility.nursing['3']);
    var nursingBenefit = facilityDaily * days;
    var nursingCopay = nursingBenefit * rateF;
    var food = Math.max(0, num(o.food)) * days;
    var snack = Math.max(0, num(o.snack)) * days;
    var room = Math.max(0, num(o.room));
    var nursingTotal = nursingCopay + food + snack + room;

    var hospFee = Math.max(0, num(o.hospitalFee));           /* 월 입원진료비 본인부담 */
    var hospFood = Math.max(0, num(o.hospitalFood));         /* 월 식대 본인부담 */
    var hospCare = Math.max(0, num(o.hospitalCare));         /* 월 간병비 */
    var hospRoom = Math.max(0, num(o.hospitalRoom));         /* 월 상급병실료 */
    var hospitalTotal = hospFee + hospFood + hospCare + hospRoom;

    var band = clamp(Math.round(num(o.daycareBand)), 0, 4);
    var dcDays = clamp(Math.round(num(o.daycareDays)), 0, 31);
    var dcFee = (R.daycare[grade] || R.daycare['3'])[band];
    var dcBenefit = dcFee * dcDays;
    var baseLimit = R.limits[grade] || R.limits['3'];
    var extra = 0;
    if (dcDays >= 15 && band >= 2) extra = baseLimit * ((grade === '1' || grade === '2') ? 0.1 : 0.2);
    var dcLimit = baseLimit + extra;
    var dcCovered = Math.min(dcBenefit, dcLimit);
    var dcExcess = Math.max(0, dcBenefit - dcLimit);
    var dcCopay = dcCovered * rateH + dcExcess;
    var dcFood = Math.max(0, num(o.daycareFood)) * dcDays;
    var daycareTotal = dcCopay + dcFood;

    return {
      grade: grade, rateF: rateF, rateH: rateH, days: days,
      nursing: { benefit: nursingBenefit, copay: nursingCopay, food: food, snack: snack, room: room, total: nursingTotal },
      hospital: { fee: hospFee, food: hospFood, care: hospCare, room: hospRoom, total: hospitalTotal },
      daycare: { fee: dcFee, benefit: dcBenefit, limit: dcLimit, excess: dcExcess, copay: dcCopay, food: dcFood, total: daycareTotal },
      diffNursingHospital: hospitalTotal - nursingTotal
    };
  }

  /* --------------------- 7. 감경 판정 --------------------- */
  var REDUCTION = {
    local: {
      1: { r60: 20160, r40: 0 },
      2: { r60: 20160, r40: 83670 },
      3: { r60: 25940, r40: 97540 },
      4: { r60: 35160, r40: 110980 },
      5: { r60: 40270, r40: 124230 },
      6: { r60: 54540, r40: 159150 }
    },
    work: {
      1: { r60: 76080, r40: 102720, prop: 122000000 },
      2: { r60: 86710, r40: 128550, prop: 207000000 },
      3: { r60: 102280, r40: 162540, prop: 268000000 },
      4: { r60: 119990, r40: 195100, prop: 329000000 },
      5: { r60: 146070, r40: 224230, prop: 389000000 },
      6: { r60: 168850, r40: 246850, prop: 450000000 }
    }
  };
  function reduction(o) {
    o = o || {};
    var kind = o.kind || 'local';
    if (kind === 'medical') {
      if (o.medical === 'type1') return { level: 'free', rateHome: 0, rateFacil: 0, title: '기초생활보장 의료급여 수급자 — 본인부담 면제', basis: '「노인장기요양보험법」 제40조제2항, 의료급여법 제3조제1항제1호' };
      return { level: 'r60', rateHome: 0.06, rateFacil: 0.08, title: '의료급여 2~9호 수급권자 — 60% 감경', basis: '「장기요양 본인부담금 감경에 관한 고시」 제2조제1항제1호' };
    }
    var people = clamp(Math.round(num(o.people)) || 1, 1, 6);
    var premium = Math.max(0, num(o.premium));
    var prop = Math.max(0, num(o.property));
    var table = REDUCTION[kind] && REDUCTION[kind][people];
    if (!table) return { level: 'none', rateHome: 0.15, rateFacil: 0.20, title: '확인 필요', basis: '' };
    var propOk = kind !== 'work' || prop <= table.prop;
    if (premium <= table.r60 && propOk) {
      return { level: 'r60', rateHome: 0.06, rateFacil: 0.08, title: '60% 감경 대상 (보험료 기준)', basis: '산정보험료 ' + won(table.r60) + ' 이하' + (kind === 'work' ? ' + 재산과표 ' + won(table.prop) + ' 이하' : '') };
    }
    if (table.r40 && premium <= table.r40 && propOk) {
      return { level: 'r40', rateHome: 0.09, rateFacil: 0.12, title: '40% 감경 대상 (보험료 기준)', basis: '산정보험료 ' + won(table.r40) + ' 이하' + (kind === 'work' ? ' + 재산과표 ' + won(table.prop) + ' 이하' : '') };
    }
    if (premium <= table.r40 && !propOk) {
      return { level: 'none', rateHome: 0.15, rateFacil: 0.20, title: '보험료는 기준 이하이나 재산과표 초과', basis: '직장가입자는 재산과표 ' + won(table.prop) + ' 이하도 충족해야 합니다.' };
    }
    return { level: 'none', rateHome: 0.15, rateFacil: 0.20, title: '감경 대상 아님 (보험료 기준)', basis: '산정보험료가 감경 기준을 넘습니다.' };
  }

  var YC = {
    R: R, REDUCTION: REDUCTION,
    won: won, num: num, clamp: clamp, pct: pct,
    homeCare: homeCare, familyCare: familyCare, welfare: welfare,
    pension: pension, tax: tax, careCompare: careCompare, reduction: reduction
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = YC;
  root.YC = YC;
})(typeof window !== 'undefined' ? window : globalThis);
