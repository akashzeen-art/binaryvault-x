import {
  API_ENDPOINTS,
  PAYMENT_PROCESSING_PATH,
  isPaymentApiSameOrigin,
} from '@/config/env';
import { checkUserStatus, isUserSubscribed } from '@/services/userStatusApi';

/** Bump when payment client changes — check DevTools console after deploy */
export const PAYMENT_CLIENT_VERSION = '2026-05-20-upi-proxy-tap';

export const PAYMENT_SESSION_KEYS = {
  TXN_ID: 'txnId',
  PROCESSING_URL: 'processingUrl',
  SUCCESS_URL: 'successurl',
  INTENT_URL: 'paymentIntentUrl',
  MOBILE: 'paymentMobile',
  PORTAL_ID: 'paymentPortalId',
  CLICK_ID: 'paymentClickId',
} as const;

/** Mobile entered on checkout — used for success URL msisdn */
export const CHECKOUT_MSISDN_KEY = 'checkoutMsisdn';

const normalizeCheckoutMobile = (mobile: string): string =>
  mobile.replace(/\D/g, '').slice(-10);

/** Save checkout mobile before/after initiate — success redirect uses this */
export const persistCheckoutMobile = (
  mobile: string,
  portalId: string | number,
  clickId?: string | null,
): void => {
  const clean = normalizeCheckoutMobile(mobile);
  if (!clean || clean.length !== 10) return;
  sessionStorage.setItem(CHECKOUT_MSISDN_KEY, clean);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.MOBILE, clean);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.PORTAL_ID, String(portalId));
  if (clickId?.trim() && clickId.trim() !== 'direct') {
    sessionStorage.setItem(PAYMENT_SESSION_KEYS.CLICK_ID, clickId.trim());
  }
};

/** msisdn for post-payment home URL — always the checkout number */
export const getCheckoutMobileForSuccess = (): string | null => {
  const fromCheckout = sessionStorage.getItem(CHECKOUT_MSISDN_KEY);
  if (fromCheckout && fromCheckout.length === 10) return fromCheckout;
  const fromSession = sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE);
  if (fromSession && fromSession.length === 10) return fromSession;
  return null;
};

export const PAYMENT_FAILED_FLAG = 'paymentFailed';

export interface PaymentInitiatePayload {
  portalId: number | string;
  mobile: string;
  email?: string;
  clickId: string;
  servicePack: string;
  amount: number | string;
}

export interface PaymentInitiateResponse {
  intentUrl: string;
  processingUrl: string;
  successurl: string;
  status: string;
  txnId: string;
}

export type PaymentStatusValue =
  | 'INITIATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'ACTIVE'
  | 'INACTIVE'
  | string;

export interface PaymentStatusResponse {
  status: PaymentStatusValue;
  txnId?: string;
  message?: string;
}

export class PaymentApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = 'PaymentApiError';
  }
}

