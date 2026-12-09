import { CHECKOUT_PATH, DEFAULT_PORTAL_ID, PAYMENT_PROCESSING_PATH } from '../config/env'

const STORAGE_CLICK = 'forte_clickid'
const STORAGE_PORTAL = 'forte_portal_id'

const isCheckoutPath = () => {
  if (typeof window === 'undefined') return false
  const path = window.location.pathname
  return (
    path === CHECKOUT_PATH ||
    path.startsWith(`${CHECKOUT_PATH}/`) ||
    path === PAYMENT_PROCESSING_PATH ||
    path.startsWith(`${PAYMENT_PROCESSING_PATH}/`)
  )
}

/** Any non-empty clickid (used on /checkout). */
export const isPresentClickId = (clickId) => {
  if (
    !clickId ||
    clickId === "null" ||
    clickId === "undefined" ||
    clickId === "NaN" ||
    String(clickId).trim() === ""
  ) {
    return false;
  }
  return true;
};

/** Home-generated clickIds are UUIDs; also accepts any present value from URL/storage. */
export const validateClickId = (clickId) => isPresentClickId(clickId);

export const generateClickId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback UUID v4
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const getClickIdFromUrl = () =>
  new URLSearchParams(window.location.search).get("clickid");

export const getPortalIdFromUrl = () =>
  new URLSearchParams(window.location.search).get("id");

export const getMsisdnFromUrl = () =>
  new URLSearchParams(window.location.search).get("msisdn");

export const getStoredClickId = () => {
  try {
    const value = localStorage.getItem(STORAGE_CLICK);
    return isPresentClickId(value) ? String(value).trim() : null;
  } catch {
    return null;
  }
};

export const getStoredPortalIdValue = () => {
  try {
    const value = localStorage.getItem(STORAGE_PORTAL);
    return value && String(value).trim() ? String(value).trim() : null;
  } catch {
    return null;
  }
};

export const persistClickId = (clickId) => {
  if (!isPresentClickId(clickId)) return;
  try {
    localStorage.setItem(STORAGE_CLICK, String(clickId).trim());
  } catch {
    /* ignore */
  }
};

export const persistPortalId = (portalId) => {
  if (portalId === undefined || portalId === null || String(portalId).trim() === "") return;
  try {
    localStorage.setItem(STORAGE_PORTAL, String(portalId).trim());
  } catch {
    /* ignore */
  }
};

/** Strip clickid + id from the address bar (keeps other params like msisdn). */
export const hideTrackingParamsFromUrl = () => {
  if (isCheckoutPath()) return;

  const url = new URL(window.location.href);
  if (!url.searchParams.has("clickid") && !url.searchParams.has("id")) return;

  url.searchParams.delete("clickid");
  url.searchParams.delete("id");
  window.history.replaceState({}, "", url.toString());
};

/**
 * Capture clickid/id from URL into storage, then hide them outside /checkout.
 * On /checkout, leave them visible in the URL and do not invent defaults.
 */
export const captureAndNormalizeUrlParams = () => {
  const urlClickId = getClickIdFromUrl();
  const urlPortalId = getPortalIdFromUrl();

  if (validateClickId(urlClickId)) persistClickId(urlClickId);
  if (urlPortalId) persistPortalId(urlPortalId);

  if (!isCheckoutPath()) {
    hideTrackingParamsFromUrl();
  }

  return {
    clickId: isPresentClickId(urlClickId) ? String(urlClickId).trim() : getStoredClickId(),
    portalId: urlPortalId || getStoredPortalIdValue(),
  };
};
/**
 * Home / modal: resolve UUID clickId (URL → storage → generate).
 * Never writes clickid/id back into the URL.
 */
export const ensureClickId = (portalId) => {
  const resolvedPortal = portalId
    ? String(portalId)
    : getStoredPortalIdValue() || DEFAULT_PORTAL_ID;

  persistPortalId(resolvedPortal);

  const fromUrl = getClickIdFromUrl();
  if (validateClickId(fromUrl)) {
    persistClickId(fromUrl);
    hideTrackingParamsFromUrl();
    return { clickId: fromUrl, portalId: resolvedPortal };
  }

  const stored = getStoredClickId();
  if (stored) {
    hideTrackingParamsFromUrl();
    return { clickId: stored, portalId: resolvedPortal };
  }

  const generated = generateClickId();
  persistClickId(generated);
  hideTrackingParamsFromUrl();
  return { clickId: generated, portalId: resolvedPortal };
};

/**
 * Checkout-only: read id + clickid from URL only.
 * clickid can be any non-empty value. No defaults, no generation.
 */
export const readCheckoutParams = () => {
  const clickId = getClickIdFromUrl();
  const portalId = getPortalIdFromUrl();

  return {
    clickId: isPresentClickId(clickId) ? String(clickId).trim() : null,
    portalId: portalId && String(portalId).trim() ? String(portalId).trim() : null,
  };
};

export const initializeClickId = () => {
  if (isCheckoutPath()) {
    return readCheckoutParams();
  }

  captureAndNormalizeUrlParams();
  const portalId = getStoredPortalIdValue() || DEFAULT_PORTAL_ID;
  return ensureClickId(portalId);
};

/** Prefer URL on checkout; otherwise storage (URL params are hidden on home). */
export const resolveClickId = () => {
  if (isCheckoutPath()) {
    const fromUrl = getClickIdFromUrl();
    return isPresentClickId(fromUrl) ? String(fromUrl).trim() : null;
  }
  const fromUrl = getClickIdFromUrl();
  if (isPresentClickId(fromUrl)) return String(fromUrl).trim();
  return getStoredClickId();
};

export const resolvePortalId = (fallback = DEFAULT_PORTAL_ID) => {
  if (isCheckoutPath()) {
    return getPortalIdFromUrl() || null;
  }
  return getPortalIdFromUrl() || getStoredPortalIdValue() || fallback;
};
