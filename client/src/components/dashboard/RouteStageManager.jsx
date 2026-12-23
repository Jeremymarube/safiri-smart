"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RouteMap from "../routes/RouteMap";
import BackButton, { markFormClean } from "../navigation/BackButton";
import { apiRequest } from "../../services/api";

async function fetchAdminRoute(routeId) {
  const response = await apiRequest(`/api/v1/admin/routes/${routeId}`);
  return response.route;
}

function formText(values, name) {
  return String(values.get(name) || "").trim();
}

function sourceVerificationIssue(values) {
  if (values.get("source_verified") !== "on") return "";
  if (!formText(values, "source_reference") || !formText(values, "source_date")) {
    return "Add the service source reference and source date before marking this information verified.";
  }
  return "";
}

function coordinateVerificationIssue(values) {
  if (values.get("coordinates_verified") !== "on") return "";
  if (!formText(values, "latitude") || !formText(values, "longitude")) {
    return "Enter both latitude and longitude before verifying the coordinate location.";
  }
  if (!formText(values, "stop_type")) {
    return "Choose Matatu stage or Bus stop before verifying coordinates.";
  }
  if (!formText(values, "coordinate_source")) {
    return "Add a coordinate location source before marking coordinates verified.";
  }
  return "";
}

export default function RouteStageManager({ routeId }) {
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminRoute(routeId)
      .then((loadedRoute) => {
        if (active) setRoute(loadedRoute);
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Route details could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [routeId]);

  async function refreshRoute() {
    const refreshedRoute = await fetchAdminRoute(routeId);
    setRoute(refreshedRoute);
    return refreshedRoute;
  }

  async function refreshAfterStageMutation(previousStatus, successMessage) {
    try {
      const refreshedRoute = await refreshRoute();
      const returnedToReview = previousStatus === "approved" && refreshedRoute.status === "pending";
      setMessage(returnedToReview
        ? `${successMessage} The approved route was returned to pending review.`
        : successMessage);
    } catch (requestError) {
      const details = requestError instanceof Error
        ? requestError.message
        : "Route details could not be refreshed.";
      setError(`${successMessage} Route details could not be refreshed: ${details}`);
    }
  }

  function handleSourceVerificationChange(event) {
    if (!event.currentTarget.checked) return;
    const issue = sourceVerificationIssue(new FormData(event.currentTarget.form));
    if (issue) {
      event.currentTarget.checked = false;
      setError(issue);
      return;
    }
    setError("");
  }

  function handleCoordinateVerificationChange(event) {
    if (!event.currentTarget.checked) return;
    const issue = coordinateVerificationIssue(new FormData(event.currentTarget.form));
    if (issue) {
      event.currentTarget.checked = false;
      setError(issue);
      return;
    }
    setError("");
  }

  function invalidateCoordinateVerification(event) {
    event.currentTarget.form.elements.namedItem("coordinates_verified").checked = false;
    setError("");
  }

  function invalidateServiceVerification(event) {
    event.currentTarget.form.elements.namedItem("source_verified").checked = false;
    setError("");
  }

  const approvalBlockers = route
    ? [
      ...(!route.source_verified_at ? ["Verify the route service using a source reference and date."] : []),
      ...(route.stages.length === 0 ? ["Add at least one stage."] : []),
      ...route.stages
        .filter((stage) => !stage.source_verified_at)
        .map((stage) => `Verify stage service details for “${stage.name}”.`),
    ]
    : [];

  async function updateRouteStatus(status) {
    if (status === "archived" && !window.confirm("Archive this route? It will no longer be available to passengers.")) return;
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/v1/admin/routes/${route.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRoute(response.route);
      setMessage(`Route listing ${status}.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Route review could not be saved.");
    }
  }

  async function updateRoute(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const verificationIssue = sourceVerificationIssue(values);
    if (verificationIssue) {
      setError(verificationIssue);
      return;
    }
    const payload = Object.fromEntries(values.entries());
    payload.source_verified = values.get("source_verified") === "on";
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/v1/routes/${route.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setRoute(response.route);
      markFormClean(form);
      setMessage("Route details and verification were saved.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Route details could not be saved.");
    }
  }

  async function addStage(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const latitude = values.get("latitude").trim();
    const longitude = values.get("longitude").trim();
    const verificationIssue = sourceVerificationIssue(values) || coordinateVerificationIssue(values);
    if (verificationIssue) {
      setError(verificationIssue);
      return;
    }
    if (Boolean(latitude) !== Boolean(longitude)) {
      setError("Enter both coordinates, or leave both blank.");
      return;
    }
    const payload = {
      name: values.get("name").trim(),
      sequence: Number(values.get("sequence")),
      stop_type: values.get("stop_type") || null,
      coordinates_verified: values.get("coordinates_verified") === "on",
      coordinate_source: values.get("coordinate_source").trim(),
      source_reference: values.get("source_reference").trim(),
      source_date: values.get("source_date") || null,
      source_verified: values.get("source_verified") === "on",
    };
    if (latitude && longitude) {
      payload.latitude = Number(latitude);
      payload.longitude = Number(longitude);
    }

    setError("");
    setMessage("");
    const previousStatus = route.status;
    let addedStage;
    try {
      const response = await apiRequest(`/api/v1/routes/${route.id}/stages`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      addedStage = response.stage;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be added.");
      return;
    }
    form.reset();
    form.elements.namedItem("sequence").value = String(
      Math.max(0, ...route.stages.map((item) => item.sequence), addedStage.sequence) + 1,
    );
    markFormClean(form);
    await refreshAfterStageMutation(previousStatus, "Stage added.");
  }

  async function updateStage(event, stage) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const latitude = values.get("latitude").trim();
    const longitude = values.get("longitude").trim();
    const verificationIssue = sourceVerificationIssue(values) || coordinateVerificationIssue(values);
    if (verificationIssue) {
      setError(verificationIssue);
      return;
    }
    if (Boolean(latitude) !== Boolean(longitude)) {
      setError("Enter both coordinates, or leave both blank.");
      return;
    }
    const payload = {
      name: values.get("name").trim(),
      sequence: Number(values.get("sequence")),
      latitude: latitude ? Number(latitude) : null,
      longitude: longitude ? Number(longitude) : null,
      stop_type: values.get("stop_type") || null,
      coordinates_verified: values.get("coordinates_verified") === "on",
      coordinate_source: values.get("coordinate_source").trim(),
      source_reference: values.get("source_reference").trim(),
      source_date: values.get("source_date") || null,
      source_verified: values.get("source_verified") === "on",
    };

    setError("");
    setMessage("");
    const previousStatus = route.status;
    try {
      await apiRequest(`/api/v1/stages/${stage.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      markFormClean(form);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be updated.");
      return;
    }
    await refreshAfterStageMutation(previousStatus, "Stage updated.");
  }

  async function deleteStage(stage) {
    if (!window.confirm(`Remove stage "${stage.name}" from this route?`)) return;
    setError("");
    setMessage("");
    const previousStatus = route.status;
    try {
      await apiRequest(`/api/v1/stages/${stage.id}`, { method: "DELETE" });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be removed.");
      return;
    }
    await refreshAfterStageMutation(previousStatus, "Stage removed.");
  }

  if (loading) {
    return <main className="section"><div className="container"><BackButton fallbackHref="/admin/dashboard" /><p className="card detail-card" role="status">Loading route details…</p></div></main>;
  }
  if (error && !route) {
    return <main className="section"><div className="container"><BackButton fallbackHref="/admin/dashboard" /><p className="form-error" role="alert">{error}</p></div></main>;
  }

  return (
    <main className="section">
      <div className="container">
        <div className="breadcrumb">
          <BackButton fallbackHref="/admin/dashboard" />
          <Link href="/admin/dashboard">Admin dashboard</Link><span>/</span>
          <Link href="/admin/routes">Routes</Link><span>/</span>
          <span>{route.name}</span>
        </div>
        <section className="card detail-card">
          <div className="section-heading">
            <div>
              <span className="eyebrow"><span className="eyebrow-dot" />Route review</span>
              <h1>{route.route_number} · {route.name}</h1>
              <p>{route.origin} → {route.destination} · Status: {route.status}</p>
            </div>
            <div className="nav-actions">
              {route.status !== "archived" && (
                <>
                  <button className="btn btn-secondary" onClick={() => updateRouteStatus("rejected")} type="button">Reject</button>
                  <button className="btn btn-secondary" onClick={() => updateRouteStatus("archived")} type="button">Archive</button>
                </>
              )}
              {route.status === "archived" && (
                <button className="btn btn-secondary" onClick={() => updateRouteStatus("pending")} type="button">Return to review</button>
              )}
              <button
                aria-describedby={approvalBlockers.length > 0 ? "route-approval-requirements" : undefined}
                className="btn"
                disabled={approvalBlockers.length > 0}
                onClick={() => updateRouteStatus("approved")}
                title={approvalBlockers.length > 0 ? approvalBlockers.join(" ") : undefined}
                type="button"
              >
                Approve listing
              </button>
            </div>
          </div>
          {approvalBlockers.length > 0 ? (
            <div className="notice" id="route-approval-requirements" role="status">
              <div>
                <strong>Approval is disabled until you complete:</strong>
                <ul>{approvalBlockers.map((blocker, index) => <li key={`${index}-${blocker}`}>{blocker}</li>)}</ul>
              </div>
            </div>
          ) : (
            <p className="notice">Route service and every stage have service-source verification. Coordinate verification is separate and does not establish that a service operates.</p>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-hint" role="status">{message}</p>}
        </section>

        <form
          className="card detail-card form-grid"
          key={`${route.id}-${route.name}-${route.route_number}-${route.origin}-${route.destination}-${route.source_reference || ""}-${route.source_date || ""}-${route.source_verified_at || ""}`}
          onSubmit={updateRoute}
          style={{ marginTop: 20 }}
        >
          <h2 className="field-full">Route-service verification</h2>
          {[
            ["route_number", "Route number", route.route_number],
            ["name", "Route name", route.name],
            ["origin", "Origin", route.origin],
            ["destination", "Destination", route.destination],
          ].map(([name, label, value]) => (
            <div className="field" key={name}>
              <label htmlFor={`route-${name}`}>{label}</label>
              <input id={`route-${name}`} name={name} defaultValue={value} onChange={invalidateServiceVerification} required />
            </div>
          ))}
          <div className="field">
            <label htmlFor="route-source-reference">Route-service source reference</label>
            <input id="route-source-reference" name="source_reference" type="text" maxLength={500} defaultValue={route.source_reference || ""} onChange={invalidateServiceVerification} />
          </div>
          <div className="field">
            <label htmlFor="route-source-date">Route-service source date</label>
            <input id="route-source-date" name="source_date" type="date" defaultValue={route.source_date || ""} onChange={invalidateServiceVerification} />
          </div>
          <label className="field-full coordinate-verification-control">
            <input name="source_verified" type="checkbox" defaultChecked={Boolean(route.source_verified_at)} onChange={handleSourceVerificationChange} />
            <span>Route service operation and details verified against this source</span>
          </label>
          <p className="field-full form-hint">
            {route.source_verified_at
              ? `Route-service verification: verified ${new Date(route.source_verified_at).toLocaleDateString()}.`
              : "Route-service verification: Pending Verification."}
          </p>
          <button className="btn field-full" type="submit">Save route details</button>
        </form>

        <section className="card detail-card" style={{ marginTop: 20 }}>
          <h2>Route map</h2>
          <RouteMap stages={route.stages} />
          <p className="form-hint">Only verified coordinates appear on the map. OpenStreetMap provides map tiles, not evidence that a matatu or bus service operates. The map connects supplied stage points; it does not calculate transit directions.</p>
        </section>

        <section className="section-heading" style={{ marginTop: 28 }}>
          <div><h2>Route stages</h2><p>Stage-service verification and coordinate-location verification are separate checks.</p></div>
        </section>
        <div className="alert-list">
          {route.stages.map((stage) => (
            <form
              className="card detail-card form-grid"
              key={JSON.stringify([
                stage.id,
                stage.sequence,
                stage.name,
                stage.latitude,
                stage.longitude,
                stage.stop_type,
                stage.coordinates_verified,
                stage.coordinate_source,
                stage.source_reference,
                stage.source_date,
                stage.source_verified_at,
              ])}
              onSubmit={(event) => updateStage(event, stage)}
            >
              <h3 className="field-full">Stage service and location verification</h3>
              <div className="field">
                <label htmlFor={`stage-name-${stage.id}`}>Stage name</label>
                <input id={`stage-name-${stage.id}`} name="name" defaultValue={stage.name} maxLength={120} onChange={invalidateServiceVerification} required />
              </div>
              <div className="field">
                <label htmlFor={`stage-sequence-${stage.id}`}>Sequence</label>
                <input id={`stage-sequence-${stage.id}`} name="sequence" type="number" min="1" step="1" defaultValue={stage.sequence} required />
              </div>
              <div className="field">
                <label htmlFor={`stage-lat-${stage.id}`}>Latitude</label>
                <input id={`stage-lat-${stage.id}`} name="latitude" type="number" min="-90" max="90" step="0.000001" defaultValue={stage.latitude ?? ""} onChange={invalidateCoordinateVerification} />
              </div>
              <div className="field">
                <label htmlFor={`stage-lon-${stage.id}`}>Longitude</label>
                <input id={`stage-lon-${stage.id}`} name="longitude" type="number" min="-180" max="180" step="0.000001" defaultValue={stage.longitude ?? ""} onChange={invalidateCoordinateVerification} />
              </div>
              <div className="field">
                <label htmlFor={`stage-type-${stage.id}`}>Stop type</label>
                <select id={`stage-type-${stage.id}`} name="stop_type" defaultValue={stage.stop_type || ""} onChange={invalidateCoordinateVerification}>
                  <option value="">Not classified</option>
                  <option value="matatu_stage">Matatu stage</option>
                  <option value="bus_stop">Bus stop</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor={`stage-source-${stage.id}`}>Coordinate location source</label>
                <input id={`stage-source-${stage.id}`} name="coordinate_source" maxLength={300} defaultValue={stage.coordinate_source || ""} onChange={invalidateCoordinateVerification} />
              </div>
              <div className="field">
                <label htmlFor={`stage-provenance-${stage.id}`}>Stage-service source reference</label>
                <input id={`stage-provenance-${stage.id}`} name="source_reference" type="text" maxLength={500} defaultValue={stage.source_reference || ""} onChange={invalidateServiceVerification} />
              </div>
              <div className="field">
                <label htmlFor={`stage-source-date-${stage.id}`}>Stage-service source date</label>
                <input id={`stage-source-date-${stage.id}`} name="source_date" type="date" defaultValue={stage.source_date || ""} onChange={invalidateServiceVerification} />
              </div>
              <p className="field-full form-hint">
                {stage.source_verified_at
                  ? `Stage-service verification: verified ${new Date(stage.source_verified_at).toLocaleDateString()}.`
                  : "Stage-service verification: Pending Verification."}
              </p>
              <label className="field-full coordinate-verification-control">
                <input name="coordinates_verified" type="checkbox" defaultChecked={stage.coordinates_verified} onChange={handleCoordinateVerificationChange} />
                <span>Stage location coordinates checked against the coordinate source</span>
              </label>
              <label className="field-full coordinate-verification-control">
                <input name="source_verified" type="checkbox" defaultChecked={Boolean(stage.source_verified_at)} onChange={handleSourceVerificationChange} />
                <span>Stage service operation and association verified against the stage-service source</span>
              </label>
              <p className="field-full form-hint">
                {stage.coordinates_verified
                  ? `Coordinate verification: verified by admin ${stage.coordinates_verified_by_id ?? "account removed"} · ${stage.coordinate_source || "source not recorded"}.`
                  : "Coordinate verification: Pending Verification. Unverified coordinates are hidden from public maps."}
              </p>
              <p className="field-full form-hint">A coordinate source establishes location only; it does not verify the stage service.</p>
              <div className="field-full nav-actions">
                <button className="btn btn-secondary" type="button" onClick={() => deleteStage(stage)}>Remove stage</button>
                <button className="btn" type="submit">Save stage</button>
              </div>
            </form>
          ))}
          {route.stages.length === 0 && <div className="empty-state"><strong>No stages listed.</strong>Add verified stops below.</div>}
        </div>

        <form
          className="card detail-card form-grid"
          key={`${route.id}-${JSON.stringify(route.stages.map(({ id, sequence }) => [id, sequence]))}`}
          onSubmit={addStage}
          style={{ marginTop: 20 }}
        >
          <h2 className="field-full">Add a stage</h2>
          <div className="field">
            <label htmlFor="new-stage-name">Stage name</label>
            <input id="new-stage-name" name="name" maxLength={120} onChange={invalidateServiceVerification} required />
          </div>
          <div className="field">
            <label htmlFor="new-stage-sequence">Sequence</label>
            <input id="new-stage-sequence" name="sequence" type="number" min="1" step="1" defaultValue={route.stages.length + 1} required />
          </div>
          <div className="field">
            <label htmlFor="new-stage-lat">Latitude (optional)</label>
            <input id="new-stage-lat" name="latitude" type="number" min="-90" max="90" step="0.000001" onChange={invalidateCoordinateVerification} />
          </div>
          <div className="field">
            <label htmlFor="new-stage-lon">Longitude (optional)</label>
            <input id="new-stage-lon" name="longitude" type="number" min="-180" max="180" step="0.000001" onChange={invalidateCoordinateVerification} />
          </div>
          <div className="field">
            <label htmlFor="new-stage-type">Stop type (optional)</label>
            <select id="new-stage-type" name="stop_type" defaultValue="" onChange={invalidateCoordinateVerification}>
              <option value="">Not classified</option>
              <option value="matatu_stage">Matatu stage</option>
              <option value="bus_stop">Bus stop</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="new-stage-source">Coordinate location source</label>
            <input id="new-stage-source" name="coordinate_source" maxLength={300} onChange={invalidateCoordinateVerification} />
          </div>
          <div className="field">
            <label htmlFor="new-stage-provenance">Stage-service source reference</label>
            <input id="new-stage-provenance" name="source_reference" type="text" maxLength={500} onChange={invalidateServiceVerification} />
          </div>
          <div className="field">
            <label htmlFor="new-stage-source-date">Stage-service source date</label>
            <input id="new-stage-source-date" name="source_date" type="date" onChange={invalidateServiceVerification} />
          </div>
          <label className="field-full coordinate-verification-control">
            <input name="coordinates_verified" type="checkbox" onChange={handleCoordinateVerificationChange} />
            <span>Stage location coordinates checked against the coordinate source</span>
          </label>
          <label className="field-full coordinate-verification-control">
            <input name="source_verified" type="checkbox" onChange={handleSourceVerificationChange} />
            <span>Stage service operation and association verified against the stage-service source</span>
          </label>
          <p className="field-full form-hint">Coordinate verification requires both coordinates, a stop type, and a coordinate source. It does not verify that a service operates.</p>
          <button className="btn field-full" type="submit">Add stage</button>
        </form>
      </div>
    </main>
  );
}
