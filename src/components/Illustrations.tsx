/** 简洁线性图标：房子 / 人 / 配对，统一 24 视图，适配任意尺寸 */
export function HouseIcon({ className = 'h-5 w-5', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M3.5 10.5 12 3.5l8.5 7" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.5V20h13V9.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 20v-5.5h4V20" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

export function PersonIcon({ className = 'h-5 w-5', color = 'currentColor' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="7.5" r="3.5" stroke={color} strokeWidth="1.8" />
      <path d="M4.5 20.5v-2A5.5 5.5 0 0 1 10 13h4a5.5 5.5 0 0 1 5.5 5.5v2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function MatchIcon({ className = 'h-5 w-5', color = 'currentColor', accent = '#2563eb' }: {
  className?: string; color?: string; accent?: string
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M3 10 9 4.5l6 5.5" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 9.5V19h9" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="17.5" cy="7" r="2.6" stroke={accent} strokeWidth="1.7" />
      <path d="M13.5 19v-1.6a4 4 0 0 1 8 0V19" stroke={accent} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M13.5 13.5 9.5 11" stroke={color} strokeWidth="1.4" strokeDasharray="2 2" strokeLinecap="round" />
    </svg>
  )
}

/** 侧边栏品牌标识：房子 + 人 */
export function BrandMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M3.5 10.2 12 3.4l8.5 6.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.3V20h13V9.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="13.4" r="2.1" fill="currentColor" />
      <path d="M8.4 20v-1.8a3.6 3.6 0 0 1 7.2 0V20" fill="currentColor" />
    </svg>
  )
}

/** 空状态插画（大号），variant 对应房源 / 客户 / 匹配 */
export function EmptyIllustration({ variant = 'house' }: { variant?: 'house' | 'person' | 'match' }) {
  const blue = '#93c5fd'
  const blueDeep = '#2563eb'
  const greenDeep = '#0d9488'
  return (
    <svg viewBox="0 0 96 72" className="h-16 w-20" fill="none" aria-hidden="true">
      <ellipse cx="48" cy="64" rx="30" ry="4" fill="#e2e8f0" />
      {variant === 'house' && (
        <>
          <path d="M26 36 48 18l22 18" stroke={blueDeep} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M31 34v26h34V34" fill="#eff6ff" stroke={blueDeep} strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M43 60V47h10v13" stroke={blueDeep} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="72" cy="50" r="10" fill={blueDeep} />
          <path d="M72 45v10M67 50h10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {variant === 'person' && (
        <>
          <circle cx="43" cy="28" r="10" fill="#ccfbf1" stroke={greenDeep} strokeWidth="2.4" />
          <path d="M25 60V52a18 18 0 0 1 36 0v8" fill="#f0fdfa" stroke={greenDeep} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="72" cy="50" r="10" fill={greenDeep} />
          <path d="M72 45v10M67 50h10" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {variant === 'match' && (
        <>
          <path d="M22 36 34 25l12 11" stroke={blueDeep} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25 34v22h18" stroke={blueDeep} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="66" cy="30" r="7" stroke={greenDeep} strokeWidth="2.4" />
          <path d="M57 56v-4a9 9 0 0 1 18 0v4" stroke={greenDeep} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M46 46 56 40" stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
          <path d="M48 16l1.6 4 4 1.6-4 1.6L48 27l-1.6-3.8-4-1.6 4-1.6L48 16Z" fill={blue} />
        </>
      )}
    </svg>
  )
}
