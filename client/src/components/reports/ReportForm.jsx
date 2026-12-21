"use client";

import { useEffect, useState } from "react";
import { fetchRoutes } from "../../services/routeService";
import { submitReport } from "../../services/reportService";

const reportTypes = [
  { value: "fare", label: "Fare change" },
  { value: "disruption", label: "Route disruption or delay" },
  { value: "safety", label: "Safety concern" },
  { value: "other", label: "Other route update" },
];

export default function ReportForm() {
  const [routes, setRoutes] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchRoutes().then(setRoutes).catch((loadError) => {
      setRoutes([]);
      setError(loadError instanceof Error ? loadError.message : "Routes could not be loaded.");
    });
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const report = {
      type: formData.get("type"),
      route: formData.get("route"),
      routeId: Number(formData.get("route")) || null,
      location: formData.get("location").trim(),
      details: formData.get("details").trim(),
      anonymous: formData.get("anonymous") === "on",
    };

    setSubmitting(true);
    try {
      await submitReport(report);
      setError("");
      setSubmitted(true);
      form.reset();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Your report could not be saved.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="success-panel" role="status">
        <span className="step-icon"><span aria-hidden="true">✓</span></span>
        <h2>Thanks for sharing what you noticed.</h2>
        <p>Your report was submitted to SafiriSmart for review. Reports are not monitored for emergencies.</p>
        <button className="btn btn-secondary" onClick={() => setSubmitted(false)} style={{ marginTop: 18 }} type="button">
          Submit another update
        </button>
      </div>
    );
  }

  return (
    <form className="card detail-card" onSubmit={handleSubmit}>
      <h2>What would you like to report?</h2>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="report-type">Type of update</label>
          <select id="report-type" name="type" required>
            {reportTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="report-route">Route (optional)</label>
          <select id="report-route" name="route" defaultValue="">
            <option value="">Choose a route</option>
            {routes.map((route) => (
            <option key={route.slug} value={route.id ?? route.slug}>{route.number} · {route.name}</option>
            ))}
          </select>
        </div>
        <div className="field field-full">
          <label htmlFor="report-location">Stage or area</label>
          <input id="report-location" name="location" maxLength={100} placeholder="e.g. Museum Hill" required />
        </div>
        <div className="field field-full">
          <label htmlFor="report-details">What happened?</label>
          <textarea
            id="report-details"
            name="details"
            maxLength={500}
            minLength={10}
            placeholder="Share a brief, factual description (10–500 characters)."
            required
          />
          <p className="form-hint">Avoid names, phone numbers or other personal information.</p>
        </div>
        <label className="check-row field-full">
          <input type="checkbox" name="anonymous" />
          <span>Save this report without identifying me.</span>
        </label>
      </div>
      {error && <p className="form-error" role="alert" style={{ fontSize: 13 }}>{error}</p>}
      <button className="btn" disabled={submitting} style={{ marginTop: 20 }} type="submit">{submitting ? "Submitting…" : "Submit report"}</button>
    </form>
  );
}