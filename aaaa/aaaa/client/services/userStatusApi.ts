import { API_ENDPOINTS } from '@/config/env';

export interface UserStatusResponse {
  active?: boolean;
  mobile?: string;
  portalId?: number;
  portalName?: string;
  packType?: string;
  portalSuccessUrl?: string;
  startDate?: string;
  endDate?: string;
  message?: string;
  [key: string]: unknown;
}

const parseSubStatusText = (text: string): boolean => {
  const normalized = text.trim().replace(/^"|"$/g, '').toUpperCase();
  return normalized === 'ACTIVE';
};

export const checkUserStatus = async (
  mobile: string,
  portalId: string | number,
): Promise<UserStatusResponse> => {
  if (!mobile || mobile === '' || mobile === 'undefined' || mobile === 'null') {
    throw new Error('Invalid mobile number');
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

export const isUserSubscribed = (statusData: UserStatusResponse | null | undefined): boolean =>
  Boolean(statusData && statusData.active === true);

export const checkSubStatus = async (
  mobile: string,
  portalId: string | number,
): Promise<boolean> => {
  if (!mobile || mobile === '' || mobile === 'undefined' || mobile === 'null') return false;
  const url = API_ENDPOINTS.subStatus(mobile, portalId);
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok) return false;
  return parseSubStatusText(text);
};

export const getSubscriptionDetails = (statusData: UserStatusResponse | null) => {
  if (!statusData) return null;
  return {
    portalName: statusData.portalName,
    mobile: statusData.mobile,
    packType: statusData.packType,
    startDate: statusData.startDate,
    endDate: statusData.endDate,
    active: statusData.active,
    portalSuccessUrl: statusData.portalSuccessUrl,
  };
};
