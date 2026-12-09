import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BRAND_LOGO } from "../data";
import { scrollToSection, scrollToProductIndex } from "../utils/scrollToSection";
import { useSubscribeFlow, getStoredSubscription } from "../context/SubscribeFlowContext";
import { getStoredMobile, getStoredPortalId } from "../utils/subscriptionFlow";
import { checkSubStatus } from "../services/userStatusApi";
import "./Navbar.css";

const links = ["Home", "Features", "Servers", "Download", "Products"];

const infoLinks = [
  { label: "About Us", key: "about" },
  { label: "Contact Us", key: "contact" },
  { label: "Terms and Conditions", key: "terms" },
  { label: "Privacy Policy", key: "privacy" },
  { label: "Refund Policy", key: "refund" },
];

export default function Navbar({
  onOpenAbout,
  onOpenContact,
  onOpenTerms,
  onOpenPrivacy,
  onOpenRefund,
}) {
  const { openSubscribeFlow } = useSubscribeFlow();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileMobile, setProfileMobile] = useState(null);
  const [profileStatus, setProfileStatus] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  useEffect(() => {
    if (!profileOpen) return;
    const onDoc = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [profileOpen]);

  const refreshProfile = useCallback(async () => {
    const sub = getStoredSubscription();
    const mobile = getStoredMobile() || sub?.mobile || null;
    setProfileMobile(mobile);

    if (!mobile) {
      setProfileStatus(null);
      return;
    }

    setProfileLoading(true);
    try {
      const portalId = getStoredPortalId();
      const active = await checkSubStatus(mobile, portalId);
      setProfileStatus(active ? "ACTIVE" : "INACTIVE");
    } catch {
      setProfileStatus(sub?.status || (localStorage.getItem("isSubscribed") === "true" ? "ACTIVE" : "INACTIVE"));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    const onSub = () => refreshProfile();
    window.addEventListener("bypass365-subscribed", onSub);
    window.addEventListener("storage", onSub);
    return () => {
      window.removeEventListener("bypass365-subscribed", onSub);
      window.removeEventListener("storage", onSub);
    };
  }, [refreshProfile]);

  const toggleProfile = () => {
    setMenuOpen(false);
    setProfileOpen((v) => {
      const next = !v;
      if (next) refreshProfile();
      return next;
    });
  };

  const goTo = (label) => {
    if (label === "Products") scrollToProductIndex(0);
    else if (label === "Download") openSubscribeFlow("android");
    else scrollToSection(label.toLowerCase());
    setMenuOpen(false);
  };

  const openInfo = (key) => {
    setMenuOpen(false);
    const openers = {
      about: onOpenAbout,
      contact: onOpenContact,
      terms: onOpenTerms,
      privacy: onOpenPrivacy,
      refund: onOpenRefund,
    };
    openers[key]?.();
  };

  return (
    <motion.nav
      className={"navbar" + (scrolled ? " navbar--scrolled" : "")}
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="navbar__inner">
        <div
          className="navbar__brand"
          onClick={() => scrollToSection("home")}
          onKeyDown={(e) => e.key === "Enter" && scrollToSection("home")}
          role="button"
          tabIndex={0}
        >
          <img src={BRAND_LOGO} alt="BYPASS365" className="navbar__brand-logo" />
        </div>

        <div className="navbar__actions" ref={profileRef}>
          <button
            type="button"
            className={"navbar__profile-btn" + (profileOpen ? " navbar__profile-btn--open" : "")}
            onClick={toggleProfile}
            aria-label="My Profile"
            aria-expanded={profileOpen}
          >
            My Profile
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                className="navbar__profile-panel"
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                role="dialog"
                aria-label="My Profile"
              >
                <p className="navbar__profile-title">My Profile</p>
                <div className="navbar__profile-row">
                  <span className="navbar__profile-label">Status</span>
                  <span
                    className={
                      "navbar__profile-value navbar__profile-status" +
                      (profileStatus === "ACTIVE"
                        ? " navbar__profile-status--active"
                        : profileStatus === "INACTIVE"
                          ? " navbar__profile-status--inactive"
                          : "")
                    }
                  >
                    {profileLoading ? "Checking…" : profileStatus || "—"}
                  </span>
                </div>
                <div className="navbar__profile-row">
                  <span className="navbar__profile-label">Mobile Number</span>
                  <span className="navbar__profile-value">
                    {profileMobile ? `+91 ${profileMobile}` : "Not available"}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            className="navbar__ham"
            onClick={() => {
              setProfileOpen(false);
              setMenuOpen(!menuOpen);
            }}
            aria-label="menu"
            aria-expanded={menuOpen}
          >
            <span className={menuOpen ? "ham-line open-1" : "ham-line"} />
            <span className={menuOpen ? "ham-line open-2" : "ham-line"} />
            <span className={menuOpen ? "ham-line open-3" : "ham-line"} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="navbar__mobile"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            {links.map((l) => (
              <button
                key={l}
                type="button"
                className="navbar__mobile-link"
                onClick={() => goTo(l)}
              >
                {l}
              </button>
            ))}

            <div className="navbar__mobile-divider" />

            {infoLinks.map(({ label, key }) => (
              <button
                key={key}
                type="button"
                className="navbar__mobile-link navbar__mobile-link--info"
                onClick={() => openInfo(key)}
              >
                {label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
