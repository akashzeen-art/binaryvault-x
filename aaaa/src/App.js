import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Checkout from "./pages/Checkout";
import CheckoutFree from "./pages/CheckoutFree";
import PaymentProcessing from "./pages/PaymentProcessing";
import ThankYou from "./components/ThankYou";
import { initializeClickId, getMsisdnFromUrl, getPortalIdFromUrl } from "./utils/clickIdManager";
import {
  UPI_RETURN_FLAG,
  isPaymentFailedFromUrl,
  isPaymentFailedRedirect,
  redirectToCheckoutAfterFailure,
  getCheckoutMobileForSuccess,
} from "./services/paymentApi";
import { PAYMENT_PROCESSING_PATH } from "./config/env";

function AppShell() {
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const onProcessing =
      window.location.pathname === PAYMENT_PROCESSING_PATH ||
      window.location.pathname.startsWith(`${PAYMENT_PROCESSING_PATH}/`);

    if (onProcessing && (isPaymentFailedFromUrl(params) || isPaymentFailedRedirect())) {
      redirectToCheckoutAfterFailure();
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const goProcessingIfReturned = () => {
      if (document.visibilityState !== "visible") return;
      if (new URLSearchParams(window.location.search).get("payment") === "success") return;
      const txnId = sessionStorage.getItem(UPI_RETURN_FLAG);
      if (!txnId) return;
      if (window.location.pathname.startsWith(PAYMENT_PROCESSING_PATH)) return;

      sessionStorage.removeItem(UPI_RETURN_FLAG);
      window.location.href = `${PAYMENT_PROCESSING_PATH}?txnId=${encodeURIComponent(txnId)}`;
    };

    document.addEventListener("visibilitychange", goProcessingIfReturned);
    window.addEventListener("pageshow", goProcessingIfReturned);
    return () => {
      document.removeEventListener("visibilitychange", goProcessingIfReturned);
      window.removeEventListener("pageshow", goProcessingIfReturned);
    };
  }, []);

  useEffect(() => {
    const path = window.location.pathname;
    if (
      path === "/checkout" ||
      path.startsWith("/checkout/") ||
      path === "/checkoutfree" ||
      path.startsWith("/checkoutfree/") ||
      path === PAYMENT_PROCESSING_PATH ||
      path.startsWith(`${PAYMENT_PROCESSING_PATH}/`)
    ) {
      return;
    }
    initializeClickId();
  }, []);

  const params = new URLSearchParams(location.search);
  const payment = params.get("payment");
  const msisdn = getCheckoutMobileForSuccess() || getMsisdnFromUrl();
  const portalId = getPortalIdFromUrl() || localStorage.getItem("portalId") || "86";
  const onCheckout =
    location.pathname.startsWith("/checkout") ||
    location.pathname.startsWith("/checkoutfree");

  if (payment === "success" && msisdn && !onCheckout) {
    return <ThankYou msisdn={msisdn} portalId={portalId} />;
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/checkout/" element={<Checkout />} />
      <Route path="/checkoutfree" element={<CheckoutFree />} />
      <Route path="/checkoutfree/" element={<CheckoutFree />} />
      <Route path={PAYMENT_PROCESSING_PATH} element={<PaymentProcessing />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
