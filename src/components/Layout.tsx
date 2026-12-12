import React, { useState } from 'react'
import {
  LayoutDashboard, Building2, Users, Sparkles, Tags, FileSpreadsheet, Settings,
  Menu, X, Cloud, HardDrive, ShieldCheck,
} from 'lucide-react'
import { useStore, type PageKey } from '../lib/store'
import { isLocalMode } from '../lib/supabase'
import { cn } from '../lib/utils'
import { Button } from './UI'
import { BrandMark } from './Illustrations'

const NAV: Array<{ key: PageKey; label: string; icon: React.ElementType; group: string }> = [
  { key: 'dashboard', label: '工作台', icon: LayoutDashboard, group: '概览' },
  { key: 'properties', label: '房源管理', icon: Building2, group: '业务管理' },
  { key: 'clients', label: '客户管理', icon: Users, group: '业务管理' },
  { key: 'matching', label: '智能匹配', icon: Sparkles, group: '业务管理' },
  { key: 'tags', label: '标签管理', icon: Tags, group: '系统' },
  { key: 'import', label: '数据导入', icon: FileSpreadsheet, group: '系统' },
  { key: 'settings', label: '系统设置', icon: Settings, group: '系统' },
]

const TITLES: Record<PageKey, { title: string; desc: string }> = {
  dashboard: { title: '工作台', desc: '房源与客户的整体经营概览' },
  properties: { title: '房源管理', desc: '统一管理房源信息与结构化标签' },
  clients: { title: '客户管理', desc: '管理客户档案、购房需求与跟进记录' },
  matching: { title: '智能匹配', desc: '基于需求标签为房源与客户双向匹配' },
  tags: { title: '标签管理', desc: '维护房源标签与客户标签体系' },
  import: { title: '数据导入与导出', desc: '批量导入房源/客户，导出数据备份' },
  settings: { title: '系统设置', desc: '匹配规则、隐私与数据管理' },
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { page, navigate } = useStore()
  const storageMode = isLocalMode() ? 'local' : 'cloud'
  let lastGroup = ''
  return (
    <>
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <BrandMark className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[15px] font-bold tracking-tight text-slate-900">房源智配</p>
          <p className="text-[10px] text-slate-400">PROPERTY SMART MATCH</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV.map((item) => {
          const showGroup = item.group !== lastGroup
          lastGroup = item.group
          const Icon = item.icon
          const active = page === item.key
          return (
            <React.Fragment key={item.key}>
              {showGroup && <p className="px-3 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.group}</p>}
              <button
                onClick={() => { navigate(item.key); onNavigate?.() }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                <Icon className={cn('h-[18px] w-[18px]', active ? 'text-brand-600' : 'text-slate-400')} />
                {item.label}
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-600" />}
              </button>
            </React.Fragment>
          )
        })}
      </nav>
      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
          {storageMode === 'cloud' ? <Cloud className="h-4 w-4 text-brand-600" /> : <HardDrive className="h-4 w-4 text-slate-500" />}
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-700">{storageMode === 'cloud' ? 'Supabase 云端存储' : '本地持久化存储'}</p>
            <p className="truncate text-[10px] text-slate-400">{storageMode === 'cloud' ? '数据实时同步' : '数据保存在本机浏览器'}</p>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
          <ShieldCheck className="h-3 w-3" /> 客户隐私信息默认脱敏显示
        </p>
      </div>
    </>
  )
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { page } = useStore()
  const [mobileOpen, setMobileOpen] = useState(false)
  const meta = TITLES[page]
  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-slate-200 bg-white lg:flex">
        <SidebarBody />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/40" />
          <aside className="relative flex h-full w-[250px] flex-col bg-white" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
              <X className="h-4 w-4" />
            </button>
            <SidebarBody onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
          <Button size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-semibold text-slate-900">{meta.title}</h1>
            <p className="hidden truncate text-xs text-slate-400 sm:block">{meta.desc}</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden rounded-md bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500 sm:inline">
              {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">经纪</div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] p-4 sm:p-7">{children}</main>
      </div>
    </div>
  )
}
