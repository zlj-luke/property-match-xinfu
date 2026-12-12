import type {
  ExtractedClient, ExtractedProperty, PaymentPreference, PropertyStatus,
  HousingType, ElevatorType, ElevatorPreference, HousingPreference,
} from '../types'
import { uniqueStrings } from './utils'

const CN = '零〇一二两三四五六七八九十百千万'
const NUM = `(\\d+(?:\\.\\d+)?|[${CN}]+)`
const AREA_UNIT = '(?:平方米|平米|㎡|平方|平)'
const RANGE_CONN = '(?:到|至|—|-|~|～|－|\\s至\\s)'

const CN_DIGIT: Record<string, number> = {
  零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
}

function toNumber(raw: string | undefined): number | null {
  if (!raw) return null
  const s = raw.trim()
  if (/^\d+(?:\.\d+)?$/.test(s)) return Number(s)
  if (!new RegExp(`^[${CN}]+$`).test(s)) return null
  let total = 0
  let section = 0
  let digit = 0
  let hasDigit = false
  for (const ch of s) {
    if (ch in CN_DIGIT) {
      digit = CN_DIGIT[ch]
      hasDigit = true
    } else if (ch === '十' || ch === '百' || ch === '千') {
      const unit = ch === '十' ? 10 : ch === '百' ? 100 : 1000
      section += (hasDigit ? digit : 1) * unit
      digit = 0
      hasDigit = false
    } else if (ch === '万') {
      section += digit
      total += (section || 1) * 10000
      section = 0
      digit = 0
      hasDigit = false
    }
  }
  const result = total + section + digit
  return result > 0 ? result : null
}

function parseRange(text: string, unit: string): [number | null, number | null] {
  const re = new RegExp(`${NUM}\\s*${unit}?\\s*${RANGE_CONN}\\s*${NUM}\\s*${unit}`, 'g')
  const m = re.exec(text)
  if (m) return [toNumber(m[1]), toNumber(m[2])]
  return [null, null]
}

function findUnitValues(text: string, unit: string): Array<{ value: number; start: number; end: number }> {
  const re = new RegExp(unit, 'g')
  const out: Array<{ value: number; start: number; end: number }> = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const before = text.slice(0, m.index)
    const nm = before.match(new RegExp(`${NUM}\\s*$`))
    if (!nm || nm.index === undefined) continue
    const value = toNumber(nm[1])
    if (value === null) continue
    out.push({ value, start: nm.index, end: m.index + m[0].length })
  }
  return out
}

const DISTRICTS = [
  '海淀区', '朝阳区', '东城区', '西城区', '丰台区', '通州区', '昌平区', '大兴区',
  '石景山区', '顺义区', '房山区', '门头沟区', '平谷区', '怀柔区', '密云区', '延庆区',
  '西城区', '东城区', '经济技术开发区',
]

function extractDistricts(text: string): string[] {
  const found: string[] = []
  for (const d of DISTRICTS) {
    if (text.includes(d)) found.push(d)
  }
  const re = new RegExp(`([\\u4e00-\\u9fa5]{2,10}?区)`, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const raw = m[1]
    const known = DISTRICTS.find((x) => raw.includes(x))
    const d = known || raw.replace(/^(?:最好|重点|考虑|意向|想买|位于|在|属于|选定|看|的|一套)+/, '')
    if (d.includes('学区')) continue
    if (d.length >= 2 && d.length <= 8 && /区$/.test(d) && !/^(客户区|房子区|小区区|地区区|学区区|区域区)$/.test(d)) found.push(d)
  }
  return uniqueStrings(found)
}

const LAYOUT_MAP: Array<[RegExp, string]> = [
  [/一居室|一室一厅|一居|1居室|1居|1室/, '一居室'],
  [/两居室|二居室|两室一厅|二室一厅|两居|二居|2居室|2居|2室/, '两居室'],
  [/三居室|三室一厅|三室两厅|三居|3居室|3居|3室/, '三居室'],
  [/四居室|四室一厅|四室两厅|四居|4居室|4居|4室/, '四居室'],
  [/五居室|五室|五居|5居室|5居|5室/, '五居室'],
  [/复式|跃层|loft|LOFT/, '复式'],
  [/别墅|独栋|联排/, '别墅'],
  [/开间|一室户|单身公寓/, '开间'],
]

