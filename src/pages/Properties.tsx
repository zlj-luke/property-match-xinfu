import { useMemo, useState } from 'react'
import {
  Plus, Wand2, Search, LayoutGrid, List, Download, FileSpreadsheet, Trash2,
  ChevronUp, ChevronDown, Filter, Target,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Badge, Input, Select, EmptyState, Loading, Pagination } from '../components/UI'
import { cn, downloadRows, fmtArea, fmtDate, fmtMoney } from '../lib/utils'
import { batchPropertyStatus } from '../lib/supabase'

function Checkbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label="选择" />
}

export function Properties() {
  const { properties, propertyTags, loading, setModal, navigate, toast, refresh, confirm } = useStore()
  const [view, setView] = useState<'table' | 'card'>('table')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('全部')
  const [district, setDistrict] = useState('全部')
  const [payment, setPayment] = useState('全部')
  const [elevator, setElevator] = useState('全部')
  const [housingType, setHousingType] = useState('全部')
  const [tags, setTags] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [batchStatus, setBatchStatus] = useState('在售')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<{ key: 'created_at' | 'total_price' | 'area'; dir: 'asc' | 'desc' }>({ key: 'created_at', dir: 'desc' })
  const pageSize = 10

  const allTags = useMemo(() => Array.from(new Set([...propertyTags.map((t) => t.name), ...properties.flatMap((p) => p.tags)])), [propertyTags, properties])
  const districts = useMemo(() => Array.from(new Set(properties.map((p) => p.district).filter(Boolean) as string[])), [properties])

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase()
    let list = properties.filter((p) => {
      if (status !== '全部' && p.status !== status) return false
      if (district !== '全部' && p.district !== district) return false
      if (payment === '贷款' && !p.payment_methods.includes('贷款')) return false
      if (payment === '全款' && !p.payment_methods.includes('全款')) return false
      if (payment === '待确认' && (p.payment_methods.length > 0 || p.payment_confirmed)) return false
      if (elevator !== '全部' && p.elevator !== elevator) return false
      if (housingType !== '全部' && p.housing_type !== housingType) return false
      if (tags.length && !tags.every((t) => p.tags.includes(t))) return false
      if (keyword) {
        const hay = [p.code, p.title, p.address, p.district, p.school_district, p.layout, ...p.tags].join(' ').toLowerCase()
        if (!hay.includes(keyword)) return false
      }
      return true
    })
    list = [...list].sort((a, b) => {
      const av = a[sort.key] ?? 0, bv = b[sort.key] ?? 0
      if (typeof av === 'string' && typeof bv === 'string') {
        return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      }
      return sort.dir === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number)
    })
    return list
  }, [properties, q, status, district, payment, elevator, housingType, tags, sort])

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)
  const toggleSort = (key: typeof sort.key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))

  const doExport = (type: 'xlsx' | 'csv') => {
    const rows = filtered.map((p) => ({
      房源编号: p.code, 房源标题: p.title, 城市: p.city, 区域: p.district, 详细地址: p.address,
      建筑面积: p.area, 户型: p.layout, 总价万元: p.total_price,
      所属学区: p.school_district, 对应学校: p.school_name, 学区来源: p.district_source,
      学区更新时间: p.district_updated_at, 付款方式: p.payment_methods.join('、') || '待确认',
      付款确认: p.payment_confirmed ? '已确认' : '待确认', 状态: p.status,
      房源特色: p.features.join('、'), 标签: p.tags.join('、'), 备注: p.notes,
    }))
    downloadRows(rows, `房源数据_${new Date().toISOString().slice(0, 10)}`, type)
    toast(`已导出 ${rows.length} 条房源数据`)
  }

  const doBatch = async () => {
    if (!selected.length) return
    if (!await confirm('批量修改状态', `确定将选中的 ${selected.length} 套房源状态改为「${batchStatus}」吗？`)) return
    await batchPropertyStatus(selected, batchStatus)
    await refresh(); setSelected([]); toast(`已更新 ${selected.length} 套房源`)
  }

  const doBatchDelete = async () => {
    if (!selected.length) return
    if (!await confirm('批量删除房源', `确定删除选中的 ${selected.length} 套房源吗？该操作不可恢复。`, true)) return
    const { removeProperty } = await import('../lib/supabase')
    await Promise.all(selected.map((id) => removeProperty(id)))
    await refresh(); setSelected([]); toast('已删除选中房源')
  }

  if (loading) return <Loading text="正在加载房源…" />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => setModal({ type: 'propertyForm' })}><Plus className="h-4 w-4" />新增房源</Button>
          <Button variant="outline" onClick={() => setModal({ type: 'ai', kind: 'property' })}><Wand2 className="h-4 w-4" />AI 智能录入</Button>
          <Button onClick={() => navigate('import', { tab: 'property' })}><FileSpreadsheet className="h-4 w-4" />批量导入</Button>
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
            <Input className="pl-9" placeholder="搜索编号、标题、地址、学区、标签…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="w-28">
            {['全部', '在售', '已成交', '暂停售卖'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={district} onChange={(e) => { setDistrict(e.target.value); setPage(1) }} className="w-28">
            <option>全部</option>{districts.map((d) => <option key={d}>{d}</option>)}
          </Select>
          <Select value={payment} onChange={(e) => { setPayment(e.target.value); setPage(1) }} className="w-28">
            {['全部', '全款', '贷款', '待确认'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={elevator} onChange={(e) => { setElevator(e.target.value); setPage(1) }} className="w-28">
            {['全部', '电梯', '步梯'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select value={housingType} onChange={(e) => { setHousingType(e.target.value); setPage(1) }} className="w-32">
            {['全部', '改善性住房', '学区房', '普通住宅'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <div className="flex rounded-lg border border-slate-200 p-0.5">
            <button onClick={() => setView('table')} className={cn('rounded-md p-1.5', view === 'table' ? 'bg-brand-50 text-brand-600' : 'text-slate-400 hover:bg-slate-50')}><List className="h-4 w-4" /></button>
            <button onClick={() => setView('card')} className={cn('rounded-md p-1.5', view === 'card' ? 'bg-brand-50 text-brand-600' : 'text-slate-400 hover:bg-slate-50')}><LayoutGrid className="h-4 w-4" /></button>
          </div>
        </div>
        {allTags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <Filter className="mr-1 h-3.5 w-3.5 text-slate-400" />
            <span className="mr-1 text-[11px] text-slate-400">标签筛选</span>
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
          <span className="text-xs font-medium text-brand-800">已选择 {selected.length} 套房源</span>
          <Select value={batchStatus} onChange={(e) => setBatchStatus(e.target.value)} className="h-8 w-28 py-1 text-xs">
            {['在售', '已成交', '暂停售卖'].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Button size="sm" variant="primary" onClick={() => void doBatch()}>批量修改状态</Button>
          <Button size="sm" variant="danger" onClick={() => void doBatchDelete()}><Trash2 className="h-3.5 w-3.5" />批量删除</Button>
          <button onClick={() => setSelected([])} className="ml-auto text-xs text-brand-700 hover:underline">取消选择</button>
        </div>
      )}

      <div className="card-base overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState variant="house" title="没有找到房源" description="调整筛选条件，或录入第一套房源" action={<Button variant="primary" size="sm" onClick={() => setModal({ type: 'propertyForm' })}><Plus className="h-4 w-4" />新增房源</Button>} />
        ) : view === 'table' ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px]">
                <thead>
                  <tr>
                    <th className="th-base w-10"><Checkbox checked={selected.length === paged.length && paged.length > 0} onChange={() => setSelected(selected.length === paged.length ? [] : paged.map((p) => p.id))} /></th>
                    <th className="th-base">房源信息</th>
                    <th className="th-base">区域 / 学区</th>
                    <th className="th-base"><button className="flex items-center gap-1" onClick={() => toggleSort('area')}>面积 {sort.key === 'area' ? (sort.dir === 'desc' ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />) : null}</button></th>
                    <th className="th-base">户型</th>
                    <th className="th-base"><button className="flex items-center gap-1" onClick={() => toggleSort('total_price')}>总价 {sort.key === 'total_price' ? (sort.dir === 'desc' ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />) : null}</button></th>
                    <th className="th-base">付款方式</th>
                    <th className="th-base">状态</th>
                    <th className="th-base">标签</th>
                    <th className="th-base text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((p) => (
                    <tr key={p.id} className="group hover:bg-slate-50/70">
                      <td className="td-base"><Checkbox checked={selected.includes(p.id)} onChange={() => setSelected((s) => s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id])} /></td>
                      <td className="td-base">
                        <button onClick={() => setModal({ type: 'propertyDetail', row: p })} className="text-left">
                          <p className="max-w-[180px] truncate font-medium text-slate-800 hover:text-brand-600">{p.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{p.code} · {p.address || '地址待确认'}</p>
                        </button>
                      </td>
                      <td className="td-base"><p className="max-w-[130px] truncate">{p.district || '待确认'}</p><p className="mt-0.5 max-w-[130px] truncate text-[11px] text-slate-400">{p.school_district || (p.housing_type || '类型待确认')}</p></td>
                      <td className="td-base">{fmtArea(p.area)}</td>
                      <td className="td-base"><p>{p.layout || '待确认'}</p><p className="mt-0.5 text-[11px] text-slate-400">{p.floor ? `${p.floor}${p.total_floors ? `/${p.total_floors}` : ''}层` : '楼层待确认'} {p.elevator || ''}</p></td>
                      <td className="td-base"><span className="font-semibold text-brand-700">{fmtMoney(p.total_price)}</span></td>
                      <td className="td-base"><span className="text-xs">{p.payment_confirmed && p.payment_methods.length ? p.payment_methods.join('、') : '待确认'}</span></td>
                      <td className="td-base"><Badge color={p.status === '在售' ? 'green' : p.status === '已成交' ? 'blue' : 'amber'}>{p.status}</Badge></td>
                      <td className="td-base"><div className="flex max-w-[160px] flex-wrap gap-1">{p.tags.slice(0, 2).map((t) => <Badge key={t} color="blue">{t}</Badge>)}{p.tags.length > 2 && <Badge color="slate">+{p.tags.length - 2}</Badge>}</div></td>
                      <td className="td-base text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'matchProperty', row: p })}><Target className="h-3.5 w-3.5" />匹配</Button>
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'propertyForm', row: p })}>编辑</Button>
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
            {paged.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 p-3 transition hover:border-brand-200 hover:shadow-card">
                <div className="flex justify-between">
                  <button onClick={() => setModal({ type: 'propertyDetail', row: p })} className="text-left text-sm font-semibold text-slate-800 hover:text-brand-600">{p.title}</button>
                  <Badge color={p.status === '在售' ? 'green' : 'amber'}>{p.status}</Badge>
                </div>
                <p className="mt-1 truncate text-[11px] text-slate-400">{p.code} · {p.district || '区域待确认'}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div><p className="text-[10px] text-slate-400">总价</p><p className="text-xs font-semibold text-brand-700">{fmtMoney(p.total_price)}</p></div>
                  <div><p className="text-[10px] text-slate-400">面积</p><p className="text-xs font-semibold text-slate-700">{fmtArea(p.area)}</p></div>
                  <div><p className="text-[10px] text-slate-400">户型</p><p className="text-xs font-semibold text-slate-700">{p.layout || '待确认'}</p></div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">{p.tags.slice(0, 3).map((t) => <Badge key={t} color="blue">{t}</Badge>)}</div>
                <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'matchProperty', row: p })}><Target className="h-3.5 w-3.5" />匹配客户</Button>
                  <Button size="sm" variant="ghost" onClick={() => setModal({ type: 'propertyForm', row: p })}>编辑</Button>
                </div>
              </div>
            ))}
            <Pagination page={page} pageSize={pageSize} total={filtered.length} onChange={setPage} />
          </div>
        )}
      </div>
      <p className="text-right text-[11px] text-slate-400">共 {filtered.length} 套房源 · 最近更新 {fmtDate(properties[0]?.updated_at)}</p>
    </div>
  )
}
