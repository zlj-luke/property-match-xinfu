import React, { useMemo, useState } from 'react'
import {
  Sparkles, Wand2, Loader2, Save, Edit3, Trash2, Target, CheckCircle2, AlertTriangle,
  HelpCircle, ArrowUpDown, X, Plus, Phone, MapPin, School, Wallet, Ruler, CalendarDays,
} from 'lucide-react'
import type { Client, Property, MatchResult } from '../types'
import { Button, Modal, Drawer, Badge, Field, Textarea, Select, EmptyState, ProgressBar, SectionTitle } from './UI'
import { PropertyEditor, ClientEditor } from './Editors'
import { HouseIcon, PersonIcon } from './Illustrations'
import {
  saveProperty, saveClient, removeProperty, removeClient, addMatchRecord, addFollowUp,
  listFollowUps, removeFollowUp,
} from '../lib/supabase'
import { parseClientText, parsePropertyText } from '../lib/nlp'
import { matchPropertiesForClient, matchClientsForProperty, LEVEL_STYLE } from '../lib/matcher'
import { useStore } from '../lib/store'
import { cn, fmtMoney, fmtArea, fmtDate, maskPhone, makeCode, pause } from '../lib/utils'

// ---------------- 房源表单 ----------------
export function PropertyFormModal({ row, onClose }: { row?: Property; onClose: () => void }) {
  const { properties, refresh, toast } = useStore()
  const [value, setValue] = useState<Partial<Property>>(row ? { ...row } : { status: '在售', city: '忻州', district: '忻府区', payment_methods: [], payment_confirmed: false })
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!value.title?.trim()) { toast('请填写房源标题', 'error'); return }
    setSaving(true)
    try {
      const saved = await saveProperty({ ...value, code: value.code?.trim() || makeCode('FY', properties.map((p) => p.code)) })
      await refresh(); toast(row ? '房源已更新' : '房源已新增')
      onClose()
      if (!row) window.dispatchEvent(new CustomEvent('fzpt-open-property', { detail: saved }))
    } catch (e) { toast(`保存失败：${(e as Error).message}`, 'error') }
    finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onClose} title={row ? '编辑房源' : '新增房源'} subtitle="带 * 为必填项，未识别字段可选择保留为空（待确认）"
      size="lg" footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" loading={saving} onClick={() => void submit()}><Save className="h-4 w-4" />确认保存</Button></>}>
      <PropertyEditor value={value} onChange={setValue} />
    </Modal>
  )
}

// ---------------- 客户表单 ----------------
export function ClientFormModal({ row, onClose }: { row?: Client; onClose: () => void }) {
  const { clients, refresh, toast } = useStore()
  const [value, setValue] = useState<Partial<Client>>(row ? { ...row } : { status: '待跟进', payment_preference: '尚未确定', housing_preference: '不限', elevator_preference: '不限', intent_districts: ['忻府区'] })
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!value.name?.trim()) { toast('请填写客户姓名或称呼', 'error'); return }
    setSaving(true)
    try {
      const saved = await saveClient({ ...value, code: value.code?.trim() || makeCode('KH', clients.map((c) => c.code)) })
      await refresh(); toast(row ? '客户已更新' : '客户已新增')
      onClose()
      if (!row) window.dispatchEvent(new CustomEvent('fzpt-open-client', { detail: saved }))
    } catch (e) { toast(`保存失败：${(e as Error).message}`, 'error') }
    finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onClose} title={row ? '编辑客户' : '新增客户'} subtitle="客户付款偏好与房源实际接受的付款方式分别记录"
      size="lg" footer={<><Button onClick={onClose}>取消</Button><Button variant="primary" loading={saving} onClick={() => void submit()}><Save className="h-4 w-4" />确认保存</Button></>}>
      <ClientEditor value={value} onChange={setValue} />
    </Modal>
  )
}

