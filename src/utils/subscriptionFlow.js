import { DEFAULT_PORTAL_ID } from "../config/env";
import { checkSubStatus } from "../services/userStatusApi";
import { persistClickId, persistPortalId } from "./clickIdManager";

export const persistActiveSubscription = (mobile, portalId) => {
  const cleanMobile = mobile.trim();
  localStorage.setItem("isSubscribed", "true");
  localStorage.setItem("userMobile", cleanMobile);
  localStorage.setItem("portalId", String(portalId));
  persistPortalId(portalId);
  localStorage.setItem(
    "subscriptionData",
    JSON.stringify({ active: true, mobile: cleanMobile, portalId, status: "ACTIVE" })
  );

  try {
    const raw = localStorage.getItem("forte_subscription") || localStorage.getItem("bypass365_subscription");
    const prev = raw ? JSON.parse(raw) : {};
    localStorage.setItem(
      "forte_subscription",
      JSON.stringify({ ...prev, mobile: cleanMobile, status: "ACTIVE" })
    );
  } catch {
    /* ignore */
  }
};

export const clearActiveSubscription = () => {
  localStorage.removeItem("isSubscribed");
  localStorage.removeItem("subscriptionData");
};

export const getStoredMobile = () => {
  const fromUrl = new URLSearchParams(window.location.search).get("msisdn");
  if (fromUrl && fromUrl.trim() && fromUrl !== "undefined" && fromUrl !== "null") {
    return fromUrl.trim();
  }

  const stored = localStorage.getItem("userMobile");
  if (stored && stored.trim() && stored !== "undefined" && stored !== "null") {
    return stored.trim();
  }

  return null;
};

export const getStoredPortalId = () => {
  const fromUrl = new URLSearchParams(window.location.search).get("id");
  if (fromUrl && fromUrl.trim()) {
    persistPortalId(fromUrl.trim());
    return fromUrl.trim();
  }

  const stored =
    localStorage.getItem("portalId") ||
    localStorage.getItem("forte_portal_id") ||
    localStorage.getItem("bypass365_portal_id");
  if (stored && stored.trim()) return stored.trim();

  return DEFAULT_PORTAL_ID;
};

export const verifyAndSyncSubscription = async (mobile, portalId) => {
  const isActive = await checkSubStatus(mobile, portalId);

  if (isActive) {
    persistActiveSubscription(mobile, portalId);
    return true;
  }

  clearActiveSubscription();
  localStorage.setItem("userMobile", mobile.trim());
  return false;
};

/** Home redirect — msisdn only; clickid/id stay in storage (hidden from URL). */
export const redirectIfSubscribed = (mobile, portalId, clickId) => {
  if (portalId) persistPortalId(portalId);
  if (clickId) persistClickId(clickId);
  return `/?msisdn=${encodeURIComponent(mobile)}`;
};
