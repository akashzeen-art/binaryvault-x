export const DISCOUNT_PERCENT = 50;

export const BYPASS365_PLANS = [
  {
    id: "weekly",
    name: "Weekly",
    price: 150,
    originalPrice: 300,
    period: "7 days",
    badge: "Starter",
  },
  {
    id: "monthly",
    name: "Monthly",
    price: 250,
    originalPrice: 500,
    period: "30 days",
    badge: "Popular",
    featured: true,
  },
  {
    id: "quarterly",
    name: "Quarterly",
    price: 650,
    originalPrice: 1300,
    period: "90 days",
    badge: "Best Value",
  },
];

const COMMON_FEATURES = [
  "8 servers across 4 continents",
  "AES-256 encryption with WireGuard",
  "Zero logs & DNS leak protection",
  "Kill switch on Android & Windows",
];

/** Display details for plans returned by the portal API (keyed by lowercase pack type). */
export const PLAN_DETAILS = {
  weekly: {
    period: "7 days access",
    features: COMMON_FEATURES,
  },
  monthly: {
    period: "30 days access",
    tag: "Popular",
    features: COMMON_FEATURES,
  },
  quarterly: {
    period: "90 days access",
    tag: "Best Value",
    features: [...COMMON_FEATURES, "Lowest price per month"],
  },
};

export function getPlanDetails(planId) {
  return PLAN_DETAILS[planId?.toLowerCase()] || { features: COMMON_FEATURES };
}

export function formatInr(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function getDiscountLabel() {
  return `${DISCOUNT_PERCENT}% OFF`;
}

export function getSavings(plan) {
  return plan.originalPrice - plan.price;
}