// ---------------- AI 智能录入 ----------------
export function AiImportModal({ kind, onClose }: { kind: 'property' | 'client'; onClose: () => void }) {
  const { properties, clients, refresh, toast, setModal } = useStore()
  const [text, setText] = useState('')
  const [step, setStep] = useState<'input' | 'review'>('input')
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pValue, setPValue] = useState<Partial<Property>>({})
  const [cValue, setCValue] = useState<Partial<Client>>({})
  const [hints, setHints] = useState<string[]>([])
  const [multiHint, setMultiHint] = useState<string | null>(null)

  const sample = kind === 'client'
    ? '客户预算50万到55万，想买忻府区二小六中学区房，需要步梯，最好3到5层，不要顶层，可以贷款，两居室就行。'
    : '食品厂宿舍，二小六中地暖房\n【居室】2室2厅1卫\n【面积】81平\n【楼层】3/6层\n【装修】精装修\n【价格】53.8万\n南北大通透，房本满五小税，支持分期，家具家电齐全，院内方便停车，拎包入住！'

  const parse = async () => {
    if (!text.trim()) { toast('请先粘贴一段房源或客户描述', 'error'); return }
    setParsing(true)
    await pause(700)
    try {
      if (kind === 'client') {
        const r = parseClientText(text)
        setCValue({
          name: r.name || '', phone: r.phone || '', budget_min: r.budget_min, budget_max: r.budget_max,
          area_min: r.area_min, area_max: r.area_max, intent_districts: r.intent_districts,
          intent_school_districts: r.intent_school_districts, intent_schools: r.intent_schools,
          accept_other_districts: r.accept_other_districts ?? false,
          housing_preference: r.housing_preference || '不限', elevator_preference: r.elevator_preference || '不限',
          floor_min: r.floor_min, floor_max: r.floor_max,
          accept_top_floor: r.accept_top_floor, accept_first_floor: r.accept_first_floor,
          payment_preference: r.payment_preference || '尚未确定', layout_preference: r.layout_preference,
          purchase_timing: r.purchase_timing || '', feature_preferences: r.feature_preferences,
          tags: r.tags, notes: r.notes, status: '待跟进',
        })
        setHints(r.hints); setMultiHint(r.multiHint)
      } else {
        const r = parsePropertyText(text)
        setPValue({
          title: r.title || '', city: r.city || '忻州', district: r.district, address: r.address,
          area: r.area, layout: r.layout, total_price: r.total_price, school_district: r.school_district,
          school_name: r.school_name, district_source: r.district_source,
          housing_type: r.housing_type, elevator: r.elevator, floor: r.floor,
          total_floors: r.total_floors, is_top_floor: r.is_top_floor, is_first_floor: r.is_first_floor,
          payment_methods: r.payment_methods,
          payment_confirmed: r.payment_confirmed ?? false, status: r.status || '在售',
          features: r.features, tags: r.tags, notes: r.notes,
        })
        setHints(r.hints); setMultiHint(r.multiHint)
      }
      setStep('review')
      toast('识别完成，请核对并修改后保存', 'info')
    } finally { setParsing(false) }
  }

  const submit = async () => {
    setSaving(true)
    try {
      if (kind === 'client') {
        if (!cValue.name?.trim()) { toast('请填写客户姓名或称呼', 'error'); return }
        const saved = await saveClient({ ...cValue, code: cValue.code?.trim() || makeCode('KH', clients.map((c) => c.code)) })
        await refresh(); onClose(); toast('客户已保存')
        setModal({ type: 'clientDetail', row: saved })
      } else {
        if (!pValue.title?.trim()) { toast('请填写房源标题', 'error'); return }
        const saved = await saveProperty({ ...pValue, code: pValue.code?.trim() || makeCode('FY', properties.map((p) => p.code)) })
        await refresh(); onClose(); toast('房源已保存')
        setModal({ type: 'propertyDetail', row: saved })
      }
    } catch (e) { toast(`保存失败：${(e as Error).message}`, 'error') }
    finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onClose} title={`AI 智能录入 · ${kind === 'client' ? '客户需求' : '房源信息'}`}
      subtitle="第一步粘贴文字 → 第二步核对识别结果 → 第三步确认保存（未经确认不会写入数据库）"
      size="lg" footer={step === 'input'
        ? <><Button onClick={onClose}>取消</Button><Button variant="outline" onClick={() => setText(sample)}>填入示例</Button><Button variant="primary" loading={parsing} onClick={() => void parse()}><Wand2 className="h-4 w-4" />开始识别</Button></>
        : <><Button onClick={() => setStep('input')}>返回修改文字</Button><Button variant="primary" loading={saving} onClick={() => void submit()}><Save className="h-4 w-4" />确认保存</Button></>}>
      {step === 'input' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-3.5">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div className="text-xs leading-5 text-slate-600">
              <p className="font-semibold text-slate-800">支持中文口语化描述，本地规则引擎即时解析</p>
              <p>可识别预算、面积、区域、学区、学校、户型、付款方式、房源状态、购房时间等；无法识别的字段会标记为「待确认」，不会凭空补充。</p>
            </div>
          </div>
          <Field label="粘贴描述文字" required hint={kind === 'client' ? '示例：客户预算50万到55万，想买忻府区二小六中学区房，步梯，3到5层…' : '示例：食品厂宿舍，二小六中地暖房，2室2厅，81平，3/6层，53.8万…'}>
            <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="在这里粘贴房源或客户的自然语言描述…" />
          </Field>
          {parsing && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />正在解析文本中的结构化字段…
            </div>
          )}
        </div>
      ) : kind === 'client'
        ? <ClientEditor value={cValue} onChange={setCValue} hints={hints} multiHint={multiHint} />
        : <PropertyEditor value={pValue} onChange={setPValue} hints={hints} multiHint={multiHint} />}
    </Modal>
  )
}

