import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
import { API_ENDPOINTS } from '@/config/env';
import { fetchApiJson } from '@/utils/apiFetch';
import type { PortalApiResponse } from '@/services/pricingApi';
import {
  getMobileForVerification,
  getPortalIdForVerification,
} from '../utils/accessControlGuard';
import { checkUserStatus, isUserSubscribed, checkSubStatus } from '../services/userStatusApi';

interface SubscriptionContextType {
  isSubscribed: boolean;
  userMobile: string | null;
  subscriptionData: any;
  isPopupOpen: boolean;
  openPopup: () => void;
  closePopup: () => void;
  checkAndPlayVideo: (videoData: { url: string; title: string }) => Promise<boolean>;
  setSubscribedFromPayment: (mobile: string, subData: any) => void;
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within SubscriptionProvider');
  }
  return context;
};

export const SubscriptionProvider = ({ children }: { children: ReactNode }) => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [userMobile, setUserMobile] = useState<string | null>(null);
  const [subscriptionData, setSubscriptionData] = useState<any>(null);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const clickSent = useRef(false);

  useEffect(() => {
    const mobile = localStorage.getItem('userMobile');
    const subbed = localStorage.getItem('isSubscribed') === 'true';
    const subData = localStorage.getItem('subscriptionData');
    if (mobile && subbed) {
      setUserMobile(mobile);
      setIsSubscribed(true);
      if (subData) {
        try {
          setSubscriptionData(JSON.parse(subData));
        } catch {
          /* ignore */
        }
      }
    }

    const urlMsisdn = new URLSearchParams(window.location.search).get('msisdn');
    if (urlMsisdn && urlMsisdn.trim()) {
      const clean = urlMsisdn.trim();
      localStorage.setItem('userMobile', clean);
      setUserMobile(clean);
    }
  }, []);

  useEffect(() => {
    if (clickSent.current) return;
    const p = window.location.pathname;
    if (p === '/checkout' || p.startsWith('/payment/processing')) return;

    const portalId = new URLSearchParams(window.location.search).get('id') || '1';
    const clickId = new URLSearchParams(window.location.search).get('clickid');
    if (!clickId) return;

    const callKey = `${clickId}-${portalId}`;
    if (!(window as Window & { _apiCallTracker?: Record<string, boolean> })._apiCallTracker) {
      (window as Window & { _apiCallTracker?: Record<string, boolean> })._apiCallTracker = {};
    }
    if ((window as Window & { _apiCallTracker?: Record<string, boolean> })._apiCallTracker?.[
      callKey
    ]) {
      return;
    }
    (window as Window & { _apiCallTracker?: Record<string, boolean> })._apiCallTracker![callKey] =
      true;
    clickSent.current = true;

    fetchApiJson<PortalApiResponse>(API_ENDPOINTS.paymentPortal(portalId, clickId)).catch(
      () => {},
    );
  }, []);

  const setSubscribedFromPayment = useCallback((mobile: string, subData: any) => {
    setIsSubscribed(true);
    setUserMobile(mobile);
    setSubscriptionData(subData);
    localStorage.setItem('isSubscribed', 'true');
    localStorage.setItem('userMobile', mobile);
    if (subData) {
      localStorage.setItem('subscriptionData', JSON.stringify(subData));
    }
  }, []);

  const checkAndPlayVideo = async (videoData: {
    url: string;
    title: string;
  }): Promise<boolean> => {
    const mobile = getMobileForVerification();
    const portalId = getPortalIdForVerification();

    if (!mobile) {
      setIsPopupOpen(true);
      return false;
    }

    try {
      const subActive = await checkSubStatus(mobile, portalId);
      const statusData = subActive ? { active: true } : await checkUserStatus(mobile, portalId);
      const active = subActive || isUserSubscribed(statusData);

      if (active) {
        setIsSubscribed(true);
        setUserMobile(mobile);
        setSubscriptionData(statusData);
        localStorage.setItem('isSubscribed', 'true');
        localStorage.setItem('userMobile', mobile);
        localStorage.setItem('subscriptionData', JSON.stringify(statusData));
        return true;
      }

      setIsSubscribed(false);
      setSubscriptionData(null);
      localStorage.removeItem('isSubscribed');
      localStorage.removeItem('subscriptionData');
      setIsPopupOpen(true);
      return false;
    } catch {
      if (isSubscribed && mobile) return true;
      setIsPopupOpen(true);
      return false;
    }
  };

  const closePopup = () => setIsPopupOpen(false);

  return (
    <SubscriptionContext.Provider
      value={{
        isSubscribed,
        userMobile,
        subscriptionData,
        isPopupOpen,
        openPopup: () => setIsPopupOpen(true),
        closePopup,
        checkAndPlayVideo,
        setSubscribedFromPayment,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};
