import React, { useState } from 'react'
import { Plus, ImagePlus, Loader2, X } from 'lucide-react'
import type { Client, Property, PropertyStatus, ClientStatus, PaymentPreference } from '../types'
import { Field, Input, Select, Textarea, Badge, Button } from './UI'
import { uploadPropertyImage } from '../lib/supabase'
import { cn, uniqueStrings } from '../lib/utils'

export function TagPicker({ options, value, onChange, placeholder = '输入标签后回车' }: {
  options: string[]; value: string[]; onChange: (v: string[]) => void; placeholder?: string
}) {
  const [text, setText] = useState('')
  const suggestions = options.filter((o) => !value.includes(o) && (text ? o.includes(text) : true)).slice(0, 12)
  const add = (tag: string) => {
    const t = tag.trim()
    if (!t || value.includes(t)) return
    onChange([...value, t])
    setText('')
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {value.map((tag) => (
          <button key={tag} type="button" onClick={() => onChange(value.filter((x) => x !== tag))}
            className="group inline-flex items-center gap-1 rounded-md border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] text-brand-700 hover:bg-brand-100">
            {tag}<X className="h-3 w-3 opacity-50 group-hover:opacity-100" />
          </button>
        ))}
        {value.length === 0 && <span className="text-xs text-slate-400">尚未添加标签</span>}
      </div>
      <div className="flex gap-2">
        <Input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text) } }} />
        <Button type="button" onClick={() => add(text)}><Plus className="h-4 w-4" />添加</Button>
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => add(s)}
              className="rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[11px] text-slate-500 hover:border-brand-400 hover:text-brand-600">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function MultiChoice({ options, value, onChange }: {
  options: string[]; value: string[]; onChange: (v: string[]) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button key={o} type="button" onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cn('rounded-md border px-2.5 py-1 text-xs transition-colors',
              on ? 'border-brand-500 bg-brand-50 font-medium text-brand-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300')}>
            {o}
          </button>
        )
      })}
    </div>
  )
}

const FEATURE_OPTIONS = ['学区房', '近地铁', '南北通透', '精装修', '拎包入住', '电梯房', '满五唯一', '采光好', '全明格局', '低密度']
const LAYOUT_OPTIONS = ['一居室', '两居室', '三居室', '四居室', '五居室', '复式', '别墅', '开间']

