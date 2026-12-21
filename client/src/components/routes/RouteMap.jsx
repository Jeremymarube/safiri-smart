"use client";

import dynamic from "next/dynamic";

const LeafletRouteMap = dynamic(() => import("./LeafletRouteMap"), {
  ssr: false,
  loading: () => <div className="card detail-card" role="status">Loading route map…</div>,
});

export default function RouteMap({ stages = [] }) {
  const mappedStages = stages.filter((stage) =>
    Number.isFinite(stage.latitude)
    && Number.isFinite(stage.longitude)
    && stage.latitude >= -90
    && stage.latitude <= 90
    && stage.longitude >= -180
    && stage.longitude <= 180,
  );

  if (mappedStages.length < 2) {
    return (
      <div className="empty-state">
        <strong>Map coordinates are not available yet.</strong>
        Stop locations will appear here after their coordinates are added and reviewed.
      </div>
    );
  }

  return <LeafletRouteMap stages={mappedStages} />;
}