function extractLayouts(text: string): string[] {
  const out: string[] = []
  for (const [re, label] of LAYOUT_MAP) if (re.test(text)) out.push(label)
  return uniqueStrings(out)
}

function extractSchools(text: string): { districts: string[]; schools: string[] } {
  const districts: string[] = []
  const schools: string[] = []
  const clean = (s: string) => s.replace(/^(?:重点|最好|考虑|意向|属于|是|的|在|位于|想|要看|一套|考虑)+/, '')
  const cleanSchool = (s: string) => {
    let r = clean(s)
    if (r.includes('附中')) r = r.slice(0, r.indexOf('附中') + 2)
    else if (r.includes('附小')) r = r.slice(0, r.indexOf('附小') + 2)
    return r
  }
  const districtRe = /([\u4e00-\u9fa5A-Za-z0-9]{2,14}学区)/g
  let m: RegExpExecArray | null
  while ((m = districtRe.exec(text)) !== null) {
    const raw = clean(m[1])
    if (raw.length >= 3) districts.push(raw)
  }
  const schoolRe = /([\u4e00-\u9fa5A-Za-z0-9]{2,14}(?:附中|附小|实验小学|中心小学|中学|小学|学校))/g
  while ((m = schoolRe.exec(text)) !== null) {
    const raw = cleanSchool(m[1])
    if (raw.length >= 3) schools.push(raw)
  }
  return { districts: uniqueStrings(districts), schools: uniqueStrings(schools) }
}

const FEATURES = [
  '学区房', '近地铁', '地铁房', '南北通透', '南北大通透', '精装修', '拎包入住', '全明格局', '采光好',
  '电梯房', '满五唯一', '满五小税', '满二', '新房', '二手房', '低密度', '花园洋房', '顶层', '一楼带院',
  '双卫', '随时看房', '拎包即住', '通风好', '朝南', '南北双向', '地暖', '支持分期',
  '家具家电齐全', '院内方便停车', '方便停车', '大通透',
]

function extractFeatures(text: string): string[] {
  return uniqueStrings(FEATURES.filter((f) => text.includes(f)))
}

function extractPaymentClient(text: string): PaymentPreference | null {
  const loan = /贷款|按揭|银行贷/.test(text)
  const full = /全款|一次性付款|现金全款/.test(text)
  const undecided = /尚未确定|没想好|都可以|均可|不限/.test(text)
  if (loan && full) return '均可'
  if (loan) return '贷款'
  if (full) return '全款'
  if (undecided) return '均可'
  return null
}

function extractPaymentProperty(text: string): { methods: string[]; confirmed: boolean | null } {
  const loan = /支持贷款|可以贷款|可贷款|能贷款|接受贷款|贷款|分期|可按揭/.test(text)
  const full = /支持全款|可以全款|可全款|接受全款|全款/.test(text)
  const pending = /付款方式待确认|付款待确认|付款方式未定|暂不确定付款/.test(text)
  const methods = uniqueStrings([full ? '全款' : '', loan ? '贷款' : ''] as string[])
  if (pending || (!loan && !full)) return { methods: [], confirmed: null }
  return { methods, confirmed: true }
}

/** 本地学校简称：二小、六中、一小、五中等 */
function extractLocalSchools(text: string): string[] {
  const re = /([一二三四五六七八九十\d]+小|[一二三四五六七八九十\d]+中)/g
  const out: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const prev = text[m.index - 1] || ''
    const next = text[m.index + m[0].length] || ''
    if (/[满本房学区暖厨客税]/.test(prev)) continue
    if (/[学税区房]/.test(next) && /满/.test(prev)) continue
    out.push(m[1])
  }
  return uniqueStrings(out)
}

function extractHousingType(text: string): HousingType | null {
  if (/学区房|学区|二小|六中|一小|三小|四小|五小|七小|八小|附小|附中|实验小学/.test(text)) return '学区房'
  if (/改善/.test(text)) return '改善性住房'
  if (/普通住宅/.test(text)) return '普通住宅'
  return null
}

function extractElevator(text: string): ElevatorType | null {
  if (/电梯/.test(text)) return '电梯'
  if (/步梯|楼梯房|多层无电梯/.test(text)) return '步梯'
  return null
}

