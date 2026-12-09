/** Marketing extras / device counts for API pack types. */
const PACK_META = {
  daily: {
    wifi: 1,
    antivirus: 1,
    popular: false,
    period: '/day',
    name: 'Daily',
    tagline: 'Try the full bundle for a day',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'Email support'],
  },
  weekly: {
    wifi: 1,
    antivirus: 1,
    popular: false,
    period: '/week',
    name: 'Weekly',
    tagline: 'Flexible short-term protection',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'Email support'],
  },
  monthly: {
    wifi: 1,
    antivirus: 3,
    popular: true,
    period: '/month',
    name: 'Monthly',
    tagline: 'Best value for everyday use',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'Live device dashboard', 'Email support'],
  },
  quarterly: {
    wifi: 1,
    antivirus: 5,
    popular: false,
    period: '/quarter',
    name: 'Quarterly',
    tagline: 'Save more with a longer plan',
    extras: ['WiFi Extender access', 'Shield Antivirus', 'Priority support'],
  },
}

const defaultMeta = (id) => ({
  wifi: 1,
  antivirus: 1,
  popular: false,
  period: '',
  name: id.charAt(0).toUpperCase() + id.slice(1),
  tagline: 'WiFi Extender + Antivirus bundle',
  extras: ['WiFi Extender access', 'Shield Antivirus'],
})

/**
 * Build UI plans from portal API (`multiplePackType` + `currencyCode`).
 * Prices and currency come from backend only.
 */
export function buildPlansFromPortal(portal) {
  const entries = Object.entries(portal?.plans || {})
  if (!entries.length) return []

  return entries
    .map(([key, info]) => {
      const id = key.toLowerCase()
      const meta = PACK_META[id] || defaultMeta(id)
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
        popular: Boolean(meta.popular || id === 'monthly'),
        period: meta.period,
        name: meta.name,
        tagline: meta.tagline,
        extras: meta.extras,
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.price - b.price)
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