export const normalizeSuccessUrl = (url: string): string => {
  const trimmed = url?.trim();
  if (!trimmed) return '/';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

/** Same-site home URL after payment: /?msisdn=...&id=...&clickid=... */
export const buildAppHomeSuccessUrl = (
  mobile?: string | null,
  portalId?: string | number | null,
  clickId?: string | null,
): string => {
  const msisdn =
    (mobile ? normalizeCheckoutMobile(mobile) : null) ||
    getCheckoutMobileForSuccess();
  const params = new URLSearchParams();
  if (msisdn) params.set('msisdn', msisdn);
  if (portalId != null && String(portalId).trim() !== '') {
    params.set('id', String(portalId));
  }
  const cid = clickId?.trim();
  if (cid && cid !== 'direct') {
    params.set('clickid', cid);
  }
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://globalyoga.live';
  const qs = params.toString();
  return qs ? `${origin}/?${qs}` : `${origin}/`;
};

/** Gateway/iOS return URL — ThankYou then home */
export const buildGatewaySuccessReturnUrl = (
  mobile?: string | null,
  portalId?: string | number | null,
  clickId?: string | null,
): string => {
  const home = buildAppHomeSuccessUrl(mobile, portalId, clickId);
  try {
    const u = new URL(home);
    u.searchParams.set('payment', 'success');
    return u.toString();
  } catch {
    return home;
  }
};

const isHttpsPaymentPage = (url: string): boolean =>
  /^https?:\/\//i.test(url) || url.includes('/payment/ios-ui');

/** iOS HTTPS page must carry our successurl or the browser never returns to checkout */
export const withIosCheckoutReturnUrl = (intentUrl: string, successurl: string): string => {
  if (!isHttpsPaymentPage(intentUrl)) return intentUrl;
  try {
    const u = new URL(intentUrl, typeof window !== 'undefined' ? window.location.origin : undefined);
    u.searchParams.set('successurl', successurl);
    u.searchParams.set('successUrl', successurl);
    u.searchParams.set('surl', successurl);
    return u.toString();
  } catch {
    return intentUrl;
  }
};

/** Build final redirect URL after payment success (portal URL or same-site fallback) */
export const buildSuccessRedirectUrl = (
  successurl: string | null | undefined,
  mobile: string | null | undefined,
  portalId: string | null | undefined,
  portalSuccessUrl?: string | null,
  clickId?: string | null,
): string => {
  let raw = successurl?.trim();

  if (!raw && portalSuccessUrl?.trim()) {
    raw = portalSuccessUrl.trim();
    if (mobile && !raw.includes('msisdn=')) {
      const sep = raw.includes('?') ? '' : '?';
      const join = raw.includes('?') && !raw.endsWith('?') && !raw.endsWith('&') ? '&' : sep;
      raw = `${raw}${join}msisdn=${encodeURIComponent(mobile)}`;
    }
  }

  if (!raw) {
    return buildAppHomeSuccessUrl(mobile, portalId, clickId);
  }

  let href = normalizeSuccessUrl(raw);

  try {
    const u = new URL(href);
    if (mobile && !u.searchParams.has('msisdn')) {
      u.searchParams.set('msisdn', mobile);
    }
    if (portalId && !u.searchParams.has('id')) {
      u.searchParams.set('id', String(portalId));
    }
    const cid = clickId?.trim();
    if (cid && cid !== 'direct' && !u.searchParams.has('clickid')) {
      u.searchParams.set('clickid', cid);
    }
    return u.toString();
  } catch {
    if (mobile && !href.includes('msisdn=')) {
      href += `${href.includes('?') ? '&' : '?'}msisdn=${encodeURIComponent(mobile)}`;
    }
    if (portalId && !href.includes('id=')) {
      href += `${href.includes('?') || href.includes('msisdn=') ? '&' : '?'}id=${encodeURIComponent(String(portalId))}`;
    }
    const cid = clickId?.trim();
    if (cid && cid !== 'direct' && !href.includes('clickid=')) {
      href += `${href.includes('?') || href.includes('msisdn=') || href.includes('id=') ? '&' : '?'}clickid=${encodeURIComponent(cid)}`;
    }
    return href;
  }
};

/**
 * PayU / eyoga often return intentUrl without scheme, e.g.
 * `pa=merchant.payu@indus&pn=...&am=10.00` → `upi://pay?pa=...`
 */
export const normalizeIntentUrl = (raw: string | null | undefined): string | null => {
  if (raw == null) return null;
  const trimmed = String(raw).trim().replace(/\\/g, '');
  if (!trimmed) return null;
  // iOS: backend sends HTTPS payment page, not upi://
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/payment/ios-ui')) {
    return trimmed;
  }

  if (/^upi:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (/^pay\?/i.test(trimmed)) {
    return `upi://${trimmed}`;
  }

  // Query-only PayU intent (most common from globalyoga.live)
  if (/^pa=/i.test(trimmed) || /^[a-z0-9]+=/i.test(trimmed)) {
    const query = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
    const encoded = query
      .split('&')
      .filter(Boolean)
      .map((part) => {
        const eq = part.indexOf('=');
        if (eq === -1) return part;
        const key = part.slice(0, eq);
        const val = part.slice(eq + 1);
        return `${key}=${encodeURIComponent(val)}`;
      })
      .join('&');
    return `upi://pay?${encoded}`;
  }

  const fromHtml = trimmed.match(/(upi:\/\/pay\?[^\s"'<>]+)/i);
  if (fromHtml?.[1]) return fromHtml[1];

  return null;
};

export const isUpiIntentUrl = (url: string | null | undefined): boolean =>
  Boolean(normalizeIntentUrl(url));

const buildPaymentFormBody = (payload: PaymentInitiatePayload): string => {
  const params = new URLSearchParams();
  params.set('portalId', String(payload.portalId));
  params.set('mobile', payload.mobile);
  params.set('email', payload.email ?? '');
  params.set('clickId', payload.clickId);
  params.set('servicePack', payload.servicePack);
  params.set('amount', String(payload.amount));
  return params.toString();
};

export const UPI_RETURN_FLAG = 'goProcessingAfterUpi';
export const UPI_OPENED_FLAG = 'upiAppOpened';

export const openUpiFromUserGesture = (intentUrl: string, txnId: string): void => {
  let href = normalizeIntentUrl(intentUrl);
  if (!href) return;
  href = withIosCheckoutReturnUrl(href, buildGatewaySuccessReturnUrl());
  sessionStorage.setItem(UPI_RETURN_FLAG, txnId);
  sessionStorage.setItem(UPI_OPENED_FLAG, '1');
  window.location.href = href;
};

const mapRawStatus = (raw: string): PaymentStatusValue => {
  const upper = raw.trim().toUpperCase();
  if (upper === 'SUCCESS' || upper === 'ACTIVE' || upper === 'COMPLETED' || upper === 'PAID') {
    return 'SUCCESS';
  }
  if (
    ['FAILED', 'FAILURE', 'FAIL', 'CANCELLED', 'CANCELED', 'REJECTED', 'DECLINED', 'EXPIRED', 'ERROR'].includes(
      upper,
    )
  ) {
    return 'FAILED';
  }
  if (upper === 'INACTIVE' || upper === 'PENDING' || upper === 'INITIATED') {
    return 'PENDING';
  }
  return upper;
};

export const isPaymentFailureStatus = (status: string, rawMessage?: string): boolean => {
  const s = status.toUpperCase();
  const msg = (rawMessage ?? '').toUpperCase();
  if (['FAILED', 'FAILURE', 'FAIL', 'CANCELLED', 'CANCELED', 'REJECTED', 'DECLINED', 'EXPIRED', 'ERROR'].includes(s)) {
    return true;
  }
  return ['FAILED', 'FAILURE', 'CANCELLED', 'REJECTED'].some((k) => msg.includes(k));
};

export const fetchTransactionStatus = async (
  processingUrl: string,
): Promise<PaymentStatusResponse> => {
  const response = await fetch(processingUrl, {
    method: 'GET',
    headers: { Accept: 'application/json, text/plain, */*' },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new PaymentApiError(
      text || `Transaction status failed (${response.status})`,
      response.status,
    );
  }

  const text = (await response.text()).trim();

  if (text.startsWith('{')) {
    try {
      const json = JSON.parse(text) as { status?: string; txnId?: string; message?: string };
      const status = mapRawStatus(json.status ?? 'PENDING');
      return { status, txnId: json.txnId, message: json.message };
    } catch {
      /* fall through */
    }
  }

  const status = mapRawStatus(text);
  return { status, message: text };
};

const extractUrlParam = (url: string, key: string): string | null => {
  const match = url.match(new RegExp(`[?&]${key}=([^&'"]+)`));
  return match?.[1] ?? null;
};

const extractIntentUrlFromText = (text: string): string | null => {
  const jsonField = text.match(/"intentUrl"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
  if (jsonField?.[1]) return jsonField[1].replace(/\\/g, '');

  const htmlField = text.match(/window\.location\.href\s*=\s*['"](upi:[^'"]+)['"]/i);
  if (htmlField?.[1]) return htmlField[1];

  const bare = text.match(/(upi:\/\/pay\?[^\s"'<>]+)/i);
  return bare?.[1] ?? null;
};

const pickString = (obj: Record<string, unknown>, ...keys: string[]): string | null => {
  for (const key of keys) {
    const val = obj[key];
    if (val != null && String(val).trim() !== '') return String(val).trim();
  }
  return null;
};

/** globalyoga.live often returns legacy Airpay HTML instead of PayU UPI JSON */
const isAirpayRedirectHtml = (text: string): boolean =>
  /airpayForm|payments\.airpay\.co\.in/i.test(text);

/**
 * Legacy full-page POST (no CORS) — works when fetch to globalyoga.live is blocked.
 * Browser loads initiate HTML (Airpay auto-submit or gateway redirect).
 */
export const submitPaymentInitiateForm = (
  payload: PaymentInitiatePayload,
  actionUrl: string = API_ENDPOINTS.paymentInitiate,
): void => {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  form.style.display = 'none';

  const fields: Record<string, string | number> = {
    portalId: Number(payload.portalId) || payload.portalId,
    mobile: payload.mobile,
    email: payload.email ?? '',
    clickId: payload.clickId,
    servicePack: payload.servicePack,
    amount: payload.amount,
  };

  Object.entries(fields).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
};

/** Submit Airpay redirect HTML returned by initiate (legacy gateway) */
export const submitAirpayRedirectHtml = (html: string): void => {
  const wrapper = document.createElement('div');
  wrapper.style.display = 'none';
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  const form =
    (wrapper.querySelector('#airpayForm') as HTMLFormElement | null) ||
    (wrapper.querySelector('form') as HTMLFormElement | null);

  if (!form) {
    document.body.removeChild(wrapper);
    throw new PaymentApiError('Payment gateway form missing in server response.');
  }

  document.body.appendChild(form);
  form.submit();
};

const parseInitiateResponse = async (
  response: Response,
  payload: PaymentInitiatePayload,
): Promise<PaymentInitiateResponse> => {
  const text = await response.text();

  const looksLikeSpringError =
    text.trim().startsWith('{') &&
    text.includes('"error"') &&
    !text.includes('intentUrl') &&
    !text.includes('upi://');
  if (looksLikeSpringError) {
    throw new PaymentApiError('Payment server error. Please try again.');
  }

  let intentUrl: string | null = null;
  let txnId: string | null = null;
  let processingUrl: string | null = null;
  let successurl: string | null = null;
  let status = 'INITIATED';

  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const data = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, unknown>;
    intentUrl = pickString(data, 'intentUrl', 'intentURL', 'upiUrl', 'upi_intent_url');
    txnId = pickString(data, 'txnId', 'txnID', 'transactionId', 'txid');
    processingUrl = pickString(data, 'processingUrl', 'processing_url');
    successurl = pickString(data, 'successurl', 'successUrl');
    status = pickString(data, 'status') ?? 'INITIATED';
  } catch {
    intentUrl = extractIntentUrlFromText(text);
    const txnMatch = text.match(/"txnId"\s*:\s*"(TXN[^"]+)"/i);
    txnId = txnMatch?.[1] ?? null;
    const procMatch = text.match(/"processingUrl"\s*:\s*"([^"]+)"/i);
    processingUrl = procMatch?.[1] ?? null;
    const sucMatch = text.match(/"successurl"\s*:\s*"([^"]+)"/i);
    successurl = sucMatch?.[1] ?? null;
  }

  intentUrl = normalizeIntentUrl(intentUrl);
  if (!intentUrl && text.includes('intentUrl')) {
    const inline = text.match(/"intentUrl"\s*:\s*"((?:[^"\\]|\\.)*)"/i);
    if (inline?.[1]) intentUrl = normalizeIntentUrl(inline[1].replace(/\\/g, ''));
  }
  if (!intentUrl) {
    intentUrl = normalizeIntentUrl(extractIntentUrlFromText(text));
  }

  if (!intentUrl) {
    if (isAirpayRedirectHtml(text)) {
      submitAirpayRedirectHtml(text);
      return new Promise<PaymentInitiateResponse>(() => {});
    }
    throw new PaymentApiError('No UPI intent link in payment response. Please try again.');
  }

  if (!txnId) {
    const tr = extractUrlParam(intentUrl, 'tr');
    txnId = tr ? `TXN${tr}` : `TXN${Date.now()}`;
  }

  if (!processingUrl) {
    processingUrl = API_ENDPOINTS.checkTransactionStatus(txnId);
  }

  // Success URL always uses checkout mobile (user input), not API host/msisdn
  successurl = buildAppHomeSuccessUrl(payload.mobile, payload.portalId, payload.clickId);
  intentUrl = withIosCheckoutReturnUrl(
    intentUrl,
    buildGatewaySuccessReturnUrl(payload.mobile, payload.portalId, payload.clickId),
  );

  return {
    intentUrl,
    processingUrl,
    successurl,
    status,
    txnId,
  };
};

export const launchUpiPayment = (data: PaymentInitiateResponse): void => {
  let href = normalizeIntentUrl(data.intentUrl);
  if (!href) return;
  href = withIosCheckoutReturnUrl(href, buildGatewaySuccessReturnUrl());
  sessionStorage.setItem(UPI_RETURN_FLAG, data.txnId);
  sessionStorage.setItem(UPI_OPENED_FLAG, '1');
  window.location.href = href;
};

export const savePaymentSession = (
  data: PaymentInitiateResponse,
  context: { mobile: string; portalId: string | number; clickId?: string },
): void => {
  sessionStorage.removeItem(PAYMENT_FAILED_FLAG);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.TXN_ID, data.txnId);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.PROCESSING_URL, data.processingUrl);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.SUCCESS_URL, data.successurl);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.INTENT_URL, data.intentUrl);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.MOBILE, context.mobile);
  sessionStorage.setItem(PAYMENT_SESSION_KEYS.PORTAL_ID, String(context.portalId));
  if (context.clickId) {
    sessionStorage.setItem(PAYMENT_SESSION_KEYS.CLICK_ID, context.clickId);
  }
};