function extractFloorInfo(text: string): { floor: number | null; total_floors: number | null } {
  const m = text.match(/(\d{1,2})\s*[\/／]\s*(\d{1,2})\s*层/)
  if (m) return { floor: Number(m[1]), total_floors: Number(m[2]) }
  const single = text.match(/(?:所在楼层|楼层)[:：]?\s*(\d{1,2})\s*层/)
  return { floor: single ? Number(single[1]) : null, total_floors: null }
}

function extractClientFloor(text: string): { floor_min: number | null; floor_max: number | null } {
  const range = text.match(/(\d{1,2})\s*(?:到|至|-|~|～)\s*(\d{1,2})\s*层/)
  if (range) return { floor_min: Number(range[1]), floor_max: Number(range[2]) }
  const under = text.match(/(\d{1,2})\s*层(?:以下|以内)/)
  if (under) return { floor_min: null, floor_max: Number(under[1]) }
  const above = text.match(/(\d{1,2})\s*层(?:以上|往上)/)
  if (above) return { floor_min: Number(above[1]), floor_max: null }
  return { floor_min: null, floor_max: null }
}

function extractStatus(text: string): PropertyStatus | null {
  if (/暂停售卖|暂停出售|停售|暂不出售/.test(text)) return '暂停售卖'
  if (/已成交|已售出|已卖/.test(text)) return '已成交'
  if (/在售|正在出售|出售中|待售/.test(text)) return '在售'
  return null
}

function extractTiming(text: string): string | null {
  if (/尽快|马上|急于|急用|越快越好|尽快入住/.test(text)) return '尽快'
  if (/半年内|半年/.test(text)) return '半年内'
  if (/一年内|一年左右/.test(text)) return '一年内'
  if (/明年/.test(text)) return '明年'
  if (/不着急|慢慢看|暂不急/.test(text)) return '不着急'
  return null
}

function multiEntityHint(text: string): string | null {
  if (/两套|第二套|另一套|两套房源|另外一套/.test(text)) {
    return '检测到文本中可能包含多套房源，建议拆分后分别录入，避免字段互相覆盖。'
  }
  if (/(?:客户[一二三四五六七八九十\d]+|另一位客户|第二个客户|和另一位)/.test(text)) {
    return '检测到文本中可能包含多位客户，建议拆分后分别录入，避免字段互相覆盖。'
  }
  return null
}

function collectHints(fields: Array<[string, unknown]>): string[] {
  return fields.filter(([, v]) => {
    if (v === null || v === undefined || v === '') return true
    return Array.isArray(v) && v.length === 0
  }).map(([label]) => `${label}：待确认（未识别，请手动填写）`)
}

