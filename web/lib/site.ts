export const SITE_TITLE = "Ligis — payment control for finance agents";
export const SITE_DESCRIPTION =
  "Ligis checks invoices against approved orders and payment history. If a payout times out, it blocks a second payment until the first is resolved.";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://ligis.vercel.app");
