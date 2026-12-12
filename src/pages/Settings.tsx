import {
  ShieldCheck, Database, Cloud, RotateCcw, Trash2,
  Download, Info, CheckCircle2, KeyRound, Sparkles,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Badge, SectionTitle, ProgressBar } from '../components/UI'
import { DEFAULT_WEIGHTS } from '../lib/matcher'
import { clearMatchRecords } from '../lib/supabase'
import { downloadRows } from '../lib/utils'
import type { MatchWeights } from '../types'
import { cn } from '../lib/utils'

const WEIGHT_LABELS: Array<{ key: keyof MatchWeights; label: string; desc: string }> = [
  { key: 'price', label: '价格', desc: '核心条件，目标价位上下 3 万浮动' },
  { key: 'area', label: '面积', desc: '优先匹配客户需求面积区间' },
  { key: 'school', label: '学区', desc: '客户指定学区时优先匹配' },
  { key: 'housingType', label: '住房类型', desc: '改善性住房或学区房' },
  { key: 'elevator', label: '电梯步梯', desc: '客户要求电梯或步梯时优先匹配' },
  { key: 'floor', label: '具体楼层', desc: '按客户指定的层数区间判断' },
  { key: 'topFloor', label: '顶层', desc: '客户明确不接受顶层时不匹配' },
  { key: 'firstFloor', label: '一层', desc: '客户明确不接受一层时不匹配' },
  { key: 'payment', label: '付款方式', desc: '客户要求贷款时房源应支持贷款' },
  { key: 'district', label: '区域', desc: '优先匹配忻府区等意向区域' },
  { key: 'layout', label: '户型', desc: '作为偏好项参与评分' },
]

