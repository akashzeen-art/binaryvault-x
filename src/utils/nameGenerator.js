/** Deterministic email from mobile for payment initiate (never shown to user). */
export const generateEmailFromMobile = (mobile) => {
  const digits = mobile.replace(/\D/g, "").slice(-10);
  if (digits.length < 6) return "user@user.in";
  return `user.${digits}@user.in`;
};

export const generateNameFromMobile = (mobile) => generateEmailFromMobile(mobile);
