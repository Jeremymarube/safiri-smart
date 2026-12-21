import { apiRequest } from "./api";

export async function submitReport(report) {
  const response = await apiRequest("/api/v1/reports", {
    method: "POST",
    body: JSON.stringify({
      report_type: report.type,
      route_id: report.routeId || undefined,
      location: report.location,
      details: report.details,
      anonymous: report.anonymous,
    }),
  });
  return response.report;
}