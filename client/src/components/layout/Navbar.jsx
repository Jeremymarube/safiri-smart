"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "../ui/Icon";
import ThemeToggle from "./ThemeToggle";
import BackButton from "../navigation/BackButton";

const links = [
  { href: "/routes", label: "Explore routes" },
  { href: "/journey-planner", label: "Plan a journey" },
  { href: "/alerts", label: "Travel updates" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="container nav-shell">
        <div className="nav-brand-group">
          <BackButton fallbackHref="/" />
          <Link className="brand" href="/" aria-label="SafiriSmart home">
            <span className="brand-mark">
              <Icon name="mapPin" size={19} strokeWidth={2} />
            </span>
            <span>SafiriSmart</span>
          </Link>
        </div>

        <nav className="nav-links" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              aria-current={
                pathname === link.href || pathname.startsWith(`${link.href}/`)
                  ? "page"
                  : undefined
              }
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          <Link className="text-link desktop-cta" href="/login">Sign in</Link>
          <Link className="btn desktop-cta" href="/reports">
            <Icon name="warning" size={16} />
            Report an issue
          </Link>
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="mobile-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <Icon name={menuOpen ? "close" : "menu"} />
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link
              aria-current={
                pathname === link.href || pathname.startsWith(`${link.href}/`)
                  ? "page"
                  : undefined
              }
              href={link.href}
              key={link.href}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link href="/reports" onClick={() => setMenuOpen(false)}>
            Report an issue
          </Link>
          <Link href="/login" onClick={() => setMenuOpen(false)}>
            Sign in
          </Link>
          <Link href="/register" onClick={() => setMenuOpen(false)}>
            Create an account
          </Link>
        </nav>
      )}
    </header>
  );
}