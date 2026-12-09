import { API_ENDPOINTS } from "../config/env";

export const fetchPricingData = async (portalId, clickId) => {
  const response = await fetch(API_ENDPOINTS.paymentPortal(portalId, clickId), {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response.json();
};

export const getMultiplePackType = (apiData) => {
  if (apiData?.multiplePackType && typeof apiData.multiplePackType === "object") {
    return apiData.multiplePackType;
  }
  if (apiData?.multiplePackTypeJson && typeof apiData.multiplePackTypeJson === "string") {
    try {
      const parsed = JSON.parse(apiData.multiplePackTypeJson);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
};

/** Preferred plan + price for single-plan checkout (MONTHLY → WEEKLY → first). */
export const resolveCheckoutPlan = (apiData) => {
  const multiple = getMultiplePackType(apiData);
  if (multiple) {
    const preferredKeys = ["MONTHLY", "WEEKLY", "DAILY", ...Object.keys(multiple)];
    for (const key of preferredKeys) {
      if (multiple[key] == null && multiple[key.toLowerCase()] == null) continue;
      const packType = multiple[key] != null ? key : key.toLowerCase();
      const raw = multiple[packType] ?? multiple[key];
      const price = Number(raw);
      if (!Number.isNaN(price) && Number.isFinite(price) && price > 0) {
        return { packType: String(packType).toUpperCase(), price };
      }
    }
  }

  const packType = apiData?.packType != null ? String(apiData.packType).trim() : "";
  if (packType && apiData.price != null && apiData.price !== "") {
    const price = Number(apiData.price);
    if (!Number.isNaN(price) && Number.isFinite(price) && price > 0) {
      return { packType, price };
    }
  }

  if (apiData?.price != null && apiData.price !== "") {
    const price = Number(apiData.price);
    if (!Number.isNaN(price) && Number.isFinite(price) && price > 0) {
      return { packType: "MONTHLY", price };
    }
  }

  return null;
};

const PACK_LABELS = {
  DAILY: { name: "Daily", access: "Daily access" },
  WEEKLY: { name: "Weekly", access: "Weekly access" },
  MONTHLY: { name: "Monthly", access: "Monthly access" },
  QUARTERLY: { name: "Quarterly", access: "Quarterly access" },
};

const formatPackLabel = (packType) => {
  const key = String(packType || "").toUpperCase();
  return PACK_LABELS[key] || {
    name: key.charAt(0) + key.slice(1).toLowerCase(),
    access: `${key.charAt(0) + key.slice(1).toLowerCase()} access`,
  };
};

/**
 * Trial checkout offer:
 * - Today: DAILY pack from API if present (else 1)
 * - After trial: WEEKLY / MONTHLY (and other) packs from backend
 */
export const resolveTrialOffer = (apiData) => {
  const multiple = getMultiplePackType(apiData) || {};
  const packs = Object.entries(multiple)
    .map(([key, val]) => {
      const price = Number(val);
      if (Number.isNaN(price) || !Number.isFinite(price) || price <= 0) return null;
      const packType = key.toUpperCase();
      const label = formatPackLabel(packType);
      return {
        packType,
        price,
        name: label.name,
        accessLabel: label.access,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.price - b.price);

  const daily = packs.find((p) => p.packType === "DAILY");
  const recurring = packs.filter((p) => p.packType !== "DAILY");
  const preferred =
    recurring.find((p) => p.packType === "WEEKLY") ||
    recurring.find((p) => p.packType === "MONTHLY") ||
    recurring[0] ||
    null;

  const trialPrice = daily?.price ?? 1;
  const paymentPack = daily?.packType || preferred?.packType || "WEEKLY";

  return {
    trialPrice,
    paymentPack,
    paymentAmount: trialPrice,
    recurringPacks: recurring.length ? recurring : preferred ? [preferred] : [],
    preferredPack: preferred,
  };
};

const calculateOriginalPrice = (discountedPrice) => Math.round(discountedPrice / 0.5);

const calculateDiscount = (discountedPrice, originalPrice) => {
  const discount = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  return `${discount}% OFF`;
};

export const parsePricingForUI = (apiData) => {
  const multiple = getMultiplePackType(apiData) || {};
  const plans = {};

  Object.entries(multiple).forEach(([key, val]) => {
    const discountedPrice = parseInt(val, 10);
    if (Number.isNaN(discountedPrice)) return;
    const originalPrice = calculateOriginalPrice(discountedPrice);
    plans[key.toLowerCase()] = {
      discountedPrice,
      originalPrice,
      discount: calculateDiscount(discountedPrice, originalPrice),
      packType: key.toUpperCase(),
    };
  });

  if (Object.keys(plans).length === 0) {
    const packType = apiData?.packType != null ? String(apiData.packType).trim() : "";
    if (packType && apiData.price != null) {
      const discountedPrice = Number(apiData.price);
      if (!Number.isNaN(discountedPrice) && discountedPrice > 0) {
        const originalPrice = calculateOriginalPrice(discountedPrice);
        plans[packType.toLowerCase()] = {
          discountedPrice,
          originalPrice,
          discount: calculateDiscount(discountedPrice, originalPrice),
          packType: packType.toUpperCase(),
        };
      }
    }
  }

  return {
    portalId: apiData?.portalId,
    /** Currency comes from backend only — never invent a default. */
    currencyCode: apiData?.currencyCode ? String(apiData.currencyCode).toUpperCase() : null,
    currencyNum: apiData?.currencyNum != null ? String(apiData.currencyNum) : null,
    logo: apiData?.logo,
    banner: apiData?.banner,
    packType: apiData?.packType,
    price: apiData?.price,
    multiplePackType: multiple,
    portalSuccessUrl: apiData?.portalSuccessUrl,
    portalFailUrl: apiData?.portalFailUrl,
    plans,
  };
};

/** @deprecated prefer resolveCheckoutPlan */
export const resolvePriceFromAPI = (apiResponse) => resolveCheckoutPlan(apiResponse);