// ---------------- 房源详情 ----------------
export function PropertyDetailDrawer({ row, onClose }: { row: Property; onClose: () => void }) {
  const { confirm, toast, refresh, setModal } = useStore()
  const del = async () => {
    if (!await confirm('删除房源', `确定删除「${row.title}」吗？该操作不可恢复。`)) return
    await removeProperty(row.id); await refresh(); toast('房源已删除'); onClose()
  }
  return (
    <Drawer open onClose={onClose} title={row.title} subtitle={`${row.code} · ${row.status}`}
      footer={<>
        <Button variant="danger" className="mr-auto" onClick={() => void del()}><Trash2 className="h-4 w-4" />删除</Button>
        <Button onClick={() => setModal({ type: 'matchProperty', row })}><Target className="h-4 w-4" />匹配客户</Button>
        <Button variant="primary" onClick={() => setModal({ type: 'propertyForm', row })}><Edit3 className="h-4 w-4" />编辑房源</Button>
      </>}>
      <div className="space-y-6">
        {row.image_url ? (
          <img src={row.image_url} alt={row.title} className="h-52 w-full rounded-xl border border-slate-200 object-cover" />
        ) : (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">暂无房源图片</div>
        )}
        <div className="flex flex-wrap gap-2">
          <Badge color={row.status === '在售' ? 'green' : row.status === '已成交' ? 'blue' : 'amber'}>{row.status}</Badge>
          <Badge color="slate">{row.district || '区域待确认'}</Badge>
          {row.tags.map((t) => <Badge key={t} color="blue">{t}</Badge>)}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['总价', fmtMoney(row.total_price)], ['面积', fmtArea(row.area)],
            ['户型', row.layout || '待确认'], ['单价', row.total_price && row.area ? `${Math.round(row.total_price * 10000 / row.area).toLocaleString()} 元/㎡` : '待确认'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-[11px] text-slate-400">{k}</p><p className="mt-1 text-sm font-semibold text-slate-800">{v}</p>
            </div>
          ))}
        </div>
        <InfoList items={[
          [MapPin, '详细地址', [row.city, row.district, row.address].filter(Boolean).join(' ') || '待确认'],
          [HouseIcon, '住房类型', row.housing_type || '待确认'],
          [HouseIcon, '电梯 / 步梯', row.elevator || '待确认'],
          [HouseIcon, '所在楼层', row.floor !== null && row.floor !== undefined
            ? `第 ${row.floor} 层${row.total_floors ? ` / 共 ${row.total_floors} 层` : ''}${row.is_top_floor ? ' · 顶层' : ''}${row.is_first_floor ? ' · 一层' : ''}`
            : '待确认'],
          [School, '所属学区', row.school_district || '待确认'],
          [School, '对应学校', row.school_name || '待确认'],
          [HelpCircle, '学区来源', row.district_source ? `${row.district_source} · 更新于 ${fmtDate(row.district_updated_at)}` : '待确认'],
          [Wallet, '付款方式', row.payment_confirmed ? (row.payment_methods.length ? `支持${row.payment_methods.join('、')}` : '待确认') : '付款方式待确认'],
          [Ruler, '房源特色', row.features.join('、') || '无'],
          [CalendarDays, '录入时间', fmtDate(row.created_at, true)],
        ]} />
        {row.notes && <div><SectionTitle title="备注" /><p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">{row.notes}</p></div>}
      </div>
    </Drawer>
  )
}

