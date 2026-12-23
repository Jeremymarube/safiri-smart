"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "../ui/Icon";
import RouteMap from "../routes/RouteMap";
import { apiRequest, isApiConfigured } from "../../services/api";

export default function JourneyResults({ routes, origin, destination }) {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveJourney(routeId) {
    setSaving(true);
    setMessage("");
    try {
      await apiRequest("/api/v1/journeys", {
        method: "POST",
        body: JSON.stringify({ route_id: routeId, origin, destination }),
      });
      setMessage("Journey added to your history.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Journey could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (!routes.length) {
    return (
      <div className="empty-state">
        <strong>No approved route found</strong>
        Try a nearby stage or browse the available route listings.
        <div style={{ marginTop: 14 }}>
          <Link className="text-link" href="/routes">Browse routes <Icon name="arrowRight" size={15} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="alert-list">
      <section className="card detail-card journey-comparison-map" aria-labelledby="journey-comparison-map-title">
        <div>
          <h3 id="journey-comparison-map-title">Compare route options</h3>
          <p>Each color shows an approved option with verified stop coordinates.</p>
        </div>
        <RouteMap height={400} routes={routes} />
      </section>
      {routes.map((route) => (
        <article className="card detail-card" key={route.slug}>
          <div className="route-card-top">
            <span className="route-number">Route {route.number}</span>
            <span className="status-pill">Admin-reviewed listing</span>
          </div>
          <h3 style={{ margin: "16px 0 7px", color: "var(--primary-dark)", fontSize: 20 }}>
            {route.name}
          </h3>
          <p className="form-hint">{origin} → {destination} · {route.duration}</p>
          <div className="info-list" style={{ marginTop: 15 }}>
            <div className="info-row">
              <span>Verified fare range</span>
              <strong>{route.fareMin > 0 && route.fareMax > 0 ? `KSh ${route.fareMin}–${route.fareMax}` : "Not available"}</strong>
            </div>
            <div className="info-row">
              <span>Route stages</span>
              <strong>{route.via.join(" · ") || "Stage details unavailable"}</strong>
            </div>
          </div>
          <Link className="text-link" href={`/routes/${route.slug}`} style={{ marginTop: 16 }}>
            View route details <Icon name="arrowRight" size={15} />
          </Link>
          {isApiConfigured && (
            <button className="btn btn-secondary" type="button" disabled={saving} onClick={() => saveJourney(route.id)} style={{ marginTop: 14 }}>
              {saving ? "Saving…" : "Add to journey history"}
            </button>
          )}
        </article>
      ))}
      {message && <p className="form-hint" role="status">{message}</p>}
    </div>
  );
}