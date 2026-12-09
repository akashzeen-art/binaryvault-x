import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { getPortalIdFromUrl, getClickIdFromUrl, isValidClickId } from "../utils/clickIdManager";
import { fetchPricingData, resolveCheckoutPlan } from "@/services/pricingApi";
import { checkUserStatus, isUserSubscribed } from "@/services/userStatusApi";
import { UpiLaunchPrompt } from "@/components/UpiLaunchPrompt";
import { getMsisdnFromUrl } from "../utils/clickIdManager";
import { generateNameFromMobile } from "../utils/nameGenerator";
import { injectPortalTags } from "../utils/tagInjector";
import { ThankYou } from "@/components/ThankYou";
import {
  initiatePayment,
  launchUpiPayment,
  PaymentApiError,
  PAYMENT_SESSION_KEYS,
  isUpiIntentUrl,
  buildAppHomeSuccessUrl,
  persistCheckoutMobile,
  getCheckoutMobileForSuccess,
  type PaymentInitiateResponse,
} from "@/services/paymentApi";

export default function DirectCheckout() {
  const [mobile, setMobile] = useState("");
  const [priceLoading, setPriceLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [portalId, setPortalId] = useState("1");
  const [clickId, setClickId] = useState("");
  const [price, setPrice] = useState<number | null>(null);
  const [servicePack, setServicePack] = useState<string | null>(null);
  const [banner, setBanner] = useState("/bgcheckout.png");
  const [upiPayment, setUpiPayment] = useState<PaymentInitiateResponse | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [clickIdError, setClickIdError] = useState("");
  const configFetched = useRef(false);

  const checkoutSearch = window.location.search;
  const contactUrl = `/checkout/contact${checkoutSearch}`;

  const sp = new URLSearchParams(window.location.search);
  const paymentStatus = sp.get("payment");
  const msisdnParam = sp.get("msisdn") || getMsisdnFromUrl() || getCheckoutMobileForSuccess();
  const idParam = sp.get("id") || portalId;

  useEffect(() => {
    const stored = sessionStorage.getItem(PAYMENT_SESSION_KEYS.MOBILE);
    if (stored && !mobile) setMobile(stored);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (paymentStatus === "failed") {
      setError("Payment failed. Please try again.");
      const url = new URL(window.location.href);
      url.searchParams.delete("payment");
      window.history.replaceState({}, "", url.toString());
    }
  }, [paymentStatus]);

  useEffect(() => {
    if (configFetched.current) return;
    configFetched.current = true;

    const id = getPortalIdFromUrl() || "1";
    const cid = getClickIdFromUrl() || "";
    setPortalId(id);
    setClickId(cid);
    loadConfig(cid, id);
  }, []);

  const loadConfig = async (cid: string, id: string) => {
    const cacheKey = `checkout_pricing_${id}`;
    let hasCachedPrice = false;

    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const config = JSON.parse(cached) as Awaited<ReturnType<typeof fetchPricingData>>;
        if (config.banner) setBanner(String(config.banner));
        const resolved = resolveCheckoutPlan(config);
        if (resolved) {
          hasCachedPrice = true;
          setPrice(resolved.price);
          setServicePack(resolved.packType);
          setPriceLoading(false);
        }
      }
    } catch {
      /* ignore stale cache */
    }

    if (!hasCachedPrice) setPriceLoading(true);

    try {
      const config = await fetchPricingData(id, cid);
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(config));
      } catch {
        /* ignore quota */
      }
      // Inject GTM / tracking tags from backend
      injectPortalTags(id, config.headTag, config.bodyTag);
      const resolved = resolveCheckoutPlan(config);
      setBanner((config.banner as string) || "/bgcheckout.png");
      if (resolved) {
        setPrice(resolved.price);
        setServicePack(resolved.packType);
        setError("");
      } else if (!hasCachedPrice) {
        setPrice(null);
        setServicePack(null);
        setError("Price not available for this portal. Check URL id= parameter.");
      }
      if (config.portalId) setPortalId(String(config.portalId));
    } catch (err) {
      console.error("[checkout] pricing load failed", err);
      if (!hasCachedPrice) {
        setPrice(null);
        setServicePack(null);
        setError("Could not load price. Please refresh or try again.");
      }
    } finally {
      setPriceLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setClickIdError("");

    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError("Please enter a valid 10-digit mobile number");
      return;
    }
    if (price === null || !servicePack) {
      setError("Price information unavailable. Please try again.");
      return;
    }
    if (!isValidClickId(getClickIdFromUrl() || clickId)) {
      setClickIdError("Unable To Subscribe.");
      return;
    }

    setSubmitting(true);

    const effectivePortalId = getPortalIdFromUrl() || portalId || "1";
    const validClickId = getClickIdFromUrl() || clickId;

    persistCheckoutMobile(mobile, effectivePortalId, validClickId);

    try {
      const statusData = await checkUserStatus(mobile, effectivePortalId);
      if (isUserSubscribed(statusData)) {
        localStorage.setItem("userMobile", mobile);
        localStorage.setItem("isSubscribed", "true");
        localStorage.setItem("subscriptionData", JSON.stringify(statusData));
        localStorage.setItem("portalId", effectivePortalId);

        const redirectUrl = buildAppHomeSuccessUrl(
          mobile,
          effectivePortalId,
          clickId || getClickIdFromUrl(),
        );
        window.location.href = redirectUrl;
        return;
      }
    } catch (err) {
      console.warn("[checkout] status check failed, continuing to payment", err);
    }

    try {
      const data = await initiatePayment({
        portalId: effectivePortalId,
        mobile,
        email: generateNameFromMobile(mobile),
        clickId: validClickId,
        servicePack,
        amount: price,
      });

      if (!isUpiIntentUrl(data.intentUrl)) {
        setSubmitting(false);
        setError("UPI payment link not received. Please try again.");
        return;
      }

      setSubmitting(false);
      // Must show tap-to-open UI — async window.location after fetch is blocked on mobile
      setUpiPayment(data);
      launchUpiPayment(data);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof PaymentApiError) {
        setError(err.message);
      } else {
        console.error("[checkout] payment error", err);
        setError("Could not reach payment server. Check connection and try again.");
      }
    }
  };

  if (upiPayment) {
    return (
      <UpiLaunchPrompt
        payment={upiPayment}
        amount={price ?? undefined}
        onClose={() => setUpiPayment(null)}
      />
    );
  }

  if (paymentStatus === "success" && msisdnParam) {
    return <ThankYou msisdn={msisdnParam} portalId={idParam} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative bg-black">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url('${banner}')`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="absolute inset-0 bg-black/40" />

      <div className="relative z-10 w-full max-w-md mx-4">
        <div className="bg-white/10 rounded-3xl shadow-2xl p-6 border border-white/20">
          <h2 className="text-5xl font-bold text-white text-center mb-1 leading-tight">गरमा गरम !</h2>
          <p className="text-2xl font-medium text-red-300 text-center mb-3 leading-tight">Webseries</p>

          <div className="text-center mb-4">
            <img
              src="/logo.png"
              alt="Product"
              className="max-w-[50%] h-auto mx-auto rounded-lg shadow-lg"
            />
          </div>

          <div className="border border-red-400/30 rounded-lg p-3 mb-4">
            <p className="text-white text-center text-sm leading-snug">
              Proceed further to complete the payment of{" "}
              {price !== null && servicePack ? (
                <strong className="text-red-300">
                  Rs.{price} ({servicePack})
                </strong>
              ) : priceLoading ? (
                <strong className="text-gray-400">…</strong>
              ) : (
                <strong className="text-gray-400">unavailable</strong>
              )}{" "}
              for your order.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-white font-semibold mb-1 text-sm">Mobile Number</label>
              <div className="flex bg-white/10 border border-white/20 rounded-lg overflow-hidden">
                <span className="px-3 py-2 text-white border-r border-white/20 select-none flex items-center justify-center whitespace-nowrap text-sm">
                  +91
                </span>
                <input
                  type="tel"
                  name="mobile"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setError("");
                  }}
                  placeholder="Enter 10-digit mobile number"
                  required
                  disabled={submitting}
                  className="w-full px-3 py-2 bg-transparent text-white placeholder-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              {error && (
                <div className="text-red-400 text-sm font-bold text-center mt-1 leading-snug">{error}</div>
              )}
            </div>

            <label className="flex items-start gap-2 mb-4 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-blue-600 shrink-0 cursor-pointer"
              />
              <span className="text-white/90 text-sm leading-snug">
                I agree with terms and I am above 18 years
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || priceLoading || price === null || !termsAccepted}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 px-6 rounded-lg transition-all duration-300 disabled:opacity-50"
            >
              {submitting ? "Processing..." : "Complete Order"}
            </button>
            {clickIdError && (
              <div className="text-red-400 text-sm font-bold text-center mt-2 leading-snug">
                {clickIdError}
              </div>
            )}
          </form>

          <div className="mt-4 text-center space-y-1">
            <p className="text-white/90 text-sm leading-snug">
              Already Subscribed? Login With Your Mobile Number.
            </p>
            <p className="text-white/80 text-sm leading-snug">
              Need help?{" "}
              <Link to={contactUrl} className="text-red-300 underline hover:text-red-200">
                Contact Us
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
