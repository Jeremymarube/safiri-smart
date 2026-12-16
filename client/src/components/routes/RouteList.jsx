"use client";

import RouteCard from "./RouteCard";

export default function RouteList({ routes }) {
  if (!routes.length) {
    return (
      <div className="empty-state">
        <strong>No matching routes yet</strong>
        Try a nearby stage or a different spelling.
      </div>
    );
  }

  return (
    <div className="route-grid">
      {routes.map((route) => <RouteCard key={route.slug} route={route} />)}
    </div>
  );
}