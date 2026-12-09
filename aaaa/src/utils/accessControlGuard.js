import { DEFAULT_PORTAL_ID } from "../config/env";
import { checkSubStatus } from "../services/userStatusApi";
import { verifyAndSyncSubscription } from "./subscriptionFlow";

export const verifyAccessWithAPI = async (mobile, portalId) => {
  if (!mobile || !String(mobile).trim() || mobile === "undefined" || mobile === "null") {
    return false;
  }
  if (portalId === undefined || portalId === null || String(portalId).trim() === "") {
    return false;
  }

  try {
    return await verifyAndSyncSubscription(mobile, portalId);
  } catch {
    return false;
  }
};

export const clearSubscriptionCache = () => {
  localStorage.removeItem("isSubscribed");
  localStorage.removeItem("subscriptionData");
};

export const getMobileForVerification = () => {
  const msisdn = new URLSearchParams(window.location.search).get("msisdn");
  if (msisdn && msisdn.trim() && msisdn !== "undefined" && msisdn !== "null") {
    const clean = msisdn.trim();
    localStorage.setItem("userMobile", clean);
    return clean;
  }

  const stored = localStorage.getItem("userMobile");
  if (stored && stored.trim() && stored !== "undefined" && stored !== "null") {
    return stored.trim();
  }

  return null;
};

export const getPortalIdForVerification = () => {
  const fromUrl = new URLSearchParams(window.location.search).get("id");
  if (fromUrl && fromUrl.trim()) return fromUrl.trim();

  const stored = localStorage.getItem("portalId");
  if (stored && stored.trim()) return stored.trim();

  return DEFAULT_PORTAL_ID;
};

/** Lightweight check without mutating cache (used before payment). */
export const isSubscriptionActive = checkSubStatus;