export const markPaymentFailed = (): void => {
  sessionStorage.setItem(PAYMENT_FAILED_FLAG, 'true');
  sessionStorage.removeItem(UPI_RETURN_FLAG);
};

export const isPaymentFailedRedirect = (): boolean =>
  sessionStorage.getItem(PAYMENT_FAILED_FLAG) === 'true';

export const buildCheckoutRedirectUrl = (): string => {
  const portalId = sessionStorage.getItem(PAYMENT_SESSION_KEYS.PORTAL_ID) || '1';
  const clickId = sessionStorage.getItem(PAYMENT_SESSION_KEYS.CLICK_ID);
  const params = new URLSearchParams({ id: portalId, payment: 'failed' });
  if (clickId) params.set('clickid', clickId);
  return `/checkout?${params.toString()}`;
};

export const redirectToCheckoutAfterFailure = (): string => {
  markPaymentFailed();
  const path = buildCheckoutRedirectUrl();
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.TXN_ID);
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.PROCESSING_URL);
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.INTENT_URL);
  sessionStorage.removeItem(UPI_RETURN_FLAG);
  sessionStorage.removeItem(UPI_OPENED_FLAG);

  window.location.replace(`${window.location.origin}${path}`);
  return path;
};

export const isPaymentFailedFromUrl = (searchParams: URLSearchParams): boolean => {
  const payment = searchParams.get('payment')?.toLowerCase();
  const status = searchParams.get('status')?.toUpperCase() ?? '';
  const result = searchParams.get('result')?.toUpperCase() ?? '';
  if (payment === 'failed' || payment === 'failure') return true;
  if (['FAILED', 'FAILURE', 'FAIL', 'CANCELLED', 'CANCELED', 'REJECTED', 'DECLINED'].includes(status)) {
    return true;
  }
  if (['FAILED', 'FAILURE', 'FAIL'].includes(result)) return true;
  return false;
};

