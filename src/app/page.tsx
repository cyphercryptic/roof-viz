import Link from 'next/link';
import { Camera, Check, DoorOpen, FolderOpen, House, PanelsTopLeft, Share2, Users } from 'lucide-react';
import HeroVisual from '@/components/landing/HeroVisual';
import MobileNav from '@/components/landing/MobileNav';
import styles from '@/components/landing/Landing.module.css';
import { PLANS } from '@/lib/stripe';

// Public pricing reads limits and prices from PLANS so the page cannot drift from billing.
// Feature lines mirror the gates in lib/plan-features.ts. Pay As You Go stays off the page
// until its metering worker is verified (see DOCS/metering-operations.md).
const team = (limit: number) => (limit === -1 ? 'Unlimited team members' : `${limit} team member${limit === 1 ? '' : 's'}`);
const pricing = [
  { key: 'free', blurb: 'Try it on a real appointment.', extras: ['Roofing, windows, and doors', 'Saved gallery and downloads'], cta: 'Start free' },
  { key: 'starter', blurb: 'For an individual rep or a small crew.', extras: ['Roofing, windows, and doors', 'Saved gallery and downloads'], cta: 'Choose Starter' },
  { key: 'pro', blurb: 'For sales teams following up after the visit.', extras: ['Share links for homeowners', 'Branded PDF proposals'], cta: 'Choose Pro', featured: true },
  { key: 'business', blurb: 'For multi-team and multi-location companies.', extras: ['Share links and PDF proposals', 'Team analytics', 'Dedicated support'], cta: 'Choose Business' },
] as const;
const businessPro = PLANS.business_pro;

const workflow = [
  { icon: Camera, title: 'Start with their home.', text: 'Upload a clear photo from the appointment. Keep the customer and address attached to your work.' },
  { icon: PanelsTopLeft, title: 'Explore the possibilities.', text: 'Choose roofing, windows, or doors. Select a product and create an AI preview to talk through together.' },
  { icon: FolderOpen, title: 'Keep the conversation going.', text: 'Save your options in one gallery. Return to the photo, compare another finish, and download the result.' },
];
const questions = [
  { q: 'What can I visualize?', a: 'ExteriorViz brings roofing, windows, and doors into one workspace. Choose the type of update, then select from the products available in your company catalog.' },
  { q: 'Can I try it before uploading a photo?', a: 'Yes. The interactive examples above let you switch between the original photo and an existing AI preview. They require no account and do not use generation credits.' },
  { q: 'Is the preview an exact product match?', a: 'AI previews help homeowners explore a direction. Colors, proportions, and details can vary. Confirm the final selection with physical samples, measurements, and manufacturer specifications.' },
  { q: 'Can my team work together?', a: 'Your company workspace brings the product catalog, saved visualizations, and team access together. Available features and team limits depend on your plan; you can review them in your account.' },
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
            <div className={styles.heroSupport}><p>Show homeowners what comes next. Explore roofing, windows, and doors on their own home, together in one visualization workspace.</p><div className={styles.actions}><Link href="/signup" className={styles.button}>Create your workspace</Link><a href="#examples" className={styles.textLink}>Try the examples</a></div><span className={styles.subtle}>One home. More possibilities.</span></div>
          </div>
          <div id="examples" className={styles.examplesAnchor}><HeroVisual /></div>
          <div className={styles.tradeStrip} aria-label="Supported project types"><span>One workspace for your exterior projects</span><div><span><House size={18} /> Roofing</span><span><PanelsTopLeft size={18} /> Windows</span><span><DoorOpen size={18} /> Doors</span></div></div>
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
              <article><PanelsTopLeft size={24} /><div><h3>A catalog that fits your business</h3><p>Manage the products your company offers across roofing, windows, and doors.</p></div></article>
              <article><Users size={24} /><div><h3>Room for your sales team</h3><p>Invite teammates and manage access from the same company workspace.</p></div></article>
              <article><Share2 size={24} /><div><h3>A useful follow-up</h3><p>Download previews, with share links and PDF proposals available on supported plans.</p></div></article>
              <p className={styles.planNote}>Share links and PDF proposals start on Pro. <a href="#pricing">Compare plans</a></p>
            </div>
          </div>
        </section>
        <section id="pricing" className={styles.section} aria-labelledby="pricing-title">
          <div className={styles.sectionHeading}><h2 id="pricing-title">Simple monthly plans.<br />Cancel anytime.</h2><p>Start free with {PLANS.free.visualizationLimit} visualizations a month. Upgrade when your team is using it on every appointment.</p></div>
          <ul className={styles.pricingGrid}>
            {pricing.map(({ key, blurb, extras, cta, ...rest }) => {
              const plan = PLANS[key];
              const featured = 'featured' in rest && rest.featured;
              return (
                <li key={key} className={featured ? `${styles.priceCard} ${styles.priceCardFeatured}` : styles.priceCard}>
                  {featured && <span className={styles.priceBadge}>Most popular</span>}
                  <h3>{plan.name}</h3>
                  <p className={styles.priceBlurb}>{blurb}</p>
                  <p className={styles.priceAmount}><strong>${plan.price.toLocaleString('en-US')}</strong><span>/month</span></p>
                  <ul>
                    <li><Check size={16} /> {plan.visualizationLimit.toLocaleString('en-US')} visualizations a month</li>
                    <li><Check size={16} /> {team(plan.teamMemberLimit)}</li>
                    {extras.map((item) => <li key={item}><Check size={16} /> {item}</li>)}
                  </ul>
                  <Link href="/signup" className={featured ? styles.button : styles.buttonOutline}>{cta}</Link>
                </li>
              );
            })}
          </ul>
          <p className={styles.pricingNote}>Running a large operation? <strong>{businessPro.name}</strong> includes {businessPro.visualizationLimit.toLocaleString('en-US')} visualizations a month and white-label branding for ${businessPro.price.toLocaleString('en-US')}/month. <a href="mailto:connor@bar9.ai?subject=ExteriorViz%20Business%20Pro" className={styles.textLink}>Talk to us</a></p>
        </section>
        <section className={styles.startSection}>
          <div><h2>Make the next appointment<br />easier to picture.</h2><p>Create your free workspace, explore the catalog, and upgrade when you are ready.</p><ul><li><Check size={17} /> Roofing, windows, and doors</li><li><Check size={17} /> Customer photos and saved previews</li><li><Check size={17} /> Plans for individual reps and teams</li></ul></div>
          <div className={styles.startActions}><Link href="/signup" className={styles.button}>Get started with ExteriorViz</Link><a href="mailto:connor@bar9.ai?subject=ExteriorViz%20team%20setup" className={styles.textLink}>Talk through your team setup</a></div>
        </section>
        <section className={styles.faqSection} aria-labelledby="questions-title"><div><p className={styles.sectionKicker}>A few useful details</p><h2 id="questions-title">Before you begin.</h2><a href="mailto:connor@bar9.ai" className={styles.textLink}>Get in touch</a></div><div className={styles.questions}>{questions.map(({ q, a }) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></section>
      </main>
      <footer className={styles.footer}><div><Link href="/" className={styles.footerLogo}>ExteriorViz</Link><p>See the possibilities. Make the choice.</p><span>© {new Date().getFullYear()} Bar9 AI</span></div><nav aria-label="Footer navigation"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><a href="mailto:connor@bar9.ai">Contact</a><Link href="/login">Sign in</Link></nav><p className={styles.footerNote}>AI-generated visualizations are illustrative. Confirm colors, dimensions, and specifications before ordering.</p></footer>
    </div>
  );
}
