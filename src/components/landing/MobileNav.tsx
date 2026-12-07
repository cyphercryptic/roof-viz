'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import styles from './Landing.module.css';
export default function MobileNav() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Escape closes the menu and returns focus to the toggle so keyboard users are not stranded.
  const closeWithEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); toggleRef.current?.focus(); } };
  return (
    <div className={styles.mobileNav}>
      <button ref={toggleRef} type="button" aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)} onKeyDown={closeWithEscape}>{open ? <X size={24} /> : <Menu size={24} />}</button>
      {open && <div id="mobile-navigation" className={styles.mobileMenu} onKeyDown={closeWithEscape}><a href="#examples" onClick={() => setOpen(false)}>Explore examples</a><a href="#workflow" onClick={() => setOpen(false)}>How it works</a><a href="#teams" onClick={() => setOpen(false)}>For your team</a><a href="#pricing" onClick={() => setOpen(false)}>Pricing</a><Link href="/login">Sign in</Link><Link href="/signup" className={styles.button}>Create your workspace</Link></div>}
    </div>
  );
}
