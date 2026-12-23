"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "../ui/Icon";
import RouteMap from "./RouteMap";
import { apiRequest, isApiConfigured } from "../../services/api";
import { fetchRouteBySlug } from "../../services/routeService";

export default function RouteDetails({ slug }) {
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetchRouteBySlug(slug)
      .then((item) => {
        if (active) setRoute(item);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Route could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (error) {
    return <main className="section"><div className="container"><div className="empty-state" role="alert">{error}</div></div></main>;
  }
  if (!route) {
    return <main className="section"><div className="container"><div className="card detail-card" role="status">Loading route details…</div></div></main>;
  }

  const hasFare = route.fareMin > 0 && route.fareMax > 0;
  const reviewedAt = route.fareReviewedAt || route.reviewedAt;
  const reviewedDate = reviewedAt ? new Date(reviewedAt).toLocaleDateString() : "No review date recorded";

  async function saveRoute() {
    setSaveMessage("");
    try {
      await apiRequest("/api/v1/saved-routes", {
        method: "POST",
        body: JSON.stringify({ route_id: route.id }),
      });
      setSaveMessage("Route saved to your passenger dashboard.");
    } catch (saveError) {
      setSaveMessage(saveError instanceof Error ? saveError.message : "Route could not be saved.");
    }
  }

  return (
    <main>
      <section className="section">
        <div className="container">
          <div className="breadcrumb">
            <Link href="/">Home</Link><span>/</span>
            <Link href="/routes">Routes</Link><span>/</span>
            <span>{route.name}</span>
          </div>
          <div className="detail-layout">
            <div className="detail-main">
              <section className="card detail-summary">
                <div>
                  <span className="route-number">Route {route.number}</span>
                  <h1>{route.name}</h1>
                  <p>{route.duration} · {route.frequency}</p>
                </div>
                <div className="fare-highlight">
                  <span>{hasFare ? "Source-verified fare range" : "Fare information"}</span>
                  <strong>{hasFare ? `KSh ${route.fareMin}–${route.fareMax}` : "Not available"}</strong>
                </div>
              </section>

              <section className="card detail-card">
                <h2>Common route stages</h2>
                <div className="stage-list">
                  {route.via.length ? route.via.map((stage, index) => (
                    <div className="stage" key={`${stage}-${index}`}>
                      <span className="stage-marker" />
                      <span>{stage}</span>
                      <small>{index === 0 ? "Start" : index === route.via.length - 1 ? "Destination" : "Along the way"}</small>
                    </div>
                  )) : <p className="form-hint">Stage details are unavailable.</p>}
                </div>
              </section>

              <section className="card detail-card">
                <h2>Route map</h2>
                <RouteMap stages={route.stages} />
              </section>

              <section className="card detail-card">
                <h2>Before you travel</h2>
                <div className="info-list">
                  <div className="info-row"><span>Operating hours</span><strong>{route.operatingHours}</strong></div>
                  <div className="info-row"><span>Typical frequency</span><strong>{route.frequency}</strong></div>
                  <div className="info-row"><span>Estimated trip time</span><strong>{route.duration}</strong></div>
                  <div className="info-row"><span>Last reviewed</span><strong>{reviewedDate}</strong></div>
                </div>
              </section>
            </div>

            <aside className="detail-main">
              <div className="notice">
                <Icon name="info" size={19} />
                <span>{route.note || "Service details may change. Confirm with the operator before travelling."} Administrative review is not an independent verification of current service or fare details.</span>
              </div>
              <Link className="btn" href={`/journey-planner?from=${encodeURIComponent(route.from)}&to=${encodeURIComponent(route.to)}`}>
                Plan this journey <Icon name="arrowRight" size={16} />
              </Link>
              {isApiConfigured && <button className="btn btn-secondary" type="button" onClick={saveRoute}>Save this route</button>}
              {saveMessage && <p className="form-hint" role="status">{saveMessage}</p>}
              <Link className="btn btn-secondary" href="/reports">Suggest a correction</Link>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
