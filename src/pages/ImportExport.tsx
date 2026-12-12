import { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, Info,
  Trash2, ArrowRight, Table2,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Badge, Select, EmptyState, SectionTitle } from '../components/UI'
import { saveProperty, saveClient } from '../lib/supabase'
import { downloadRows, makeCode, num, uniqueStrings, cn } from '../lib/utils'
import type { Property, Client } from '../types'

type Kind = 'property' | 'client'
interface FieldDef { key: string; label: string; required?: boolean; type?: 'number' | 'array' | 'bool'; aliases: string[] }
interface Issue { row: number; field: string; message: string }

const PROPERTY_FIELDS: FieldDef[] = [
  { key: 'title', label: '房源标题', required: true, aliases: ['房源标题', '标题', '房源名称', 'name', 'title'] },
  { key: 'code', label: '房源编号', aliases: ['房源编号', '编号', 'code'] },
  { key: 'city', label: '所在城市', aliases: ['城市', '所在城市', 'city'] },
  { key: 'district', label: '所在区域', aliases: ['区域', '所在区域', '区县', '行政区', 'district'] },
  { key: 'address', label: '详细地址', aliases: ['详细地址', '地址', 'address'] },
  { key: 'area', label: '房源面积(㎡)', type: 'number', aliases: ['建筑面积', '房源面积', '面积', '面积(㎡)', '面积（平方米）', 'area'] },
  { key: 'layout', label: '户型', aliases: ['户型', '房屋户型', 'layout'] },
  { key: 'total_price', label: '房源总价(万元)', type: 'number', aliases: ['总价', '房源总价', '意向总价', '总价(万)', '总价（万元）', 'price'] },
  { key: 'school_district', label: '所属学区', aliases: ['学区', '所属学区', '学区名称', 'school'] },
  { key: 'school_name', label: '对应学校', aliases: ['学校', '对应学校', '学校名称'] },
  { key: 'district_source', label: '学区信息来源', aliases: ['学区来源', '信息来源', '来源'] },
  { key: 'district_updated_at', label: '学区更新时间', aliases: ['学区更新时间', '更新时间', '信息更新时间'] },
  { key: 'housing_type', label: '住房类型', aliases: ['住房类型', '房屋类型', '类型'] },
  { key: 'elevator', label: '电梯/步梯', aliases: ['电梯', '步梯', '电梯步梯'] },
  { key: 'floor', label: '所在层数', type: 'number', aliases: ['所在层数', '楼层', '层数'] },
  { key: 'total_floors', label: '总层数', type: 'number', aliases: ['总层数', '共几层'] },
  { key: 'is_top_floor', label: '是否顶层', type: 'bool', aliases: ['是否顶层', '顶层'] },
  { key: 'is_first_floor', label: '是否一层', type: 'bool', aliases: ['是否一层', '一层', '一楼'] },
  { key: 'payment_methods', label: '付款方式', type: 'array', aliases: ['付款方式', '支持付款', '付款'] },
  { key: 'payment_confirmed', label: '付款已确认', type: 'bool', aliases: ['付款确认', '付款已确认'] },
  { key: 'status', label: '房源状态', aliases: ['状态', '房源状态', 'status'] },
  { key: 'features', label: '房源特色', type: 'array', aliases: ['特色', '房源特色', '房屋特色'] },
  { key: 'tags', label: '标签', type: 'array', aliases: ['标签', '房源标签', 'tags'] },
  { key: 'notes', label: '备注', aliases: ['备注', '说明', 'notes'] },
]

