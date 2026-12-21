"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RouteMap from "../routes/RouteMap";
import { apiRequest } from "../../services/api";

export default function RouteStageManager({ routeId }) {
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiRequest(`/api/v1/admin/routes/${routeId}`)
      .then((result) => {
        if (active) setRoute(result.route);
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

  async function updateRouteStatus(status) {
    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/v1/admin/routes/${route.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRoute((current) => ({ ...current, ...response.route }));
      setMessage(`Route listing ${status}.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Route review could not be saved.");
    }
  }

  async function addStage(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const latitude = values.get("latitude").trim();
    const longitude = values.get("longitude").trim();
    if (Boolean(latitude) !== Boolean(longitude)) {
      setError("Enter both coordinates, or leave both blank.");
      return;
    }
    const payload = {
      name: values.get("name").trim(),
      sequence: Number(values.get("sequence")),
    };
    if (latitude && longitude) {
      payload.latitude = Number(latitude);
      payload.longitude = Number(longitude);
    }

    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/v1/routes/${route.id}/stages`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setRoute((current) => ({
        ...current,
        stages: [...current.stages, response.stage].sort((a, b) => a.sequence - b.sequence),
      }));
      form.reset();
      form.elements.namedItem("sequence").value = String(
        Math.max(0, ...route.stages.map((item) => item.sequence), response.stage.sequence) + 1,
      );
      setMessage("Stage added.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be added.");
    }
  }

  async function updateStage(event, stage) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const latitude = values.get("latitude").trim();
    const longitude = values.get("longitude").trim();
    if (Boolean(latitude) !== Boolean(longitude)) {
      setError("Enter both coordinates, or leave both blank.");
      return;
    }
    const payload = {
      name: values.get("name").trim(),
      sequence: Number(values.get("sequence")),
      latitude: latitude ? Number(latitude) : null,
      longitude: longitude ? Number(longitude) : null,
    };

    setError("");
    setMessage("");
    try {
      const response = await apiRequest(`/api/v1/stages/${stage.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setRoute((current) => ({
        ...current,
        stages: current.stages
          .map((item) => item.id === stage.id ? response.stage : item)
          .sort((a, b) => a.sequence - b.sequence),
      }));
      setMessage("Stage updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be updated.");
    }
  }

  async function deleteStage(stage) {
    if (!window.confirm(`Remove stage "${stage.name}" from this route?`)) return;
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/v1/stages/${stage.id}`, { method: "DELETE" });
      setRoute((current) => ({
        ...current,
        stages: current.stages.filter((item) => item.id !== stage.id),
      }));
      setMessage("Stage removed.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Stage could not be removed.");
    }
  }

  if (loading) {
    return <main className="section"><div className="container"><p className="card detail-card" role="status">Loading route details…</p></div></main>;
  }
  if (error && !route) {
    return <main className="section"><div className="container"><p className="form-error" role="alert">{error}</p><Link className="btn btn-secondary" href="/admin/routes">Back to routes</Link></div></main>;
  }

  return (
    <main className="section">
      <div className="container">
        <div className="breadcrumb">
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
              <button className="btn btn-secondary" onClick={() => updateRouteStatus("rejected")} type="button">Reject</button>
              <button className="btn" onClick={() => updateRouteStatus("approved")} type="button">Approve listing</button>
            </div>
          </div>
          <p className="notice">Approve only after checking route and fare details with a responsible operator. Administrative review does not guarantee live service information.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-hint" role="status">{message}</p>}
        </section>

        <section className="card detail-card" style={{ marginTop: 20 }}>
          <h2>Route map</h2>
          <RouteMap stages={route.stages} />
          <p className="form-hint">Only add coordinates from a trusted source. The map connects supplied stage points; it does not calculate transit directions.</p>
        </section>

        <section className="section-heading" style={{ marginTop: 28 }}>
          <div><h2>Route stages</h2><p>Order stops and record coordinates only when verified.</p></div>
        </section>
        <div className="alert-list">
          {route.stages.map((stage) => (
            <form className="card detail-card form-grid" key={stage.id} onSubmit={(event) => updateStage(event, stage)}>
              <div className="field">
                <label htmlFor={`stage-name-${stage.id}`}>Stage name</label>
                <input id={`stage-name-${stage.id}`} name="name" defaultValue={stage.name} maxLength={120} required />
              </div>
              <div className="field">
                <label htmlFor={`stage-sequence-${stage.id}`}>Sequence</label>
                <input id={`stage-sequence-${stage.id}`} name="sequence" type="number" min="1" step="1" defaultValue={stage.sequence} required />
              </div>
              <div className="field">
                <label htmlFor={`stage-lat-${stage.id}`}>Latitude</label>
                <input id={`stage-lat-${stage.id}`} name="latitude" type="number" min="-90" max="90" step="0.000001" defaultValue={stage.latitude ?? ""} />
              </div>
              <div className="field">
                <label htmlFor={`stage-lon-${stage.id}`}>Longitude</label>
                <input id={`stage-lon-${stage.id}`} name="longitude" type="number" min="-180" max="180" step="0.000001" defaultValue={stage.longitude ?? ""} />
              </div>
              <div className="field-full nav-actions">
                <button className="btn btn-secondary" type="button" onClick={() => deleteStage(stage)}>Remove stage</button>
                <button className="btn" type="submit">Save stage</button>
              </div>
            </form>
          ))}
          {route.stages.length === 0 && <div className="empty-state"><strong>No stages listed.</strong>Add verified stops below.</div>}
        </div>

        <form className="card detail-card form-grid" onSubmit={addStage} style={{ marginTop: 20 }}>
          <h2 className="field-full">Add a stage</h2>
          <div className="field">
            <label htmlFor="new-stage-name">Stage name</label>
            <input id="new-stage-name" name="name" maxLength={120} required />
          </div>
          <div className="field">
            <label htmlFor="new-stage-sequence">Sequence</label>
            <input id="new-stage-sequence" name="sequence" type="number" min="1" step="1" defaultValue={route.stages.length + 1} required />
          </div>
          <div className="field">
            <label htmlFor="new-stage-lat">Latitude (optional)</label>
            <input id="new-stage-lat" name="latitude" type="number" min="-90" max="90" step="0.000001" />
          </div>
          <div className="field">
            <label htmlFor="new-stage-lon">Longitude (optional)</label>
            <input id="new-stage-lon" name="longitude" type="number" min="-180" max="180" step="0.000001" />
          </div>
          <button className="btn field-full" type="submit">Add stage</button>
        </form>
      </div>
    </main>
  );
}
