import Link from 'next/link';
import { Camera, Check, FolderOpen, House, Layers, PanelsTopLeft, Rows3, Share2, Users } from 'lucide-react';
import HeroVisual from '@/components/landing/HeroVisual';
import MobileNav from '@/components/landing/MobileNav';
import styles from '@/components/landing/Landing.module.css';
import { PLANS, TRIAL_DAYS } from '@/lib/stripe';

// Public pricing reads limits and prices from PLANS so the page cannot drift from billing.
// Plans differ by team size; every plan gets the full toolset (lib/plan-features.ts).
const team = (limit: number) => (limit === -1 ? 'Unlimited users' : limit === 1 ? '1 user' : `Up to ${limit} users`);
const ENTERPRISE_CONTACT = 'mailto:connor@bar9.ai?subject=ExteriorViz%20Enterprise';
const pricing = [
  { key: 'starter', blurb: 'For an owner or a single sales rep.', extras: ['Roofing, siding, and both together', 'Share links and PDF proposals'], cta: 'Start free trial' },
  { key: 'pro', blurb: 'For a small sales team.', extras: ['Roofing, siding, and both together', 'Share links and PDF proposals', 'Team analytics'], cta: 'Start free trial', featured: true },
  { key: 'business', blurb: 'For larger teams and multiple crews.', extras: ['Roofing, siding, and both together', 'Share links and PDF proposals', 'Team analytics'], cta: 'Start free trial' },
  { key: 'business_pro', blurb: 'For multi-location companies.', extras: ['Everything in Company', 'White-label branding', 'Custom visualization allowance'], cta: 'Talk to us' },
] as const;

const workflow = [
  { icon: Camera, title: 'Start with their home.', text: 'Upload a clear photo from the appointment. Keep the customer and address attached to your work.' },
  { icon: PanelsTopLeft, title: 'Explore the possibilities.', text: 'Choose a new roof, new siding, or both at once. Select products and create an AI preview to talk through together.' },
  { icon: FolderOpen, title: 'Keep the conversation going.', text: 'Save your options in one gallery. Return to the photo, compare another finish, and download the result.' },
];
const questions = [
  { q: 'What can I visualize?', a: 'ExteriorViz brings roofing and siding into one workspace. Preview a new roof, new siding, or both together in a single image, using the products in your company catalog.' },
  { q: 'Can I try it before uploading a photo?', a: 'Yes. The interactive examples above let you switch between the original photo and an existing AI preview. They require no account and do not use generation credits.' },
  { q: 'Is the preview an exact product match?', a: 'AI previews help homeowners explore a direction. Colors, proportions, and details can vary. Confirm the final selection with physical samples, measurements, and manufacturer specifications.' },
  { q: 'Can my team work together?', a: 'Your company workspace brings the product catalog, saved visualizations, and team access together. Every plan includes the full toolset; plans differ by how many people are on your team.' },
  { q: 'What counts as a visualization?', a: 'Each completed AI preview counts as one visualization. Your allowance resets at the start of each billing period and is shared across your team.' },
];

