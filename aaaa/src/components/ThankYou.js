import { useEffect } from "react";
import {
  buildAppHomeSuccessUrl,
  getCheckoutMobileForSuccess,
  PAYMENT_SESSION_KEYS,
} from "../services/paymentApi";
import { trackThankYouView } from "../services/journeyTracking";

/** Shown when user lands with ?payment=success&msisdn= — then redirects to home */
export default function ThankYou({ msisdn, portalId }) {
  useEffect(() => {
    const checkoutMobile = getCheckoutMobileForSuccess() || msisdn;
    const params = new URLSearchParams(window.location.search);
    const clickId = params.get("clickid") || sessionStorage.getItem(PAYMENT_SESSION_KEYS.CLICK_ID);
    trackThankYouView({
      mobile: checkoutMobile,
      portalId,
      clickId,
      txnId: params.get("txnId") || sessionStorage.getItem("txnId"),
    });

    const timer = setTimeout(() => {
      window.location.href = buildAppHomeSuccessUrl(checkoutMobile, portalId, clickId);
    }, 2000);

    return () => clearTimeout(timer);
  }, [msisdn, portalId]);

  return (
    <div className="thankyou">
      <div className="thankyou__card">
        <div className="thankyou__check">✓</div>
        <h1>Thank You For Subscribing</h1>
        <p>Redirecting you to download…</p>
      </div>
      <style>{`
        .thankyou {
          margin: 0;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: radial-gradient(circle at top, #0f2027, #203a43, #2c5364);
          font-family: Inter, Arial, sans-serif;
          color: white;
        }
        .thankyou__card { text-align: center; padding: 24px; }
        .thankyou__check {
          width: 120px; height: 120px; border-radius: 50%;
          border: 4px solid #00ff99; display: flex; align-items: center;
          justify-content: center; margin: 0 auto 20px; font-size: 60px; color: #00ff99;
          box-shadow: 0 0 20px #00ff99, 0 0 40px #00ff99;
          animation: thankpulse 1.5s infinite;
        }
        .thankyou h1 { font-size: 2rem; margin: 0; }
        .thankyou p { color: rgba(255,255,255,0.6); margin-top: 12px; font-size: 0.9rem; }
        @keyframes thankpulse {
          0%, 100% { box-shadow: 0 0 10px #00ff99, 0 0 20px #00ff99; }
          50% { box-shadow: 0 0 30px #00ff99, 0 0 60px #00ff99; }
        }
      `}</style>
    </div>
  );
}
