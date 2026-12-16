const REPORTS_STORAGE_KEY = "safiri-smart-reports";

export function submitReport(report) {
  if (typeof window === "undefined") {
    throw new Error("Reports can only be submitted from the browser.");
  }

  const savedReports = JSON.parse(
    window.localStorage.getItem(REPORTS_STORAGE_KEY) || "[]",
  );
  const newReport = {
    ...report,
    id: `report-${Date.now()}`,
    submittedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(
    REPORTS_STORAGE_KEY,
    JSON.stringify([newReport, ...savedReports]),
  );

  return newReport;
}