// Plans differ by team size. Every paid plan (including a trial) gets the selling
// tools; only Enterprise adds white-label branding.
export const PAID_PLANS = ['starter', 'pro', 'business', 'business_pro'];
const WHITE_LABEL_PLANS = ['business_pro'];

const isPaid = (plan: string | undefined | null) => PAID_PLANS.includes(plan || '');

export function canShare(plan: string | undefined | null): boolean {
  return isPaid(plan);
}

export function canGeneratePdf(plan: string | undefined | null): boolean {
  return isPaid(plan);
}

export function canViewAnalytics(plan: string | undefined | null): boolean {
  return isPaid(plan);
}

export function hasSupport(plan: string | undefined | null): boolean {
  return isPaid(plan);
}

export function canWhiteLabel(plan: string | undefined | null): boolean {
  return WHITE_LABEL_PLANS.includes(plan || '');
}
