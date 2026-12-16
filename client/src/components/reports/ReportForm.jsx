"use client";

import { useState } from "react";
import { routeData } from "../../data/nairobi";
import { submitReport } from "../../services/reportService";

const reportTypes = [
  { value: "fare", label: "Fare change" },
  { value: "disruption", label: "Route disruption or delay" },
  { value: "safety", label: "Safety concern" },
  { value: "other", label: "Other route update" },
];

export default function ReportForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const report = {
      type: formData.get("type"),
      route: formData.get("route"),
      location: formData.get("location").trim(),
      details: formData.get("details").trim(),
      anonymous: formData.get("anonymous") === "on",
    };

    try {
      submitReport(report);
      setError("");
      setSubmitted(true);
      event.currentTarget.reset();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Your report could not be saved.");
    }
  }

  if (submitted) {
    return (
      <div className="success-panel" role="status">
        <span className="step-icon"><span aria-hidden="true">✓</span></span>
        <h2>Thanks for sharing what you noticed.</h2>
        <p>Your demo report has been saved in this browser. It is not sent to an operator and is not monitored for emergencies.</p>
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
            {routeData.map((route) => (
              <option key={route.slug} value={route.name}>{route.number} · {route.name}</option>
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
      <button className="btn" style={{ marginTop: 20 }} type="submit">Submit report</button>
    </form>
  );
}