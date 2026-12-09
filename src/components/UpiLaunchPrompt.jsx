import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  UPI_OPENED_FLAG,
  UPI_RETURN_FLAG,
  openUpiFromUserGesture,
  isUpiIntentUrl,
  normalizeIntentUrl,
  withIosCheckoutReturnUrl,
  buildGatewaySuccessReturnUrl,
  fetchPaymentStatus,
  getPaymentSession,
  buildAppHomeSuccessUrl,
  getCheckoutMobileForSuccess,
  isPaymentFailureStatus,
  redirectToCheckoutAfterFailure,
} from '../services/paymentApi'
import { PAYMENT_PROCESSING_PATH } from '../config/env'
import { trackThankYouView } from '../services/journeyTracking'
import { formatMoney } from '../data/plans'
import './UpiLaunchPrompt.css'

/**
 * UPI must open from a real user tap — not from async code after fetch().
 */
export default function UpiLaunchPrompt({ payment, amount, currencyCode, onClose }) {
  const processingPath = `${PAYMENT_PROCESSING_PATH}?txnId=${encodeURIComponent(payment.txnId)}`
  const upiHref = (() => {
    const normalized = normalizeIntentUrl(payment.intentUrl)
    return normalized
      ? withIosCheckoutReturnUrl(normalized, buildGatewaySuccessReturnUrl())
      : null
  })()
  const hasIntent = isUpiIntentUrl(upiHref)
  const openBtnRef = useRef(null)
  const [waiting, setWaiting] = useState(() => sessionStorage.getItem(UPI_OPENED_FLAG) === '1')

  useEffect(() => {
    openBtnRef.current?.focus()
  }, [])

  const pollUntilSuccess = useCallback(async () => {
    const session = getPaymentSession()
    try {
      const data = await fetchPaymentStatus(payment.txnId, {
        mobile: session.mobile,
        portalId: session.portalId,
        processingUrl: session.processingUrl,
      })
      const status = (data.status ?? 'PENDING').toUpperCase()
      if (['SUCCESS', 'ACTIVE', 'COMPLETED', 'PAID'].includes(status)) {
        const mobile = getCheckoutMobileForSuccess() || session.mobile
        trackThankYouView({
          mobile,
          portalId: session.portalId,
          clickId: session.clickId,
          txnId: payment.txnId,
        })
        window.location.replace(buildAppHomeSuccessUrl(mobile, session.portalId, session.clickId))
        return
      }
      if (isPaymentFailureStatus(status, data.message ?? status)) {
        redirectToCheckoutAfterFailure()
      }
    } catch {
      /* keep loading */
    }
  }, [payment.txnId])

  useEffect(() => {
    if (!waiting) return
    void pollUntilSuccess()
    const id = setInterval(() => void pollUntilSuccess(), 3000)
    const onReturn = () => {
      if (document.visibilityState === 'visible') void pollUntilSuccess()
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('pageshow', onReturn)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('pageshow', onReturn)
    }
  }, [waiting, pollUntilSuccess])

  const handleOpenUpi = (e) => {
    e.preventDefault()
    if (!upiHref) return
    openUpiFromUserGesture(upiHref, payment.txnId)
    setWaiting(true)
  }

  const goToProcessing = () => {
    sessionStorage.setItem(UPI_RETURN_FLAG, payment.txnId)
    setWaiting(true)
    window.location.href = `${window.location.origin}${processingPath}`
  }

  if (waiting) {
    return createPortal(
      <div className="upi-prompt upi-prompt--waiting">
        <div className="upi-prompt__spinner" />
        <p className="upi-prompt__title">Please wait</p>
        <p className="upi-prompt__sub">Confirming your payment…</p>
        <p className="upi-prompt__hint">Do not close this page until payment is confirmed</p>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div className="upi-prompt" onClick={onClose} role="presentation">
      <div className="upi-prompt__card" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="upi-prompt__accent" />
        <div className="upi-prompt__body">
          <div className="upi-prompt__icon" aria-hidden>
            📱
          </div>
          <h2>Complete Payment in UPI App</h2>
          <p>
            Tap below to open PhonePe, Google Pay, or Paytm
            {amount != null ? (
              <span className="upi-prompt__amount">{formatMoney(amount, currencyCode)}</span>
            ) : null}
          </p>

          {!hasIntent || !upiHref ? (
            <p className="upi-prompt__error">UPI link missing. Go back and try again.</p>
          ) : (
            <a ref={openBtnRef} href={upiHref} onClick={handleOpenUpi} className="upi-prompt__cta">
              Open PhonePe / Google Pay
            </a>
          )}

          <p className="upi-prompt__hint">After paying, return to this browser tab</p>

          <button type="button" className="upi-prompt__done" onClick={goToProcessing}>
            I've completed payment
          </button>

          {onClose ? (
            <button type="button" className="upi-prompt__cancel" onClick={onClose}>
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}
