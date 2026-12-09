import { verifyAndSyncSubscription } from "./subscriptionFlow";
import { hideTrackingParamsFromUrl } from "./clickIdManager";

export const handlePostPaymentFlow = async (msisdn, portalId) => {
  try {
    const isActive = await verifyAndSyncSubscription(msisdn, portalId);
    return Boolean(isActive);
  } catch {
    localStorage.removeItem("isSubscribed");
    localStorage.removeItem("userMobile");
    localStorage.removeItem("subscriptionData");
    return false;
  }
};

export const cleanPostPaymentUrl = () => {
  const url = new URL(window.location.href);
  const path = url.pathname;
  const isCheckout =
    path === "/checkout" ||
    path.startsWith("/checkout/") ||
    path === "/checkoutfree" ||
    path.startsWith("/checkoutfree/");

  if (!url.searchParams.has("msisdn") && !url.searchParams.has("payment")) {
    if (!isCheckout) hideTrackingParamsFromUrl();
    return;
  }

  const clickid = url.searchParams.get("clickid");
  const id = url.searchParams.get("id");
  const msisdn = url.searchParams.get("msisdn");

  url.search = "";

  if (isCheckout) {
    if (clickid) url.searchParams.set("clickid", clickid);
    if (id) url.searchParams.set("id", id);
  } else if (msisdn) {
    url.searchParams.set("msisdn", msisdn);
  }

  window.history.replaceState({}, "", url.toString());
  if (!isCheckout) hideTrackingParamsFromUrl();
};
