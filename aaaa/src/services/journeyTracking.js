const JOURNEY_EVENT_PATH = "/api/payment/journey/event";
const PAY_VIA_KEY = "journeyPayVia";
const TXN_KEY = "journeyTxnId";

const landingOpenedAt = new Map();
const sentEventIds = new Set();

export const normalizeJourneyMobile = (mobile) => {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) return digits.slice(-10);
  return digits.slice(-10);
};

export const toUtcTimestamp = (date = new Date()) =>
  new Date(date).toISOString().replace(/\.\d{3}Z$/, "Z");

export const getDeviceType = (ua = typeof navigator !== "undefined" ? navigator.userAgent : "") =>
  /Mobi|Android|iPhone|iPad/i.test(ua) ? "MOBILE" : "DESKTOP";

/** QR when a QR page is shown. INTENT only when a upi:// app link is opened. */
export const getPayVia = (intentUrl, ua = typeof navigator !== "undefined" ? navigator.userAgent : "") => {
  if (intentUrl) {
    return /^upi:/i.test(String(intentUrl).trim()) ? "INTENT" : "QR";
  }
  const deviceType = getDeviceType(ua);
  return deviceType === "DESKTOP" || /iPhone|iPad/i.test(ua) ? "QR" : "INTENT";
};

export const markLandingOpened = (key, { reset = false } = {}) => {
  if (!key) return;
  if (reset || !landingOpenedAt.has(key)) landingOpenedAt.set(key, new Date());
};

const sessionValue = (key) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const rememberPaymentContext = (txnId, payVia) => {
  try {
    if (txnId) sessionStorage.setItem(TXN_KEY, txnId);
    if (payVia) sessionStorage.setItem(PAY_VIA_KEY, payVia);
  } catch {
    /* ignore */
  }
};

export const sendJourneyEvent = async (body) => {
  const mobile = normalizeJourneyMobile(body.mobile);
  if (mobile.length !== 10 || !body.eventId || !body.event || !body.portalId) return;

  const payload = {
    eventId: body.eventId,
    mobile,
    event: body.event,
    portalId: String(body.portalId),
  };
  if (body.clickId) payload.clickId = body.clickId;
  if (body.txnId) payload.txnId = body.txnId;
  if (body.deviceType) payload.deviceType = body.deviceType;
  if (body.payVia) payload.payVia = body.payVia;
  if (body.occurredAt) payload.occurredAt = body.occurredAt;

  if (sentEventIds.has(payload.eventId)) return;
  sentEventIds.add(payload.eventId);

  try {
    const response = await fetch(JOURNEY_EVENT_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (!response.ok && response.status >= 500) sentEventIds.delete(payload.eventId);
  } catch {
    sentEventIds.delete(payload.eventId);
  }
};

/** LANDING_VIEW uses the real page-open time. Both go out only after the mobile exists. */
export const trackMobileSubmitted = ({ mobile, portalId, clickId, landingKey }) => {
  const clean = normalizeJourneyMobile(mobile);
  if (clean.length !== 10 || !portalId) return;

  const deviceType = getDeviceType();
  const openedAt = landingOpenedAt.get(landingKey) || new Date();
  const click = clickId || undefined;

  void (async () => {
    await sendJourneyEvent({
      eventId: `land_${clean}_${clickId || "direct"}`,
      mobile: clean,
      event: "LANDING_VIEW",
      portalId,
      clickId: click,
      deviceType,
      occurredAt: toUtcTimestamp(openedAt),
    });
    await sendJourneyEvent({
      eventId: `mob_${clean}_${clickId || "direct"}`,
      mobile: clean,
      event: "MOBILE_ENTERED",
      portalId,
      clickId: click,
      deviceType,
      occurredAt: toUtcTimestamp(),
    });
  })();
};

const localValue = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const paymentContext = () => ({
  mobile: sessionValue("checkoutMsisdn") || sessionValue("paymentMobile"),
  portalId: sessionValue("paymentPortalId") || localValue("portalId") || localValue("bypass365_portal_id"),
  clickId: sessionValue("paymentClickId") || localValue("bypass365_clickid"),
});

/** Payment page opened, and the UPI app or QR was shown. Same event ids if this runs twice. */
export const trackPaymentOpened = ({ intentUrl, txnId } = {}) => {
  const { mobile, portalId, clickId } = paymentContext();
  const clean = normalizeJourneyMobile(mobile);
  const id = txnId || sessionValue("txnId") || sessionValue(TXN_KEY);
  if (clean.length !== 10 || !portalId || !id) return;

  const payVia = getPayVia(intentUrl);
  const deviceType = getDeviceType();
  rememberPaymentContext(id, payVia);

  void sendJourneyEvent({
    eventId: `paypage_${clean}_${clickId || "direct"}`,
    mobile: clean,
    event: "PAYMENT_PAGE_VIEW",
    portalId,
    clickId: clickId || undefined,
    deviceType,
    payVia,
  });
  void sendJourneyEvent({
    eventId: `upi_${clean}_${id}`,
    mobile: clean,
    event: "PAYMENT_UPI_LAUNCHED",
    txnId: id,
    portalId,
    clickId: clickId || undefined,
    deviceType,
    payVia,
  });
};

export const trackThankYouView = ({ mobile, portalId, clickId, txnId } = {}) => {
  const clean = normalizeJourneyMobile(mobile || sessionValue("checkoutMsisdn") || sessionValue("paymentMobile"));
  const id = portalId || sessionValue("paymentPortalId");
  const click = clickId || sessionValue("paymentClickId") || undefined;
  const txn = txnId || sessionValue(TXN_KEY) || sessionValue("txnId") || undefined;
  if (clean.length !== 10 || !id) return;

  void sendJourneyEvent({
    eventId: `thanks_${clean}_${click || "direct"}`,
    mobile: clean,
    event: "THANKYOU_VIEW",
    portalId: id,
    clickId: click,
    txnId: txn,
    deviceType: getDeviceType(),
    payVia: sessionValue(PAY_VIA_KEY) || getPayVia(),
  });
};
