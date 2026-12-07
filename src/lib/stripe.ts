import Stripe from 'stripe';

// Lazily construct the Stripe client on first use rather than at module load.
// usage.ts (imported by the core /api/visualize route) imports this file; constructing
// eagerly would throw for every visualization if STRIPE_SECRET_KEY were unset, taking
// down free/paid generation alike. The proxy keeps existing `stripe.foo` call sites intact.
let _stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2026-03-25.dahlia',
      typescript: true,
    });
  }
  return _stripe;
}

export const stripe = new Proxy({} as Stripe, {
  get(_target, prop, receiver) {
    const client = getStripe();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

/**
 * Plan configuration — maps plan keys to Stripe price IDs and limits.
 * Plans are tiered by team size; visualization allowances are generous fair-use caps.
 * Internal keys (starter/pro/business/business_pro) are stored in the database and
 * Stripe metadata, so only display names change here. Every plan renders at the
 * same quality and includes the selling tools; Enterprise adds white-label branding
 * and is sold by conversation, not self-serve checkout.
 */
export const TRIAL_DAYS = 14;

export const PLANS = {
  starter: {
    name: 'Solo',
    price: 49 as number | null,
    visualizationLimit: 200,
    teamMemberLimit: 1,
    stripePriceId: process.env.STRIPE_PRICE_STARTER,
    selfServe: true,
  },
  pro: {
    name: 'Team',
    price: 149 as number | null,
    visualizationLimit: 750,
    teamMemberLimit: 5,
    stripePriceId: process.env.STRIPE_PRICE_PRO,
    selfServe: true,
  },
  business: {
    name: 'Company',
    price: 349 as number | null,
    visualizationLimit: 2000,
    teamMemberLimit: 15,
    stripePriceId: process.env.STRIPE_PRICE_BUSINESS,
    selfServe: true,
  },
  business_pro: {
    name: 'Enterprise',
    price: null as number | null, // custom pricing; set up by hand in Stripe
    visualizationLimit: 5000,
    teamMemberLimit: -1, // unlimited
    stripePriceId: process.env.STRIPE_PRICE_BUSINESS_PRO,
    selfServe: false,
  },
} as const;

export type PlanKey = keyof typeof PLANS;
export type SelfServePlanKey = 'starter' | 'pro' | 'business';

/** Stored plan value for a company with no paid plan or trial (new signup or canceled). */
export const NO_PLAN = { key: 'free', visualizationLimit: 0 } as const;
