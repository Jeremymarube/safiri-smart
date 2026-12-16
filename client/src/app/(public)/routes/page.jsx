"use client";

import { useMemo, useState } from "react";
import RouteCard from "../../../components/routes/RouteCard";
import Icon from "../../../components/ui/Icon";
import { findRoutes } from "../../../services/routeService";

export default function RoutesPage() {
  const [query, setQuery] = useState("");
  const routes = useMemo(() => findRoutes(query), [query]);

  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />Nairobi route guide</span>
          <h1>Find your way around</h1>
          <p>Search a route number, starting point or destination. Fares and details are illustrative and can change on the day.</p>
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
                placeholder="Try Westlands, Karen or route 46"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <p className="result-count" aria-live="polite">
              {routes.length} {routes.length === 1 ? "route" : "routes"}
            </p>
          </div>
          {routes.length ? (
            <div className="route-grid">
              {routes.map((route) => <RouteCard key={route.slug} route={route} />)}
            </div>
          ) : (
            <div className="empty-state">
              <strong>No matching routes yet</strong>
              Try a nearby stage or a different spelling.
            </div>
          )}
          <div className="notice" style={{ marginTop: 24 }}>
            <Icon name="info" size={18} />
            Route details are sample information for this MVP, not live operator data. Confirm your route and fare locally.
          </div>
        </div>
      </section>
    </main>
  );
}