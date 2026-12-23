import Image from "next/image";
import Link from "next/link";
import Icon from "../ui/Icon";

export default function Hero() {
  return (
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy">
          <span className="eyebrow" style={{ color: "#c5d6df" }}>
            <span className="eyebrow-dot" />
            Nairobi, Kenya
          </span>
          <h1>
            Your city.
            <br />
            Your route.
            <br />
            <span>Made clearer.</span>
          </h1>
          <p>
            Find a matatu route, get a feel for the fare and head out with a
            little more confidence.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-orange" href="/journey-planner">
              Plan your journey <Icon name="arrowRight" size={17} />
            </Link>
            <Link
              className="text-link"
              href="/routes"
              style={{ color: "rgba(255,255,255,.82)" }}
            >
              Explore routes <Icon name="arrowRight" size={15} />
            </Link>
          </div>
          <div className="hero-note">
            <Icon name="info" size={15} />
            Route and fare details need verified sources — confirm service locally
          </div>
        </div>
        <div className="hero-art">
          <div className="hero-image-frame">
            <Image
              alt="A busy Nairobi street filled with matatus and pedestrians"
              className="hero-image"
              fill
              priority
              sizes="(max-width: 760px) calc(100vw - 56px), (max-width: 900px) 40vw, 495px"
              src="/images/hero/hero.jpg"
            />
          </div>
          <div className="floating-card route-status">
            <span className="floating-icon"><Icon name="bus" size={19} /></span>
            <span><small>Route information</small><strong>Browse reviewed listings</strong></span>
          </div>
          <div className="floating-card fare-status">
            <span className="floating-icon"><Icon name="check" size={18} /></span>
            <span><small>Before you travel</small><strong>Confirm fares locally</strong></span>
          </div>
        </div>
      </div>
    </section>
  );
}