export function parseClientText(text: string): ExtractedClient {
  const t = String(text || '').replace(/\s+/g, ' ')
  const [aMin, aMax] = parseRange(t, AREA_UNIT)
  let [bMin, bMax] = parseRange(t, '万(?:元)?')
  const singleBudget = findUnitValues(t, '万(?:元)?')

  if ((bMin === null || bMax === null) && singleBudget.length) {
    const first = singleBudget[0]
    const tail = t.slice(first.end, first.end + 6)
    const head = t.slice(Math.max(0, first.start - 8), first.start)
    if (/以内|以下|不超过|最多|上限/.test(tail) || /不超过|最多/.test(head)) bMax = first.value
    else if (/以上|起步|至少|不低于/.test(tail) || /至少|不低于/.test(head)) bMin = first.value
    else if (bMin === null && bMax === null) {
      bMin = first.value
      bMax = first.value
    }
  }
  if ((bMin === null || bMax === null) && singleBudget.length >= 2) {
    bMin = Math.min(...singleBudget.map((v) => v.value))
    bMax = Math.max(...singleBudget.map((v) => v.value))
  }

  let areaMin = aMin
  let areaMax = aMax
  const singleArea = findUnitValues(t, AREA_UNIT)
  if ((areaMin === null || areaMax === null) && singleArea.length) {
    areaMin = singleArea[0].value
    areaMax = singleArea[0].value
  }

  const districts = extractDistricts(t)
  const schoolInfo = extractSchools(t)
  const localSchools = extractLocalSchools(t)
  const intentSchools = localSchools.length ? localSchools : schoolInfo.schools
  const schoolDistricts = localSchools.length ? [`${localSchools.join('')}学区`] : schoolInfo.districts
  const layouts = extractLayouts(t)
  const features = extractFeatures(t)
  const payment = extractPaymentClient(t)
  const timing = extractTiming(t)
  const housingPref: HousingPreference | null = /学区房|二小|六中|一小|三中|四中|五中|附小|附中/.test(t)
    ? '学区房' : /改善/.test(t) ? '改善性住房' : /不限|无所谓/.test(t) ? '不限' : null
  const elevatorPref: ElevatorPreference | null = /必须要电梯|要电梯|电梯房|有电梯/.test(t)
    ? '电梯' : /步梯|不要电梯|楼梯房/.test(t) ? '步梯' : /电梯步梯都行|不限电梯/.test(t) ? '不限' : null
  const floorPref = extractClientFloor(t)
  const acceptTop: boolean | null = /不要顶层|不接受顶层|顶层不要/.test(t) ? false
    : /接受顶层|顶层可以|顶层都行/.test(t) ? true : null
  const acceptFirst: boolean | null = /不要一楼|不接受一层|不要一层|一楼不要/.test(t) ? false
    : /接受一楼|一层可以|一楼都行/.test(t) ? true : null
  const phoneMatch = t.match(/1[3-9]\d{9}/)
  const nameMatch = t.match(/([\u4e00-\u9fa5]{1,3}(?:先生|女士|小姐|总))/)
  const labeledRaw = t.match(/(?:客户姓名|姓名|客户)\s*[:：]\s*([\u4e00-\u9fa5]{2,4})/)?.[1]
    || t.match(/客户\s*([\u4e00-\u9fa5]{2,4})(?=[，,。\s])/)?.[1]
  const NAME_STOP = /^(可以|预算|想买|想要|希望|最好|重点|面积|需要|要求|贷款|全款|看房|买房|一套|客户|属于|位于|目前|希望|打算|考虑|接受|关注)/.test(labeledRaw || '')
  const labeledName = NAME_STOP ? null : labeledRaw
  const otherDistrict = /接受其他学区|不限学区|其他学区也可以|周边学区都行/.test(t)

  const tags = uniqueStrings([
    ...districts,
    ...schoolDistricts,
    ...intentSchools,
    ...layouts,
    ...features,
    housingPref && housingPref !== '不限' ? housingPref : '',
    elevatorPref && elevatorPref !== '不限' ? elevatorPref : '',
    floorPref.floor_max !== null ? `${floorPref.floor_max}层以下` : '',
    payment === '贷款' ? '贷款' : '',
    payment === '全款' ? '全款' : '',
    schoolInfo.districts.length || schoolInfo.schools.length ? '学区房' : '',
    areaMin !== null && areaMax !== null ? `${areaMin}-${areaMax}平方米` : '',
    bMin !== null && bMax !== null ? `${bMin}-${bMax}万` : '',
    timing ? timing : '',
  ])

  const detectedName = labeledName || nameMatch?.[1] || null
  const hints = collectHints([
    ['客户姓名', detectedName],
    ['预算', bMin !== null || bMax !== null ? `${bMin ?? '?'}~${bMax ?? '?'}` : null],
    ['面积', areaMin !== null || areaMax !== null ? `${areaMin ?? '?'}~${areaMax ?? '?'}` : null],
    ['意向区域', districts],
    ['意向学区', schoolDistricts],
    ['住房类型', housingPref],
    ['电梯要求', elevatorPref],
    ['付款方式', payment],
    ['户型需求', layouts],
    ['联系方式', phoneMatch?.[0] || null],
  ])

  return {
    name: detectedName,
    phone: phoneMatch?.[0] || null,
    budget_min: bMin,
    budget_max: bMax,
    area_min: areaMin,
    area_max: areaMax,
    intent_districts: districts,
    intent_school_districts: schoolDistricts,
    intent_schools: intentSchools,
    accept_other_districts: otherDistrict ? true : null,
    housing_preference: housingPref,
    elevator_preference: elevatorPref,
    floor_min: floorPref.floor_min,
    floor_max: floorPref.floor_max,
    accept_top_floor: acceptTop,
    accept_first_floor: acceptFirst,
    payment_preference: payment,
    layout_preference: layouts,
    purchase_timing: timing,
    feature_preferences: features,
    tags,
    notes: t,
    hints,
    multiHint: multiEntityHint(t),
  }
}

