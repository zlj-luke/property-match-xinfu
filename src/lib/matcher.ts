import type {
  Client, MatchDetail, MatchLevel, MatchResult, MatchWeights, Property,
} from '../types'

export const DEFAULT_WEIGHTS: MatchWeights = {
  price: 26,
  area: 12,
  school: 12,
  housingType: 5,
  elevator: 8,
  floor: 8,
  topFloor: 6,
  firstFloor: 5,
  payment: 6,
  district: 4,
  layout: 8,
}

/** 忻府区房源报价允许的浮动区间（万元） */
export const PRICE_TOLERANCE = 3

const WEIGHT_KEY = 'fangyuan-zhipei:weights'
export function loadWeights(): MatchWeights {
  try {
    const raw = localStorage.getItem(WEIGHT_KEY)
    return raw ? { ...DEFAULT_WEIGHTS, ...JSON.parse(raw) } : { ...DEFAULT_WEIGHTS }
  } catch {
    return { ...DEFAULT_WEIGHTS }
  }
}
export function saveWeights(w: MatchWeights) {
  localStorage.setItem(WEIGHT_KEY, JSON.stringify(w))
  window.dispatchEvent(new CustomEvent('fzpt-weights-change'))
}

function hit(a: string[], b: string[]): boolean {
  return a.some((x) => b.some((y) => x.includes(y) || y.includes(x)))
}

function detail(
  key: string, label: string, max: number,
  status: 'ok' | 'fail' | 'pending' | 'skip', message: string,
  ratio = 1,
): MatchDetail {
  return {
    key,
    label,
    max,
    earned: status === 'ok' ? Math.round(max * ratio) : 0,
    ok: status === 'ok',
    pending: status === 'pending',
    skipped: status === 'skip',
    message,
  }
}

interface Scored {
  details: MatchDetail[]
  hardFail: boolean
  score: number
}

