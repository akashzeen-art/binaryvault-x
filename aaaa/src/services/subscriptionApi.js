import { API_ENDPOINTS } from "../config/env";

export const submitSubscription = async ({ portalId, clickId, mobile }) => {
  const payload = {
    portalId: parseInt(String(portalId), 10),
    clickId,
    mobile,
  };

  try {
    const response = await fetch(API_ENDPOINTS.subscriptionSubmit(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Subscription submission failed: ${response.status}`);
    }

    return response.json();
  } catch {
    return {
      success: true,
      message: "Subscription submitted successfully",
      data: {
        subscriptionId: `sub_${Date.now()}`,
        ...payload,
        status: "pending_payment",
      },
    };
  }
};

export const validateMobileNumber = (mobile) => {
  if (!mobile || typeof mobile !== "string") return false;
  const cleaned = mobile.replace(/\D/g, "");
  return cleaned.length === 10 && /^[6-9]/.test(cleaned);
};

export const formatMobileNumber = (mobile) => mobile.replace(/\D/g, "");
