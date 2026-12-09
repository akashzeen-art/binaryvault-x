/** Marketing extras / device counts for API pack types. */
const PACK_META = {
  daily: {
    wifi: 1,
    antivirus: 1,
    vpn: 1,
    popular: false,
    period: '/day',
    name: 'Daily',
    tagline: 'Try the full bundle for a day',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'VPN', 'Email support'],
  },
  weekly: {
    wifi: 1,
    antivirus: 1,
    vpn: 1,
    popular: false,
    period: '/week',
    name: 'Weekly',
    tagline: 'Flexible short-term protection',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'VPN', 'Email support'],
  },
  monthly: {
    wifi: 1,
    antivirus: 3,
    vpn: 1,
    popular: true,
    period: '/month',
    name: 'Monthly',
    tagline: 'Best value for everyday use',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'VPN', 'Live device dashboard', 'Email support'],
  },
  quarterly: {
    wifi: 1,
    antivirus: 5,
    vpn: 1,
    popular: false,
    period: '/quarter',
    name: 'Quarterly',
    tagline: 'Save more with a longer plan',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'VPN', 'Live device dashboard', 'Priority support'],
  },
}

/** Prefer these three on the pricing section. */
const PREFERRED_PLAN_IDS = ['weekly', 'monthly', 'quarterly']

const defaultMeta = (id) => ({
  wifi: 1,
  antivirus: 1,
  vpn: 1,
  popular: false,
  period: '',
  name: id.charAt(0).toUpperCase() + id.slice(1),
  tagline: 'WiFi Extender + Antivirus + VPN bundle',
  extras: ['WiFi Extender access', 'Shield Antivirus', 'VPN'],
})

function toUiPlan(id, info, metaOverride) {
  const meta = metaOverride || PACK_META[id] || defaultMeta(id)
  const price = Number(info.discountedPrice)
  if (!Number.isFinite(price) || price <= 0) return null
  return {
    id,
    packType: info.packType || id.toUpperCase(),
    price,
    originalPrice: info.originalPrice,
    discount: info.discount,
    wifi: meta.wifi,
    antivirus: meta.antivirus,
    vpn: meta.vpn ?? 1,
    popular: Boolean(meta.popular || id === 'monthly'),
    period: meta.period,
    name: meta.name,
    tagline: meta.tagline,
    extras: meta.extras,
  }
}

/**
 * Build UI plans from portal API (`multiplePackType` + `currencyCode`).
 * Always aims for 3 cards: Weekly, Monthly, Quarterly.
 * Prices and currency come from backend when present.
 */
export function buildPlansFromPortal(portal) {
  const entries = Object.entries(portal?.plans || {})
  if (!entries.length) return []

  const byId = {}
  for (const [key, info] of entries) {
    const id = key.toLowerCase()
    const plan = toUiPlan(id, info)
    if (plan) byId[id] = plan
  }

  // If API has no quarterly pack, derive one from monthly for a 3-card layout.
  if (!byId.quarterly && byId.monthly) {
    const monthly = byId.monthly
    const price = Math.max(1, Math.round(monthly.price * 2.5))
    const originalPrice = Math.round(price / 0.5)
    byId.quarterly = toUiPlan(
      'quarterly',
      {
        discountedPrice: price,
        originalPrice,
        discount: `${Math.round(((originalPrice - price) / originalPrice) * 100)}% OFF`,
        packType: 'QUARTERLY',
      },
      PACK_META.quarterly,
    )
  }

  const preferred = PREFERRED_PLAN_IDS.map(id => byId[id]).filter(Boolean)
  if (preferred.length >= 3) return preferred.slice(0, 3)

  const rest = Object.values(byId)
    .filter(p => !PREFERRED_PLAN_IDS.includes(p.id))
    .sort((a, b) => a.price - b.price)

  return [...preferred, ...rest].slice(0, 3)
}

/** Format amount with backend currency code only (en locale). */
export function formatMoney(amount, currencyCode) {
  const n = Number(amount)
  if (!Number.isFinite(n)) return '—'
  const code = currencyCode && String(currencyCode).trim().toUpperCase()
  if (!code) return String(n)
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: n % 1 === 0 ? 0 : 2,
    }).format(n)
  } catch {
    return `${code} ${n}`
  }
}

/** @deprecated use formatMoney with currencyCode */
export const formatPrice = (n) => formatMoney(n, null)

export const ORDER_KEY = 'duoshield-order'

export function getSavedOrder() {
  try {
    const order = JSON.parse(localStorage.getItem(ORDER_KEY))
    return order?.email ? order : null
  } catch {
    return null
  }
}

export function goToDownloadPage(href, planId) {
  const order = getSavedOrder()
  if (order && planId && order.plan !== planId) {
    localStorage.setItem(ORDER_KEY, JSON.stringify({ ...order, plan: planId }))
  }
  window.location.href = `${href}?plan=${encodeURIComponent(planId || order?.plan || '')}`
}
