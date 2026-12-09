import "./global.css";

import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { SubscriptionProvider, useSubscription } from "./contexts/SubscriptionContext";
import SubscriptionModal from "./components/SubscriptionModal";
import { initializeClickId, getMsisdnFromUrl, getPortalIdFromUrl } from "./utils/clickIdManager";
import { handlePostPaymentFlow } from "./utils/postPaymentHandler";
import { ThankYou } from "./components/ThankYou";
import {
  UPI_RETURN_FLAG,
  isPaymentFailedFromUrl,
  isPaymentFailedRedirect,
  redirectToCheckoutAfterFailure,
  getCheckoutMobileForSuccess,
} from "./services/paymentApi";
import { PAYMENT_PROCESSING_PATH } from "./config/env";

import Index from "./pages/Index";
import Terms from "./pages/Terms";
import Refund from "./pages/Refund";
import Privacy from "./pages/Privacy";
import Contact from "./pages/Contact";
import About from "./pages/About";
import Account from "./pages/Account";
import DirectCheckout from "./pages/DirectCheckout";
import DirectCheckoutContact from "./pages/DirectCheckoutContact";
import PaymentProcessing from "./pages/PaymentProcessing";

const queryClient = new QueryClient();

function AppContent() {
  const location = useLocation();
  const { setSubscribedFromPayment, isPopupOpen, closePopup } = useSubscription();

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
      path === "/checkout/" ||
      path === "/checkout/contact" ||
      path === "/checkout/contact/" ||
      path === PAYMENT_PROCESSING_PATH ||
      path.startsWith(`${PAYMENT_PROCESSING_PATH}/`)
    ) {
      return;
    }

    const { clickId, portalId } = initializeClickId();
    const msisdn = getMsisdnFromUrl();

    localStorage.setItem("portalId", portalId);

    if (msisdn && portalId) {
      localStorage.setItem("userMobile", msisdn);
      handlePostPaymentFlow(msisdn, portalId).then((result) => {
        if (result.active) {
          setSubscribedFromPayment(result.mobile, result.statusData);
        }
        const url = new URL(window.location.href);
        url.searchParams.set("msisdn", msisdn);
        url.searchParams.delete("payment");
        if (clickId) url.searchParams.set("clickid", clickId);
        if (portalId) url.searchParams.set("id", portalId);
        window.history.replaceState({}, "", url.toString());
      });
    } else {
      const storedMobile = localStorage.getItem("userMobile");
      if (storedMobile && portalId) {
        handlePostPaymentFlow(storedMobile, portalId).then((result) => {
          if (result.active) {
            setSubscribedFromPayment(result.mobile, result.statusData);
          }
        });
      }
    }

    localStorage.removeItem(`eatme_product_cache_${portalId}`);
    document.title = "EYoga";
  }, []);

  const params = new URLSearchParams(location.search);
  const payment = params.get("payment");
  const msisdn = getCheckoutMobileForSuccess() || getMsisdnFromUrl();
  const portalId = getPortalIdFromUrl() || "1";

  if (payment === "success" && msisdn) {
    return <ThankYou msisdn={msisdn} portalId={portalId} />;
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/checkout" element={<DirectCheckout />} />
        <Route path="/checkout/" element={<DirectCheckout />} />
        <Route path="/checkout/contact" element={<DirectCheckoutContact />} />
        <Route path="/checkout/contact/" element={<DirectCheckoutContact />} />
        <Route path={PAYMENT_PROCESSING_PATH} element={<PaymentProcessing />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/account" element={<Account />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/refund" element={<Refund />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<Index />} />
      </Routes>

      <SubscriptionModal isOpen={isPopupOpen} onClose={closePopup} onSubmit={closePopup} />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <SubscriptionProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppContent />
          </BrowserRouter>
        </SubscriptionProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
