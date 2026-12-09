import React, { useCallback, useEffect, useState } from "react";
import Preloader from "../components/Preloader";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import PhoneShowcase from "../components/PhoneShowcase";
import Features from "../components/Features";
import Servers from "../components/Servers";
import Download from "../components/Download";
import Products from "../components/Products";
import ProductModal from "../components/ProductModal";
import TermsModal from "../components/TermsModal";
import PrivacyModal from "../components/PrivacyModal";
import RefundModal from "../components/RefundModal";
import AboutModal from "../components/AboutModal";
import ContactModal from "../components/ContactModal";
import Footer from "../components/Footer";
import { SubscribeFlowProvider } from "../context/SubscribeFlowContext";
import { captureAndNormalizeUrlParams, getMsisdnFromUrl } from "../utils/clickIdManager";
import { handlePostPaymentFlow, cleanPostPaymentUrl } from "../utils/postPaymentHandler";
import { getStoredPortalId } from "../utils/subscriptionFlow";
import { scrollToSection } from "../utils/scrollToSection";
import { trackAndDownloadApk } from "../config/downloads";
import "../App.css";

const PRELOADER_KEY = "bypass365_preloader_seen";

function hasSeenPreloader() {
  try {
    return localStorage.getItem(PRELOADER_KEY) === "1";
  } catch {
    return false;
  }
}

function markPreloaderSeen() {
  try {
    localStorage.setItem(PRELOADER_KEY, "1");
  } catch {
    /* ignore */
  }
}

export default function HomePage() {
  const skipPreloader = hasSeenPreloader();
  const [loaded, setLoaded] = useState(skipPreloader);
  const [activeProduct, setActiveProduct] = useState(null);
  const [infoModal, setInfoModal] = useState(null);

  const handleDone = useCallback(() => {
    markPreloaderSeen();
    setLoaded(true);
  }, []);

  const closeInfo = useCallback(() => setInfoModal(null), []);

  useEffect(() => {
    captureAndNormalizeUrlParams();

    const msisdn = getMsisdnFromUrl();
    if (!msisdn) return;

    const portalId = getStoredPortalId();

    (async () => {
      const isActive = await handlePostPaymentFlow(msisdn, portalId);
      cleanPostPaymentUrl();

      if (!isActive) return;

      requestAnimationFrame(() => {
        scrollToSection("download");
        setTimeout(() => trackAndDownloadApk("bypass365-payment-return"), 500);
      });
    })();
  }, []);

  return (
    <SubscribeFlowProvider>
      {!skipPreloader ? <Preloader onDone={handleDone} /> : null}

      <div
        className="app"
        style={{
          opacity: loaded ? 1 : 0,
          transition: "opacity 0.6s ease",
          pointerEvents: loaded ? "auto" : "none",
        }}
      >
        <Navbar
          onOpenAbout={() => setInfoModal("about")}
          onOpenContact={() => setInfoModal("contact")}
          onOpenTerms={() => setInfoModal("terms")}
          onOpenPrivacy={() => setInfoModal("privacy")}
          onOpenRefund={() => setInfoModal("refund")}
        />
        <Hero />
        <PhoneShowcase />
        <Features />
        <Servers />
        <Download />
        <Products onExplore={setActiveProduct} enabled={loaded} />
        <Footer />
      </div>

      <ProductModal product={activeProduct} onClose={() => setActiveProduct(null)} />
      <TermsModal open={infoModal === "terms"} onClose={closeInfo} />
      <PrivacyModal open={infoModal === "privacy"} onClose={closeInfo} />
      <RefundModal open={infoModal === "refund"} onClose={closeInfo} />
      <AboutModal open={infoModal === "about"} onClose={closeInfo} />
      <ContactModal open={infoModal === "contact"} onClose={closeInfo} />
    </SubscribeFlowProvider>
  );
}
