"use client";

import { useState } from "react";
import { apiRequest } from "../../services/api";
import { markFormClean } from "../navigation/BackButton";

export default function AdminFareReview({ rows, onUpdated }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function saveFare(event, fare) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const body = {
      min_fare: Number(values.get("min_fare")),
      max_fare: Number(values.get("max_fare")),
      note: values.get("note").trim(),
      source_reference: values.get("source_reference").trim(),
      source_date: values.get("source_date") || null,
      source_verified: values.get("source_verified") === "on",
    };
    const approve = event.nativeEvent.submitter?.value === "approve";
    setBusyId(fare.fare_id);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/v1/admin/fares/${fare.fare_id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      if (approve) {
        await apiRequest(`/api/v1/admin/fares/${fare.fare_id}/review`, {
          method: "PATCH",
          body: JSON.stringify({ status: "approved" }),
        });
      }
      await onUpdated();
      markFormClean(form);
      setMessage(approve ? "Fare verified and approved." : "Fare and source details saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Fare review could not be saved.");
    } finally {
      setBusyId(null);
    }
  }

  async function rejectFare(fare) {
    setBusyId(fare.fare_id);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/v1/admin/fares/${fare.fare_id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status: "rejected" }),
      });
      await onUpdated();
      setMessage("Fare submission rejected.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Fare review could not be saved.");
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) {
    return <div className="empty-state"><strong>No fare records found.</strong>Fare submissions will appear here for verification.</div>;
  }

  return (
    <div className="alert-list">
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-hint" role="status">{message}</p>}
      {rows.map((fare) => (
        <form
          className="card detail-card form-grid"
          key={`${fare.fare_id}-${fare.status}-${fare.min_fare}-${fare.max_fare}-${fare.source_reference || ""}-${fare.source_date || ""}-${fare.verification_status}`}
          onSubmit={(event) => saveFare(event, fare)}
        >
          <div className="field-full">
            <h2>{fare.route}</h2>
            <p>{fare.operator} · {fare.status} · {fare.verification_status}</p>
          </div>
          <div className="field">
            <label htmlFor={`fare-min-${fare.fare_id}`}>Minimum fare (KES)</label>
            <input id={`fare-min-${fare.fare_id}`} name="min_fare" type="number" min="1" max="100000" step="1" defaultValue={fare.min_fare} required />
          </div>
          <div className="field">
            <label htmlFor={`fare-max-${fare.fare_id}`}>Maximum fare (KES)</label>
            <input id={`fare-max-${fare.fare_id}`} name="max_fare" type="number" min="1" max="100000" step="1" defaultValue={fare.max_fare} required />
          </div>
          <div className="field">
            <label htmlFor={`fare-source-${fare.fare_id}`}>Fare source reference</label>
            <input id={`fare-source-${fare.fare_id}`} name="source_reference" type="text" maxLength={500} defaultValue={fare.source_reference || ""} />
          </div>
          <div className="field">
            <label htmlFor={`fare-source-date-${fare.fare_id}`}>Source verification date</label>
            <input id={`fare-source-date-${fare.fare_id}`} name="source_date" type="date" defaultValue={fare.source_date || ""} />
          </div>
          <div className="field field-full">
            <label htmlFor={`fare-note-${fare.fare_id}`}>Review note</label>
            <textarea id={`fare-note-${fare.fare_id}`} name="note" rows="2" maxLength="500" defaultValue={fare.note || ""} />
          </div>
          <label className="field-full coordinate-verification-control">
            <input name="source_verified" type="checkbox" defaultChecked={fare.verification_status === "Verified"} />
            <span>Fare and effective date checked against the source reference</span>
          </label>
          <div className="field-full nav-actions">
            <button className="btn btn-secondary" type="button" disabled={busyId === fare.fare_id} onClick={() => rejectFare(fare)}>
              Reject
            </button>
            <button className="btn btn-secondary" type="submit" disabled={busyId === fare.fare_id}>
              Save details
            </button>
            <button className="btn" type="submit" name="review" value="approve" disabled={busyId === fare.fare_id}>
              {busyId === fare.fare_id ? "Saving…" : "Verify and approve"}
            </button>
          </div>
        </form>
      ))}
    </div>
  );
}
