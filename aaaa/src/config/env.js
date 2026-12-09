const trimBase = (value) => (value ?? "").trim().replace(/\/$/, "");

/** All payment / subscription APIs use this domain. */
export const API_ORIGIN = "https://bypass365.com";

const resolveApiBaseUrl = () => {
  const fromEnv = trimBase(import.meta.env.VITE_API_BASE_URL);
  return fromEnv || API_ORIGIN;
};

const resolvePaymentApiBaseUrl = () => {
  const paymentEnv = trimBase(import.meta.env.VITE_PAYMENT_API_BASE_URL);
  return paymentEnv || resolveApiBaseUrl();
};

export const apiUrl = (path) => {
  const base = resolveApiBaseUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
};

export const paymentApiUrl = (path) => {
  const base = resolvePaymentApiBaseUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
};

export const DEFAULT_PORTAL_ID = "86";
export const PAYMENT_PROCESSING_PATH = "/payment/processing";

export const API_ENDPOINTS = {
  get paymentInitiate() {
    return paymentApiUrl("/api/payment/initiate");
  },
  paymentStatus: (txnId) =>
    paymentApiUrl(`/api/payment/status?txnId=${encodeURIComponent(txnId)}`),
  checkTransactionStatus: (txnId) =>
    paymentApiUrl(`/api/payment/checkTransactionStatus?txid=${encodeURIComponent(txnId)}`),
  /** Plain text ACTIVE | INACTIVE */
  subStatus: (mobile, portalId) =>
    apiUrl(
      `/api/payment/subStatus?mobile=${encodeURIComponent(mobile)}&portalId=${encodeURIComponent(String(portalId))}`
    ),
  userStatus: (mobile, portalId) =>
    apiUrl(
      `/api/user/status?mobile=${encodeURIComponent(mobile)}&id=${encodeURIComponent(String(portalId))}`
    ),
  paymentPortal: (portalId, clickId) =>
    apiUrl(`/api/payment/portal/${portalId}?clickid=${encodeURIComponent(clickId || "")}`),
  subscriptionSubmit: () => apiUrl("/api/subscription/submit"),
  userEvent: () => paymentApiUrl("/api/payment/userevent"),
};

export const isPaymentApiSameOrigin = () => {
  if (typeof window === "undefined") return false;
  try {
    return new URL(API_ENDPOINTS.paymentInitiate).origin === window.location.origin;
  } catch {
    return false;
  }
};
