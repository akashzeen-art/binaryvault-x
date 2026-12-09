import { API_ENDPOINTS } from '@/config/env';
import { fetchApiJson } from '@/utils/apiFetch';

export interface PortalApiResponse {
  portalId?: number;
  packType?: string;
  price?: number | string;
  multiplePackType?: Record<string, string | number>;
  multiplePackTypeJson?: string;
  banner?: string;
  logo?: string;
  headTag?: string;
  bodyTag?: string;
  [key: string]: unknown;
}

export interface PlanInfo {
  packType: string;
  discountedPrice: number;
  originalPrice: number;
  discount: string;
}

export interface ParsedPricing {
  portalId?: number;
  currencyCode: string;
  plans: Record<string, PlanInfo>;
}

/** Parse multiplePackType object or multiplePackTypeJson string from portal API */
export const getMultiplePackType = (
  apiData: PortalApiResponse,
): Record<string, string | number> | null => {
  if (apiData.multiplePackType && typeof apiData.multiplePackType === 'object') {
    return apiData.multiplePackType;
  }
  if (apiData.multiplePackTypeJson && typeof apiData.multiplePackTypeJson === 'string') {
    try {
      const parsed = JSON.parse(apiData.multiplePackTypeJson) as Record<string, string | number>;
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
};

/** First plan + price for single-plan checkout (DirectCheckout) */
export const resolveCheckoutPlan = (
  apiData: PortalApiResponse,
): { packType: string; price: number } | null => {
  const multiple = getMultiplePackType(apiData);
  if (multiple) {
    const keys = Object.keys(multiple);
    if (keys.length > 0) {
      const packType = keys[0];
      const price = Number(multiple[packType]);
      if (!isNaN(price) && isFinite(price) && price > 0) {
        return { packType, price };
      }
    }
  }

  const packType = apiData.packType != null ? String(apiData.packType).trim() : '';
  if (packType && apiData.price != null && apiData.price !== '') {
    const price = Number(apiData.price);
    if (!isNaN(price) && isFinite(price) && price > 0) {
      return { packType, price };
    }
  }

  if (apiData.price != null && apiData.price !== '') {
    const price = Number(apiData.price);
    if (!isNaN(price) && isFinite(price) && price > 0) {
      return { packType: 'MONTHLY', price };
    }
  }

  return null;
};

export const fetchPricingData = async (portalId: string | number, clickId: string) => {
  return fetchApiJson<PortalApiResponse>(API_ENDPOINTS.paymentPortal(portalId, clickId));
};

const buildPlan = (packType: string, rawPrice: string | number): PlanInfo | null => {
  const discounted = Number(rawPrice);
  if (isNaN(discounted) || !isFinite(discounted) || discounted <= 0) return null;
  const original = Math.round(discounted / (1 - 0.5));
  return {
    packType: packType.toUpperCase(),
    discountedPrice: discounted,
    originalPrice: original,
    discount: `${Math.round(((original - discounted) / original) * 100)}% OFF`,
  };
};

export const parsePricingForUI = (apiData: PortalApiResponse): ParsedPricing => {
  const plans: Record<string, PlanInfo> = {};
  const multiple = getMultiplePackType(apiData);

  if (multiple) {
    for (const [key, val] of Object.entries(multiple)) {
      const plan = buildPlan(key, val);
      if (plan) plans[key.toLowerCase()] = plan;
    }
  }

  if (Object.keys(plans).length === 0) {
    const packType = apiData.packType != null ? String(apiData.packType).trim() : '';
    if (packType && apiData.price != null) {
      const plan = buildPlan(packType, apiData.price);
      if (plan) plans[packType.toLowerCase()] = plan;
    }
  }

  return {
    portalId: apiData.portalId,
    currencyCode: (apiData.currencyCode as string) || 'INR',
    plans,
  };
};

export const getFirstPlan = (pricing: ParsedPricing): PlanInfo | null => {
  const keys = Object.keys(pricing.plans);
  return keys.length > 0 ? pricing.plans[keys[0]] : null;
};