function scorePair(p: Property, c: Client, w: MatchWeights): Scored {
  const details: MatchDetail[] = []
  let hardFail = false

  // 价格：核心条件，允许目标价位上下 3 万浮动
  const price = p.total_price
  const rawMin = c.budget_min
  const rawMax = c.budget_max
  const bMin = rawMin !== null && rawMax !== null && rawMin > rawMax ? rawMax : rawMin
  const bMax = rawMin !== null && rawMax !== null && rawMin > rawMax ? rawMin : rawMax
  if (price === null || (bMin === null && bMax === null)) {
    details.push(detail('price', '价格', w.price, 'pending', '价格或预算信息待确认，未做判断'))
  } else {
    const low = bMin !== null ? bMin - PRICE_TOLERANCE : -Infinity
    const high = bMax !== null ? bMax + PRICE_TOLERANCE : Infinity
    if (price < low || price > high) {
      hardFail = true
      const target = bMin !== null && bMax !== null ? `${bMin}~${bMax} 万` : bMin !== null ? `${bMin} 万以上` : `${bMax} 万以下`
      details.push(detail('price', '价格', w.price, 'fail',
        `总价 ${price} 万，超出目标价位 ${target}（允许上下浮动 ${PRICE_TOLERANCE} 万）`))
    } else {
      const nearEdge = (bMin !== null && price < bMin) || (bMax !== null && price > bMax)
      details.push(detail('price', '价格', w.price, 'ok',
        nearEdge
          ? `总价 ${price} 万，在目标价位附近（${PRICE_TOLERANCE} 万浮动范围内）`
          : `总价 ${price} 万，符合客户目标价位`,
        nearEdge ? 0.85 : 1))
    }
  }

  // 面积
  const area = p.area
  const aMin = c.area_min
  const aMax = c.area_max
  if (area === null || (aMin === null && aMax === null)) {
    details.push(detail('area', '面积', w.area, 'pending', '面积或需求面积信息待确认，未做判断'))
  } else {
    const lower = aMin ?? 0
    const upper = aMax ?? Number.MAX_SAFE_INTEGER
    const tolerance = (upper - lower) * 0.08
    if (area >= lower && area <= upper) {
      details.push(detail('area', '面积', w.area, 'ok', `建筑面积 ${area} ㎡，符合客户 ${lower}~${upper === Number.MAX_SAFE_INTEGER ? '不限' : upper} ㎡ 的需求`))
    } else if (area >= lower - tolerance && area <= upper + tolerance) {
      details.push(detail('area', '面积', w.area, 'ok', `建筑面积 ${area} ㎡，与客户期望区间接近`, 0.6))
    } else {
      details.push(detail('area', '面积', w.area, 'fail', `建筑面积 ${area} ㎡，不在客户期望区间 ${lower}~${upper === Number.MAX_SAFE_INTEGER ? '不限' : upper} ㎡`))
    }
  }

  // 学区
  const needSchools = [...c.intent_school_districts, ...c.intent_schools]
  if (!needSchools.length) {
    details.push(detail('school', '学区', w.school, 'skip', '客户未指定学区，不作为判断依据'))
  } else {
    const hasSchool = !!(p.school_district || p.school_name)
    if (!hasSchool) {
      details.push(detail('school', '学区', w.school, 'pending', '房源学区信息待确认，未做判断'))
    } else if (hit(needSchools, [p.school_district || '', p.school_name || ''])) {
      details.push(detail('school', '学区', w.school, 'ok', `所属学区「${p.school_district || p.school_name}」符合客户意向`))
    } else if (c.accept_other_districts) {
      details.push(detail('school', '学区', w.school, 'ok', `学区「${p.school_district || p.school_name}」非客户首选，但客户接受其他学区`, 0.4))
    } else {
      details.push(detail('school', '学区', w.school, 'fail', `所属学区「${p.school_district || p.school_name}」与客户意向不符`))
    }
  }

  // 住房类型：改善性住房 / 学区房
  const housingPref = c.housing_preference || '不限'
  if (housingPref === '不限') {
    details.push(detail('housingType', '住房类型', w.housingType, 'skip', '客户未限定住房类型，不作为判断依据'))
  } else if (!p.housing_type) {
    details.push(detail('housingType', '住房类型', w.housingType, 'pending', '房源住房类型待确认，未做判断'))
  } else if (p.housing_type === housingPref) {
    details.push(detail('housingType', '住房类型', w.housingType, 'ok', `房源为${p.housing_type}，符合客户「${housingPref}」的需求`))
  } else if (housingPref === '学区房' && p.school_district && hit(needSchools, [p.school_district, p.school_name || ''])) {
    details.push(detail('housingType', '住房类型', w.housingType, 'ok', `房源所在学区符合客户学区房需求`, 0.8))
  } else {
    details.push(detail('housingType', '住房类型', w.housingType, 'fail', `房源类型为${p.housing_type}，客户希望${housingPref}`))
  }

  // 电梯 / 步梯
  const elevatorPref = c.elevator_preference || '不限'
  if (elevatorPref === '不限') {
    details.push(detail('elevator', '电梯', w.elevator, 'skip', '客户未限定电梯或步梯，不作为判断依据'))
  } else if (!p.elevator) {
    details.push(detail('elevator', '电梯', w.elevator, 'pending', '房源电梯/步梯信息待确认，未做判断'))
  } else if (p.elevator === elevatorPref) {
    details.push(detail('elevator', '电梯', w.elevator, 'ok', `房源为${p.elevator}房，符合客户要求`))
  } else {
    details.push(detail('elevator', '电梯', w.elevator, 'fail', `客户要求${elevatorPref}，房源为${p.elevator}`))
  }

  // 具体层数
  const floor = p.floor
  const fMin = c.floor_min
  const fMax = c.floor_max
  if (floor === null || (fMin === null && fMax === null)) {
    details.push(detail('floor', '楼层', w.floor, 'pending', '房源层数或客户楼层要求待确认，未做判断'))
  } else {
    const low = fMin ?? 0
    const high = fMax ?? 99
    if (floor >= low && floor <= high) {
      details.push(detail('floor', '楼层', w.floor, 'ok', `房源位于第 ${floor} 层，符合客户 ${low}~${high} 层的要求`))
    } else if (floor === low - 1 || floor === high + 1) {
      details.push(detail('floor', '楼层', w.floor, 'ok', `房源位于第 ${floor} 层，与客户期望楼层相差一层`, 0.6))
    } else {
      details.push(detail('floor', '楼层', w.floor, 'fail', `房源位于第 ${floor} 层，客户希望 ${low}~${high} 层`))
    }
  }

  // 顶层
  if (c.accept_top_floor === null || c.accept_top_floor === undefined) {
    details.push(detail('topFloor', '顶层', w.topFloor, 'skip', '客户未说明是否接受顶层，不作为判断依据'))
  } else if (p.is_top_floor === null || p.is_top_floor === undefined) {
    details.push(detail('topFloor', '顶层', w.topFloor, 'pending', '房源是否顶层待确认，未做判断'))
  } else if (p.is_top_floor) {
    details.push(c.accept_top_floor
      ? detail('topFloor', '顶层', w.topFloor, 'ok', '房源为顶层，客户接受顶层')
      : detail('topFloor', '顶层', w.topFloor, 'fail', '房源为顶层，客户明确不接受顶层'))
  } else {
    details.push(detail('topFloor', '顶层', w.topFloor, 'ok', '房源不是顶层，符合客户偏好'))
  }

  // 一层
  if (c.accept_first_floor === null || c.accept_first_floor === undefined) {
    details.push(detail('firstFloor', '一层', w.firstFloor, 'skip', '客户未说明是否接受一层，不作为判断依据'))
  } else if (p.is_first_floor === null || p.is_first_floor === undefined) {
    details.push(detail('firstFloor', '一层', w.firstFloor, 'pending', '房源是否一层待确认，未做判断'))
  } else if (p.is_first_floor) {
    details.push(c.accept_first_floor
      ? detail('firstFloor', '一层', w.firstFloor, 'ok', '房源在一层，客户接受一层')
      : detail('firstFloor', '一层', w.firstFloor, 'fail', '房源在一层，客户明确不接受一层'))
  } else {
    details.push(detail('firstFloor', '一层', w.firstFloor, 'ok', '房源不是一层，符合客户偏好'))
  }

  // 付款方式
  const pref = c.payment_preference
  if (pref === '尚未确定') {
    details.push(detail('payment', '付款', w.payment, 'skip', '客户付款方式尚未确定，不作为判断依据'))
  } else {
    const methods = p.payment_methods || []
    if (!methods.length || !p.payment_confirmed) {
      details.push(detail('payment', '付款', w.payment, 'pending', '房源可接受的付款方式待确认，未做判断'))
    } else if (pref === '均可') {
      details.push(detail('payment', '付款', w.payment, 'ok', `房源支持${methods.join('、')}，客户付款方式不限`))
    } else if (methods.includes(pref)) {
      details.push(detail('payment', '付款', w.payment, 'ok', `房源支持${pref}，符合客户付款方式`))
    } else {
      details.push(detail('payment', '付款', w.payment, 'fail', `客户要求${pref}，房源仅支持${methods.join('、')}`))
    }
  }

  // 区域
  const needDistricts = c.intent_districts
  if (!needDistricts.length) {
    details.push(detail('district', '区域', w.district, 'skip', '客户未指定意向区域，不作为判断依据'))
  } else if (!p.district) {
    details.push(detail('district', '区域', w.district, 'pending', '房源所在区域待确认，未做判断'))
  } else if (hit(needDistricts, [p.district, p.city || ''])) {
    details.push(detail('district', '区域', w.district, 'ok', `房源位于${p.district}，符合客户意向区域`))
  } else if (c.accept_other_districts) {
    details.push(detail('district', '区域', w.district, 'ok', `房源位于${p.district}，非首选区域但客户可接受`, 0.4))
  } else {
    details.push(detail('district', '区域', w.district, 'fail', `房源位于${p.district}，非客户意向区域`))
  }

  // 户型（偏好项）
  if (!c.layout_preference.length) {
    details.push(detail('layout', '户型', w.layout, 'skip', '客户未指定户型偏好，不作为判断依据'))
  } else if (!p.layout) {
    details.push(detail('layout', '户型', w.layout, 'pending', '房源户型信息待确认，未做判断'))
  } else if (hit(c.layout_preference, [p.layout])) {
    details.push(detail('layout', '户型', w.layout, 'ok', `户型${p.layout}符合客户偏好`))
  } else {
    details.push(detail('layout', '户型', w.layout, 'fail', `户型${p.layout}与客户偏好不符`))
  }

  const counted = details.filter((d) => !d.skipped)
  const countedDen = counted.reduce((s, d) => s + d.max, 0)
  const countedEarn = counted.reduce((s, d) => s + d.earned, 0)
  const score = countedDen > 0 ? Math.round((countedEarn / countedDen) * 100) : 0
  return { details, hardFail, score }
}

