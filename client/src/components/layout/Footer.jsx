import Link from "next/link";
import Icon from "../ui/Icon";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div>
            <Link className="brand" href="/">
              <span className="brand-mark">
                <Icon name="mapPin" size={18} strokeWidth={2} />
              </span>
              <span>SafiriSmart</span>
            </Link>
            <p className="footer-about">
              Better journeys start with better information. Helping Nairobi move,
              one route at a time.
            </p>
          </div>
          <div className="footer-column">
            <h3>Get moving</h3>
            <div className="footer-links">
              <Link href="/routes">Explore routes</Link>
              <Link href="/journey-planner">Plan a journey</Link>
              <Link href="/alerts">Travel updates</Link>
            </div>
          </div>
          <div className="footer-column">
            <h3>Make it better</h3>
            <div className="footer-links">
              <Link href="/reports">Report an issue</Link>
              <Link href="/about">About SafiriSmart</Link>
              <Link href="/privacy-policy">Privacy policy</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 SafiriSmart. Made for Nairobi commuters.</span>
          <span>Community information · Always confirm before you travel</span>
        </div>
      </div>
    </footer>
  );
}