import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import SubscribeModal from "../components/SubscribeModal";
import { scrollToSection } from "../utils/scrollToSection";
import { trackAndDownloadApk, downloadWindows } from "../config/downloads";
import { persistActiveSubscription } from "../utils/subscriptionFlow";
import { resolvePortalId } from "../utils/clickIdManager";
import { DEFAULT_PORTAL_ID } from "../config/env";

const SubscribeFlowContext = createContext(null);

const SUBSCRIPTION_KEY = "bypass365_subscription";

export function getStoredSubscription() {
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function SubscribeFlowProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState("android");

  const openSubscribeFlow = useCallback((plt = "android") => {
    setPlatform(plt);
    setOpen(true);
  }, []);

  const closeSubscribeFlow = useCallback(() => {
    setOpen(false);
  }, []);

  const completeSubscribeFlow = useCallback(({ mobile, plt, alreadySubscribed }) => {
    const portalId = resolvePortalId(DEFAULT_PORTAL_ID);

    const subscription = {
      mobile,
      platform: plt,
      subscribedAt: new Date().toISOString(),
      alreadySubscribed: Boolean(alreadySubscribed),
      status: alreadySubscribed ? "ACTIVE" : "INACTIVE",
    };

    try {
      localStorage.setItem(SUBSCRIPTION_KEY, JSON.stringify(subscription));
    } catch {
      /* ignore */
    }

    if (alreadySubscribed) {
      persistActiveSubscription(mobile, portalId);
    }

    window.dispatchEvent(new CustomEvent("bypass365-subscribed", { detail: subscription }));

    setOpen(false);

    requestAnimationFrame(() => {
      scrollToSection("download");

      setTimeout(() => {
        if (plt === "windows") {
          downloadWindows("bypass365-subscribe");
        } else {
          trackAndDownloadApk("bypass365-subscribe");
        }
      }, 600);
    });
  }, []);

  const value = useMemo(
    () => ({ openSubscribeFlow, closeSubscribeFlow, completeSubscribeFlow, platform }),
    [openSubscribeFlow, closeSubscribeFlow, completeSubscribeFlow, platform]
  );

  return (
    <SubscribeFlowContext.Provider value={value}>
      {children}
      <SubscribeModal
        open={open}
        platform={platform}
        onClose={closeSubscribeFlow}
        onComplete={completeSubscribeFlow}
      />
    </SubscribeFlowContext.Provider>
  );
}

export function useSubscribeFlow() {
  const ctx = useContext(SubscribeFlowContext);
  if (!ctx) throw new Error("useSubscribeFlow must be used within SubscribeFlowProvider");
  return ctx;
}
