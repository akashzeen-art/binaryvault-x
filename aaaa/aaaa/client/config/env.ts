/**
 * All API calls use https://globalyoga.live
 * Override base with VITE_API_BASE_URL or VITE_PAYMENT_API_BASE_URL (payment only)
 */
const trimBase = (value: string | undefined): string =>
  (value ?? '').trim().replace(/\/$/, '');

export const EYOGA_API_ORIGIN = 'https://globalyoga.live';

/** API base URL — always globalyoga.live unless env override */
export const resolveApiBaseUrl = (): string => {
  const fromEnv = trimBase(import.meta.env.VITE_API_BASE_URL);
  return fromEnv || EYOGA_API_ORIGIN;
};

/** Payment APIs — same as general API base unless VITE_PAYMENT_API_BASE_URL is set */
export const resolvePaymentApiBaseUrl = (): string => {
  const paymentEnv = trimBase(import.meta.env.VITE_PAYMENT_API_BASE_URL);
  return paymentEnv || resolveApiBaseUrl();
};

export const apiUrl = (path: string): string => {
  const base = resolveApiBaseUrl();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
};

export const paymentApiUrl = (path: string): string => {
  const base = resolvePaymentApiBaseUrl();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
};

export const getEyogaPaymentInitiateUrl = (): string =>
  paymentApiUrl('/api/payment/initiate');

export const API_ENDPOINTS = {
  get paymentInitiate() {
    return getEyogaPaymentInitiateUrl();
  },
  paymentStatus: (txnId: string) =>
    paymentApiUrl(`/api/payment/status?txnId=${encodeURIComponent(txnId)}`),
  checkTransactionStatus: (txnId: string) =>
    paymentApiUrl(`/api/payment/checkTransactionStatus?txid=${encodeURIComponent(txnId)}`),
  userStatus: (mobile: string, portalId: string | number) =>
    apiUrl(
      `/api/user/status?mobile=${encodeURIComponent(mobile)}&id=${encodeURIComponent(String(portalId))}`,
    ),
  subStatus: (mobile: string, portalId: string | number) =>
    apiUrl(`/api/payment/subStatus?mobile=${encodeURIComponent(mobile)}&portalId=${encodeURIComponent(String(portalId))}`),
  paymentPortal: (portalId: string | number, clickId: string) =>
    apiUrl(`/api/payment/portal/${portalId}?clickid=${encodeURIComponent(clickId)}`),
  subscriptionSubmit: () => apiUrl('/api/subscription/submit'),
  userEvent: () => paymentApiUrl('/api/payment/userevent'),
};

export const PAYMENT_PROCESSING_PATH = '/payment/processing';

export const isPaymentApiSameOrigin = (): boolean => {
  if (typeof window === 'undefined') return false;
  const url = API_ENDPOINTS.paymentInitiate;
  try {
    return new URL(url).origin === window.location.origin;
  } catch {
    return false;
  }
};
