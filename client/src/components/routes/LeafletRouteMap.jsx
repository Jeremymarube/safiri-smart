"use client";

import { useEffect, useMemo, useState } from "react";
import { divIcon } from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { hasVerifiedCoordinate } from "./mapUtils";

const ROUTE_COLORS = [
  "#1f6f8b",
  "#c45a32",
  "#6c55a3",
  "#27805d",
  "#ac3f69",
  "#8a6a17",
  "#4169a1",
  "#637c35",
];
const NAIROBI_MAP_CENTER = [-1.286389, 36.817223];

const ICONS = new Map();

function stopIcon(stopType, selection) {
  const iconKind = selection || stopType;
  if (!ICONS.has(iconKind)) {
    const glyph = {
      matatu_stage: "M",
      bus_stop: "B",
      origin: "O",
      destination: "D",
    }[iconKind];
    ICONS.set(iconKind, divIcon({
      className: "transit-map-icon-wrap",
      html: `<span aria-hidden="true" class="transit-map-icon transit-map-icon--${iconKind}">${glyph}</span>`,
      iconSize: [34, 40],
      iconAnchor: [17, 38],
      popupAnchor: [0, -34],
    }));
  }
  return ICONS.get(iconKind);
}

function FitRouteBounds({ positions }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 1) {
      map.setView(positions[0], 15);
    } else if (positions.length > 1) {
      map.fitBounds(positions, { padding: [34, 34], maxZoom: 15 });
    }
  }, [map, positions]);

  return null;
}

function RouteLayer({
  route,
  index,
  selectionMode,
  onSelectLocation,
  origin,
  destination,
  mapMessage,
  mapError,
}) {
  const color = ROUTE_COLORS[index % ROUTE_COLORS.length];
  const segments = [];
  let segment = [];
  let previousSequence = null;
  for (const stage of route.stages) {
    if (!hasVerifiedCoordinate(stage)) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
      previousSequence = null;
      continue;
    }
    if (previousSequence !== null && stage.sequence !== previousSequence + 1) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
    }
    segment.push([stage.latitude, stage.longitude]);
    previousSequence = stage.sequence;
  }
  if (segment.length > 1) segments.push(segment);
  const mappedStages = route.stages.filter(hasVerifiedCoordinate);

  return (
    <>
      {segments.map((positions, segmentIndex) => (
        <Polyline
          key={`segment-${segmentIndex}`}
          pathOptions={{ color, weight: 5, opacity: 0.82 }}
          positions={positions}
        />
      ))}
      {mappedStages.map((stage, stageIndex) => {
        const selection = origin === stage.name
          ? "origin"
          : destination === stage.name
            ? "destination"
            : "";
        return (
          <Marker
            icon={stopIcon(stage.stop_type, selection)}
            key={`${route.id || route.slug || index}-${stage.id || `${stage.sequence}-${stageIndex}`}`}
            position={[stage.latitude, stage.longitude]}
          >
            <Popup>
              <div className="transit-map-popup">
                <strong>{stage.name}</strong>
                <span>{stage.stop_type === "bus_stop" ? "Bus stop" : "Matatu stage"}</span>
                <small>{route.route_number || route.number} · {route.name}</small>
                {selectionMode && (
                  <div className="transit-map-popup-actions">
                    <button onClick={() => onSelectLocation(stage, "origin")} type="button">
                      Set as start
                    </button>
                    <button onClick={() => onSelectLocation(stage, "destination")} type="button">
                      Set as destination
                    </button>
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

export default function LeafletRouteMap({
  routes,
  height,
  selectionMode,
  onSelectLocation,
  origin,
  destination,
  mapMessage,
  mapError,
}) {
  const [mapReady, setMapReady] = useState(false);
  const [tileLoading, setTileLoading] = useState(true);
  const [tileError, setTileError] = useState("");
  useEffect(() => {
    // Defer Leaflet's imperative pane setup until React's initial effect pass completes.
    const frame = window.requestAnimationFrame(() => setMapReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const positions = useMemo(
    () => routes.flatMap((route) => route.stages
      .filter(hasVerifiedCoordinate)
      .map((stage) => [stage.latitude, stage.longitude])),
    [routes],
  );
  const center = positions[0] || NAIROBI_MAP_CENTER;

  return (
    <div className="route-map-frame" style={{ "--route-map-height": `${height}px` }}>
      {mapReady ? (
        <MapContainer
          aria-label="OpenStreetMap with verified Nairobi transit stops"
          className="route-leaflet-map"
          center={center}
          scrollWheelZoom
          zoom={positions.length ? 13 : 11}
          zoomControl
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            eventHandlers={{
              loading: () => setTileLoading(true),
              load: () => {
                setTileLoading(false);
                setTileError("");
              },
              tileerror: () => {
                setTileLoading(false);
                setTileError("OpenStreetMap tiles could not be loaded. Check your connection and try again.");
              },
            }}
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitRouteBounds positions={positions} />
          {routes.map((route, index) => (
            <RouteLayer
              destination={destination}
              index={index}
              key={route.id || route.slug || route.name}
              onSelectLocation={onSelectLocation}
              origin={origin}
              route={route}
              selectionMode={selectionMode}
            />
          ))}
        </MapContainer>
      ) : (
        <div
          aria-label="OpenStreetMap loading"
          className="route-leaflet-map"
          role="status"
        >
          Preparing map…
        </div>
      )}
      {tileLoading && !tileError && (
        <p className="route-map-tile-status" role="status">Loading OpenStreetMap tiles…</p>
      )}
      {tileError && <p className="route-map-tile-error" role="alert">{tileError}</p>}
      {mapMessage && (
        <p className={`route-map-status-overlay${mapError ? " route-map-status-overlay--error" : ""}`} role={mapError ? "alert" : "status"}>
          {mapMessage}
        </p>
      )}
    </div>
  );
}
