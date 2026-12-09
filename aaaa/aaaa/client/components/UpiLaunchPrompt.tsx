import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Smartphone, ExternalLink, Loader2 } from 'lucide-react';
import {
  type PaymentInitiateResponse,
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
} from '@/services/paymentApi';
import { PAYMENT_PROCESSING_PATH } from '@/config/env';

interface UpiLaunchPromptProps {
  payment: PaymentInitiateResponse;
  amount?: number | string;
  onClose?: () => void;
}

/**
 * UPI must open from a real user tap — not from async code after fetch().
 */
export const UpiLaunchPrompt = ({ payment, amount, onClose }: UpiLaunchPromptProps) => {
  const processingPath = `${PAYMENT_PROCESSING_PATH}?txnId=${encodeURIComponent(payment.txnId)}`;
  const upiHref = (() => {
    const normalized = normalizeIntentUrl(payment.intentUrl);
    return normalized
      ? withIosCheckoutReturnUrl(normalized, buildGatewaySuccessReturnUrl())
      : null;
  })();
  const hasIntent = isUpiIntentUrl(upiHref);
  const openBtnRef = useRef<HTMLAnchorElement>(null);
  const [waiting, setWaiting] = useState(() => sessionStorage.getItem(UPI_OPENED_FLAG) === '1');

  useEffect(() => {
    openBtnRef.current?.focus();
  }, []);

  const pollUntilSuccess = useCallback(async () => {
    const session = getPaymentSession();
    try {
      const data = await fetchPaymentStatus(payment.txnId, {
        mobile: session.mobile,
        portalId: session.portalId,
        processingUrl: session.processingUrl,
      });
      const status = (data.status ?? 'PENDING').toUpperCase();
      if (['SUCCESS', 'ACTIVE', 'COMPLETED', 'PAID'].includes(status)) {
        const mobile = getCheckoutMobileForSuccess() || session.mobile;
        window.location.replace(buildAppHomeSuccessUrl(mobile, session.portalId, session.clickId));
        return;
      }
      if (isPaymentFailureStatus(status, data.message ?? status)) {
        redirectToCheckoutAfterFailure();
        return;
      }
    } catch {
      /* keep loading */
    }
  }, [payment.txnId]);

  useEffect(() => {
    if (!waiting) return;
    void pollUntilSuccess();
    const id = setInterval(() => void pollUntilSuccess(), 3000);
    const onReturn = () => {
      if (document.visibilityState === 'visible') void pollUntilSuccess();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('pageshow', onReturn);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('pageshow', onReturn);
    };
  }, [waiting, pollUntilSuccess]);

  const handleOpenUpi = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!upiHref) return;
    openUpiFromUserGesture(upiHref, payment.txnId);
    setWaiting(true);
  };

  const goToProcessing = () => {
    sessionStorage.setItem(UPI_RETURN_FLAG, payment.txnId);
    setWaiting(true);
    window.location.href = `${window.location.origin}${processingPath}`;
  };

  if (waiting) {
    return createPortal(
      <div className="fixed inset-0 z-[9999999] flex items-center justify-center bg-black">
        <div className="text-center px-6">
          <Loader2 className="w-16 h-16 text-red-500 animate-spin mx-auto mb-6" />
          <p className="text-white text-xl font-semibold">Please wait</p>
          <p className="text-white/60 text-sm mt-2">Confirming your payment…</p>
          <p className="text-white/40 text-xs mt-4">Do not close this page until payment is confirmed</p>
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1 w-full bg-gradient-to-r from-red-600 via-orange-400 to-red-600" />

        <div className="p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-red-600/30">
            <Smartphone className="w-7 h-7 text-white" />
          </div>

          <h2 className="text-xl font-bold text-white mb-1">Complete Payment in UPI App</h2>
          <p className="text-white/50 text-sm mb-5">
            Tap the button below to open PhonePe, Google Pay, or Paytm
            {amount != null && (
              <span className="block mt-1 text-orange-400 font-semibold">₹{amount}</span>
            )}
          </p>

          {!hasIntent || !upiHref ? (
            <p className="text-red-400 text-sm mb-4">UPI link missing. Go back and try again.</p>
          ) : (
            <a
              ref={openBtnRef}
              href={upiHref}
              onClick={handleOpenUpi}
              className="flex items-center justify-center gap-2 w-full py-4 px-6 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 text-white font-bold text-base shadow-lg shadow-red-600/30 active:scale-[0.98] transition-transform no-underline"
            >
              <ExternalLink className="w-5 h-5" />
              Open PhonePe / Google Pay
            </a>
          )}

          <p className="text-white/30 text-xs mt-4">
            After paying, return to this browser tab
          </p>

          <button
            type="button"
            onClick={goToProcessing}
            className="mt-4 flex items-center justify-center gap-1.5 w-full py-3 text-white/60 hover:text-white text-sm font-medium transition-colors"
          >
            I&apos;ve completed payment
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="mt-2 text-white/40 text-xs hover:text-white/60"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
