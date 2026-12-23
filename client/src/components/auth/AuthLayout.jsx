import Link from "next/link";
import Icon from "../ui/Icon";
import ThemeToggle from "../layout/ThemeToggle";
import BackButton from "../navigation/BackButton";

export default function AuthLayout({
  children,
  topPrompt,
  topLinkHref = "/login",
  topLinkText = "Sign in",
}) {
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <header className="auth-topbar">
          <div className="auth-brand-group">
            <BackButton fallbackHref="/" />
            <Link className="auth-brand" href="/" aria-label="SafiriSmart home">
              <span className="auth-brand-mark"><Icon name="mapPin" size={20} strokeWidth={2} /></span>
              <span>Safiri<span>Smart</span></span>
            </Link>
          </div>
          <div className="auth-topbar-actions">
            {topPrompt && <span className="auth-topbar-prompt">{topPrompt}</span>}
            <Link className="auth-topbar-link" href={topLinkHref}>{topLinkText}</Link>
            <ThemeToggle />
          </div>
        </header>

        <div className="auth-content">
          <section className="auth-story" aria-label="About SafiriSmart">
            <span className="auth-story-kicker"><span /> YOUR CITY, IN MOTION</span>
            <h2>Move through Nairobi with a little more confidence.</h2>
            <p>
              Plan a journey, keep your regular routes close, and share useful
              updates with the SafiriSmart community.
            </p>
            <div className="auth-story-points">
              <div><span>01</span><p><strong>Plan with clarity</strong>Compare available route information.</p></div>
              <div><span>02</span><p><strong>Stay connected</strong>Keep your journeys and updates in one place.</p></div>
            </div>
          </section>

          <section className="auth-card" aria-label="SafiriSmart account access">
            {children}
          </section>
        </div>

        <footer className="auth-footer">
          <span>Helping you navigate the city, one journey at a time.</span>
        </footer>
      </div>
    </main>
  );
}
