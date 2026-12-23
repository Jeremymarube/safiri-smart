"use client";

import { useEffect, useMemo, useState } from "react";
import RouteCard from "../../../components/routes/RouteCard";
import RouteMap from "../../../components/routes/RouteMap";
import Icon from "../../../components/ui/Icon";
import { fetchRoutes, findRoutes } from "../../../services/routeService";

export default function RoutesPage() {
  const [query, setQuery] = useState("");
  const [availableRoutes, setAvailableRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRoutes()
      .then((routes) => {
        if (active) setAvailableRoutes(routes);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Routes could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const routes = useMemo(() => findRoutes(query, availableRoutes), [query, availableRoutes]);

  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />Nairobi route guide</span>
          <h1>Find your way around</h1>
          <p>Search a route number, starting point or destination. Confirm current fares and service details before travelling.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="filter-bar">
            <label className="search-input-wrap">
              <span className="sr-only">Search routes</span>
              <Icon name="search" size={19} />
              <input
                type="search"
                placeholder="Try a stage, destination or route number"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <p className="result-count" aria-live="polite">
              {routes.length} {routes.length === 1 ? "route" : "routes"}
            </p>
          </div>
          <section className="card detail-card route-discovery-map" aria-labelledby="route-discovery-map-title">
            <div>
              <h2 id="route-discovery-map-title">Explore routes on the map</h2>
              <p>Only stops with coordinates verified by an administrator are shown.</p>
            </div>
            <RouteMap error={error} height={430} loading={loading} routes={routes} />
          </section>
          {error && <p className="form-error" role="alert">{error}</p>}
          {loading ? (
            <p className="card detail-card" role="status">Loading route listings…</p>
          ) : routes.length ? (
            <div className="route-grid">
              {routes.map((route) => <RouteCard key={route.slug} route={route} />)}
            </div>
          ) : (
            <div className="empty-state">
              <strong>{error ? "Route listings are unavailable" : "No matching reviewed routes"}</strong>
              {error || "Try a nearby stage or a different spelling."}
            </div>
          )}
          <div className="notice" style={{ marginTop: 24 }}>
            <Icon name="info" size={18} />
            Route and fare information is reviewed before publishing, but can change. Confirm details with your operator.
          </div>
        </div>
      </section>
    </main>
  );
}