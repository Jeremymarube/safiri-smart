import Link from "next/link";
import Icon from "../ui/Icon";

export default function SafetySection() {
  return (
    <section className="section-tight">
      <div className="container">
        <div className="trust-strip">
          <div className="trust-item">
            <span className="step-icon"><Icon name="shield" size={19} /></span>
            <div><strong>Community-informed</strong><span>Built to improve with local knowledge</span></div>
          </div>
          <div className="trust-item">
            <span className="step-icon"><Icon name="clock" size={19} /></span>
            <div><strong>Last checked, clearly shown</strong><span>See when route details were reviewed</span></div>
          </div>
          <div className="trust-item">
            <span className="step-icon"><Icon name="mapPin" size={19} /></span>
            <div><strong>Nairobi first</strong><span>Local routes, local context</span></div>
          </div>
        </div>
        <div className="callout" style={{ marginTop: 28 }}>
          <div>
            <h2>Noticed something on your route?</h2>
            <p>A fare change or a stage update could help the next commuter.</p>
          </div>
          <Link className="btn btn-orange" href="/reports">
            Share an update <Icon name="arrowRight" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}