export const getPaymentSession = (): {
  txnId: string | null;
  processingUrl: string | null;
  successurl: string | null;
  mobile: string | null;
  portalId: string | null;
  clickId: string | null;
} => ({
  txnId: sessionStorage.getItem(PAYMENT_SESSION_KEYS.TXN_ID),
  processingUrl: sessionStorage.getItem(PAYMENT_SESSION_KEYS.PROCESSING_URL),
  successurl: sessionStorage.getItem(PAYMENT_SESSION_KEYS.SUCCESS_URL),
  mobile: sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE),
  portalId: sessionStorage.getItem(PAYMENT_SESSION_KEYS.PORTAL_ID),
  clickId: sessionStorage.getItem(PAYMENT_SESSION_KEYS.CLICK_ID),
});

export const clearPaymentSession = (): void => {
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.TXN_ID);
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.PROCESSING_URL);
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.SUCCESS_URL);
  sessionStorage.removeItem(PAYMENT_SESSION_KEYS.INTENT_URL);
  sessionStorage.removeItem(UPI_RETURN_FLAG);
  sessionStorage.removeItem(UPI_OPENED_FLAG);
  // Keep MOBILE, PORTAL_ID, CLICK_ID, checkoutMsisdn for success redirect
};

/**
 * POST initiate — must use form-urlencoded (JSON causes 500 on globalyoga.live).
 * Same format as Main / legacy HTML form POST.
 */
