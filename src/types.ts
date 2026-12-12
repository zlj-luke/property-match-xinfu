export type PropertyStatus = '在售' | '已成交' | '暂停售卖'
export type ClientStatus = '待跟进' | '跟进中' | '已成交' | '暂缓'
export type PaymentPreference = '全款' | '贷款' | '均可' | '尚未确定'
export type HousingType = '改善性住房' | '学区房' | '普通住宅'
export type ElevatorType = '电梯' | '步梯'
export type ElevatorPreference = '电梯' | '步梯' | '不限'
export type HousingPreference = '改善性住房' | '学区房' | '不限'
export type TagType = '房源' | '客户' | '自定义'

export interface Property {
  id: string
  code: string
  title: string
  city: string | null
  district: string | null
  address: string | null
  area: number | null
  layout: string | null
  total_price: number | null
  school_district: string | null
  school_name: string | null
  district_source: string | null
  district_updated_at: string | null
  housing_type: HousingType | null
  elevator: ElevatorType | null
  floor: number | null
  total_floors: number | null
  is_top_floor: boolean | null
  is_first_floor: boolean | null
  payment_methods: string[]
  payment_confirmed: boolean
  status: PropertyStatus
  features: string[]
  tags: string[]
  notes: string | null
  image_url: string | null
  created_at: string
  updated_at: string
}

export interface Client {
  id: string
  code: string
  name: string
  phone: string | null
  budget_min: number | null
  budget_max: number | null
  area_min: number | null
  area_max: number | null
  intent_districts: string[]
  intent_school_districts: string[]
  intent_schools: string[]
  accept_other_districts: boolean
  housing_preference: HousingPreference
  elevator_preference: ElevatorPreference
  floor_min: number | null
  floor_max: number | null
  accept_top_floor: boolean | null
  accept_first_floor: boolean | null
  payment_preference: PaymentPreference
  layout_preference: string[]
  purchase_timing: string | null
  feature_preferences: string[]
  tags: string[]
  notes: string | null
  status: ClientStatus
  last_follow_up_at: string | null
  created_at: string
  updated_at: string
}

export interface TagDef {
  id: string
  name: string
  color: string
  created_at: string
}

export interface MatchRecord {
  id: string
  direction: 'client_to_property' | 'property_to_client'
  client_id: string | null
  property_id: string | null
  client_name: string | null
  property_title: string | null
  score: number
  level: string
  reasons: string[]
  mismatches: string[]
  pending: string[]
  created_at: string
}

export interface FollowUp {
  id: string
  client_id: string
  content: string
  created_at: string
}

export interface MatchWeights {
  price: number
  area: number
  school: number
  housingType: number
  elevator: number
  floor: number
  topFloor: number
  firstFloor: number
  payment: number
  district: number
  layout: number
}

export interface MatchDetail {
  key: string
  label: string
  earned: number
  max: number
  ok: boolean
  pending: boolean
  skipped: boolean
  message: string
}

export type MatchLevel = '高度匹配' | '较高匹配' | '可考虑' | '不符合核心条件'

export interface MatchResult {
  id: string
  title: string
  subtitle: string
  score: number
  level: MatchLevel
  hardFail: boolean
  details: MatchDetail[]
  reasons: string[]
  mismatches: string[]
  pending: string[]
  property?: Property
  client?: Client
}

export interface ExtractedClient {
  name: string | null
  phone: string | null
  budget_min: number | null
  budget_max: number | null
  area_min: number | null
  area_max: number | null
  intent_districts: string[]
  intent_school_districts: string[]
  intent_schools: string[]
  accept_other_districts: boolean | null
  housing_preference: HousingPreference | null
  elevator_preference: ElevatorPreference | null
  floor_min: number | null
  floor_max: number | null
  accept_top_floor: boolean | null
  accept_first_floor: boolean | null
  payment_preference: PaymentPreference | null
  layout_preference: string[]
  purchase_timing: string | null
  feature_preferences: string[]
  tags: string[]
  notes: string | null
  hints: string[]
  multiHint: string | null
}

export interface ExtractedProperty {
  title: string | null
  city: string | null
  district: string | null
  address: string | null
  area: number | null
  layout: string | null
  total_price: number | null
  school_district: string | null
  school_name: string | null
  district_source: string | null
  housing_type: HousingType | null
  elevator: ElevatorType | null
  floor: number | null
  total_floors: number | null
  is_top_floor: boolean | null
  is_first_floor: boolean | null
  payment_methods: string[]
  payment_confirmed: boolean | null
  status: PropertyStatus | null
  features: string[]
  tags: string[]
  notes: string | null
  hints: string[]
  multiHint: string | null
}

export type Extracted = ExtractedClient | ExtractedProperty
