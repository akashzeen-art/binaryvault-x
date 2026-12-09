import { useEffect } from 'react'
import {
  buildAppHomeSuccessUrl,
  getCheckoutMobileForSuccess,
  getCheckoutPlan,
  PAYMENT_SESSION_KEYS,
} from '../services/paymentApi'
import { trackThankYouView } from '../services/journeyTracking'

/** Shown when user lands with ?payment=success — then redirects to downloads */
export default function ThankYou({ msisdn, portalId }) {
  useEffect(() => {
    const checkoutMobile = getCheckoutMobileForSuccess() || msisdn
    const params = new URLSearchParams(window.location.search)
    const clickId = params.get('clickid') || sessionStorage.getItem(PAYMENT_SESSION_KEYS.CLICK_ID)
    const plan = params.get('plan') || getCheckoutPlan()
    trackThankYouView({
      mobile: checkoutMobile,
      portalId,
      clickId,
      txnId: params.get('txnId') || sessionStorage.getItem('txnId'),
    })

    const timer = setTimeout(() => {
      window.location.href = buildAppHomeSuccessUrl(checkoutMobile, portalId, clickId, plan)
    }, 1800)

    return () => clearTimeout(timer)
  }, [msisdn, portalId])

  return (
    <div className="thankyou">
      <div className="thankyou__card">
        <div className="thankyou__check">✓</div>
        <h1>Payment Successful</h1>
        <p>Redirecting you to downloads…</p>
      </div>
      <style>{`
        .thankyou {
          margin: 0;
          min-height: 70vh;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: inherit;
          color: var(--text, #0f172a);
        }
        .thankyou__card { text-align: center; padding: 24px; }
        .thankyou__check {
          width: 96px; height: 96px; border-radius: 50%;
          border: 3px solid #16a34a; display: flex; align-items: center;
          justify-content: center; margin: 0 auto 20px; font-size: 48px; color: #16a34a;
        }
        .thankyou h1 { font-size: 1.75rem; margin: 0; }
        .thankyou p { color: #64748b; margin-top: 12px; font-size: 0.95rem; }
      `}</style>
    </div>
  )
}
