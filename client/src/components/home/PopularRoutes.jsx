"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "../ui/Icon";
import RouteCard from "../routes/RouteCard";
import RouteMap from "../routes/RouteMap";
import { fetchRoutes } from "../../services/routeService";

export default function PopularRoutes() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRoutes()
      .then((items) => {
        if (active) setRoutes(items.slice(0, 3));
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Route listings could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="section">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow"><span className="eyebrow-dot" />Start somewhere</span>
            <h2>Reviewed routes around Nairobi</h2>
            <p>Browse route information reviewed by SafiriSmart. Confirm current details with your operator.</p>
          </div>
          <Link className="text-link" href="/routes">
            Browse all routes <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        {loading ? (
          <div className="card detail-card" role="status">Loading route listings…</div>
        ) : error ? (
          <p className="form-error" role="alert">{error}</p>
        ) : routes.length ? (
          <div className="route-grid">
            {routes.map((route) => <RouteCard key={route.slug} route={route} />)}
          </div>
        ) : (
          <div className="empty-state"><strong>No reviewed routes are published yet.</strong>Check again after an administrator reviews route submissions.</div>
        )}
        <section className="card detail-card home-route-map" aria-labelledby="home-route-map-title">
          <div>
            <h3 id="home-route-map-title">See reviewed stops nearby</h3>
            <p>Map locations appear only when their coordinates have been verified.</p>
          </div>
          <RouteMap error={error} height={360} loading={loading} routes={routes} />
        </section>
      </div>
    </section>
  );
}