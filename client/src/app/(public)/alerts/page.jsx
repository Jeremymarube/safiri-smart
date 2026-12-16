import Link from "next/link";
import AlertCard from "../../../components/alerts/AlertCard";
import Icon from "../../../components/ui/Icon";
import { alertData } from "../../../data/nairobi";

export const metadata = {
  title: "Travel updates",
  description: "Illustrative community travel updates for Nairobi routes.",
};

export default function AlertsPage() {
  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />On the move</span>
          <h1>Travel updates</h1>
          <p>Community notes about route changes, delays and fares. These sample updates are illustrative, not live service alerts.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow"><span className="eyebrow-dot" />Nairobi · Sample feed</span>
              <h2>What commuters are noticing</h2>
            </div>
            <Link href="/reports" className="btn btn-secondary">
              <Icon name="warning" size={16} /> Share an update
            </Link>
          </div>
          <div className="alert-list">
            {alertData.map((alert) => <AlertCard key={alert.id} alert={alert} />)}
          </div>
          <div className="notice" style={{ marginTop: 22 }}>
            <Icon name="shield" size={18} />
            Please use your judgement and confirm urgent information with your operator or local authorities.
          </div>
        </div>
      </section>
    </main>
  );
}