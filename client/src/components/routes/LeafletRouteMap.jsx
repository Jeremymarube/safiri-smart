"use client";

import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";

function FitRouteBounds({ positions }) {
  const map = useMap();

  useEffect(() => {
    map.fitBounds(positions, { padding: [28, 28] });
  }, [map, positions]);

  return null;
}

export default function LeafletRouteMap({ stages }) {
  const positions = stages.map((stage) => [stage.latitude, stage.longitude]);
  const center = [
    positions.reduce((sum, [latitude]) => sum + latitude, 0) / positions.length,
    positions.reduce((sum, [, longitude]) => sum + longitude, 0) / positions.length,
  ];

  return (
    <div className="route-map-frame" aria-label="Map of route stages">
      <MapContainer center={center} zoom={12} scrollWheelZoom={false} style={{ height: 360, width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRouteBounds positions={positions} />
        <Polyline positions={positions} pathOptions={{ color: "#2450a6", weight: 5, opacity: 0.85 }} />
        {stages.map((stage, index) => (
          <CircleMarker
            center={positions[index]}
            key={stage.id || `${stage.sequence}-${stage.name}`}
            pathOptions={{ color: "#fff", fillColor: "#e77b61", fillOpacity: 1, weight: 2 }}
            radius={8}
          >
            <Popup>{stage.sequence}. {stage.name}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <p className="route-map-attribution">Map lines connect supplied stop coordinates; they are not road directions.</p>
    </div>
  );
}