function InfoList({ items }: { items: Array<[React.ElementType, string, string]> }) {
  return (
    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {items.map(([Icon, label, value]) => (
        <div key={label} className="flex items-start gap-3 px-4 py-3">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span className="w-20 shrink-0 text-xs text-slate-500">{label}</span>
          <span className="text-xs leading-5 text-slate-800">{value}</span>
        </div>
      ))}
    </div>
  )
}

// ---------------- 客户详情 ----------------
export function ClientDetailDrawer({ row, onClose }: { row: Client; onClose: () => void }) {
  const { confirm, toast, refresh, setModal, maskPhones, followUps } = useStore()
  const [content, setContent] = useState('')
  const [list, setList] = useState(followUps.filter((f) => f.client_id === row.id))
  const [saving, setSaving] = useState(false)

  const reload = async () => {
    const f = await listFollowUps(row.id); setList(f); await refresh()
  }
  const add = async () => {
    if (!content.trim()) { toast('请填写跟进内容', 'error'); return }
    setSaving(true)
    try {
      await addFollowUp(row.id, content.trim())
      await saveClient({ ...row, status: row.status === '待跟进' ? '跟进中' : row.status, last_follow_up_at: new Date().toISOString() })
      setContent(''); await reload(); toast('跟进记录已添加')
    } finally { setSaving(false) }
  }
  const delFollow = async (id: string) => {
    if (!await confirm('删除跟进记录', '确定删除这条跟进记录吗？')) return
    await removeFollowUp(id); await reload(); toast('已删除')
  }
  const del = async () => {
    if (!await confirm('删除客户', `确定删除客户「${row.name}」吗？相关跟进记录不会自动删除。`)) return
    await removeClient(row.id); await refresh(); toast('客户已删除'); onClose()
  }

  return (
    <Drawer open onClose={onClose} title={row.name} subtitle={`${row.code} · ${row.status}`}
      footer={<>
        <Button variant="danger" className="mr-auto" onClick={() => void del()}><Trash2 className="h-4 w-4" />删除</Button>
        <Button onClick={() => setModal({ type: 'matchClient', row })}><Target className="h-4 w-4" />匹配房源</Button>
        <Button variant="primary" onClick={() => setModal({ type: 'clientForm', row })}><Edit3 className="h-4 w-4" />编辑客户</Button>
      </>}>
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['预算区间', row.budget_min !== null || row.budget_max !== null ? `${row.budget_min ?? '不限'}~${row.budget_max ?? '不限'} 万` : '待确认'],
            ['面积区间', row.area_min !== null || row.area_max !== null ? `${row.area_min ?? '不限'}~${row.area_max ?? '不限'} ㎡` : '待确认'],
            ['付款偏好', row.payment_preference], ['购房时间', row.purchase_timing || '待确认'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="text-[11px] text-slate-400">{k}</p><p className="mt-1 text-sm font-semibold text-slate-800">{v}</p>
            </div>
          ))}
        </div>
        <InfoList items={[
          [Phone, '联系方式', maskPhones ? maskPhone(row.phone) : (row.phone || '待确认')],
          [MapPin, '意向区域', row.intent_districts.join('、') || '待确认'],
          [HouseIcon, '住房类型', row.housing_preference || '不限'],
          [HouseIcon, '电梯要求', row.elevator_preference || '不限'],
          [HouseIcon, '楼层要求', row.floor_min !== null || row.floor_max !== null
            ? `${row.floor_min ?? '不限'}~${row.floor_max ?? '不限'} 层${row.accept_top_floor === false ? ' · 不要顶层' : ''}${row.accept_first_floor === false ? ' · 不要一层' : ''}`
            : '未明确'],
          [School, '意向学区', row.intent_school_districts.join('、') || '待确认'],
          [School, '意向学校', row.intent_schools.join('、') || '待确认'],
          [HelpCircle, '接受其他学区', row.accept_other_districts ? '是' : '否 / 待确认'],
          [Ruler, '户型偏好', row.layout_preference.join('、') || '待确认'],
          [Sparkles, '需求标签', row.tags.join('、') || '无'],
          [CalendarDays, '最近跟进', fmtDate(row.last_follow_up_at, true)],
        ]} />
        {row.notes && <div><SectionTitle title="客户备注" /><p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">{row.notes}</p></div>}

        <div>
          <SectionTitle title={`跟进记录（${list.length}）`} />
          <div className="space-y-2">
            <div className="flex gap-2">
              <Textarea rows={2} value={content} onChange={(e) => setContent(e.target.value)} placeholder="记录本次沟通要点…" />
              <Button variant="primary" loading={saving} onClick={() => void add()}><Plus className="h-4 w-4" />添加</Button>
            </div>
            {list.length === 0 ? <p className="py-4 text-center text-xs text-slate-400">暂无跟进记录</p> : list.map((f) => (
              <div key={f.id} className="group flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap text-xs leading-5 text-slate-700">{f.content}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{fmtDate(f.created_at, true)}</p>
                </div>
                <button onClick={() => void delFollow(f.id)} className="opacity-0 transition group-hover:opacity-100"><X className="h-3.5 w-3.5 text-slate-400 hover:text-red-500" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Drawer>
  )
}

// ---------------- 匹配结果 ----------------
export function MatchCard({ result, direction, onOpen, action }: {
  result: MatchResult; direction: 'c2p' | 'p2c'; onOpen: () => void; action?: React.ReactNode
}) {
  const style = LEVEL_STYLE[result.level]
  const image = result.property?.image_url
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-200 hover:shadow-card">
      <div className="flex gap-3">
        {direction === 'c2p' && (
          image ? <img src={image} alt="" className="h-20 w-24 shrink-0 rounded-lg object-cover" />
            : <div className="flex h-20 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-lg bg-slate-50 text-[10px] text-slate-400"><HouseIcon className="h-7 w-7 text-slate-300" />暂无图片</div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">
                {direction === 'c2p'
                  ? <HouseIcon className="h-4 w-4 shrink-0 text-brand-500" />
                  : <PersonIcon className="h-4 w-4 shrink-0 text-teal-600" />}
                {result.title}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">{result.subtitle}</p>
            </div>
            <div className="text-right">
              <p className={cn('text-xl font-bold', result.score >= 85 ? 'text-emerald-600' : result.score >= 70 ? 'text-brand-600' : result.score >= 50 ? 'text-amber-600' : 'text-slate-400')}>{result.score}%</p>
              <span className={cn('inline-block rounded px-1.5 py-0.5 text-[10px] font-medium', style.bg, style.text)}>{result.level}</span>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {result.property && <><Badge color="blue">{fmtMoney(result.property.total_price)}</Badge><Badge color="slate">{fmtArea(result.property.area)}</Badge><Badge color="slate">{result.property.school_district || '学区待确认'}</Badge></>}
            {result.client && <Badge color="teal">{result.client.name}</Badge>}
            {result.property?.payment_methods.map((m) => <Badge key={m} color="green">{m}</Badge>)}
          </div>
        </div>
      </div>
      <div className="mt-3"><ProgressBar value={result.score} color={result.score >= 85 ? 'bg-emerald-500' : result.score >= 70 ? 'bg-brand-600' : result.score >= 50 ? 'bg-amber-500' : 'bg-slate-300'} /></div>
      <div className="mt-3 space-y-1.5">
        {result.reasons.slice(0, 4).map((r, i) => <p key={i} className="flex items-start gap-1.5 text-[11px] leading-5 text-slate-600"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />{r}</p>)}
        {result.mismatches.slice(0, 3).map((r, i) => <p key={i} className="flex items-start gap-1.5 text-[11px] leading-5 text-slate-500"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />{r}</p>)}
        {result.pending.slice(0, 3).map((r, i) => <p key={i} className="flex items-start gap-1.5 text-[11px] leading-5 text-slate-400"><HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{r}</p>)}
      </div>
      <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
        {action}
        <Button size="sm" variant="ghost" onClick={onOpen}>查看详情 →</Button>
      </div>
    </div>
  )
}

export function MatchModal({ kind, row, onClose }: { kind: 'client' | 'property'; row: Client | Property; onClose: () => void }) {
  const { properties, clients, weights, toast, refresh, setModal } = useStore()
  const [sort, setSort] = useState<'score' | 'price' | 'area'>('score')
  const [level, setLevel] = useState('全部')
  const [saving, setSaving] = useState<string | null>(null)

  const results = useMemo(() => {
    let list: MatchResult[]
    if (kind === 'client') {
      const c = row as Client
      list = matchPropertiesForClient(c, properties.filter((p) => p.status === '在售'), weights)
    } else {
      const p = row as Property
      list = matchClientsForProperty(p, clients.filter((c) => c.status !== '已成交'), weights)
    }
    list.sort((a, b) => {
      if (sort === 'price') return (a.property?.total_price ?? 0) - (b.property?.total_price ?? 0)
      if (sort === 'area') return (a.property?.area ?? 0) - (b.property?.area ?? 0)
      return b.score - a.score
    })
    return level === '全部' ? list : list.filter((r) => r.level === level)
  }, [kind, row, properties, clients, weights, sort, level])

  const record = async (r: MatchResult) => {
    setSaving(r.id)
    try {
      await addMatchRecord({
        direction: kind === 'client' ? 'client_to_property' : 'property_to_client',
        client_id: kind === 'client' ? row.id : r.client?.id || null,
        property_id: kind === 'client' ? r.property?.id || null : row.id,
        client_name: kind === 'client' ? (row as Client).name : r.client?.name || null,
        property_title: kind === 'client' ? r.property?.title || null : (row as Property).title,
        score: r.score, level: r.level, reasons: r.reasons, mismatches: r.mismatches, pending: r.pending,
      })
      await refresh(); toast('匹配记录已保存，可在智能匹配页查看历史')
    } finally { setSaving(null) }
  }

  return (
    <Modal open onClose={onClose} title={kind === 'client' ? `为「${(row as Client).name}」匹配房源` : `为「${(row as Property).title}」匹配客户`}
      subtitle={`共 ${results.length} 条结果 · 点击「记录」保存本次匹配；未填写的需求不会判定为不匹配`}
      size="xl" footer={<Button onClick={onClose}>关闭</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
        <ArrowUpDown className="h-4 w-4 text-slate-400" />
        <span className="text-xs text-slate-500">排序</span>
        <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-8 w-24 py-1 text-xs">
          <option value="score">匹配度</option><option value="price">价格</option><option value="area">面积</option>
        </Select>
        <span className="ml-2 text-xs text-slate-500">结果</span>
        <Select value={level} onChange={(e) => setLevel(e.target.value)} className="h-8 w-32 py-1 text-xs">
          {['全部', '高度匹配', '较高匹配', '可考虑', '不符合核心条件'].map((l) => <option key={l}>{l}</option>)}
        </Select>
        <span className="ml-auto text-[11px] text-slate-400">价格±3万 · 权重：价格{weights.price} 学区{weights.school} 电梯{weights.elevator} 楼层{weights.floor} 顶层{weights.topFloor} 一层{weights.firstFloor} 类型{weights.housingType}</span>
      </div>
      {results.length === 0 ? (
        <EmptyState title="暂无符合条件的记录" description="可尝试调整筛选条件，或先完善房源与客户的需求标签" />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {results.map((r) => (
            <MatchCard key={r.id} result={r} direction={kind === 'client' ? 'c2p' : 'p2c'}
              onOpen={() => setModal(kind === 'client'
                ? { type: 'propertyDetail', row: r.property! }
                : { type: 'clientDetail', row: r.client! })}
              action={<Button size="sm" variant="outline" loading={saving === r.id} onClick={() => void record(r)}>记录匹配</Button>} />
          ))}
        </div>
      )}
    </Modal>
  )
}

// ---------------- 全局浮层 ----------------
export function GlobalOverlays() {
  const { modal, setModal, confirmState, closeConfirm, toasts } = useStore()

  React.useEffect(() => {
    const onProperty = (e: Event) => setModal({ type: 'propertyDetail', row: (e as CustomEvent<Property>).detail })
    const onClient = (e: Event) => setModal({ type: 'clientDetail', row: (e as CustomEvent<Client>).detail })
    window.addEventListener('fzpt-open-property', onProperty)
    window.addEventListener('fzpt-open-client', onClient)
    return () => {
      window.removeEventListener('fzpt-open-property', onProperty)
      window.removeEventListener('fzpt-open-client', onClient)
    }
  }, [setModal])

  return (
    <>
      {modal?.type === 'propertyForm' && <PropertyFormModal row={modal.row} onClose={() => setModal(null)} />}
      {modal?.type === 'clientForm' && <ClientFormModal row={modal.row} onClose={() => setModal(null)} />}
      {modal?.type === 'ai' && <AiImportModal kind={modal.kind} onClose={() => setModal(null)} />}
      {modal?.type === 'propertyDetail' && <PropertyDetailDrawer row={modal.row} onClose={() => setModal(null)} />}
      {modal?.type === 'clientDetail' && <ClientDetailDrawer row={modal.row} onClose={() => setModal(null)} />}
      {modal?.type === 'matchClient' && <MatchModal kind="client" row={modal.row} onClose={() => setModal(null)} />}
      {modal?.type === 'matchProperty' && <MatchModal kind="property" row={modal.row} onClose={() => setModal(null)} />}

      {confirmState && (
        <Modal open onClose={() => closeConfirm(false)} title={confirmState.title} size="sm"
          footer={<><Button onClick={() => closeConfirm(false)}>取消</Button><Button variant={confirmState.danger ? 'danger' : 'primary'} onClick={() => closeConfirm(true)}>确认</Button></>}>
          <p className="text-sm leading-6 text-slate-600">{confirmState.message}</p>
        </Modal>
      )}

      <div className="fixed bottom-5 right-5 z-[60] space-y-2">
        {toasts.map((t) => (
          <div key={t.id} className={cn('animate-in flex min-w-[220px] items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs shadow-pop',
            t.type === 'error' ? 'border-red-200 bg-white text-red-700' : t.type === 'info' ? 'border-brand-200 bg-white text-brand-700' : 'border-emerald-200 bg-white text-emerald-700')}>
            {t.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : t.type === 'error' ? <AlertTriangle className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
            {t.msg}
          </div>
        ))}
      </div>
    </>
  )
}