export function Settings() {
  const { weights, updateWeights, maskPhones, setMaskPhones, storageMode, properties, clients, records,
    propertyTags, clientTags, refresh, toast, confirm } = useStore()

  const total = Object.values(weights).reduce((a, b) => a + b, 0)

  const doClearRecords = async () => {
    if (!await confirm('清空匹配历史', '确定清空全部历史匹配记录吗？', true)) return
    await clearMatchRecords(); await refresh(); toast('已清空')
  }

  const exportAll = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    downloadRows(properties.map((p) => ({ 类型: '房源', 编号: p.code, 名称: p.title, 区域: p.district, 面积: p.area, 总价万元: p.total_price, 状态: p.status, 标签: p.tags.join('、') })), `房源智配_房源_${stamp}`, 'xlsx')
    downloadRows(clients.map((c) => ({ 类型: '客户', 编号: c.code, 名称: c.name, 电话: c.phone, 预算: c.budget_max, 状态: c.status, 标签: c.tags.join('、') })), `房源智配_客户_${stamp}`, 'xlsx')
    toast('数据备份已导出')
  }

  const doClearAll = async () => {
    if (!await confirm('清空所有业务数据', '警告：将删除全部房源、客户、标签、跟进记录和匹配记录，且不可恢复！请先导出备份。', true)) return
    const { removeProperty, removeClient, removePropertyTag, removeClientTag, clearMatchRecords } = await import('../lib/supabase')
    await Promise.all([
      ...properties.map((p) => removeProperty(p.id)),
      ...clients.map((c) => removeClient(c.id)),
      ...propertyTags.map((t) => removePropertyTag(t.id)),
      ...clientTags.map((t) => removeClientTag(t.id)),
      clearMatchRecords(),
    ])
    await refresh(); toast('所有业务数据已清空')
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="card-base p-5">
        <SectionTitle title="智能匹配规则" extra={<Badge color="blue">可配置</Badge>} />
        <p className="mb-4 text-xs leading-5 text-slate-500">调整各维度权重，系统会按加权得分给出匹配度。价格允许在客户目标价位上下浮动 3 万，超出浮动范围才判定为「不符合核心条件」，与权重无关。</p>
        <div className="space-y-4">
          {WEIGHT_LABELS.map((w) => (
            <div key={w.key}>
              <div className="mb-1.5 flex items-center justify-between">
                <div><span className="text-xs font-medium text-slate-700">{w.label}</span><span className="ml-2 text-[11px] text-slate-400">{w.desc}</span></div>
                <span className="w-10 text-right text-xs font-semibold tabular-nums text-brand-700">{weights[w.key]}</span>
              </div>
              <input type="range" min="0" max="50" value={weights[w.key]}
                onChange={(e) => updateWeights({ ...weights, [w.key]: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-600" />
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-lg bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">权重合计</span><span className="font-semibold text-slate-800">{total}</span>
          </div>
          <ProgressBar value={Math.min(100, total * 2)} color={total === 100 ? 'bg-emerald-500' : 'bg-amber-500'} />
          <p className="mt-2 text-[11px] text-slate-400">建议合计为 100，当前默认配置即为 100。</p>
        </div>
        <Button size="sm" className="mt-4" onClick={() => { updateWeights({ ...DEFAULT_WEIGHTS }); toast('已恢复默认权重') }}><RotateCcw className="h-4 w-4" />恢复默认</Button>
      </div>

      <div className="space-y-4">
        <div className="card-base p-5">
          <SectionTitle title="隐私与安全" />
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-brand-600" />
              <div><p className="text-xs font-medium text-slate-800">客户联系方式脱敏显示</p><p className="mt-0.5 text-[11px] text-slate-400">列表与概览中显示 138****1234，详情中同步脱敏</p></div>
            </div>
            <button onClick={() => { setMaskPhones(!maskPhones); toast(maskPhones ? '已关闭脱敏' : '已开启脱敏') }}
              className={cn('relative h-6 w-11 shrink-0 rounded-full transition', maskPhones ? 'bg-brand-600' : 'bg-slate-300')}>
              <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', maskPhones ? 'left-[22px]' : 'left-0.5')} />
            </button>
          </div>
          <div className="mt-3 flex items-start gap-3 rounded-lg border border-slate-200 p-3.5">
            <KeyRound className="mt-0.5 h-4 w-4 text-brand-600" />
            <div><p className="text-xs font-medium text-slate-800">数据存储模式</p>
              <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
                {storageMode === 'cloud'
                  ? '已连接 Supabase 云端数据库，房源图片存储于 Supabase Storage。'
                  : '当前为本地持久化模式，数据保存在本机浏览器中。配置 Supabase 环境变量后即可切换为云端存储。'}
              </p>
            </div>
          </div>
        </div>

        <div className="card-base p-5">
          <SectionTitle title="数据管理" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: '房源', value: properties.length }, { label: '客户', value: clients.length },
              { label: '标签', value: propertyTags.length + clientTags.length }, { label: '匹配记录', value: records.length },
            ].map((s) => (
              <div key={s.label} className="rounded-lg bg-slate-50 p-3 text-center">
                <p className="text-lg font-bold tabular-nums text-slate-800">{s.value}</p><p className="text-[11px] text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={exportAll}><Download className="h-4 w-4" />导出全部备份</Button>
            <Button onClick={() => void doClearRecords()}><Trash2 className="h-4 w-4" />清空匹配历史</Button>
            <Button variant="danger" onClick={() => void doClearAll()}><Trash2 className="h-4 w-4" />清空所有数据</Button>
          </div>
        </div>
      </div>

      <div className="card-base p-5 xl:col-span-2">
        <SectionTitle title="系统说明" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { icon: Database, title: '数据表结构', lines: ['properties 房源表', 'clients 客户表', 'property_tags / client_tags 标签表', 'matching_records 匹配记录', 'follow_up_records 跟进记录'] },
            { icon: Sparkles, title: 'AI 智能录入', lines: ['本地中文规则引擎解析自然语言', '识别结果可逐项修改确认', '未识别字段标记为待确认', '不经确认不会写入数据库'] },
            { icon: Cloud, title: '部署与存储', lines: ['Supabase Database 持久化', 'Supabase Storage 图片存储', '支持 Excel / CSV 导入导出', '响应式布局，适配手机与电脑'] },
          ].map((c) => {
            const Icon = c.icon
            return (
              <div key={c.title} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center gap-2"><Icon className="h-4 w-4 text-brand-600" /><p className="text-xs font-semibold text-slate-800">{c.title}</p></div>
                <ul className="space-y-1">{c.lines.map((l) => <li key={l} className="flex items-center gap-1.5 text-[11px] text-slate-500"><CheckCircle2 className="h-3 w-3 text-emerald-500" />{l}</li>)}</ul>
              </div>
            )
          })}
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400"><Info className="h-3.5 w-3.5" />房源智配系统 v1.0 · 面向房产经纪人的内部管理工具</p>
      </div>
    </div>
  )
}