export const initiatePayment = async (payload: PaymentInitiatePayload): Promise<PaymentInitiateResponse> => {
  const initiateUrl = API_ENDPOINTS.paymentInitiate;

  if (typeof console !== 'undefined') {
    console.info('[payment]', PAYMENT_CLIENT_VERSION, {
      initiateUrl,
      sameOrigin: isPaymentApiSameOrigin(),
    });
  }

  const postInitiate = async (url: string): Promise<Response> =>
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json, text/html, */*',
      },
      body: buildPaymentFormBody(payload),
    });

  let response: Response;
  try {
    response = await postInitiate(initiateUrl);
  } catch (err) {
    console.warn('[payment] fetch failed, form POST fallback', err);
    submitPaymentInitiateForm(payload, initiateUrl);
    return new Promise<PaymentInitiateResponse>(() => {});
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    let message = `Payment failed (${response.status})`;
    try {
      const errJson = JSON.parse(text) as { message?: string; error?: string };
      message = errJson.message || errJson.error || message;
    } catch {
      if (text && text.length < 200) message = text;
    }
    throw new PaymentApiError(message, response.status);
  }

  const data = await parseInitiateResponse(response, payload);

  persistCheckoutMobile(payload.mobile, payload.portalId, payload.clickId);
  savePaymentSession(data, {
    mobile: payload.mobile,
    portalId: payload.portalId,
    clickId: payload.clickId,
  });

  return data;
};

export const startPayment = initiatePayment;

export const goToPaymentProcessing = (txnId: string): void => {
  const path = `${PAYMENT_PROCESSING_PATH}?txnId=${encodeURIComponent(txnId)}`;
  window.location.href = `${window.location.origin}${path}`;
};

export interface PaymentStatusCheckOptions {
  mobile?: string | null;
  portalId?: string | null;
  processingUrl?: string | null;
}

export const fetchPaymentStatus = async (
  txnId: string,
  options?: PaymentStatusCheckOptions,
): Promise<PaymentStatusResponse> => {
  if (options?.processingUrl?.trim()) {
    try {
      const result = await fetchTransactionStatus(options.processingUrl.trim());
      if (result.status === 'SUCCESS' || result.status === 'FAILED') {
        return { ...result, txnId };
      }
      return { ...result, txnId };
    } catch (err) {
      if (!(err instanceof PaymentApiError) || (err.statusCode && err.statusCode >= 500)) {
        throw err;
      }
    }
  }

  const legacy = await fetch(API_ENDPOINTS.paymentStatus(txnId));
  if (legacy.ok) {
    const json = (await legacy.json()) as PaymentStatusResponse;
    return { ...json, txnId };
  }

  if (legacy.status === 404 && options?.mobile && options?.portalId) {
    const userData = await checkUserStatus(options.mobile, options.portalId);
    if (isUserSubscribed(userData)) {
      return { status: 'SUCCESS', txnId, message: 'Subscription active' };
    }
    return { status: 'PENDING', txnId, message: 'Awaiting payment confirmation' };
  }

  const text = await legacy.text().catch(() => '');
  throw new PaymentApiError(text || `Status check failed (${legacy.status})`, legacy.status);
};

export const getPackTypeFromPlan = (selectedPlan: string): string => {
  switch (selectedPlan.toLowerCase()) {
    case 'weekly':
      return 'WEEKLY';
    case 'monthly':
      return 'MONTHLY';
    case 'daily':
      return 'DAILY';
    default:
      return 'MONTHLY';
  }
};

export const getPriceForPlan = (pricingData: { plans?: Record<string, { discountedPrice?: number }> }, selectedPlan: string): number => {
  if (!pricingData?.plans) return 0;
  return pricingData.plans[selectedPlan.toLowerCase()]?.discountedPrice ?? 0;
};
