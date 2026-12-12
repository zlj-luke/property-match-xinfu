import { useMemo, useState } from 'react'
import {
  Plus, Wand2, Search, LayoutGrid, List, Download, FileSpreadsheet, Trash2,
  ChevronUp, ChevronDown, Filter, Target, MessageSquare,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Badge, Input, Select, EmptyState, Loading, Pagination } from '../components/UI'
import { cn, downloadRows, fmtDate, maskPhone } from '../lib/utils'
import { batchClientStatus } from '../lib/supabase'

function Checkbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label="选择" />
}

export function Clients() {
  const { clients, clientTags, loading, setModal, navigate, toast, refresh, confirm, maskPhones } = useStore()
  const [view, setView] = useState<'table' | 'card'>('table')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('全部')
  const [district, setDistrict] = useState('全部')
  const [payment, setPayment] = useState('全部')
  const [tags, setTags] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [batchStatus, setBatchStatus] = useState('跟进中')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ key: 'created_at' | 'budget_max' | 'area_max'; dir: 'asc' | 'desc' }>({ key: 'created_at', dir: 'desc' })
  const pageSize = 10

  const allTags = useMemo(() => Array.from(new Set([...clientTags.map((t) => t.name), ...clients.flatMap((c) => c.tags)])), [clientTags, clients])
  const districts = useMemo(() => Array.from(new Set(clients.flatMap((c) => c.intent_districts))), [clients])

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase()
    let list = clients.filter((c) => {
      if (status !== '全部' && c.status !== status) return false
      if (district !== '全部' && !c.intent_districts.includes(district)) return false
      if (payment !== '全部' && c.payment_preference !== payment) return false
      if (tags.length && !tags.every((t) => c.tags.includes(t))) return false
      if (keyword) {
        const hay = [c.code, c.name, c.phone, ...c.intent_districts, ...c.intent_school_districts, ...c.tags].join(' ').toLowerCase()
        if (!hay.includes(keyword)) return false
      }
      return true
    })
    list = [...list].sort((a, b) => {
      const av = a[sort.key] ?? 0, bv = b[sort.key] ?? 0
      if (typeof av === 'string' && typeof bv === 'string') return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      return sort.dir === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number)
    })
    return list
  }, [clients, q, status, district, payment, tags, sort])

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)
  const toggleSort = (key: typeof sort.key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))

  const doExport = (type: 'xlsx' | 'csv') => {
    const rows = filtered.map((c) => ({
      客户编号: c.code, 客户姓名: c.name, 联系方式: c.phone, 最低预算万: c.budget_min,
      最高预算万: c.budget_max, 最小面积: c.area_min, 最大面积: c.area_max,
      意向区域: c.intent_districts.join('、'), 意向学区: c.intent_school_districts.join('、'),
      意向学校: c.intent_schools.join('、'), 接受其他学区: c.accept_other_districts ? '是' : '否',
      付款偏好: c.payment_preference, 户型需求: c.layout_preference.join('、'),
      购房时间: c.purchase_timing, 特色偏好: c.feature_preferences.join('、'),
      需求标签: c.tags.join('、'), 状态: c.status, 最近跟进: c.last_follow_up_at || '', 备注: c.notes,
    }))
    downloadRows(rows, `客户数据_${new Date().toISOString().slice(0, 10)}`, type)
    toast(`已导出 ${rows.length} 条客户数据`)
  }

  const doBatch = async () => {
    if (!selected.length) return
    if (!await confirm('批量修改状态', `确定将选中的 ${selected.length} 位客户状态改为「${batchStatus}」吗？`)) return
    await batchClientStatus(selected, batchStatus)
    await refresh(); setSelected([]); toast(`已更新 ${selected.length} 位客户`)
  }

  const doBatchDelete = async () => {
    if (!selected.length) return
    if (!await confirm('批量删除客户', `确定删除选中的 ${selected.length} 位客户吗？该操作不可恢复。`, true)) return
    const { removeClient } = await import('../lib/supabase')
    await Promise.all(selected.map((id) => removeClient(id)))
    await refresh(); setSelected([]); toast('已删除选中客户')
  }

  if (loading) return <Loading text="正在加载客户…" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setModal({ type: 'clientForm' })}><Plus className="h-4 w-4" />新增客户</Button>
          <Button variant="outline" onClick={() => setModal({ type: 'ai', kind: 'client' })}><Wand2 className="h-4 w-4" />AI 智能录入</Button>
          <Button onClick={() => navigate('import', { tab: 'client' })}><FileSpreadsheet className="h-4 w-4" />批量导入</Button>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => doExport('xlsx')}><Download className="h-4 w-4" />导出 Excel</Button>
          <Button size="sm" onClick={() => doExport('csv')}><Download className="h-4 w-4" />导出 CSV</Button>
        </div>
      </div>

      <div className="card-base p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="搜索编号、姓名、电话、区域、标签…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="w-28">
            {['全部', '待跟进', '跟进中', '已成交', '暂缓'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={district} onChange={(e) => { setDistrict(e.target.value); setPage(1) }} className="w-28">
            <option>全部</option>{districts.map((d) => <option key={d}>{d}</option>)}
          </Select>
          <Select value={payment} onChange={(e) => { setPayment(e.target.value); setPage(1) }} className="w-28">
            {['全部', '全款', '贷款', '均可', '尚未确定'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <div className="flex rounded-lg border border-slate-200 p-0.5">
            <button onClick={() => setView('table')} className={cn('rounded-md p-1.5', view === 'table' ? 'bg-brand-50 text-brand-600' : 'text-slate-400 hover:bg-slate-50')}><List className="h-4 w-4" /></button>
            <button onClick={() => setView('card')} className={cn('rounded-md p-1.5', view === 'card' ? 'bg-brand-50 text-brand-600' : 'text-slate-400 hover:bg-slate-50')}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
        {allTags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <Filter className="mr-1 h-3.5 w-3.5 text-slate-400" />
            <span className="mr-1 text-[11px] text-slate-400">需求标签</span>
            {allTags.slice(0, 24).map((t) => (
              <button key={t} onClick={() => { setTags((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]); setPage(1) }}
                className={cn('rounded-md border px-2 py-0.5 text-[11px] transition',
                  tags.includes(t) ? 'border-brand-500 bg-brand-50 font-medium text-brand-700' : 'border-slate-200 text-slate-500 hover:border-brand-300')}>
                {t}
              </button>
            ))}
            {tags.length > 0 && <button onClick={() => setTags([])} className="ml-1 text-[11px] text-red-500 hover:underline">清除</button>}
          </div>
        )}
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5">
          <span className="text-xs font-medium text-brand-800">已选择 {selected.length} 位客户</span>
          <Select value={batchStatus} onChange={(e) => setBatchStatus(e.target.value)} className="h-8 w-28 py-1 text-xs">
            {['待跟进', '跟进中', '已成交', '暂缓'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Button size="sm" variant="primary" onClick={() => void doBatch()}>批量修改状态</Button>
          <Button size="sm" variant="danger" onClick={() => void doBatchDelete()}><Trash2 className="h-3.5 w-3.5" />批量删除</Button>
          <button onClick={() => setSelected([])} className="ml-auto text-xs text-brand-700 hover:underline">取消选择</button>
        </div>
      )}

      <div className="card-base overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState variant="person" title="没有找到客户" description="调整筛选条件，或录入第一位客户" action={<Button variant="primary" size="sm" onClick={() => setModal({ type: 'clientForm' })}><Plus className="h-4 w-4" />新增客户</Button>} />
        ) : view === 'table' ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px]">
                <thead>
                  <tr>
                    <th className="th-base w-10"><Checkbox checked={selected.length === paged.length && paged.length > 0} onChange={() => setSelected(selected.length === paged.length ? [] : paged.map((c) => c.id))} /></th>
                    <th className="th-base">客户信息</th>
                    <th className="th-base"><button className="flex items-center gap-1" onClick={() => toggleSort('budget_max')}>预算 {sort.key === 'budget_max' ? (sort.dir === 'desc' ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />) : null}</button></th>
                    <th className="th-base"><button className="flex items-center gap-1" onClick={() => toggleSort('area_max')}>需求面积 {sort.key === 'area_max' ? (sort.dir === 'desc' ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />) : null}</button></th>
                    <th className="th-base">意向学区</th>
                    <th className="th-base">付款方式</th>
                    <th className="th-base">状态</th>
                    <th className="th-base">需求标签</th>
                    <th className="th-base">最近跟进</th>
                    <th className="th-base text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((c) => (
                    <tr key={c.id} className="group hover:bg-slate-50/70">
                      <td className="td-base"><Checkbox checked={selected.includes(c.id)} onChange={() => setSelected((s) => s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id])} /></td>
                      <td className="td-base">
                        <button onClick={() => setModal({ type: 'clientDetail', row: c })} className="text-left">
                          <p className="font-medium text-slate-800 hover:text-brand-600">{c.name}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{c.code} · {maskPhones ? maskPhone(c.phone) : c.phone || '未填电话'}</p>
                        </button>
                      </td>
                      <td className="td-base"><span className="font-semibold text-brand-700">{c.budget_min ?? '?'}~{c.budget_max ?? '?'} 万</span></td>
                      <td className="td-base">{c.area_min ?? '?'}~{c.area_max ?? '?'} ㎡</td>
                      <td className="td-base"><p className="max-w-[130px] truncate">{c.intent_school_districts.join('、') || '待确认'}</p><p className="mt-0.5 max-w-[130px] truncate text-[11px] text-slate-400">{c.housing_preference || '不限'} · {c.elevator_preference || '不限'} · {c.floor_min !== null || c.floor_max !== null ? `${c.floor_min ?? '?'}-${c.floor_max ?? '?'}层` : '楼层不限'}</p></td>
                      <td className="td-base">{c.payment_preference}</td>
                      <td className="td-base"><Badge color={c.status === '已成交' ? 'green' : c.status === '待跟进' ? 'amber' : c.status === '跟进中' ? 'blue' : 'slate'}>{c.status}</Badge></td>
                      <td className="td-base"><div className="flex max-w-[150px] flex-wrap gap-1">{c.tags.slice(0, 2).map((t) => <Badge key={t} color="teal">{t}</Badge>)}{c.tags.length > 2 && <Badge color="slate">+{c.tags.length - 2}</Badge>}</div></td>
                      <td className="td-base text-[11px] text-slate-500">{fmtDate(c.last_follow_up_at)}</td>
                      <td className="td-base text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'matchClient', row: c })}><Target className="h-3.5 w-3.5" />匹配</Button>
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'clientDetail', row: c })}><MessageSquare className="h-3.5 w-3.5" />跟进</Button>
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'clientForm', row: c })}>编辑</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onChange={setPage} />
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {paged.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-3 transition hover:border-brand-200 hover:shadow-card">
                <div className="flex items-center justify-between">
                  <button onClick={() => setModal({ type: 'clientDetail', row: c })} className="text-sm font-semibold text-slate-800 hover:text-brand-600">{c.name}</button>
                  <Badge color={c.status === '待跟进' ? 'amber' : c.status === '已成交' ? 'green' : 'blue'}>{c.status}</Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{c.code} · {maskPhones ? maskPhone(c.phone) : c.phone || '未填电话'}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div><p className="text-[10px] text-slate-400">预算</p><p className="text-xs font-semibold text-brand-700">{c.budget_min ?? '?'}~{c.budget_max ?? '?'} 万</p></div>
                  <div><p className="text-[10px] text-slate-400">面积</p><p className="text-xs font-semibold text-slate-700">{c.area_min ?? '?'}~{c.area_max ?? '?'} ㎡</p></div>
                </div>
                <p className="mt-2 truncate text-[11px] text-slate-500">学区：{c.intent_school_districts.join('、') || '待确认'}</p>
                <div className="mt-2 flex flex-wrap gap-1">{c.tags.slice(0, 3).map((t) => <Badge key={t} color="teal">{t}</Badge>)}</div>
                <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'matchClient', row: c })}><Target className="h-3.5 w-3.5" />匹配房源</Button>
                  <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'clientForm', row: c })}>编辑</Button>
                </div>
              </div>
            ))}
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onChange={setPage} />
          </div>
        )}
      </div>
      <p className="text-right text-[11px] text-slate-400">共 {filtered.length} 位客户 · 联系方式默认脱敏，可在系统设置中调整</p>
    </div>
  )
}
