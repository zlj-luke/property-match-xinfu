import React from 'react'
import {
  Users, Plus, Sparkles, ArrowRight, TrendingUp, Wand2, Clock, Target,
  Home, CheckCircle2,
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { useStore } from '../lib/store'
import { Button, Badge, EmptyState, Loading, SectionTitle } from '../components/UI'
import { cn, fmtMoney, fmtArea, fmtDate, maskPhone, isToday } from '../lib/utils'

export function Dashboard() {
  const { properties, clients, records, loading, navigate, setModal, maskPhones } = useStore()

  const stats = [
    { label: '当前有效房源', value: properties.filter((p) => p.status === '在售').length, icon: Home, color: 'text-brand-600 bg-brand-50', to: 'properties' as const, payload: { tab: '在售' } },
    { label: '当前客户', value: clients.length, icon: Users, color: 'text-teal-600 bg-teal-50', to: 'clients' as const },
    { label: '今日新增房源', value: properties.filter((p) => isToday(p.created_at)).length, icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50', to: 'properties' as const },
    { label: '今日新增客户', value: clients.filter((c) => isToday(c.created_at)).length, icon: Clock, color: 'text-amber-600 bg-amber-50', to: 'clients' as const },
    { label: '待跟进客户', value: clients.filter((c) => c.status === '待跟进').length, icon: Users, color: 'text-violet-600 bg-violet-50', to: 'clients' as const, payload: { tab: '待跟进' } },
    { label: '已匹配房源', value: new Set(records.filter((r) => r.property_id).map((r) => r.property_id)).size, icon: Target, color: 'text-rose-600 bg-rose-50', to: 'matching' as const, payload: { tab: 'history' } },
  ]

  const chartData = React.useMemo(() => {
    const days: Array<{ name: string; 房源: number; 客户: number }> = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      days.push({
        name: `${d.getMonth() + 1}/${d.getDate()}`,
        房源: properties.filter((p) => p.created_at?.startsWith(key)).length,
        客户: clients.filter((c) => c.created_at?.startsWith(key)).length,
      })
    }
    return days
  }, [properties, clients])

  if (loading) return <Loading text="正在加载工作台数据…" />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">数据概览</h2>
          <p className="mt-0.5 text-xs text-slate-500">点击卡片可跳转到对应管理页面</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setModal({ type: 'propertyForm' })}><Plus className="h-4 w-4" />新增房源</Button>
          <Button onClick={() => setModal({ type: 'clientForm' })}><Plus className="h-4 w-4" />新增客户</Button>
          <Button variant="outline" onClick={() => setModal({ type: 'ai', kind: 'client' })}><Wand2 className="h-4 w-4" />AI 智能录入</Button>
          <Button onClick={() => navigate('matching')}><Sparkles className="h-4 w-4" />智能匹配</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <button key={s.label} onClick={() => navigate(s.to, s.payload)}
              className="card-base group p-4 text-left transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop">
              <div className="flex items-center justify-between">
                <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', s.color)}><Icon className="h-[18px] w-[18px]" /></span>
                <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">{s.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{s.label}</p>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card-base p-5 xl:col-span-2">
          <SectionTitle title="近 7 日新增趋势" extra={<Badge color="blue">实时统计</Badge>} />
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }} />
                <Bar dataKey="房源" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="客户" fill="#14b8a6" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card-base p-5">
          <SectionTitle title="快捷操作" />
          <div className="space-y-2.5">
            {[
              { icon: Plus, title: '新增房源', desc: '录入一套新房源及标签', action: () => setModal({ type: 'propertyForm' }), color: 'bg-brand-50 text-brand-600' },
              { icon: Plus, title: '新增客户', desc: '建立客户购房需求档案', action: () => setModal({ type: 'clientForm' }), color: 'bg-teal-50 text-teal-600' },
              { icon: Wand2, title: 'AI 智能录入', desc: '粘贴文字自动生成标签', action: () => setModal({ type: 'ai', kind: 'client' }), color: 'bg-violet-50 text-violet-600' },
              { icon: Sparkles, title: '智能匹配', desc: '一键找到最合适的房源', action: () => navigate('matching'), color: 'bg-amber-50 text-amber-600' },
            ].map((a) => {
              const Icon = a.icon
              return (
                <button key={a.title} onClick={a.action} className="flex w-full items-center gap-3 rounded-lg border border-slate-100 p-3 text-left transition hover:border-brand-200 hover:bg-brand-50/40">
                  <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', a.color)}><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-xs font-medium text-slate-800">{a.title}</span><span className="block truncate text-[11px] text-slate-400">{a.desc}</span></span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <RecentCard title="最近新增房源" action={() => navigate('properties')}>
          {properties.slice(0, 5).map((p) => (
            <button key={p.id} onClick={() => setModal({ type: 'propertyDetail', row: p })} className="flex w-full items-center gap-3 border-b border-slate-50 py-2.5 text-left last:border-0 hover:bg-slate-50/60">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">{p.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{p.district || '区域待确认'} · {fmtArea(p.area)}</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-brand-600">{fmtMoney(p.total_price)}</span>
            </button>
          ))}
          {!properties.length && <EmptyState variant="house" title="暂无房源" action={<Button size="sm" onClick={() => setModal({ type: 'propertyForm' })}>新增房源</Button>} />}
        </RecentCard>

        <RecentCard title="最近新增客户" action={() => navigate('clients')}>
          {clients.slice(0, 5).map((c) => (
            <button key={c.id} onClick={() => setModal({ type: 'clientDetail', row: c })} className="flex w-full items-center gap-3 border-b border-slate-50 py-2.5 text-left last:border-0 hover:bg-slate-50/60">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-[11px] font-medium text-teal-700">{c.name.slice(0, 2)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">{c.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{maskPhones ? maskPhone(c.phone) : c.phone || '未填联系方式'}</p>
              </div>
              <span className="shrink-0 text-[11px] text-slate-400">{fmtDate(c.created_at)}</span>
            </button>
          ))}
          {!clients.length && <EmptyState variant="person" title="暂无客户" action={<Button size="sm" onClick={() => setModal({ type: 'clientForm' })}>新增客户</Button>} />}
        </RecentCard>

        <RecentCard title="最近匹配记录" action={() => navigate('matching', { tab: 'history' })}>
          {records.slice(0, 5).map((r) => (
            <div key={r.id} className="flex w-full items-center gap-3 border-b border-slate-50 py-2.5 last:border-0">
              <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', r.score >= 85 ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600')}>
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">{r.client_name || '客户'} → {r.property_title || '房源'}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{fmtDate(r.created_at, true)}</p>
              </div>
              <span className={cn('shrink-0 text-xs font-bold', r.score >= 85 ? 'text-emerald-600' : 'text-brand-600')}>{r.score}%</span>
            </div>
          ))}
          {!records.length && <EmptyState variant="match" title="暂无匹配记录" description="在房源或客户详情中点击匹配按钮即可记录" />}
        </RecentCard>
      </div>
    </div>
  )
}

function RecentCard({ title, action, children }: { title: string; action: () => void; children: React.ReactNode }) {
  return (
    <div className="card-base p-5">
      <SectionTitle title={title} extra={<button onClick={action} className="flex items-center gap-1 text-[11px] text-brand-600 hover:underline">查看全部 <ArrowRight className="h-3 w-3" /></button>} />
      <div className="min-h-[80px]">{children}</div>
    </div>
  )
}