const CLIENT_FIELDS: FieldDef[] = [
  { key: 'name', label: '客户姓名', required: true, aliases: ['客户姓名', '姓名', '称呼', 'name'] },
  { key: 'code', label: '客户编号', aliases: ['客户编号', '编号', 'code'] },
  { key: 'phone', label: '联系方式', aliases: ['电话', '手机', '联系方式', '手机号', 'phone'] },
  { key: 'budget_min', label: '最低预算(万)', type: 'number', aliases: ['最低预算', '预算下限', '预算下限(万)', 'budget_min'] },
  { key: 'budget_max', label: '最高预算(万)', type: 'number', aliases: ['预算', '意向总价', '最高预算', '预算上限', 'budget_max'] },
  { key: 'area_min', label: '最小面积(㎡)', type: 'number', aliases: ['最小面积', '面积下限', 'area_min'] },
  { key: 'area_max', label: '最大面积(㎡)', type: 'number', aliases: ['需求面积', '最大面积', '面积上限', 'area_max'] },
  { key: 'intent_districts', label: '意向区域', type: 'array', aliases: ['意向区域', '区域', '意向区县'] },
  { key: 'intent_school_districts', label: '意向学区', type: 'array', aliases: ['意向学区', '学区'] },
  { key: 'intent_schools', label: '意向学校', type: 'array', aliases: ['意向学校', '学校'] },
  { key: 'accept_other_districts', label: '接受其他学区', type: 'bool', aliases: ['接受其他学区', '接受其他区域'] },
  { key: 'housing_preference', label: '住房类型需求', aliases: ['住房类型需求', '住房类型', '房屋类型'] },
  { key: 'elevator_preference', label: '电梯步梯要求', aliases: ['电梯要求', '电梯步梯要求', '电梯', '步梯'] },
  { key: 'floor_min', label: '意向最低层数', type: 'number', aliases: ['意向最低层数', '最低楼层', '楼层下限'] },
  { key: 'floor_max', label: '意向最高层数', type: 'number', aliases: ['意向最高层数', '最高楼层', '楼层上限'] },
  { key: 'accept_top_floor', label: '接受顶层', type: 'bool', aliases: ['接受顶层', '是否接受顶层'] },
  { key: 'accept_first_floor', label: '接受一层', type: 'bool', aliases: ['接受一层', '接受一楼', '是否接受一层'] },
  { key: 'payment_preference', label: '付款方式偏好', aliases: ['付款方式', '付款偏好', '付款'] },
  { key: 'layout_preference', label: '户型需求', type: 'array', aliases: ['户型需求', '户型', '意向户型'] },
  { key: 'purchase_timing', label: '购房时间', aliases: ['购房时间', '入住时间', '时间点'] },
  { key: 'feature_preferences', label: '特色偏好', type: 'array', aliases: ['特色偏好', '房屋特色', '偏好'] },
  { key: 'tags', label: '需求标签', type: 'array', aliases: ['标签', '需求标签', 'tags'] },
  { key: 'status', label: '客户状态', aliases: ['状态', '客户状态', 'status'] },
  { key: 'notes', label: '备注', aliases: ['备注', '说明', 'notes'] },
]

function autoMap(fields: FieldDef[], headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const f of fields) {
    const hit = headers.find((h) => f.aliases.some((a) => h.trim().toLowerCase() === a.toLowerCase()))
      || headers.find((h) => f.aliases.some((a) => h.includes(a) || a.includes(h.trim())))
    if (hit) map[f.key] = hit
  }
  return map
}

function convert(v: unknown, field: FieldDef): unknown {
  if (v === undefined || v === null || v === '') return field.type === 'array' ? [] : null
  if (field.type === 'number') return num(v)
  if (field.type === 'array') return uniqueStrings(String(v).split(/[、,，;；\/|]/).map((s) => s.trim()))
  if (field.type === 'bool') return /是|yes|true|已确认|1/i.test(String(v))
  return String(v).trim()
}

