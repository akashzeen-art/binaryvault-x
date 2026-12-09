import { API_ENDPOINTS } from "../config/env";

const parseSubStatusText = (text) => {
  const normalized = text.trim().replace(/^"|"$/g, "").toUpperCase();
  return normalized === "ACTIVE";
};

export const checkUserStatus = async (mobile, portalId) => {
  if (!mobile || mobile === "" || mobile === "undefined" || mobile === "null") {
    throw new Error("Invalid mobile number");
  }

  const url = API_ENDPOINTS.subStatus(mobile, portalId);
  const response = await fetch(url);
  const text = await response.text();

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const active = parseSubStatusText(text);
  return {
    active,
    mobile,
    portalId: Number(portalId),
  };
};

export const isUserSubscribed = (statusData) => Boolean(statusData && statusData.active === true);

export const checkSubStatus = async (mobile, portalId) => {
  if (!mobile || mobile === "" || mobile === "undefined" || mobile === "null") return false;
  const url = API_ENDPOINTS.subStatus(mobile, portalId);
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok) return false;
  return parseSubStatusText(text);
};

export const buildSubscribedRedirectUrl = (mobile) =>
  `/?msisdn=${encodeURIComponent(mobile)}`;
