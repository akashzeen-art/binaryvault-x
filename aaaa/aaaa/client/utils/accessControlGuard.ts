import { checkUserStatus, isUserSubscribed, checkSubStatus } from '../services/userStatusApi';

export const verifyAccessWithAPI = async (
  mobile: string,
  portalId: string | number,
): Promise<boolean> => {
  if (!mobile || mobile.trim() === '' || mobile === 'undefined' || mobile === 'null') return false;
  if (!portalId) return false;
  try {
    const subActive = await checkSubStatus(mobile, portalId);
    if (subActive) return true;
    const statusData = await checkUserStatus(mobile, portalId);
    return isUserSubscribed(statusData);
  } catch {
    return false;
  }
};

export const clearSubscriptionCache = () => {
  localStorage.removeItem('isSubscribed');
  localStorage.removeItem('subscriptionData');
};

export const getMobileForVerification = (): string | null => {
  const urlParams = new URLSearchParams(window.location.search);
  const msisdn = urlParams.get('msisdn');
  if (msisdn && msisdn.trim() !== '' && msisdn !== 'undefined' && msisdn !== 'null') {
    const clean = msisdn.trim();
    localStorage.setItem('userMobile', clean);
    return clean;
  }
  const stored = localStorage.getItem('userMobile');
  if (stored && stored.trim() !== '' && stored !== 'undefined' && stored !== 'null') {
    return stored.trim();
  }
  return null;
};

export const getPortalIdForVerification = (): string => {
  const fromUrl = new URLSearchParams(window.location.search).get('id');
  if (fromUrl && fromUrl.trim() !== '') return fromUrl.trim();
  const stored = localStorage.getItem('portalId');
  if (stored && stored.trim() !== '') return stored.trim();
  return '1';
};
