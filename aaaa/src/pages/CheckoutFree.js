import React, { useEffect, useRef, useState } from "react";
import {
  getClickIdFromUrl,
  getMsisdnFromUrl,
  getPortalIdFromUrl,
  isPresentClickId,
  persistClickId,
  persistPortalId,
  readCheckoutParams,
} from "../utils/clickIdManager";
import { generateEmailFromMobile } from "../utils/nameGenerator";
import { fetchPricingData, resolveTrialOffer } from "../services/pricingApi";
import { checkUserStatus, isUserSubscribed } from "../services/userStatusApi";
import {
  initiatePayment,
  launchUpiPayment,
  PaymentApiError,
  PAYMENT_SESSION_KEYS,
  isUpiIntentUrl,
  buildAppHomeSuccessUrl,
  persistCheckoutMobile,
  getCheckoutMobileForSuccess,
  setCheckoutReturnPath,
} from "../services/paymentApi";
import { validateMobileNumber } from "../services/subscriptionApi";
import { markLandingOpened, trackMobileSubmitted } from "../services/journeyTracking";
import { BRAND_LOGO } from "../data";
import UpiLaunchPrompt from "../components/UpiLaunchPrompt";
import ThankYou from "../components/ThankYou";
import "./CheckoutFree.css";

const CHECKOUT_BG_VIDEO =
  "https://vz-8af39f0e-519.b-cdn.net/85cd5368-8eb6-4210-aa7e-1464f618cd3d/play_720p.mp4";

