import { apiRequest } from "./api";

export function normalizeRoute(route) {
  const stages = route.stages?.map((stage) => stage.name) || route.via || [];
  return {
    ...route,
    number: route.number ?? route.route_number,
    from: route.from ?? route.origin,
    to: route.to ?? route.destination,
    via: stages,
    fareMin: route.fareMin ?? route.fare?.min_fare ?? 0,
    fareMax: route.fareMax ?? route.fare?.max_fare ?? 0,
    operatingHours: route.operatingHours ?? route.operating_hours,
    reviewedAt: route.reviewed_at ?? null,
    fareReviewedAt: route.fare?.reviewed_at ?? null,
  };
}

export function findRoutes(query, availableRoutes = []) {
  const term = query.trim().toLowerCase();
  if (!term) return availableRoutes;

  return availableRoutes.filter((route) =>
    [route.number, route.name, route.from, route.to, ...route.via].some((value) =>
      value?.toLowerCase().includes(term),
    ),
  );
}

export function getRouteLocations(routes) {
  return [...new Set(routes.flatMap((route) => [
    route.origin,
    route.destination,
    ...(route.stages || []).map((stage) => stage.name),
  ]).filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

export async function fetchRoutes(search = "") {
  const params = new URLSearchParams({ per_page: "100" });
  if (search) params.set("q", search);
  const firstPage = await apiRequest(`/api/v1/routes?${params}`);
  const items = [...firstPage.items];
  for (let page = 2; page <= firstPage.pages; page += 1) {
    params.set("page", String(page));
    const response = await apiRequest(`/api/v1/routes?${params}`);
    items.push(...response.items);
  }
  return items.map(normalizeRoute);
}

export async function fetchRouteBySlug(slug) {
  const response = await apiRequest(`/api/v1/routes/${encodeURIComponent(slug)}`);
  return normalizeRoute(response.route);
}

export async function fetchJourneyOptions(origin, destination) {
  const params = new URLSearchParams({ origin, destination });
  const response = await apiRequest(`/api/v1/journeys/options?${params}`);
  return response.items.map(normalizeRoute);
}