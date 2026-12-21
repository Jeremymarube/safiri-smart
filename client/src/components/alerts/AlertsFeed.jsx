"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AlertCard from "./AlertCard";
import Icon from "../ui/Icon";
import { apiRequest } from "../../services/api";

export default function AlertsFeed() {
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/v1/alerts").then(({ items }) => setAlerts(items.map((alert) => ({
      ...alert,
      route: alert.route_name || alert.area,
      category: alert.route_name ? "Route update" : "Travel update",
      time: alert.published_at ? new Date(alert.published_at).toLocaleString() : "",
      kind: alert.severity === "high" ? "warning" : "info",
    })))).catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Travel updates could not be loaded.");
    });
  }, []);

  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />On the move</span>
          <h1>Travel updates</h1>
          <p>Community notes about route changes, delays and fares. Confirm urgent information with your operator.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow"><span className="eyebrow-dot" />Nairobi · Live updates</span>
              <h2>What commuters are noticing</h2>
            </div>
            <Link href="/reports" className="btn btn-secondary">
              <Icon name="warning" size={16} /> Share an update
            </Link>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="alert-list">
            {alerts.map((alert) => <AlertCard key={alert.id} alert={alert} />)}
            {alerts.length === 0 && !error && <div className="empty-state"><strong>No current travel updates</strong>Check back later or share a route update.</div>}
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