export function ImportExport() {
  const { properties, clients, refresh, toast, confirm, payload } = useStore()
  const [tab, setTab] = useState<'import' | 'export'>(payload.tab ? 'import' : 'import')
  const [kind, setKind] = useState<Kind>(payload.tab === 'client' ? 'client' : 'property')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [map, setMap] = useState<Record<string, string>>({})
  const [fileName, setFileName] = useState('')
  const [skipErrors, setSkipErrors] = useState(true)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const fields = kind === 'property' ? PROPERTY_FIELDS : CLIENT_FIELDS

  const loadFile = async (file?: File) => {
    if (!file) return
    try {
      const data = await file.arrayBuffer()
      const book = XLSX.read(data, { type: 'array' })
      const sheet = book.Sheets[book.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
      if (!json.length) { toast('文件中没有数据行', 'error'); return }
      const hs = Object.keys(json[0])
      setHeaders(hs); setRows(json); setFileName(file.name)
      setMap(autoMap(fields, hs))
      toast(`已读取 ${json.length} 行数据，请核对字段映射`)
    } catch (e) { toast(`文件解析失败：${(e as Error).message}`, 'error') }
  }

  const converted = useMemo(() => rows.map((r) => {
    const out: Record<string, unknown> = {}
    for (const f of fields) {
      const header = map[f.key]
      out[f.key] = header ? convert(r[header], f) : (f.type === 'array' ? [] : null)
    }
    return out
  }), [rows, map, fields])

  const issues = useMemo(() => {
    const list: Issue[] = []
    const existing = kind === 'property' ? properties : clients
    converted.forEach((row, i) => {
      for (const f of fields) {
        if (f.required && (row[f.key] === null || row[f.key] === '')) {
          list.push({ row: i + 1, field: f.label, message: `第 ${i + 1} 行缺少必填字段「${f.label}」` })
        }
        if (f.type === 'number' && row[f.key] !== null && typeof row[f.key] !== 'number') {
          list.push({ row: i + 1, field: f.label, message: `第 ${i + 1} 行「${f.label}」格式不正确：${String((rows[i]?.[map[f.key]] ?? ''))}` })
        }
      }
      const titleKey = kind === 'property' ? 'title' : 'name'
      const name = String(row[titleKey] ?? '')
      const dupInFile = converted.findIndex((x, j) => j < i && String(x[titleKey] ?? '') === name)
      if (name && dupInFile >= 0) list.push({ row: i + 1, field: '重复', message: `第 ${i + 1} 行与第 ${dupInFile + 1} 行数据重复` })
      const dupInDb = existing.some((x) => (kind === 'property' ? (x as Property).title : (x as Client).name) === name)
      if (name && dupInDb) list.push({ row: i + 1, field: '重复', message: `第 ${i + 1} 行「${name}」在系统中已存在` })
    })
    return list
  }, [converted, rows, map, fields, kind, properties, clients])

  const errorRows = new Set(issues.map((i) => i.row))
  const validRows = converted.filter((_, i) => !skipErrors || !errorRows.has(i + 1))

  const doImport = async () => {
    if (!validRows.length) { toast('没有可导入的数据', 'error'); return }
    if (!await confirm('确认导入', `将导入 ${validRows.length} 条${kind === 'property' ? '房源' : '客户'}数据，确定继续吗？`)) return
    setImporting(true)
    try {
      if (kind === 'property') {
        const codes = properties.map((p) => p.code)
        for (const r of validRows) {
          const code = String(r.code || '').trim() || makeCode('FY', codes)
          codes.push(code)
          await saveProperty({
            ...(r as unknown as Partial<Property>),
            code,
            status: (r.status as Property['status']) || '在售',
            payment_methods: (r.payment_methods as string[]) || [],
            features: (r.features as string[]) || [],
            tags: (r.tags as string[]) || [],
            is_top_floor: r.is_top_floor === null || r.is_top_floor === undefined
              ? (r.floor !== null && r.total_floors !== null && r.floor === r.total_floors)
              : Boolean(r.is_top_floor),
            is_first_floor: r.is_first_floor === null || r.is_first_floor === undefined
              ? r.floor === 1 : Boolean(r.is_first_floor),
            payment_confirmed: Boolean(r.payment_confirmed),
          })
        }
      } else {
        const codes = clients.map((c) => c.code)
        for (const r of validRows) {
          const code = String(r.code || '').trim() || makeCode('KH', codes)
          codes.push(code)
          await saveClient({
            ...(r as unknown as Partial<Client>),
            code,
            status: (r.status as Client['status']) || '待跟进',
            payment_preference: (r.payment_preference as Client['payment_preference']) || '尚未确定',
            intent_districts: (r.intent_districts as string[]) || [],
            intent_school_districts: (r.intent_school_districts as string[]) || [],
            tags: (r.tags as string[]) || [],
          })
        }
      }
      await refresh(); toast(`成功导入 ${validRows.length} 条数据`)
      setRows([]); setHeaders([]); setMap({}); setFileName('')
    } catch (e) { toast(`导入失败：${(e as Error).message}`, 'error') }
    finally { setImporting(false) }
  }

  const downloadTemplate = () => {
    const fields2 = fields
    const sample: Record<string, string> = {}
    fields2.forEach((f) => { sample[f.label] = f.required ? '必填示例' : '' })
    if (kind === 'property') { sample['房源标题'] = '示例：海淀三居学区房'; sample['建筑面积'] = '120'; sample['总价'] = '650' }
    else { sample['客户姓名'] = '示例：张先生'; sample['预算'] = '700'; sample['需求面积'] = '120' }
    downloadRows([sample], kind === 'property' ? '房源导入模板' : '客户导入模板', 'xlsx')
    toast('模板已下载')
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit">
        <button onClick={() => setTab('import')} className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium', tab === 'import' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}><Upload className="h-3.5 w-3.5" />批量导入</button>
        <button onClick={() => setTab('export')} className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium', tab === 'export' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}><Download className="h-3.5 w-3.5" />数据导出</button>
      </div>

      {tab === 'export' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            { title: '导出房源数据', desc: `当前共 ${properties.length} 套房源，包含基础信息、学区、付款方式、标签等完整字段`, icon: FileSpreadsheet, action: (t: 'xlsx' | 'csv') => { downloadRows(properties.map((p) => ({ 房源编号: p.code, 房源标题: p.title, 区域: p.district, 面积: p.area, 总价万元: p.total_price, 住房类型: p.housing_type, 电梯步梯: p.elevator, 所在层数: p.floor, 总层数: p.total_floors, 顶层: p.is_top_floor ? '是' : '否', 一层: p.is_first_floor ? '是' : '否', 学区: p.school_district, 对应学校: p.school_name, 付款方式: p.payment_methods.join('、'), 状态: p.status, 标签: p.tags.join('、') })), '房源数据', t); toast('导出完成') } },
            { title: '导出客户数据', desc: `当前共 ${clients.length} 位客户，包含预算、面积、学区需求、付款偏好、标签等字段`, icon: Table2, action: (t: 'xlsx' | 'csv') => { downloadRows(clients.map((c) => ({ 客户编号: c.code, 客户姓名: c.name, 电话: c.phone, 最低预算: c.budget_min, 最高预算: c.budget_max, 意向区域: c.intent_districts.join('、'), 意向学区: c.intent_school_districts.join('、'), 意向学校: c.intent_schools.join('、'), 住房类型需求: c.housing_preference, 电梯要求: c.elevator_preference, 最低楼层: c.floor_min, 最高楼层: c.floor_max, 接受顶层: c.accept_top_floor === null ? '' : c.accept_top_floor ? '是' : '否', 接受一层: c.accept_first_floor === null ? '' : c.accept_first_floor ? '是' : '否', 付款偏好: c.payment_preference, 状态: c.status, 标签: c.tags.join('、') })), '客户数据', t); toast('导出完成') } },
          ].map((card) => {
            const Icon = card.icon
            return (
              <div key={card.title} className="card-base p-5">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
                  <div><p className="text-sm font-semibold text-slate-800">{card.title}</p><p className="mt-0.5 text-[11px] text-slate-400">{card.desc}</p></div></div>
                <div className="mt-4 flex gap-2"><Button variant="primary" onClick={() => card.action('xlsx')}><Download className="h-4 w-4" />Excel (.xlsx)</Button><Button onClick={() => card.action('csv')}>CSV (.csv)</Button></div>
              </div>
            )
          })}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
              <button onClick={() => { setKind('property'); setRows([]); setMap(autoMap(PROPERTY_FIELDS, headers)) }} className={cn('rounded-md px-3 py-1.5 text-xs font-medium', kind === 'property' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}>导入房源</button>
              <button onClick={() => { setKind('client'); setRows([]); setMap(autoMap(CLIENT_FIELDS, headers)) }} className={cn('rounded-md px-3 py-1.5 text-xs font-medium', kind === 'client' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}>导入客户</button>
            </div>
            <Button variant="outline" onClick={downloadTemplate}><Download className="h-4 w-4" />下载导入模板</Button>
          </div>

          <div className="card-base p-6">
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { void loadFile(e.target.files?.[0]); e.target.value = '' }} />
            <button onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 transition hover:border-brand-400 hover:bg-brand-50/40">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-card"><Upload className="h-6 w-6 text-brand-600" /></span>
              <span className="text-sm font-medium text-slate-700">点击选择 Excel 或 CSV 文件</span>
              <span className="text-xs text-slate-400">支持 .xlsx / .xls / .csv，首行需为字段名</span>
            </button>
            {fileName && <p className="mt-3 flex items-center gap-2 text-xs text-slate-600"><FileSpreadsheet className="h-4 w-4 text-emerald-600" />{fileName} · {rows.length} 行数据 <button onClick={() => { setRows([]); setHeaders([]); setFileName('') }} className="ml-2 text-red-500 hover:underline">移除</button></p>}
          </div>

          {rows.length > 0 && (
            <>
              <div className="card-base p-5">
                <SectionTitle title="第一步：字段映射" extra={<span className="text-[11px] text-slate-400">已根据列名自动匹配，可手动调整</span>} />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {fields.map((f) => (
                    <div key={f.key} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 text-[11px] text-slate-600">{f.label}{f.required && <span className="text-red-500">*</span>}</span>
                      <Select value={map[f.key] || ''} onChange={(e) => setMap((m) => ({ ...m, [f.key]: e.target.value }))} className="h-8 py-1 text-xs">
                        <option value="">不导入</option>
                        {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                      </Select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-base p-5">
                <SectionTitle title="第二步：数据预览与校验" extra={<Badge color={issues.length ? 'red' : 'green'}>{issues.length ? `${issues.length} 个问题` : '校验通过'}</Badge>} />
                {issues.length > 0 && (
                  <div className="mb-4 max-h-32 overflow-y-auto rounded-lg border border-red-100 bg-red-50 p-3">
                    {issues.slice(0, 30).map((iss, i) => <p key={i} className="flex items-center gap-1.5 text-[11px] leading-5 text-red-700"><AlertTriangle className="h-3 w-3 shrink-0" />{iss.message}</p>)}
                    {issues.length > 30 && <p className="text-[11px] text-red-500">还有 {issues.length - 30} 个问题未显示…</p>}
                  </div>
                )}
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[720px] text-xs">
                    <thead><tr className="bg-slate-50">
                      <th className="th-base w-12">#</th>
                      {fields.filter((f) => map[f.key]).map((f) => <th key={f.key} className="th-base">{f.label}</th>)}
                      <th className="th-base">校验</th>
                    </tr></thead>
                    <tbody>
                      {rows.slice(0, 8).map((_, i) => (
                        <tr key={i} className={cn(errorRows.has(i + 1) && 'bg-red-50/50')}>
                          <td className="td-base text-slate-400">{i + 1}</td>
                          {fields.filter((f) => map[f.key]).map((f) => {
                            const v = converted[i]?.[f.key]
                            return <td key={f.key} className="td-base max-w-[180px] truncate">{Array.isArray(v) ? v.join('、') : String(v ?? '—')}</td>
                          })}
                          <td className="td-base">{errorRows.has(i + 1) ? <Badge color="red">有问题</Badge> : <Badge color="green">正常</Badge>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11px] text-slate-400">仅预览前 8 行，共 {rows.length} 行</p>
              </div>

              <div className="card-base flex flex-wrap items-center gap-3 p-5">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={skipErrors} onChange={(e) => setSkipErrors(e.target.checked)} />
                  跳过存在问题的行（共 {validRows.length} 行可导入）
                </label>
                <div className="ml-auto flex gap-2">
                  <Button onClick={() => { setRows([]); setHeaders([]); setFileName('') }}><Trash2 className="h-4 w-4" />取消</Button>
                  <Button variant="primary" loading={importing} onClick={() => void doImport()} disabled={!validRows.length}><CheckCircle2 className="h-4 w-4" />确认导入 {validRows.length} 条</Button>
                </div>
              </div>
            </>
          )}

          {!rows.length && (
            <div className="card-base">
              <EmptyState title="尚未选择文件" description="导入前会展示字段映射和数据预览，并检查必填项、格式与重复数据" action={<Button size="sm" variant="outline" onClick={downloadTemplate}>下载标准模板 <ArrowRight className="h-4 w-4" /></Button>} />
            </div>
          )}
        </>
      )}
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400"><Info className="h-3.5 w-3.5" />导入数据会直接写入数据库；建议先用少量数据测试字段映射。</p>
    </div>
  )
}
