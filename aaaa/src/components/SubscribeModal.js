import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { DEFAULT_PORTAL_ID } from "../config/env";
import {
  ensureClickId,
  getClickIdFromUrl,
  resolveClickId,
  resolvePortalId,
  validateClickId,
} from "../utils/clickIdManager";
import { verifyAndSyncSubscription } from "../utils/subscriptionFlow";
import { fetchPricingData, parsePricingForUI } from "../services/pricingApi";
import {
  initiatePayment,
  launchUpiPayment,
  PaymentApiError,
  isUpiIntentUrl,
  persistCheckoutMobile,
} from "../services/paymentApi";
import { validateMobileNumber } from "../services/subscriptionApi";
import { generateEmailFromMobile } from "../utils/nameGenerator";
import { markLandingOpened, trackMobileSubmitted } from "../services/journeyTracking";
import { getPlanDetails } from "../data/plans";
import UpiLaunchPrompt from "./UpiLaunchPrompt";
import "./SubscribeModal.css";

function CloseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

const formatPlanName = (key) => key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();

const pickDefaultPlan = (plans) => {
  if (!plans.length) return null;
  return (plans.find((p) => p.id === "monthly") || plans[0]).id;
};

export default function SubscribeModal({ open, platform, onClose, onComplete }) {
  const [step, setStep] = useState(1);
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [portalId, setPortalId] = useState(DEFAULT_PORTAL_ID);
  const [clickId, setClickId] = useState(null);
  const [pricingData, setPricingData] = useState(null);
  const [loadingPricing, setLoadingPricing] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [upiPayment, setUpiPayment] = useState(null);
  const panelRef = useRef(null);
  const [payAmount, setPayAmount] = useState(null);

  const plans = useMemo(() => {
    const entries = Object.entries(pricingData?.plans || {});
    return entries
      .map(([key, info]) => ({
        id: key,
        name: formatPlanName(key),
        packType: info.packType,
        price: info.discountedPrice,
        originalPrice: info.originalPrice,
        discount: info.discount,
        ...getPlanDetails(key),
      }))
      .sort((a, b) => a.price - b.price);
  }, [pricingData]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || null;

  useEffect(() => {
    if (!open) return;

    setStep(1);
    setMobile("");
    setError("");
    setSubmitting(false);
    setSelectedPlanId(null);

    markLandingOpened("subscribe", { reset: true });
    const currentPortalId = resolvePortalId(DEFAULT_PORTAL_ID);
    const { clickId: resolvedClickId } = ensureClickId(currentPortalId);
    setPortalId(currentPortalId);
    setClickId(resolvedClickId);

    loadPricing(currentPortalId, resolvedClickId || "");

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const fn = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [open, onClose]);

  useEffect(() => {
    if (!selectedPlanId && plans.length) setSelectedPlanId(pickDefaultPlan(plans));
  }, [plans, selectedPlanId]);

  const loadPricing = async (pid, cid) => {
    setLoadingPricing(true);
    try {
      const apiData = await fetchPricingData(pid, cid);
      if (apiData?.portalId) {
        setPortalId(String(apiData.portalId));
        localStorage.setItem("portalId", String(apiData.portalId));
      }
      setPricingData(parsePricingForUI(apiData));
    } catch {
      setPricingData(null);
    } finally {
      setLoadingPricing(false);
    }
  };

  const getEffectiveClickId = () => clickId || resolveClickId() || getClickIdFromUrl();

  const handleMobileSubmit = async (e) => {
    e.preventDefault();
    const cleaned = mobile.replace(/\D/g, "").slice(-10);

    if (!validateMobileNumber(cleaned)) {
      setError("Please enter a valid 10-digit mobile number");
      return;
    }

    setMobile(cleaned);
    setError("");
    setSubmitting(true);
    trackMobileSubmitted({
      mobile: cleaned,
      portalId,
      clickId: getEffectiveClickId(),
      landingKey: "subscribe",
    });

    try {
      persistCheckoutMobile(cleaned, portalId, getEffectiveClickId());
      const isActive = await verifyAndSyncSubscription(cleaned, portalId);
      if (isActive) {
        onComplete({ mobile: cleaned, plt: platform, alreadySubscribed: true });
        return;
      }
    } catch {
      /* status check failed — continue to plan selection */
    } finally {
      setSubmitting(false);
    }

    if (!validateClickId(getEffectiveClickId())) {
      setError("Unable To Subscribe.");
      return;
    }

    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setStep(2);
  };

  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [step]);

  const handlePlanSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const effectiveClickId = getEffectiveClickId();
    if (!validateClickId(effectiveClickId)) {
      setStep(1);
      setError("Unable To Subscribe.");
      return;
    }

    if (!selectedPlan) {
      setError("Please select a subscription plan");
      return;
    }

    setSubmitting(true);
    setError("");
    persistCheckoutMobile(mobile, portalId, effectiveClickId);

    try {
      const data = await initiatePayment({
        portalId: parseInt(portalId, 10),
        clickId: effectiveClickId,
        mobile,
        email: generateEmailFromMobile(mobile),
        servicePack: selectedPlan.packType,
        amount: selectedPlan.price,
      });

      if (!isUpiIntentUrl(data.intentUrl)) {
        setSubmitting(false);
        setError("UPI payment link not received. Please try again.");
        return;
      }

      setSubmitting(false);
      setPayAmount(selectedPlan.price);
      setUpiPayment(data);
      launchUpiPayment(data);
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof PaymentApiError
          ? err.message
          : "Could not reach payment server. Check connection and try again."
      );
    }
  };

  const platformLabel = platform === "windows" ? "Windows" : "Android";

  if (typeof document === "undefined") return null;

  if (upiPayment) {
    return (
      <UpiLaunchPrompt
        payment={upiPayment}
        amount={payAmount ?? undefined}
        onClose={() => {
          setUpiPayment(null);
          onClose();
        }}
      />
    );
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="sub__overlay" role="presentation">
          <motion.button
            type="button"
            className="sub__backdrop"
            aria-label="Close dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          <motion.div
            ref={panelRef}
            className="sub__panel"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sub-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="sub__close" onClick={onClose} aria-label="Close">
              <CloseIcon />
            </button>

            <div className="sub__stepbar">
              <span className="sub__stepbar-dot sub__stepbar-dot--done" />
              <span className={"sub__stepbar-line" + (step === 2 ? " sub__stepbar-line--done" : "")} />
              <span className={"sub__stepbar-dot" + (step === 2 ? " sub__stepbar-dot--active" : "")} />
              <span className="sub__stepbar-line" />
              <span className="sub__stepbar-dot" />
            </div>

            <AnimatePresence mode="wait">
              {step === 1 ? (
                <motion.form
                  key="mobile"
                  className="sub__form"
                  onSubmit={handleMobileSubmit}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <h3 id="sub-modal-title" className="sub__title">Enter Mobile Number</h3>
                  <p className="sub__hint">Subscribe to BYPASS365 VPN for {platformLabel}</p>

                  <div className="sub__field">
                    <div className={`sub__phone-wrap${error ? " sub__phone-wrap--error" : ""}`}>
                      <div className="sub__country">
                        <span className="sub__flag" aria-hidden>🇮🇳</span>
                        <span className="sub__code">+91</span>
                      </div>
                      <input
                        id="mobileInput"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        placeholder="Enter your phone number"
                        className="sub__phone-input"
                        value={mobile}
                        onChange={(e) => {
                          setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                          setError("");
                        }}
                        required
                        disabled={submitting}
                      />
                    </div>
                    {error ? <p className="sub__error">{error}</p> : null}
                  </div>

                  <button type="submit" className="sub__submit" disabled={submitting}>
                    {submitting ? "Checking…" : "Continue"}
                  </button>
                </motion.form>
              ) : (
                <motion.form
                  key="plans"
                  className="sub__form sub__form--plans"
                  onSubmit={handlePlanSubmit}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <button
                    type="button"
                    className="sub__back"
                    onClick={() => {
                      setError("");
                      setStep(1);
                    }}
                    disabled={submitting}
                  >
                    ← +91 {mobile}
                  </button>

                  <h3 id="sub-modal-title" className="sub__title">Select Plan</h3>
                  <p className="sub__hint">Choose a plan to continue to payment</p>

                  {loadingPricing ? (
                    <p className="sub__plans-status">Loading plans…</p>
                  ) : plans.length === 0 ? (
                    <div className="sub__plans-status">
                      <p>Unable to load plans.</p>
                      <button
                        type="button"
                        className="sub__retry"
                        onClick={() => loadPricing(portalId, getEffectiveClickId() || "")}
                      >
                        Try Again
                      </button>
                    </div>
                  ) : (
                    <div className="sub__plans" role="radiogroup">
                      {plans.map((plan) => {
                        const active = selectedPlanId === plan.id;
                        return (
                          <button
                            key={plan.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`sub__plan${active ? " sub__plan--active" : ""}`}
                            onClick={() => {
                              setSelectedPlanId(plan.id);
                              setError("");
                            }}
                            disabled={submitting}
                          >
                            <span className="sub__plan-top">
                              <span className="sub__plan-heading">
                                <span className="sub__plan-name">{plan.name}</span>
                                {plan.tag ? <span className="sub__plan-tag">{plan.tag}</span> : null}
                              </span>
                              <span className={`sub__plan-radio${active ? " sub__plan-radio--on" : ""}`} aria-hidden />
                            </span>
                            <span className="sub__plan-prices">
                              <span className="sub__plan-new">₹{plan.price}</span>
                              {plan.originalPrice > plan.price ? (
                                <span className="sub__plan-old">₹{plan.originalPrice}</span>
                              ) : null}
                              {plan.discount ? <span className="sub__plan-off">{plan.discount}</span> : null}
                              {plan.period ? <span className="sub__plan-period">{plan.period}</span> : null}
                            </span>
                            {plan.features?.length ? (
                              <span className="sub__plan-features">
                                {plan.features.map((feature) => (
                                  <span key={feature} className="sub__plan-feature">
                                    <span className="sub__plan-check" aria-hidden>✓</span>
                                    {feature}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="sub__footer">
                    {error ? <p className="sub__error sub__error--center">{error}</p> : null}

                    <button
                      type="submit"
                      className="sub__submit"
                      disabled={submitting || loadingPricing || !selectedPlan}
                    >
                      {submitting
                        ? "Opening payment…"
                        : selectedPlan
                          ? `Subscribe · ₹${selectedPlan.price}`
                          : "Subscribe"}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
