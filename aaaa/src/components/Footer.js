import React from "react";
import { BRAND_LOGO } from "../data";
import { scrollToSection } from "../utils/scrollToSection";
import { useSubscribeFlow } from "../context/SubscribeFlowContext";
import "./Footer.css";

export default function Footer() {
  const { openSubscribeFlow } = useSubscribeFlow();

  return (
    <footer className="footer" id="contact">

      <div className="footer__main">
        <div className="footer__brand">
          <button
            type="button"
            className="footer__logo"
            onClick={() => scrollToSection("home")}
            aria-label="Back to top"
          >
            <img src={BRAND_LOGO} alt="BYPASS365" className="footer__logo-img" />
          </button>
          <p className="footer__tagline">
            BYPASS365 — military-grade VPN protection for everyone. Browse freely, stay anonymous, stay safe.
          </p>
          <div className="footer__downloads">
            <button type="button" className="footer__dl-btn" onClick={() => openSubscribeFlow("android")}>
              📱 Android APK
            </button>
            <button type="button" className="footer__dl-btn" onClick={() => openSubscribeFlow("windows")}>
              💻 Windows App
            </button>
          </div>
        </div>
      </div>

      <div className="footer__bottom">
        <div className="footer__divider" />
        <div className="footer__bottom-inner">
          <span>© {new Date().getFullYear()} BYPASS365. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
