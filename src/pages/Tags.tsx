import { useMemo, useState } from 'react'
import { Plus, Search, Trash2, Edit3, ArrowRight, Palette } from 'lucide-react'
import { useStore } from '../lib/store'
import { Button, Modal, Input, Badge, EmptyState, SectionTitle } from '../components/UI'
import { savePropertyTag, saveClientTag, removePropertyTag, removeClientTag } from '../lib/supabase'
import type { TagDef } from '../types'
import { cn } from '../lib/utils'

const COLORS = ['#2563eb', '#0d9488', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777']

export function Tags() {
  const { propertyTags, clientTags, properties, clients, refresh, toast, confirm, navigate } = useStore()
  const [tab, setTab] = useState<'property' | 'client'>('property')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<TagDef | null | 'new'>(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])

  const list = tab === 'property' ? propertyTags : clientTags
  const filtered = list.filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase()))
  const usage = useMemo(() => (name: string) => tab === 'property'
    ? properties.filter((p) => p.tags.includes(name)).length
    : clients.filter((c) => c.tags.includes(name)).length,
  [tab, properties, clients])

  const openNew = () => { setEditing('new'); setName(''); setColor(tab === 'property' ? '#2563eb' : '#0d9488') }
  const openEdit = (t: TagDef) => { setEditing(t); setName(t.name); setColor(t.color) }

  const save = async () => {
    if (!name.trim()) { toast('请填写标签名称', 'error'); return }
    try {
      if (editing === 'new') await (tab === 'property' ? savePropertyTag : saveClientTag)({ name: name.trim(), color })
      else if (editing) await (tab === 'property' ? savePropertyTag : saveClientTag)({ ...editing, name: name.trim(), color })
      await refresh(); toast('标签已保存'); setEditing(null)
    } catch (e) { toast(`保存失败：${(e as Error).message}`, 'error') }
  }

  const del = async (t: TagDef) => {
    if (!await confirm('删除标签', `删除「${t.name}」不会删除已使用该标签的房源或客户，确定继续吗？`)) return
    await (tab === 'property' ? removePropertyTag : removeClientTag)(t.id)
    await refresh(); toast('标签已删除')
  }

  const autoTags = tab === 'property'
    ? Array.from(new Set(properties.flatMap((p) => p.tags)))
    : Array.from(new Set(clients.flatMap((c) => c.tags)))
  const notDefined = autoTags.filter((t) => !list.some((d) => d.name === t))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button onClick={() => setTab('property')} className={cn('rounded-md px-3 py-1.5 text-xs font-medium', tab === 'property' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}>房源标签 ({propertyTags.length})</button>
          <button onClick={() => setTab('client')} className={cn('rounded-md px-3 py-1.5 text-xs font-medium', tab === 'client' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}>客户标签 ({clientTags.length})</button>
        </div>
        <Button variant="primary" onClick={openNew}><Plus className="h-4 w-4" />新建标签</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card-base p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="搜索标签名称…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Badge color="slate">共 {list.length} 个标签</Badge>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="暂无标签" description="创建标签后可在此管理，并在房源/客户表单中使用" action={<Button size="sm" variant="primary" onClick={openNew}><Plus className="h-4 w-4" />新建标签</Button>} />
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filtered.map((t) => (
                <div key={t.id} className="group flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-brand-200">
                  <span className="h-8 w-1.5 rounded-full" style={{ background: t.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{t.name}</p>
                    <button onClick={() => navigate(tab === 'property' ? 'properties' : 'clients', { tag: t.name })}
                      className="mt-0.5 flex items-center gap-1 text-[11px] text-brand-600 hover:underline">
                      被 {usage(t.name)} {tab === 'property' ? '套房源' : '位客户'}使用 <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="flex gap-1 opacity-60 transition group-hover:opacity-100">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(t)}><Edit3 className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => void del(t)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card-base p-5">
            <SectionTitle title="说明" />
            <div className="space-y-3 text-xs leading-6 text-slate-600">
              <p><span className="font-medium text-slate-800">结构化标签</span>：预算、面积、学区、区域、户型、付款方式等字段，可直接用于智能匹配与筛选。</p>
              <p><span className="font-medium text-slate-800">自定义标签</span>：如「学区房」「近地铁」「满五唯一」，支持多选与组合筛选。</p>
              <p><span className="font-medium text-slate-800">使用数量</span>：统计当前标签被多少条房源/客户记录引用，点击可查看关联数据。</p>
            </div>
          </div>
          <div className="card-base p-5">
            <SectionTitle title={`数据中已有但未登记的标签 (${notDefined.length})`} />
            {notDefined.length === 0 ? <p className="text-xs text-slate-400">全部标签均已登记</p> : (
              <div className="flex flex-wrap gap-1.5">
                {notDefined.map((t) => (
                  <button key={t} onClick={() => { openNew(); setName(t) }} className="rounded-md border border-dashed border-slate-300 px-2 py-1 text-[11px] text-slate-600 hover:border-brand-400 hover:text-brand-600">+ {t}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? '新建标签' : '编辑标签'} size="sm"
        footer={<><Button onClick={() => setEditing(null)}>取消</Button><Button variant="primary" onClick={() => void save()}>保存</Button></>}>
        <div className="space-y-4">
          <div>
            <label className="label-base">标签名称</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="例如 学区房" />
          </div>
          <div>
            <label className="label-base"><Palette className="mr-1 inline h-3.5 w-3.5" />标签颜色</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} className={cn('h-8 w-8 rounded-lg border-2 transition', color === c ? 'border-slate-800 scale-110' : 'border-transparent')}
                  style={{ background: c }} aria-label={c} />
              ))}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">预览：<Badge color="blue"><span style={{ color }}>{name || '标签名称'}</span></Badge></div>
        </div>
      </Modal>
    </div>
  )
}
