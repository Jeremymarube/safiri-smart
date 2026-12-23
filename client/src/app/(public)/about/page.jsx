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
                Route stages and fares are shown only when their sources have been checked. Transport details can change quickly, so always confirm current service information with the operator.
              </p>
            </div>
            <div className="card detail-card">
              <h2>Sources before assumptions.</h2>
              <p className="form-hint" style={{ fontSize: 14 }}>
                Historical route records are not treated as current services. New listings remain unpublished until route and stage details have sources and pass administrator review; unsupported fares and coordinates are not added.
              </p>
            </div>
          </div>
          <aside className="detail-main">
            <div className="card detail-card">
              <span className="step-icon"><Icon name="shield" /></span>
              <h2 style={{ marginTop: 17 }}>Travel with care</h2>
              <p className="form-hint">Information here is not a substitute for official operator or emergency guidance.</p>
            </div>
            <Link className="btn" href="/routes">Explore reviewed routes <Icon name="arrowRight" size={16} /></Link>
          </aside>
        </div>
      </section>
    </main>
  );
}