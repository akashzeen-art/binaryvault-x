import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams, Navigate } from "react-router-dom";
import {
  fetchPaymentStatus,
  getPaymentSession,
  buildAppHomeSuccessUrl,
  getCheckoutMobileForSuccess,
  clearPaymentSession,
  PAYMENT_SESSION_KEYS,
  UPI_OPENED_FLAG,
  buildCheckoutRedirectUrl,
  redirectToCheckoutAfterFailure,
  isPaymentFailedRedirect,
  isPaymentFailureStatus,
  isPaymentFailedFromUrl,
} from "../services/paymentApi";
import { checkUserStatus, isUserSubscribed } from "../services/userStatusApi";
import { handlePostPaymentFlow } from "../utils/postPaymentHandler";
import { trackThankYouView } from "../services/journeyTracking";
import "./PaymentProcessing.css";

const POLL_INTERVAL_MS = 3000;

const isSuccessStatus = (status) => {
  const s = String(status || "").toUpperCase();
  return s === "SUCCESS" || s === "ACTIVE" || s === "COMPLETED" || s === "PAID";
};

export function PaymentLoadingScreen({ message = "Confirming your payment…" }) {
  return (
    <div className="payproc">
      <div className="payproc__spinner" />
      <p className="payproc__title">Please wait</p>
      <p className="payproc__msg">{message}</p>
      <p className="payproc__hint">Do not close this page until payment is confirmed</p>
    </div>
  );
}

export default function PaymentProcessing() {
  const [searchParams] = useSearchParams();
  const [pageState, setPageState] = useState("polling");
  const [checkoutPath, setCheckoutPath] = useState(null);

  const intervalRef = useRef(null);
  const failureHandledRef = useRef(false);
  const successHandledRef = useRef(false);

  const txnId = searchParams.get("txnId") || getPaymentSession().txnId;
  const session = getPaymentSession();
  const { processingUrl, mobile, portalId, clickId } = session;

  const goToCheckoutInstant = useCallback(() => {
    if (failureHandledRef.current || successHandledRef.current) return;
    failureHandledRef.current = true;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const path = buildCheckoutRedirectUrl();
    setCheckoutPath(path);
    redirectToCheckoutAfterFailure();
  }, []);

  const goToSuccess = useCallback(async () => {
    if (successHandledRef.current || failureHandledRef.current) return;
    successHandledRef.current = true;
    failureHandledRef.current = true;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const checkoutMobile = getCheckoutMobileForSuccess() || mobile;
    const effectiveClickId =
      clickId || new URLSearchParams(window.location.search).get("clickid");
    const redirectTarget = buildAppHomeSuccessUrl(
      checkoutMobile,
      portalId,
      effectiveClickId
    );

    trackThankYouView({
      mobile: checkoutMobile,
      portalId,
      clickId: effectiveClickId,
      txnId,
    });

    if (checkoutMobile && portalId) {
      void handlePostPaymentFlow(checkoutMobile, portalId).catch(() => null);
    }

    clearPaymentSession();
    sessionStorage.removeItem(UPI_OPENED_FLAG);
    sessionStorage.removeItem(PAYMENT_SESSION_KEYS.INTENT_URL);

    setPageState("success");
    window.location.replace(redirectTarget);
  }, [mobile, portalId, clickId, txnId]);

  const runStatusCheck = useCallback(async () => {
    if (!txnId || failureHandledRef.current || successHandledRef.current) return;

    try {
      const data = await fetchPaymentStatus(txnId, { mobile, portalId, processingUrl });
      const status = (data.status ?? "PENDING").toUpperCase();
      const rawMsg = data.message ?? status;

      if (isSuccessStatus(status)) {
        await goToSuccess();
        return;
      }

      if (isPaymentFailureStatus(status, rawMsg)) {
        goToCheckoutInstant();
        return;
      }

      if (mobile && portalId) {
        const user = await checkUserStatus(mobile, portalId);
        if (isUserSubscribed(user)) {
          await goToSuccess();
        }
      }
    } catch {
      /* keep loading until SUCCESS */
    }
  }, [txnId, mobile, portalId, processingUrl, goToCheckoutInstant, goToSuccess]);

  const runStatusCheckRef = useRef(runStatusCheck);
  runStatusCheckRef.current = runStatusCheck;

  useEffect(() => {
    if (isPaymentFailedFromUrl(searchParams) || isPaymentFailedRedirect()) {
      goToCheckoutInstant();
      return undefined;
    }

    if (!txnId) {
      goToCheckoutInstant();
      return undefined;
    }

    void runStatusCheck();
    intervalRef.current = setInterval(() => {
      void runStatusCheck();
    }, POLL_INTERVAL_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [searchParams, txnId, goToCheckoutInstant, runStatusCheck]);

  useEffect(() => {
    const onReturnFromUpi = () => {
      if (document.visibilityState !== "visible") return;
      if (failureHandledRef.current || successHandledRef.current) return;
      void runStatusCheckRef.current();
    };

    document.addEventListener("visibilitychange", onReturnFromUpi);
    window.addEventListener("pageshow", onReturnFromUpi);
    return () => {
      document.removeEventListener("visibilitychange", onReturnFromUpi);
      window.removeEventListener("pageshow", onReturnFromUpi);
    };
  }, []);

  if (checkoutPath) {
    return <Navigate to={checkoutPath} replace />;
  }

  return (
    <PaymentLoadingScreen
      message={
        pageState === "success"
          ? "Payment successful. Redirecting…"
          : "Confirming your payment…"
      }
    />
  );
}
