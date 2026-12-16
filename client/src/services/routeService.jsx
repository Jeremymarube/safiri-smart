import { routeData } from "../data/nairobi";

export function getRoutes() {
  return routeData;
}

export function getRouteBySlug(slug) {
  return routeData.find((route) => route.slug === slug) ?? null;
}

export function findRoutes(query) {
  const term = query.trim().toLowerCase();
  if (!term) return routeData;

  return routeData.filter((route) =>
    [route.number, route.name, route.from, route.to, ...route.via].some((value) =>
      value.toLowerCase().includes(term),
    ),
  );
}

export function findJourneyOptions(origin, destination) {
  const from = origin.trim().toLowerCase();
  const to = destination.trim().toLowerCase();
  if (!from || !to) return [];

  return routeData.filter((route) => {
    const stages = route.via.map((stage) => stage.toLowerCase());
    const startsNearOrigin =
      route.from.toLowerCase().includes(from) ||
      from.includes(route.from.toLowerCase()) ||
      (from.includes("cbd") && route.name.toLowerCase().startsWith("cbd")) ||
      stages.some((stage) => stage.includes(from) || from.includes(stage));
    const servesDestination =
      route.to.toLowerCase().includes(to) ||
      to.includes(route.to.toLowerCase()) ||
      (to.includes("cbd") && route.name.toLowerCase().startsWith("cbd")) ||
      stages.some((stage) => stage.includes(to) || to.includes(stage));

    return startsNearOrigin && servesDestination;
  });
}