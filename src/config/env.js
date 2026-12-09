const trimBase = (value) => (value ?? '').trim().replace(/\/$/, '')

/**
 * Upstream payment host. Browser calls use same-origin `/api/...`
 * (Vite/nginx proxy) to avoid CORS. Set VITE_API_BASE_URL only if you
 * intentionally want absolute cross-origin URLs.
 */
export const API_ORIGIN = 'https://binary.vault-x.world'

const resolveApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL !== undefined) {
    return trimBase(import.meta.env.VITE_API_BASE_URL)
  }
  // Same-origin relative paths → no CORS (dev proxy / nginx /api)
  return ''
}

const resolvePaymentApiBaseUrl = () => {
  if (import.meta.env.VITE_PAYMENT_API_BASE_URL !== undefined) {
    return trimBase(import.meta.env.VITE_PAYMENT_API_BASE_URL)
  }
  return resolveApiBaseUrl()
}

export const apiUrl = (path) => {
  const base = resolveApiBaseUrl()
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalized}`
}

export const paymentApiUrl = (path) => {
  const base = resolvePaymentApiBaseUrl()
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalized}`
}

export const DEFAULT_PORTAL_ID =
  trimBase(import.meta.env.VITE_PORTAL_ID) || '1041'

/** Where users land after successful payment (downloads). */
export const POST_PAYMENT_PATH = '/wifi-extender'

export const PAYMENT_PROCESSING_PATH = '/payment/processing'
export const CHECKOUT_PATH = '/checkout'

export const API_ENDPOINTS = {
  get paymentInitiate() {
    return paymentApiUrl('/api/payment/initiate')
  },
  paymentStatus: (txnId) =>
    paymentApiUrl(`/api/payment/status?txnId=${encodeURIComponent(txnId)}`),
  checkTransactionStatus: (txnId) =>
    paymentApiUrl(
      `/api/payment/checkTransactionStatus?txid=${encodeURIComponent(txnId)}`,
    ),
  /** Plain text ACTIVE | INACTIVE */
  subStatus: (mobile, portalId) =>
    apiUrl(
      `/api/payment/subStatus?mobile=${encodeURIComponent(mobile)}&portalId=${encodeURIComponent(String(portalId))}`,
    ),
  userStatus: (mobile, portalId) =>
    apiUrl(
      `/api/user/status?mobile=${encodeURIComponent(mobile)}&id=${encodeURIComponent(String(portalId))}`,
    ),
  paymentPortal: (portalId, clickId) =>
    apiUrl(
      `/api/payment/portal/${portalId}?clickid=${encodeURIComponent(clickId || '')}`,
    ),
  subscriptionSubmit: () => apiUrl('/api/subscription/submit'),
  userEvent: () => paymentApiUrl('/api/payment/userevent'),
}

export const isPaymentApiSameOrigin = () => {
  if (typeof window === 'undefined') return false
  try {
    const href = API_ENDPOINTS.paymentInitiate
    if (href.startsWith('/')) return true
    return new URL(href).origin === window.location.origin
  } catch {
    return false
  }
}