export default function CheckoutFree() {
  const [mobile, setMobile] = useState("");
  const [priceLoading, setPriceLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [urlParams, setUrlParams] = useState({ clickid: "", id: "" });
  const [trialPrice, setTrialPrice] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState(null);
  const [servicePack, setServicePack] = useState(null);
  const [recurringPacks, setRecurringPacks] = useState([]);
  const [portalId, setPortalId] = useState(null);
  const [paramError, setParamError] = useState(false);
  const [upiPayment, setUpiPayment] = useState(null);
  const configFetched = useRef(false);

  const searchParams = new URLSearchParams(window.location.search);
  const paymentStatus = searchParams.get("payment");
  const msisdnParam =
    searchParams.get("msisdn") || getMsisdnFromUrl() || getCheckoutMobileForSuccess();

  useEffect(() => {
    markLandingOpened("checkoutfree");
    setCheckoutReturnPath("/checkoutfree");
    const stored = sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE);
    if (stored && !mobile) setMobile(stored);

    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (configFetched.current) return;
    configFetched.current = true;

    const { clickId, portalId: id } = readCheckoutParams();
    if (!id || !clickId) {
      setPriceLoading(false);
      setParamError(true);
      return;
    }

    persistPortalId(id);
    persistClickId(clickId);
    setUrlParams({ clickid: clickId, id });
    setPortalId(id);
    loadConfig(clickId, id);
  }, []);

  useEffect(() => {
    if (paymentStatus !== "failed") return;
    setSubmitError("Payment failed. Please try again.");
    const url = new URL(window.location.href);
    url.searchParams.delete("payment");
    window.history.replaceState({}, "", url.toString());
  }, [paymentStatus]);

  const loadConfig = async (clickid, planId) => {
    setPriceLoading(true);
    try {
      const config = await fetchPricingData(planId, clickid);
      const offer = resolveTrialOffer(config);
      const resolvedPortalId = String(config.portalId || planId);

      setPortalId(resolvedPortalId);
      persistPortalId(resolvedPortalId);
      localStorage.setItem("portalId", resolvedPortalId);

      if (offer?.paymentPack && offer.paymentAmount != null) {
        setTrialPrice(offer.trialPrice);
        setPaymentAmount(offer.paymentAmount);
        setServicePack(offer.paymentPack);
        setRecurringPacks(offer.recurringPacks || []);
      } else {
        setTrialPrice(null);
        setPaymentAmount(null);
        setServicePack(null);
        setRecurringPacks([]);
      }
    } catch {
      setTrialPrice(null);
      setPaymentAmount(null);
      setServicePack(null);
      setRecurringPacks([]);
      setPortalId(planId);
      setSubmitError("Could not load price. Please refresh and try again.");
    } finally {
      setPriceLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setCheckoutReturnPath("/checkoutfree");

    const resolvedPortalId = portalId || urlParams.id || getPortalIdFromUrl();
    const effectiveClickId = urlParams.clickid || getClickIdFromUrl() || "";

    if (!resolvedPortalId || !isPresentClickId(effectiveClickId)) {
      setParamError(true);
      return;
    }

    if (paymentAmount === null || !servicePack) {
      setSubmitError("Price information is not available. Please try again later.");
      return;
    }

    if (!validateMobileNumber(mobile)) {
      setSubmitError("Please enter a valid 10-digit mobile number");
      return;
    }

    setSubmitting(true);
    persistCheckoutMobile(mobile, resolvedPortalId, effectiveClickId);
    trackMobileSubmitted({
      mobile,
      portalId: resolvedPortalId,
      clickId: effectiveClickId,
      landingKey: "checkoutfree",
    });

    try {
      const statusData = await checkUserStatus(mobile, resolvedPortalId);
      if (isUserSubscribed(statusData)) {
        localStorage.setItem("userMobile", mobile);
        localStorage.setItem("isSubscribed", "true");
        localStorage.setItem("subscriptionData", JSON.stringify(statusData));
        localStorage.setItem("portalId", resolvedPortalId);
        window.location.href = buildAppHomeSuccessUrl(
          mobile,
          resolvedPortalId,
          effectiveClickId
        );
        return;
      }
    } catch {
      /* continue to payment */
    }

    try {
      const data = await initiatePayment({
        portalId: resolvedPortalId,
        mobile,
        email: generateEmailFromMobile(mobile),
        clickId: effectiveClickId,
        servicePack,
        amount: paymentAmount,
      });

      if (!isUpiIntentUrl(data.intentUrl)) {
        setSubmitting(false);
        setSubmitError("UPI payment link not received. Please try again.");
        return;
      }

      setSubmitting(false);
      setUpiPayment(data);
      launchUpiPayment(data);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof PaymentApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Could not reach payment server. Check connection and try again.");
      }
    }
  };

  const canSubmit =
    !submitting &&
    paymentAmount !== null &&
    !!portalId &&
    !!urlParams.clickid &&
    mobile.replace(/\D/g, "").length === 10;

  const showOffer = !priceLoading && trialPrice !== null;

  if (upiPayment) {
    return (
      <UpiLaunchPrompt
        payment={upiPayment}
        amount={paymentAmount ?? undefined}
        onClose={() => setUpiPayment(null)}
      />
    );
  }

  if (paymentStatus === "success" && msisdnParam) {
    return (
      <ThankYou
        msisdn={msisdnParam}
        portalId={portalId || urlParams.id || getPortalIdFromUrl() || ""}
      />
    );
  }

  if (paramError) {
    return (
      <div className="checkout-page">
        <div className="checkout-overlay" aria-hidden />
        <div className="checkout-card-wrap">
          <div className="checkout-card">
            <p className="checkout-eyebrow">BYPASS365</p>
            <p className="checkout-error">Unable to open checkout. Please try again.</p>
            <button
              type="button"
              className="checkout-submit"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <video
        className="checkout-bg-video"
        src={CHECKOUT_BG_VIDEO}
        autoPlay
        muted
        loop
        playsInline
        aria-hidden
      />
      <div className="checkout-overlay" aria-hidden />
      <div className="checkout-glow checkout-glow--a" aria-hidden />
      <div className="checkout-glow checkout-glow--b" aria-hidden />

      <div className="checkout-card-wrap">
        <div className="checkout-card">
          <div className="checkout-vpn-visual" aria-hidden>
            <span className="checkout-vpn-ring checkout-vpn-ring--1" />
            <span className="checkout-vpn-ring checkout-vpn-ring--2" />
            <span className="checkout-vpn-ring checkout-vpn-ring--3" />
            <div className="checkout-vpn-shield">
              <img src={BRAND_LOGO} alt="" className="checkout-vpn-logo" />
            </div>
          </div>

          <p className="checkout-eyebrow">BYPASS365</p>
          <h1 className="checkout-title">Stay Private Online</h1>
          <p className="checkout-sub">
            Military-grade VPN for Android &amp; Windows. Hide your IP, block trackers, browse freely.
          </p>

          <div className="checkout-vpn-flow" aria-hidden>
            <div className="checkout-vpn-flow-step">
              <span className="checkout-vpn-flow-icon">📱</span>
              <span className="checkout-vpn-flow-label">Your Device</span>
            </div>
            <span className="checkout-vpn-flow-pipe">
              <span className="checkout-vpn-flow-dot" />
              <span className="checkout-vpn-flow-dot" />
              <span className="checkout-vpn-flow-dot" />
            </span>
            <div className="checkout-vpn-flow-step checkout-vpn-flow-step--active">
              <span className="checkout-vpn-flow-icon checkout-vpn-flow-icon--logo">
                <img src={BRAND_LOGO} alt="" />
              </span>
              <span className="checkout-vpn-flow-label">VPN Tunnel</span>
            </div>
            <span className="checkout-vpn-flow-pipe">
              <span className="checkout-vpn-flow-dot" />
              <span className="checkout-vpn-flow-dot" />
              <span className="checkout-vpn-flow-dot" />
            </span>
            <div className="checkout-vpn-flow-step">
              <span className="checkout-vpn-flow-icon">🌐</span>
              <span className="checkout-vpn-flow-label">Secure Net</span>
            </div>
          </div>

          <p className="checkout-secure-line">
            <span className="checkout-secure-dot" /> Encrypted · Protected
          </p>

          {priceLoading ? (
            <div className="checkout-info-box">
              <p className="checkout-info-text">
                <span className="checkout-spinner checkout-spinner--light" aria-hidden />
                Loading…
              </p>
            </div>
          ) : null}

          {showOffer ? (
            <div className="checkout-offer" aria-label="Trial offer">
              <span className="checkout-offer-badge">7 Day Free</span>

              <div className="checkout-offer-hero">
                <h2 className="checkout-offer-headline">
                  <span className="checkout-offer-free">7 Day Free Trial</span>
                  <span className="checkout-offer-sirf">in</span>
                  <span className="checkout-offer-price-inline">₹{trialPrice}</span>
                </h2>
                <p className="checkout-offer-today">Pay today · VPN unlocks instantly</p>
              </div>

              {recurringPacks.length > 0 ? (
                <div
                  className={
                    "checkout-next-day" +
                    (recurringPacks.length === 1 ? " checkout-next-day--single" : "")
                  }
                >
                  <p className="checkout-next-day-title">After 7 days you pay</p>
                  <div
                    className={
                      "checkout-next-day-grid" +
                      (recurringPacks.length === 1 ? " checkout-next-day-grid--single" : "")
                    }
                  >
                    {recurringPacks.map((pack) => (
                      <div key={pack.packType} className="checkout-next-day-card">
                        <span className="checkout-next-day-name">{pack.name}</span>
                        <span className="checkout-next-day-price">₹{pack.price}</span>
                        <span className="checkout-next-day-access">{pack.accessLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="checkout-vpn-tags" aria-hidden>
                <span>AES-256</span>
                <span>Zero Logs</span>
                <span>8 Servers</span>
              </div>
            </div>
          ) : null}

          {!priceLoading && trialPrice === null ? (
            <p className="checkout-error">Price unavailable. Refresh and try again.</p>
          ) : null}

          <form onSubmit={handleSubmit}>
            <div className="checkout-field">
              {submitError ? <p className="checkout-error">{submitError}</p> : null}
              <div className="checkout-mobile-row">
                <span className="checkout-prefix">+91</span>
                <input
                  id="checkoutfree-mobile"
                  className="checkout-input"
                  type="tel"
                  name="mobile"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={10}
                  placeholder="Mobile number"
                  required
                  aria-label="Mobile number"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setSubmitError("");
                  }}
                  disabled={submitting}
                />
              </div>
            </div>

            <button type="submit" className="checkout-submit" disabled={!canSubmit}>
              {submitting ? (
                <>
                  <span className="checkout-spinner" aria-hidden />
                  Connecting…
                </>
              ) : trialPrice !== null ? (
                `Connect · ₹${trialPrice}`
              ) : (
                "Connect"
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
