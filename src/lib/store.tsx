import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Client, MatchWeights, Property, TagDef, MatchRecord, FollowUp } from '../types'
import {
  listProperties, listClients, listPropertyTags, listClientTags, listMatchRecords, listFollowUps,
  storageMode, forceLocalMode, isLocalMode,
} from './supabase'
import { loadWeights, saveWeights } from './matcher'

export type PageKey = 'dashboard' | 'properties' | 'clients' | 'matching' | 'tags' | 'import' | 'settings'
export interface NavPayload { tab?: string; tag?: string; id?: string }

export type ModalState =
  | { type: 'propertyForm'; row?: Property }
  | { type: 'clientForm'; row?: Client }
  | { type: 'propertyDetail'; row: Property }
  | { type: 'clientDetail'; row: Client }
  | { type: 'ai'; kind: 'property' | 'client' }
  | { type: 'matchClient'; row: Client }
  | { type: 'matchProperty'; row: Property }
  | null

interface ConfirmState {
  title: string
  message: string
  danger?: boolean
  resolve: (v: boolean) => void
}

interface Toast { id: number; msg: string; type: 'success' | 'error' | 'info' }

interface StoreValue {
  properties: Property[]
  clients: Client[]
  propertyTags: TagDef[]
  clientTags: TagDef[]
  records: MatchRecord[]
  followUps: FollowUp[]
  loading: boolean
  storageMode: 'cloud' | 'local'
  refresh: () => Promise<void>
  page: PageKey
  payload: NavPayload
  navigate: (p: PageKey, payload?: NavPayload) => void
  modal: ModalState
  setModal: (m: ModalState) => void
  toast: (msg: string, type?: Toast['type']) => void
  toasts: Toast[]
  confirm: (title: string, message: string, danger?: boolean) => Promise<boolean>
  confirmState: ConfirmState | null
  closeConfirm: (v: boolean) => void
  maskPhones: boolean
  setMaskPhones: (v: boolean) => void
  weights: MatchWeights
  updateWeights: (w: MatchWeights) => void
}

const Ctx = createContext<StoreValue | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [properties, setProperties] = useState<Property[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [propertyTags, setPropertyTags] = useState<TagDef[]>([])
  const [clientTags, setClientTags] = useState<TagDef[]>([])
  const [records, setRecords] = useState<MatchRecord[]>([])
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState<PageKey>('dashboard')
  const [payload, setPayload] = useState<NavPayload>({})
  const [modal, setModal] = useState<ModalState>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)
  const [maskPhones, setMaskPhonesState] = useState(() => localStorage.getItem('fangyuan-zhipei:mask') !== 'false')
  const [weights, setWeightsState] = useState<MatchWeights>(() => loadWeights())
  const toastId = useRef(0)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [p, c, pt, ct, r, f] = await Promise.all([
        listProperties(), listClients(), listPropertyTags(), listClientTags(),
        listMatchRecords(), listFollowUps(),
      ])
      setProperties(p); setClients(c); setPropertyTags(pt); setClientTags(ct)
      setRecords(r); setFollowUps(f)
    } catch (e) {
      console.error(e)
      const detail = e && typeof e === 'object' && 'message' in e
        ? String((e as { message: unknown }).message)
        : e instanceof Error ? e.message : String(e)
      if (!isLocalMode()) {
        forceLocalMode()
        setToasts((t) => [...t, { id: ++toastId.current, msg: '云端连接失败，已自动切换为本地存储模式', type: 'info' }])
        void refresh()
      } else {
        setToasts((t) => [...t, { id: ++toastId.current, msg: `数据加载失败：${detail}`, type: 'error' }])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const toast = useCallback((msg: string, type: Toast['type'] = 'success') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const confirm = useCallback((title: string, message: string, danger = false) => {
    return new Promise<boolean>((resolve) => setConfirmState({ title, message, danger, resolve }))
  }, [])
  const closeConfirm = useCallback((v: boolean) => {
    confirmState?.resolve(v)
    setConfirmState(null)
  }, [confirmState])

  const navigate = useCallback((p: PageKey, pl: NavPayload = {}) => {
    setPage(p); setPayload(pl); setModal(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const setMaskPhones = useCallback((v: boolean) => {
    localStorage.setItem('fangyuan-zhipei:mask', String(v))
    setMaskPhonesState(v)
  }, [])

  const updateWeights = useCallback((w: MatchWeights) => {
    saveWeights(w)
    setWeightsState(w)
  }, [])

  const value = useMemo<StoreValue>(() => ({
    properties, clients, propertyTags, clientTags, records, followUps, loading,
    storageMode, refresh, page, payload, navigate, modal, setModal, toast, toasts,
    confirm, confirmState, closeConfirm, maskPhones, setMaskPhones, weights, updateWeights,
  }), [
    properties, clients, propertyTags, clientTags, records, followUps, loading, storageMode,
    refresh, page, payload, navigate, modal, toast, toasts,
    confirm, confirmState, closeConfirm, maskPhones, setMaskPhones, weights, updateWeights,
  ])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): StoreValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore must be used inside StoreProvider')
  return v
}
