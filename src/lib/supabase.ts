import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type {
  TagDef, Client, Property, MatchRecord, FollowUp,
} from '../types'
import { uid } from './utils'

const URL = String(import.meta.env.VITE_SUPABASE_URL || '')
const KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '')
const BUCKET = String(import.meta.env.VITE_SUPABASE_BUCKET || 'property-images')

export const isSupabaseConfigured =
  !!URL && !!KEY && !URL.includes('your-project') && !KEY.includes('your-anon')

export let storageMode: 'cloud' | 'local' = isSupabaseConfigured ? 'cloud' : 'local'

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(URL, KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null

let localOverride = false
export function forceLocalMode() { localOverride = true; storageMode = 'local' }
export function isLocalMode() { return localOverride || !supabase }
const cloudReady = () => !!supabase && !localOverride

// ---------------- 本地持久化（未配置 Supabase 时保证系统完整可用） ----------------
const PREFIX = 'fangyuan-zhipei:'
function localRead<T>(table: string): T[] {
  try {
    const raw = localStorage.getItem(PREFIX + table)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}
function localWrite<T>(table: string, rows: T[]) {
  localStorage.setItem(PREFIX + table, JSON.stringify(rows))
  window.dispatchEvent(new CustomEvent('fzpt-data-change', { detail: table }))
}
function localUpsert<T extends { id: string; created_at?: string }>(table: string, row: T): T {
  const rows = localRead<T>(table)
  const next: T = {
    ...row,
    created_at: row.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  } as T
  const i = rows.findIndex((r) => r.id === row.id)
  if (i >= 0) rows[i] = next
  else rows.unshift(next)
  localWrite(table, rows)
  return next
}
function localRemove(table: string, id: string) {
  localWrite(table, localRead<{ id: string }>(table).filter((r) => r.id !== id))
}

async function cloudList<T>(table: string, order = 'created_at'): Promise<T[]> {
  const s = supabase
  if (!s || !cloudReady()) return []
  const { data, error } = await s.from(table).select('*').order(order, { ascending: false })
  if (error) throw error
  return (data || []) as T[]
}
async function cloudUpsert<T extends Record<string, unknown>>(table: string, row: T): Promise<void> {
  const s = supabase
  if (!s || !cloudReady()) return
  const { error } = await s.from(table).upsert(row)
  if (error) throw error
}
async function cloudRemove(table: string, id: string): Promise<void> {
  const s = supabase
  if (!s || !cloudReady()) return
  const { error } = await s.from(table).delete().eq('id', id)
  if (error) throw error
}

// ---------------- 房源 ----------------
export async function listProperties(): Promise<Property[]> {
  if (cloudReady()) return cloudList<Property>('properties')
  return localRead<Property>('properties')
}
export async function saveProperty(row: Partial<Property> & { id?: string }): Promise<Property> {
  const now = new Date().toISOString()
  const full = {
    id: row.id || uid(),
    code: row.code || '',
    title: row.title || '未命名房源',
    city: row.city ?? '忻州',
    district: row.district ?? '忻府区',
    address: row.address ?? null,
    area: row.area ?? null,
    layout: row.layout ?? null,
    total_price: row.total_price ?? null,
    school_district: row.school_district ?? null,
    school_name: row.school_name ?? null,
    district_source: row.district_source ?? null,
    district_updated_at: row.district_updated_at ?? null,
    housing_type: row.housing_type ?? null,
    elevator: row.elevator ?? null,
    floor: row.floor ?? null,
    total_floors: row.total_floors ?? null,
    is_top_floor: row.is_top_floor ?? (row.floor !== null && row.total_floors !== null && row.floor === row.total_floors),
    is_first_floor: row.is_first_floor ?? (row.floor === 1),
    payment_methods: row.payment_methods || [],
    payment_confirmed: row.payment_confirmed ?? false,
    status: row.status || '在售',
    features: row.features || [],
    tags: row.tags || [],
    notes: row.notes ?? null,
    image_url: row.image_url ?? null,
    created_at: row.created_at || now,
    updated_at: now,
  } as Property
  if (cloudReady()) await cloudUpsert('properties', full as unknown as Record<string, unknown>)
  else localUpsert('properties', full)
  return full
}
export async function removeProperty(id: string) {
  if (cloudReady()) await cloudRemove('properties', id)
  else localRemove('properties', id)
}
export async function batchPropertyStatus(ids: string[], status: string) {
  if (cloudReady() && supabase) {
    const { error } = await supabase.from('properties').update({ status }).in('id', ids)
    if (error) throw error
  } else {
    const rows = localRead<Property>('properties')
    rows.forEach((r) => { if (ids.includes(r.id)) r.status = status as Property['status'] })
    localWrite('properties', rows)
  }
}

// ---------------- 客户 ----------------
export async function listClients(): Promise<Client[]> {
  if (cloudReady()) return cloudList<Client>('clients')
  return localRead<Client>('clients')
}
export async function saveClient(row: Partial<Client> & { id?: string }): Promise<Client> {
  const now = new Date().toISOString()
  const full = {
    id: row.id || uid(),
    code: row.code || '',
    name: row.name || '未命名客户',
    phone: row.phone ?? null,
    budget_min: row.budget_min ?? null,
    budget_max: row.budget_max ?? null,
    area_min: row.area_min ?? null,
    area_max: row.area_max ?? null,
    intent_districts: row.intent_districts || [],
    intent_school_districts: row.intent_school_districts || [],
    intent_schools: row.intent_schools || [],
    accept_other_districts: row.accept_other_districts ?? false,
    housing_preference: row.housing_preference || '不限',
    elevator_preference: row.elevator_preference || '不限',
    floor_min: row.floor_min ?? null,
    floor_max: row.floor_max ?? null,
    accept_top_floor: row.accept_top_floor ?? null,
    accept_first_floor: row.accept_first_floor ?? null,
    payment_preference: row.payment_preference || '尚未确定',
    layout_preference: row.layout_preference || [],
    purchase_timing: row.purchase_timing ?? null,
    feature_preferences: row.feature_preferences || [],
    tags: row.tags || [],
    notes: row.notes ?? null,
    status: row.status || '待跟进',
    last_follow_up_at: row.last_follow_up_at ?? null,
    created_at: row.created_at || now,
    updated_at: now,
  } as Client
  if (cloudReady()) await cloudUpsert('clients', full as unknown as Record<string, unknown>)
  else localUpsert('clients', full)
  return full
}
export async function removeClient(id: string) {
  if (cloudReady()) await cloudRemove('clients', id)
  else localRemove('clients', id)
}
export async function batchClientStatus(ids: string[], status: string) {
  if (cloudReady() && supabase) {
    const { error } = await supabase.from('clients').update({ status }).in('id', ids)
    if (error) throw error
  } else {
    const rows = localRead<Client>('clients')
    rows.forEach((r) => { if (ids.includes(r.id)) r.status = status as Client['status'] })
    localWrite('clients', rows)
  }
}

// ---------------- 标签 ----------------
async function listTags(table: 'property_tags' | 'client_tags'): Promise<TagDef[]> {
  if (cloudReady() && supabase) {
    const { data, error } = await supabase.from(table).select('*').order('created_at', { ascending: false })
    if (error) throw error
    return (data || []) as TagDef[]
  }
  return localRead<TagDef>(table)
}
export const listPropertyTags = () => listTags('property_tags')
export const listClientTags = () => listTags('client_tags')

async function saveTag(table: 'property_tags' | 'client_tags', row: Partial<TagDef>): Promise<TagDef> {
  const full: TagDef = {
    id: row.id || uid(),
    name: row.name || '未命名标签',
    color: row.color || (table === 'property_tags' ? '#2563eb' : '#0d9488'),
    created_at: row.created_at || new Date().toISOString(),
  }
  if (cloudReady()) await cloudUpsert(table, full as unknown as Record<string, unknown>)
  else localUpsert(table, full)
  return full
}
export const savePropertyTag = (row: Partial<TagDef>) => saveTag('property_tags', row)
export const saveClientTag = (row: Partial<TagDef>) => saveTag('client_tags', row)

async function removeTag(table: 'property_tags' | 'client_tags', id: string) {
  if (cloudReady()) await cloudRemove(table, id)
  else localRemove(table, id)
}
export const removePropertyTag = (id: string) => removeTag('property_tags', id)
export const removeClientTag = (id: string) => removeTag('client_tags', id)

// ---------------- 匹配记录 ----------------
export async function listMatchRecords(): Promise<MatchRecord[]> {
  if (cloudReady()) return cloudList<MatchRecord>('matching_records')
  return localRead<MatchRecord>('matching_records')
}
export async function addMatchRecord(row: Omit<MatchRecord, 'id' | 'created_at'>) {
  const full: MatchRecord = { ...row, id: uid(), created_at: new Date().toISOString() }
  if (cloudReady()) {
    if (cloudReady()) await cloudUpsert('matching_records', full as unknown as Record<string, unknown>)
  } else {
    const rows = localRead<MatchRecord>('matching_records')
    localWrite('matching_records', [full, ...rows].slice(0, 300))
  }
  return full
}
export async function clearMatchRecords() {
  if (cloudReady() && supabase) {
    const { error } = await supabase.from('matching_records').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    if (error) throw error
  } else localWrite('matching_records', [])
}

// ---------------- 跟进记录 ----------------
export async function listFollowUps(clientId?: string): Promise<FollowUp[]> {
  let rows = cloudReady() ? await cloudList<FollowUp>('follow_up_records') : localRead<FollowUp>('follow_up_records')
  if (clientId) rows = rows.filter((r) => r.client_id === clientId)
  return rows
}
export async function addFollowUp(clientId: string, content: string) {
  const row: FollowUp = { id: uid(), client_id: clientId, content, created_at: new Date().toISOString() }
  if (cloudReady()) await cloudUpsert('follow_up_records', row as unknown as Record<string, unknown>)
  else {
    const rows = localRead<FollowUp>('follow_up_records')
    localWrite('follow_up_records', [row, ...rows])
  }
  return row
}
export async function removeFollowUp(id: string) {
  if (cloudReady()) await cloudRemove('follow_up_records', id)
  else localRemove('follow_up_records', id)
}

// ---------------- 图片上传 ----------------
export async function uploadPropertyImage(file: File): Promise<string> {
  if (!cloudReady()) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('图片读取失败'))
      reader.readAsDataURL(file)
    })
  }
  const s = supabase
  if (!s) throw new Error('存储未配置')
  const ext = file.name.split('.').pop() || 'jpg'
  const path = `${Date.now()}-${uid()}.${ext}`
  const { error } = await s.storage.from(BUCKET).upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = s.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export async function deletePropertyImage(url: string) {
  const s = supabase
  if (!s || !cloudReady() || !url.includes(BUCKET)) return
  const path = url.split(`/${BUCKET}/`).pop()
  if (!path) return
  await s.storage.from(BUCKET).remove([path])
}
