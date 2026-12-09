import { useEffect } from 'react';
import {
  buildAppHomeSuccessUrl,
  getCheckoutMobileForSuccess,
  PAYMENT_SESSION_KEYS,
} from '@/services/paymentApi';

interface ThankYouProps {
  msisdn: string;
  portalId: string;
}

/** Shown when user lands with ?payment=success&msisdn= — then redirects to home */
export const ThankYou = ({ msisdn, portalId }: ThankYouProps) => {
  useEffect(() => {
    const checkoutMobile = getCheckoutMobileForSuccess() || msisdn;
    const clickId =
      new URLSearchParams(window.location.search).get('clickid') ||
      sessionStorage.getItem(PAYMENT_SESSION_KEYS.CLICK_ID);

    const timer = setTimeout(() => {
      window.location.href = buildAppHomeSuccessUrl(checkoutMobile, portalId, clickId);
    }, 2000);

    return () => clearTimeout(timer);
  }, [msisdn, portalId]);

  return (
    <div
      style={{
        margin: 0,
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at top, #0f2027, #203a43, #2c5364)',
        fontFamily: 'Arial, sans-serif',
        color: 'white',
      }}
    >
      <style>{`
        @keyframes thankpulse {
          0%   { box-shadow: 0 0 10px #00ff99, 0 0 20px #00ff99; }
          50%  { box-shadow: 0 0 30px #00ff99, 0 0 60px #00ff99; }
          100% { box-shadow: 0 0 10px #00ff99, 0 0 20px #00ff99; }
        }
      `}</style>
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: '120px',
            height: '120px',
            borderRadius: '50%',
            border: '4px solid #00ff99',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            boxShadow: '0 0 20px #00ff99, 0 0 40px #00ff99',
            animation: 'thankpulse 1.5s infinite',
          }}
        >
          <span style={{ fontSize: '60px', color: '#00ff99' }}>✓</span>
        </div>
        <h1 style={{ fontSize: '36px', letterSpacing: '1px', margin: 0 }}>
          Thank You For Subscribing
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.6)', marginTop: '12px', fontSize: '14px' }}>
          Redirecting you to the content...
        </p>
      </div>
    </div>
  );
};