export default function LandingPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/" className={styles.logo} aria-label="ExteriorViz home"><span className={styles.logoMark}><House size={22} strokeWidth={1.8} /></span><span>ExteriorViz<span className={styles.byline}>by Bar9 AI</span></span></Link>
          <div className={styles.navLinks}><a href="#examples">Explore examples</a><a href="#workflow">How it works</a><a href="#teams">For your team</a><a href="#pricing">Pricing</a></div>
          <div className={styles.navActions}><Link href="/login">Sign in</Link><Link href="/signup" className={styles.buttonSmall}>Get started</Link></div>
          <MobileNav />
        </nav>
      </header>
      <main id="main-content">
        <section className={styles.hero}>
          <div className={styles.heroIntro}>
            <div className={styles.heroCopy}><p className={styles.introNote}><span /> Built for the homeowner conversation</p><h1>A clearer picture.<br />A better way to choose.</h1></div>
            <div className={styles.heroSupport}><p>Show homeowners what comes next. Preview a new roof and new siding on their own home, together in one image.</p><div className={styles.actions}><Link href="/signup" className={styles.button}>Create your workspace</Link><a href="#examples" className={styles.textLink}>Try the examples</a></div><span className={styles.subtle}>One home. More possibilities.</span></div>
          </div>
          <div id="examples" className={styles.examplesAnchor}><HeroVisual /></div>
          <div className={styles.tradeStrip} aria-label="Supported project types"><span>One workspace for your exterior projects</span><div><span><House size={18} /> Roofing</span><span><Rows3 size={18} /> Siding</span><span><Layers size={18} /> Roof + Siding</span></div></div>
        </section>
        <section id="workflow" className={styles.section}>
          <div className={styles.sectionHeading}><h2>From the first photo<br />to the next possibility.</h2><p>A practical workflow for real appointments. Bring the homeowner into the decision, one option at a time.</p></div>
          <ol className={styles.workflow}>{workflow.map((step, index) => <li key={step.title}><div className={styles.stepTop}><step.icon size={25} strokeWidth={1.5} /><span>Step {index + 1}</span></div><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
        </section>
        <section id="teams" className={styles.teamSection}>
          <div className={styles.teamInner}>
            <div><p className={styles.sectionKicker}>Made for your daily work</p><h2>Your products.<br />Your people.<br />One place to work.</h2><p className={styles.teamDescription}>Move between exterior projects without switching tools. Give your team a shared starting point and keep customer options easy to find.</p><Link href="/signup" className={styles.buttonLight}>Build your workspace</Link></div>
            <div className={styles.teamFeatures}>
              <article><FolderOpen size={24} /><div><h3>A gallery that stays with you</h3><p>Keep the original photo and your visualizations together, organized with customer details.</p></div></article>
              <article><PanelsTopLeft size={24} /><div><h3>A catalog that fits your business</h3><p>Manage the roofing and siding products your company offers.</p></div></article>
              <article><Users size={24} /><div><h3>Room for your sales team</h3><p>Invite teammates and manage access from the same company workspace.</p></div></article>
              <article><Share2 size={24} /><div><h3>A useful follow-up</h3><p>Download previews, send homeowners a share link, or hand over a PDF proposal.</p></div></article>
              <p className={styles.planNote}>Share links and PDF proposals come with every plan. <a href="#pricing">Compare plans</a></p>
            </div>
          </div>
        </section>
        <section id="pricing" className={styles.section} aria-labelledby="pricing-title">
          <div className={styles.sectionHeading}><h2 id="pricing-title">Priced by team size.<br />Cancel anytime.</h2><p>Every plan includes the full toolset and a generous monthly allowance, and starts with a {TRIAL_DAYS}-day free trial. Choose the plan that fits the size of your team.</p></div>
          <ul className={styles.pricingGrid}>
            {pricing.map(({ key, blurb, extras, cta, ...rest }) => {
              const plan = PLANS[key];
              const featured = 'featured' in rest && rest.featured;
              return (
                <li key={key} className={featured ? `${styles.priceCard} ${styles.priceCardFeatured}` : styles.priceCard}>
                  {featured && <span className={styles.priceBadge}>Most popular</span>}
                  <h3>{plan.name}</h3>
                  <p className={styles.priceBlurb}>{blurb}</p>
                  <p className={styles.priceAmount}>{plan.price === null ? <strong>Custom</strong> : <><strong>${plan.price.toLocaleString('en-US')}</strong><span>/month</span></>}</p>
                  <ul>
                    <li><Check size={16} /> {team(plan.teamMemberLimit)}</li>
                    {plan.selfServe && <li><Check size={16} /> {plan.visualizationLimit.toLocaleString('en-US')} visualizations a month</li>}
                    {extras.map((item) => <li key={item}><Check size={16} /> {item}</li>)}
                  </ul>
                  {plan.selfServe
                    ? <Link href="/signup" className={featured ? styles.button : styles.buttonOutline}>{cta}</Link>
                    : <a href={ENTERPRISE_CONTACT} className={styles.buttonOutline}>{cta}</a>}
                </li>
              );
            })}
          </ul>
          <p className={styles.pricingNote}>Your card is collected at sign-up and you are not charged until the {TRIAL_DAYS}-day trial ends. Allowances are shared across your team and reset each billing period.</p>
        </section>
        <section className={styles.startSection}>
          <div><h2>Make the next appointment<br />easier to picture.</h2><p>Start a {TRIAL_DAYS}-day free trial, set up your catalog, and bring it to your next appointment.</p><ul><li><Check size={17} /> Roofing and siding</li><li><Check size={17} /> Customer photos and saved previews</li><li><Check size={17} /> Plans for individual reps and teams</li></ul></div>
          <div className={styles.startActions}><Link href="/signup" className={styles.button}>Get started with ExteriorViz</Link><a href="mailto:connor@bar9.ai?subject=ExteriorViz%20team%20setup" className={styles.textLink}>Talk through your team setup</a></div>
        </section>
        <section className={styles.faqSection} aria-labelledby="questions-title"><div><p className={styles.sectionKicker}>A few useful details</p><h2 id="questions-title">Before you begin.</h2><a href="mailto:connor@bar9.ai" className={styles.textLink}>Get in touch</a></div><div className={styles.questions}>{questions.map(({ q, a }) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></section>
      </main>
      <footer className={styles.footer}><div><Link href="/" className={styles.footerLogo}>ExteriorViz</Link><p>See the possibilities. Make the choice.</p><span>© {new Date().getFullYear()} Bar9 AI</span></div><nav aria-label="Footer navigation"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><a href="mailto:connor@bar9.ai">Contact</a><Link href="/login">Sign in</Link></nav><p className={styles.footerNote}>AI-generated visualizations are illustrative. Confirm colors, dimensions, and specifications before ordering.</p></footer>
    </div>
  );
}
