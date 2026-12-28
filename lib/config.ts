/**
 * Password reset emails only work once https://macrum.vercel.app/** is on the
 * Supabase project's list of allowed redirect addresses. Until then the link in
 * the email opens a different product, so the form stays off.
 */
export const PASSWORD_RESET_READY = false

/** Stripe Payment Link for Pro. While empty, "Pro" buttons open the contact form instead. */
export const PRO_PAYMENT_LINK = process.env.NEXT_PUBLIC_PRO_PAYMENT_LINK || ""
