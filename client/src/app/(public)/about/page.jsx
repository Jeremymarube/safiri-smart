import Link from "next/link";
import Icon from "../../../components/ui/Icon";

export const metadata = {
  title: "About SafiriSmart",
  description: "Learn how SafiriSmart helps Nairobi commuters plan with confidence.",
};

export default function AboutPage() {
  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />Built around your journey</span>
          <h1>Make every trip a little clearer.</h1>
          <p>SafiriSmart is an early public transport information platform, starting with Nairobi and the everyday decisions commuters make.</p>
        </div>
      </section>
      <section className="section">
        <div className="container detail-layout">
          <div className="detail-main">
            <div className="card detail-card">
              <h2>Useful information, with context</h2>
              <p className="form-hint" style={{ fontSize: 14 }}>
                Route stages, fare ranges and community updates can help make a trip easier to plan. Transport details can change quickly, so SafiriSmart labels estimates clearly and encourages commuters to confirm locally.
              </p>
            </div>
            <div className="card detail-card">
              <h2>Nairobi first. More cities in time.</h2>
              <p className="form-hint" style={{ fontSize: 14 }}>
                This MVP uses illustrative Nairobi sample data. The service layer is kept separate from the interface so a verified transport data source can be connected as the product grows.
              </p>
            </div>
          </div>
          <aside className="detail-main">
            <div className="card detail-card">
              <span className="step-icon"><Icon name="shield" /></span>
              <h2 style={{ marginTop: 17 }}>Travel with care</h2>
              <p className="form-hint">Information here is not a substitute for official operator or emergency guidance.</p>
            </div>
            <Link className="btn" href="/routes">Explore sample routes <Icon name="arrowRight" size={16} /></Link>
          </aside>
        </div>
      </section>
    </main>
  );
}