export function parsePropertyText(text: string): ExtractedProperty {
  const raw = String(text || '')
  const firstLine = raw.split('\n')[0].trim()
  const t = raw.replace(/\s+/g, ' ')
  const [aMin] = parseRange(t, AREA_UNIT)
  let area = findUnitValues(t, AREA_UNIT)[0]?.value ?? null
  if (area === null && aMin !== null) area = aMin

  const yuan = t.match(/(\d+(?:\.\d+)?)\s*元/)
  const wan = findUnitValues(t, '万(?:元)?')
  let price = wan[0]?.value ?? null
  if (price === null && yuan) price = Number(yuan[1]) / 10000

  const districts = extractDistricts(t)
  const schoolInfo = extractSchools(t)
  const localSchools = extractLocalSchools(t)
  const layouts = extractLayouts(t)
  const features = extractFeatures(t)
  const payment = extractPaymentProperty(t)
  const status = extractStatus(t)
  const housingType = extractHousingType(t)
  const elevator = extractElevator(t)
  const floorInfo = extractFloorInfo(t)
  const isTop = floorInfo.floor !== null && floorInfo.total_floors !== null
    ? floorInfo.floor === floorInfo.total_floors
    : /顶层/.test(t) ? true : null
  const isFirst = floorInfo.floor === 1 ? true : /一楼|一层/.test(t) ? true : null

  const titleMatch = t.match(/([\u4e00-\u9fa50-9A-Za-z]{4,40}?(?:小区|花园|家园|苑|府|公馆|公寓|大厦|里|园))/)
  const fallbackTitle = firstLine && firstLine.length <= 40 && !firstLine.startsWith('【') ? firstLine.replace(/[，,]$/, '') : null
  const title = titleMatch?.[1] || fallbackTitle
  const addressMatch = t.match(/地址[:：]?\s*([\u4e00-\u9fa50-9A-Za-z\-号院路街道小区]{4,60})/)
  const schoolDistrict = localSchools.length ? `${localSchools.join('')}学区` : schoolInfo.districts[0] || null
  const schoolName = (localSchools.length ? localSchools : schoolInfo.schools).join('、') || null

  const tags = uniqueStrings([
    ...districts,
    schoolDistrict || '',
    ...localSchools,
    ...layouts,
    ...features,
    housingType || '',
    elevator || '',
    floorInfo.total_floors !== null ? `${floorInfo.floor ?? '?'}/${floorInfo.total_floors}层` : '',
    status || '',
    ...payment.methods,
    area !== null ? `${area}平方米` : '',
    price !== null ? `${price}万` : '',
  ])

  const hints = collectHints([
    ['房源标题', title],
    ['所在区域', districts.length ? districts : ['忻府区（默认）']],
    ['建筑面积', area],
    ['总价', price],
    ['户型', layouts],
    ['电梯/步梯', elevator],
    ['所在层数', floorInfo.floor],
    ['所属学区', schoolDistrict],
    ['住房类型', housingType],
    ['付款方式', payment.methods],
    ['房源状态', status],
  ])

  return {
    title,
    city: /北京/.test(t) ? '北京' : /上海/.test(t) ? '上海' : /深圳/.test(t) ? '深圳' : /广州/.test(t) ? '广州' : '忻州',
    district: districts[0] || '忻府区',
    address: addressMatch?.[1] || null,
    area,
    layout: layouts[0] || null,
    total_price: price,
    school_district: schoolDistrict,
    school_name: schoolName,
    district_source: /学区信息来源[:：]\s*([^，。；,;]{2,30})/.exec(t)?.[1] || null,
    housing_type: housingType,
    elevator,
    floor: floorInfo.floor,
    total_floors: floorInfo.total_floors,
    is_top_floor: isTop,
    is_first_floor: isFirst,
    payment_methods: payment.methods,
    payment_confirmed: payment.confirmed,
    status,
    features,
    tags,
    notes: t,
    hints,
    multiHint: multiEntityHint(t),
  }
}
