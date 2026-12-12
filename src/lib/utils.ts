import * as XLSX from 'xlsx'

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/[,，\s元万平米㎡平方米]/g, ''))
  return Number.isFinite(n) ? n : null
}

export function fmtMoney(v: number | null | undefined): string {
  if (v === null || v === undefined) return '待确认'
  return `${Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 万`
}

export function fmtArea(v: number | null | undefined): string {
  if (v === null || v === undefined) return '待确认'
  return `${Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} ㎡`
}

export function fmtDate(v: string | null | undefined, withTime = false): string {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  const base = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return withTime ? `${base} ${pad(d.getHours())}:${pad(d.getMinutes())}` : base
}

export function isToday(v: string | null | undefined): boolean {
  if (!v) return false
  const d = new Date(v)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '—'
  const s = String(phone)
  if (s.length < 7) return s
  return `${s.slice(0, 3)}****${s.slice(-4)}`
}

export function makeCode(prefix: string, existing: string[]): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const head = `${prefix}-${ymd}-`
  let max = 0
  for (const c of existing) {
    if (c.startsWith(head)) {
      const n = Number(c.slice(head.length))
      if (Number.isFinite(n)) max = Math.max(max, n)
    }
  }
  return `${head}${String(max + 1).padStart(3, '0')}`
}

export function downloadRows(rows: Record<string, unknown>[], filename: string, type: 'xlsx' | 'csv' = 'xlsx') {
  const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 提示: '暂无数据' }])
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '数据')
  XLSX.writeFile(book, `${filename}.${type === 'csv' ? 'csv' : 'xlsx'}`, {
    bookType: type === 'csv' ? 'csv' : 'xlsx',
  })
}

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function pause(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function uniqueStrings(arr: Array<string | null | undefined>): string[] {
  return Array.from(new Set(arr.filter((x): x is string => !!x && String(x).trim() !== ''))).map((s) => s.trim())
}
