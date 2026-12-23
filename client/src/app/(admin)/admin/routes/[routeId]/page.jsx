import RouteStageManager from "../../../../../components/dashboard/RouteStageManager";

export const instant = false;

export default async function AdminRouteStagesPage({ params }) {
  const { routeId } = await params;
  return <RouteStageManager routeId={routeId} />;
}