function levelOf(score: number, hardFail: boolean): MatchLevel {
  if (hardFail || score < 50) return '不符合核心条件'
  if (score >= 85) return '高度匹配'
  if (score >= 70) return '较高匹配'
  return '可考虑'
}

function packageResult(
  id: string, title: string, subtitle: string,
  scored: Scored, extra: Partial<MatchResult>,
): MatchResult {
  const allUnknown = scored.details.every((d) => d.skipped || d.pending)
  const level = allUnknown && !scored.hardFail ? '可考虑' : levelOf(scored.score, scored.hardFail)
  const reasons = scored.details.filter((d) => d.ok && d.earned > 0).map((d) => d.message)
  if (allUnknown) reasons.push('信息不足，系统未做假设，建议人工确认后再判断')
  return {
    id,
    title,
    subtitle,
    score: scored.score,
    level,
    hardFail: scored.hardFail,
    details: scored.details,
    reasons,
    mismatches: scored.details.filter((d) => !d.ok && !d.pending && !d.skipped).map((d) => d.message),
    pending: scored.details.filter((d) => d.pending).map((d) => d.message),
    ...extra,
  }
}

export function matchPropertiesForClient(
  client: Client, properties: Property[], weights: MatchWeights = loadWeights(),
): MatchResult[] {
  return properties.map((p) => packageResult(
    p.id,
    p.title,
    `${p.district || '区域待确认'} · ${p.layout || '户型待确认'}`,
    scorePair(p, client, weights),
    { property: p },
  ))
}

export function matchClientsForProperty(
  property: Property, clients: Client[], weights: MatchWeights = loadWeights(),
): MatchResult[] {
  return clients.map((c) => packageResult(
    c.id,
    c.name,
    `${c.budget_min ?? '?'}~${c.budget_max ?? '?'} 万 · ${c.layout_preference.join('/') || '户型不限'}`,
    scorePair(property, c, weights),
    { client: c },
  ))
}

export const LEVEL_STYLE: Record<MatchLevel, { bg: string; text: string; dot: string }> = {
  高度匹配: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  较高匹配: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  可考虑: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  不符合核心条件: { bg: 'bg-slate-100', text: 'text-slate-500', dot: 'bg-slate-400' },
}
