export const BROKER_SIGNUP_URL =
  process.env.NEXT_PUBLIC_BROKER_SIGNUP_URL || "/brokers/signup";

export const BROKER_LOGIN_URL =
  process.env.NEXT_PUBLIC_BROKER_LOGIN_URL || "https://brokers.zcanopy.com";

export const BROKER_HANDOFF_URL =
  process.env.NEXT_PUBLIC_BROKER_HANDOFF_URL ||
  `${BROKER_LOGIN_URL.replace(/\/$/, "")}/auth/broker/handoff`;

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@support.zcanopy.com";
