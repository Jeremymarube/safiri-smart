"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { hasVerifiedCoordinate } from "./mapUtils";

const LeafletRouteMap = dynamic(() => import("./LeafletRouteMap"), {
  ssr: false,
  loading: () => <div className="route-map-state" role="status">Loading OpenStreetMap…</div>,
});

export default function RouteMap({
  stages = [],
  routes = [],
  height = 360,
  loading = false,
  error = "",
  selectionMode = false,
  onSelectLocation,
  origin = "",
  destination = "",
}) {
  const mappedRoutes = useMemo(() => {
    const sourceRoutes = routes.length
      ? routes
      : stages.length
        ? [{ id: "single-route", route_number: "", name: "Route", stages }]
        : [];
    return sourceRoutes
      .map((route) => ({
        ...route,
        stages: route.stages || [],
      }))
      .filter((route) => route.stages.some(hasVerifiedCoordinate));
  }, [routes, stages]);

  const mapMessage = loading
    ? "Loading verified route locations…"
    : error || (mappedRoutes.length === 0
      ? "OpenStreetMap is ready. Verified stop coordinates will appear here once an administrator records and verifies them."
      : "");

  return (
    <div className="route-map-container">
      <LeafletRouteMap
        destination={destination}
        height={height}
        onSelectLocation={onSelectLocation}
        origin={origin}
        routes={mappedRoutes}
        selectionMode={selectionMode}
        mapError={Boolean(error)}
        mapMessage={mapMessage}
      />
      <p className="route-map-attribution">
        Lines connect adjacent stops with verified coordinates in listed order; they are not road directions. Map tiles © OpenStreetMap contributors.
      </p>
      {routes.length > 1 && (
        <ul className="route-map-legend" aria-label="Routes shown on the map">
          {mappedRoutes.map((route, index) => (
            <li key={route.id || route.slug || route.name}>
              <span className={`route-map-legend-swatch route-map-legend-swatch--${index % 8}`} />
              {route.route_number || route.number} · {route.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