function SubHead({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 border-l-[3px] border-brand-500 pl-2 text-[13px] font-semibold text-slate-800">{children}</p>
}

function HintBanner({ hints, multiHint }: { hints?: string[]; multiHint?: string | null }) {
  const hasHints = !!hints && hints.length > 0
  if (!hasHints && !multiHint) return null
  return (
    <div className="mb-5 space-y-2">
      {multiHint && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">{multiHint}</div>
      )}
      {hasHints && hints && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p className="mb-1 text-[11px] font-semibold text-slate-600">以下字段未识别，显示为「待确认」，请手动补充：</p>
          <ul className="list-inside list-disc text-[11px] leading-5 text-slate-500">
            {hints.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}

export function PropertyEditor({ value, onChange, hints, multiHint }: {
  value: Partial<Property>; onChange: (v: Partial<Property>) => void
  hints?: string[]; multiHint?: string | null
}) {
  const set = <K extends keyof Property>(k: K, v: Property[K]) => onChange({ ...value, [k]: v })
  const [uploading, setUploading] = useState(false)
  const methods = value.payment_methods || []

  const onUpload = async (file?: File) => {
    if (!file) return
    setUploading(true)
    try {
      set('image_url', await uploadPropertyImage(file))
    } finally { setUploading(false) }
  }

  return (
    <div className="space-y-6">
      <HintBanner hints={hints} multiHint={multiHint} />
      <section>
        <SubHead>基础信息</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="房源编号" hint="留空自动生成">
            <Input value={value.code || ''} placeholder="例如 FY-20261129-001" onChange={(e) => set('code', e.target.value)} />
          </Field>
          <Field label="房源标题" required>
            <Input value={value.title || ''} placeholder="例如 食品厂宿舍 二小六中学区房" onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="所在城市"><Input value={value.city || ''} placeholder="忻州" onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label="所在区域"><Input value={value.district || ''} placeholder="忻府区" onChange={(e) => set('district', e.target.value)} /></Field>
          <Field label="详细地址" className="sm:col-span-2"><Input value={value.address || ''} onChange={(e) => set('address', e.target.value)} /></Field>
          <Field label="建筑面积（㎡）">
            <Input type="number" min="0" value={value.area ?? ''} placeholder="待确认" onChange={(e) => set('area', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="户型">
            <Select value={value.layout || ''} onChange={(e) => set('layout', e.target.value || null)}>
              <option value="">待确认</option>
              {LAYOUT_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </Select>
          </Field>
          <Field label="总价（万元）">
            <Input type="number" min="0" value={value.total_price ?? ''} placeholder="待确认" onChange={(e) => set('total_price', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="房源状态">
            <Select value={value.status || '在售'} onChange={(e) => set('status', e.target.value as PropertyStatus)}>
              {['在售', '已成交', '暂停售卖'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
        </div>
      </section>

      <section>
        <SubHead>房屋属性（忻府区重点）</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="住房类型">
            <Select value={value.housing_type || ''} onChange={(e) => set('housing_type', (e.target.value || null) as Property['housing_type'])}>
              <option value="">待确认</option>
              <option value="改善性住房">改善性住房</option>
              <option value="学区房">学区房</option>
              <option value="普通住宅">普通住宅</option>
            </Select>
          </Field>
          <Field label="电梯 / 步梯">
            <Select value={value.elevator || ''} onChange={(e) => set('elevator', (e.target.value || null) as Property['elevator'])}>
              <option value="">待确认</option>
              <option value="电梯">电梯</option>
              <option value="步梯">步梯</option>
            </Select>
          </Field>
          <Field label="所在层数" hint="例如 3 层，填写阿拉伯数字">
            <Input type="number" min="1" value={value.floor ?? ''} placeholder="待确认" onChange={(e) => set('floor', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="总层数" hint="例如 6 层">
            <Input type="number" min="1" value={value.total_floors ?? ''} placeholder="待确认" onChange={(e) => set('total_floors', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="是否顶层" hint="留空则按所在层数与总层数自动判断">
            <Select
              value={value.is_top_floor === null || value.is_top_floor === undefined ? 'auto' : value.is_top_floor ? 'yes' : 'no'}
              onChange={(e) => set('is_top_floor', e.target.value === 'auto' ? null : e.target.value === 'yes')}
            >
              <option value="auto">自动判断</option><option value="yes">是顶层</option><option value="no">不是顶层</option>
            </Select>
          </Field>
          <Field label="是否一层" hint="留空则按所在层数自动判断">
            <Select
              value={value.is_first_floor === null || value.is_first_floor === undefined ? 'auto' : value.is_first_floor ? 'yes' : 'no'}
              onChange={(e) => set('is_first_floor', e.target.value === 'auto' ? null : e.target.value === 'yes')}
            >
              <option value="auto">自动判断</option><option value="yes">是一层</option><option value="no">不是一层</option>
            </Select>
          </Field>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          当前：{value.floor && value.total_floors ? `第 ${value.floor}/${value.total_floors} 层` : '层数待确认'}{value.elevator ? ` · ${value.elevator}` : ''}{value.housing_type ? ` · ${value.housing_type}` : ''}
        </p>
      </section>

      <section>
        <SubHead>学区信息</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="所属学区"><Input value={value.school_district || ''} placeholder="例如 清华附中学区" onChange={(e) => set('school_district', e.target.value)} /></Field>
          <Field label="对应学校"><Input value={value.school_name || ''} onChange={(e) => set('school_name', e.target.value)} /></Field>
          <Field label="学区信息来源"><Input value={value.district_source || ''} placeholder="例如 教育局公示 / 业主提供" onChange={(e) => set('district_source', e.target.value)} /></Field>
          <Field label="学区信息更新时间"><Input type="date" value={value.district_updated_at || ''} onChange={(e) => set('district_updated_at', e.target.value)} /></Field>
        </div>
      </section>

      <section>
        <SubHead>付款信息（房源实际接受方式）</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="可接受的付款方式" hint="与客户付款偏好分开记录">
            <MultiChoice options={['全款', '贷款']} value={methods} onChange={(v) => set('payment_methods', v)} />
          </Field>
          <Field label="付款方式确认状态">
            <Select value={value.payment_confirmed === false ? 'pending' : 'confirmed'} onChange={(e) => set('payment_confirmed', e.target.value === 'confirmed')}>
              <option value="pending">待确认</option>
              <option value="confirmed">已确认</option>
            </Select>
          </Field>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          当前：{!methods.length ? '付款方式待确认' : methods.length === 2 ? '支持全款和贷款' : `仅支持${methods[0]}`}
        </p>
      </section>

      <section>
        <SubHead>特色与标签</SubHead>
        <div className="space-y-4">
          <Field label="房源特色"><MultiChoice options={FEATURE_OPTIONS} value={value.features || []} onChange={(v) => set('features', v)} /></Field>
          <Field label="房源标签（可筛选）"><TagPicker options={[]} value={value.tags || []} onChange={(v) => set('tags', v)} /></Field>
        </div>
      </section>

      <section>
        <SubHead>图片与备注</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="房源图片" hint="支持上传或粘贴图片链接">
            <div className="flex items-center gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                上传图片
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { void onUpload(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <Input value={value.image_url || ''} placeholder="或粘贴图片 URL" onChange={(e) => set('image_url', e.target.value)} />
            </div>
          </Field>
          <Field label="备注"><Textarea rows={2} value={value.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>
        {value.image_url && (
          <div className="mt-3 flex items-center gap-3">
            <img src={value.image_url} alt="房源预览" className="h-20 w-28 rounded-lg border border-slate-200 object-cover" />
            <Badge color="green">图片已设置</Badge>
          </div>
        )}
      </section>
    </div>
  )
}

export function ClientEditor({ value, onChange, hints, multiHint }: {
  value: Partial<Client>; onChange: (v: Partial<Client>) => void
  hints?: string[]; multiHint?: string | null
}) {
  const set = <K extends keyof Client>(k: K, v: Client[K]) => onChange({ ...value, [k]: v })
  return (
    <div className="space-y-6">
      <HintBanner hints={hints} multiHint={multiHint} />
      <section>
        <SubHead>基础信息</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="客户编号" hint="留空自动生成"><Input value={value.code || ''} onChange={(e) => set('code', e.target.value)} /></Field>
          <Field label="客户姓名或称呼" required><Input value={value.name || ''} placeholder="例如 张先生" onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="联系方式"><Input value={value.phone || ''} placeholder="手机号" onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="客户状态">
            <Select value={value.status || '待跟进'} onChange={(e) => set('status', e.target.value as ClientStatus)}>
              {(['待跟进', '跟进中', '已成交', '暂缓'] as ClientStatus[]).map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
        </div>
      </section>

      <section>
        <SubHead>价格与面积区间</SubHead>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="最低预算（万）"><Input type="number" min="0" value={value.budget_min ?? ''} placeholder="待确认" onChange={(e) => set('budget_min', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="最高预算（万）"><Input type="number" min="0" value={value.budget_max ?? ''} placeholder="待确认" onChange={(e) => set('budget_max', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="最小面积（㎡）"><Input type="number" min="0" value={value.area_min ?? ''} placeholder="待确认" onChange={(e) => set('area_min', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="最大面积（㎡）"><Input type="number" min="0" value={value.area_max ?? ''} placeholder="待确认" onChange={(e) => set('area_max', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        </div>
      </section>

      <section>
        <SubHead>楼层与住房类型（忻府区重点）</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="住房类型需求">
            <Select value={value.housing_preference || '不限'} onChange={(e) => set('housing_preference', e.target.value as Client['housing_preference'])}>
              {['不限', '改善性住房', '学区房'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="电梯 / 步梯要求">
            <Select value={value.elevator_preference || '不限'} onChange={(e) => set('elevator_preference', e.target.value as Client['elevator_preference'])}>
              {['不限', '电梯', '步梯'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="意向最低层数"><Input type="number" min="1" value={value.floor_min ?? ''} placeholder="不限" onChange={(e) => set('floor_min', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="意向最高层数"><Input type="number" min="1" value={value.floor_max ?? ''} placeholder="不限" onChange={(e) => set('floor_max', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="是否接受顶层">
            <Select value={value.accept_top_floor === null || value.accept_top_floor === undefined ? 'unknown' : value.accept_top_floor ? 'yes' : 'no'} onChange={(e) => set('accept_top_floor', e.target.value === 'unknown' ? null : e.target.value === 'yes')}>
              <option value="unknown">未明确</option><option value="yes">接受</option><option value="no">不接受</option>
            </Select>
          </Field>
          <Field label="是否接受一层">
            <Select value={value.accept_first_floor === null || value.accept_first_floor === undefined ? 'unknown' : value.accept_first_floor ? 'yes' : 'no'} onChange={(e) => set('accept_first_floor', e.target.value === 'unknown' ? null : e.target.value === 'yes')}>
              <option value="unknown">未明确</option><option value="yes">接受</option><option value="no">不接受</option>
            </Select>
          </Field>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">价格按填写的目标价位上下浮动 3 万参与匹配，超出浮动范围才判为不符。</p>
      </section>

      <section>
        <SubHead>学区与区域需求</SubHead>
        <div className="space-y-4">
          <Field label="意向区域">
            <TagPicker options={[]} value={value.intent_districts || []} onChange={(v) => set('intent_districts', v)} placeholder="例如 忻府区，回车添加" />
          </Field>
          <Field label="意向学区">
            <TagPicker options={[]} value={value.intent_school_districts || []} onChange={(v) => set('intent_school_districts', v)} placeholder="例如 二小六中学区，回车添加" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="意向学校"><Input value={(value.intent_schools || []).join('、')} onChange={(e) => set('intent_schools', uniqueStrings(e.target.value.split(/[、,，]/)))} /></Field>
            <Field label="是否接受其他学区/区域">
              <Select value={value.accept_other_districts === true ? 'yes' : 'no'} onChange={(e) => set('accept_other_districts', e.target.value === 'yes')}>
                <option value="no">不接受 / 待确认</option><option value="yes">接受</option>
              </Select>
            </Field>
          </div>
        </div>
      </section>

      <section>
        <SubHead>付款与户型偏好</SubHead>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="付款方式偏好">
            <Select value={value.payment_preference || '尚未确定'} onChange={(e) => set('payment_preference', e.target.value as PaymentPreference)}>
              {(['全款', '贷款', '均可', '尚未确定'] as PaymentPreference[]).map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="购房时间"><Input value={value.purchase_timing || ''} placeholder="例如 尽快 / 一年内" onChange={(e) => set('purchase_timing', e.target.value)} /></Field>
          <Field label="户型需求" className="sm:col-span-2"><MultiChoice options={LAYOUT_OPTIONS} value={value.layout_preference || []} onChange={(v) => set('layout_preference', v)} /></Field>
        </div>
      </section>

      <section>
        <SubHead>特色偏好与标签</SubHead>
        <div className="space-y-4">
          <Field label="房屋特色偏好"><MultiChoice options={FEATURE_OPTIONS} value={value.feature_preferences || []} onChange={(v) => set('feature_preferences', v)} /></Field>
          <Field label="客户需求标签（可筛选）"><TagPicker options={[]} value={value.tags || []} onChange={(v) => set('tags', v)} /></Field>
          <Field label="客户备注"><Textarea rows={2} value={value.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>
      </section>
    </div>
  )
}
