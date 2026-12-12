import { useMemo, useState } from 'react'
import {
  Sparkles, Search, Target, ArrowUpDown, Trash2, History, Settings2, CheckCircle2,
  Building2, Users, Wand2,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Input, Select, EmptyState, ProgressBar } from '../components/UI'
import { MatchCard } from '../components/Modals'
import { matchPropertiesForClient, matchClientsForProperty, LEVEL_STYLE } from '../lib/matcher'
import { addMatchRecord, clearMatchRecords } from '../lib/supabase'
import { cn, fmtDate } from '../lib/utils'
import type { MatchResult } from '../types'

type Tab = 'c2p' | 'p2c' | 'history'

export function Matching() {
  const { properties, clients, records, weights, refresh, toast, confirm, setModal, navigate, payload } = useStore()
  const [tab, setTab] = useState<Tab>(payload.tab === 'history' ? 'history' : 'c2p')
  const [clientId, setClientId] = useState(payload.id || '')
  const [propertyId, setPropertyId] = useState(payload.id || '')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'score' | 'price' | 'area'>('score')
  const [level, setLevel] = useState('全部')
  const [results, setResults] = useState<MatchResult[]>([])
  const [ran, setRan] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)

  const activeClients = clients.filter((c) => c.status !== '已成交')
  const activeProperties = properties.filter((p) => p.status === '在售')

  const runClient = () => {
    const c = clients.find((x) => x.id === clientId)
    if (!c) { toast('请先选择客户', 'error'); return }
    setResults(matchPropertiesForClient(c, activeProperties, weights)); setRan(true)
  }
  const runProperty = () => {
    const p = properties.find((x) => x.id === propertyId)
    if (!p) { toast('请先选择房源', 'error'); return }
    setResults(matchClientsForProperty(p, activeClients, weights)); setRan(true)
  }

  const sorted = useMemo(() => {
    const list = [...results].sort((a, b) => {
      if (sort === 'price') return (a.property?.total_price ?? 0) - (b.property?.total_price ?? 0)
      if (sort === 'area') return (a.property?.area ?? 0) - (b.property?.area ?? 0)
      return b.score - a.score
    })
    return level === '全部' ? list : list.filter((r) => r.level === level)
  }, [results, sort, level])

  const record = async (r: MatchResult) => {
    setSaving(r.id)
    try {
      await addMatchRecord({
        direction: tab === 'c2p' ? 'client_to_property' : 'property_to_client',
        client_id: tab === 'c2p' ? clientId : r.client?.id || null,
        property_id: tab === 'c2p' ? r.property?.id || null : propertyId,
        client_name: tab === 'c2p' ? clients.find((c) => c.id === clientId)?.name || null : r.client?.name || null,
        property_title: tab === 'c2p' ? r.property?.title || null : properties.find((p) => p.id === propertyId)?.title || null,
        score: r.score, level: r.level, reasons: r.reasons, mismatches: r.mismatches, pending: r.pending,
      })
      await refresh(); toast('匹配记录已保存')
    } finally { setSaving(null) }
  }

  const doClear = async () => {
    if (!await confirm('清空匹配历史', '确定清空全部历史匹配记录吗？该操作不可恢复。', true)) return
    await clearMatchRecords(); await refresh(); toast('已清空匹配历史')
  }

  const filteredRecords = records.filter((r) => {
    if (!q.trim()) return true
    return `${r.client_name || ''}${r.property_title || ''}`.toLowerCase().includes(q.trim().toLowerCase())
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {([
            { key: 'c2p' as Tab, label: '客户匹配房源', icon: Users },
            { key: 'p2c' as Tab, label: '房源匹配客户', icon: Building2 },
            { key: 'history' as Tab, label: `历史记录 (${records.length})`, icon: History },
          ]).map((t) => {
            const Icon = t.icon
            return (
              <button key={t.key} onClick={() => { setTab(t.key); setRan(false) }}
                className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition',
                  tab === t.key ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}>
                <Icon className="h-3.5 w-3.5" />{t.label}
              </button>
            )
          })}
        </div>
        <Button variant="outline" onClick={() => navigate('settings')}><Settings2 className="h-4 w-4" />匹配规则设置</Button>
      </div>

      {tab !== 'history' ? (
        <>
          <div className="card-base flex flex-wrap items-end gap-3 p-5">
            <div className="min-w-[240px] flex-1">
              <label className="label-base">{tab === 'c2p' ? '选择客户' : '选择房源'}</label>
              <Select value={tab === 'c2p' ? clientId : propertyId}
                onChange={(e) => tab === 'c2p' ? setClientId(e.target.value) : setPropertyId(e.target.value)}>
                <option value="">请选择…</option>
                {tab === 'c2p'
                  ? activeClients.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.budget_min ?? '?'}~{c.budget_max ?? '?'}万 · {c.status}</option>)
                  : activeProperties.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.total_price ?? '?'}万 · {p.district || '区域待确认'}</option>)}
              </Select>
            </div>
            <Button variant="primary" onClick={tab === 'c2p' ? runClient : runProperty}><Sparkles className="h-4 w-4" />开始智能匹配</Button>
            <div className="ml-auto hidden text-[11px] leading-5 text-slate-400 lg:block">
              价格允许上下浮动 3 万 · 权重：价格 {weights.price} · 学区 {weights.school} · 电梯 {weights.elevator} · 楼层 {weights.floor} · 顶层 {weights.topFloor} · 一层 {weights.firstFloor} · 类型 {weights.housingType}
            </div>
          </div>

          {!ran ? (
            <div className="card-base">
              <EmptyState
                variant="match"
                title="选择客户或房源后开始匹配"
                description="系统按价格、面积、学区、付款方式、区域、户型六个维度评分，并逐条说明匹配原因、不符合项与待确认信息。"
                action={<div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setModal({ type: 'ai', kind: 'client' })}><Wand2 className="h-4 w-4" />AI 录入客户</Button>
                  <Button size="sm" variant="outline" onClick={() => navigate('clients')}>前往客户管理</Button>
                </div>} />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <ArrowUpDown className="h-4 w-4 text-slate-400" />
                <span className="text-xs text-slate-500">排序</span>
                <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-8 w-24 py-1 text-xs">
                  <option value="score">匹配度</option><option value="price">价格</option><option value="area">面积</option>
                </Select>
                <span className="ml-2 text-xs text-slate-500">结果等级</span>
                <Select value={level} onChange={(e) => setLevel(e.target.value)} className="h-8 w-32 py-1 text-xs">
                  {['全部', '高度匹配', '较高匹配', '可考虑', '不符合核心条件'].map((l) => <option key={l}>{l}</option>)}
                </Select>
                <span className="ml-auto text-xs text-slate-500">共 {sorted.length} 条结果</span>
              </div>
              {sorted.length === 0 ? <div className="card-base"><EmptyState title="该等级下暂无结果" description="可切换等级或调整筛选条件" /></div> : (
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {sorted.map((r) => (
                    <MatchCard key={r.id} result={r} direction={tab === 'c2p' ? 'c2p' : 'p2c'}
                      onOpen={() => setModal(tab === 'c2p'
                        ? { type: 'propertyDetail', row: r.property! }
                        : { type: 'clientDetail', row: r.client! })}
                      action={<Button size="sm" variant="outline" loading={saving === r.id} onClick={() => void record(r)}>记录匹配</Button>} />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className="card-base flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="搜索客户或房源名称…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button variant="danger" size="sm" onClick={() => void doClear()}><Trash2 className="h-4 w-4" />清空历史</Button>
          </div>
          <div className="card-base overflow-hidden">
            {filteredRecords.length === 0 ? (
              <EmptyState variant="match" title="暂无历史匹配记录" description="在匹配结果中点击「记录匹配」即可保存" />
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredRecords.map((r) => {
                  const style = LEVEL_STYLE[r.level as keyof typeof LEVEL_STYLE] || LEVEL_STYLE.可考虑
                  return (
                    <div key={r.id} className="px-5 py-4 transition hover:bg-slate-50/60">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', style.bg, style.text)}><Target className="h-4 w-4" /></span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-800">{r.client_name || '客户'} → {r.property_title || '房源'}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {r.direction === 'client_to_property' ? '客户匹配房源' : '房源匹配客户'} · {fmtDate(r.created_at, true)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={cn('text-lg font-bold', r.score >= 85 ? 'text-emerald-600' : r.score >= 70 ? 'text-brand-600' : 'text-slate-500')}>{r.score}%</span>
                          <span className={cn('rounded px-2 py-0.5 text-[11px]', style.bg, style.text)}>{r.level}</span>
                        </div>
                      </div>
                      <div className="mt-2 pl-12">
                        <ProgressBar value={r.score} color={r.score >= 85 ? 'bg-emerald-500' : 'bg-brand-600'} />
                        <div className="mt-2 space-y-1">
                          {r.reasons.slice(0, 3).map((reason, i) => <p key={i} className="flex items-start gap-1.5 text-[11px] text-slate-600"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />{reason}</p>)}
                          {r.pending.slice(0, 2).map((p, i) => <p key={i} className="text-[11px] text-slate-400">待确认：{p}</p>)}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
