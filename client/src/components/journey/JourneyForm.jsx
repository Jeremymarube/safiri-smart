"use client";

import { useState } from "react";
import Icon from "../ui/Icon";
import JourneyResults from "./JourneyResults";
import { locationOptions } from "../../data/nairobi";
import { findJourneyOptions } from "../../services/routeService";

export default function JourneyForm({ initialOrigin, initialDestination }) {
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState(initialDestination);
  const [searched, setSearched] = useState(Boolean(initialOrigin && initialDestination));
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (origin === destination) {
      setError("Choose two different places for your journey.");
      setSearched(false);
      return;
    }

    setError("");
    setSearched(true);
  }

  const routes = searched ? findJourneyOptions(origin, destination) : [];

  return (
    <>
      <form className="card detail-card" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="journey-origin">Starting point</label>
            <select
              id="journey-origin"
              value={origin}
              onChange={(event) => setOrigin(event.target.value)}
            >
              {locationOptions.map((location) => <option key={location}>{location}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="journey-destination">Destination</label>
            <select
              id="journey-destination"
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            >
              {locationOptions.map((location) => <option key={location}>{location}</option>)}
            </select>
          </div>
        </div>
        {error && <p className="form-hint form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", marginTop: 18 }}>
          <button className="btn" type="submit">
            <Icon name="search" size={17} /> Find route options
          </button>
          <p className="form-hint">Results are based on sample route data; they are not live directions.</p>
        </div>
      </form>

      {searched && (
        <section aria-live="polite" style={{ marginTop: 30 }}>
          <div className="section-heading">
            <div>
              <span className="eyebrow"><span className="eyebrow-dot" />Your trip</span>
              <h2>{origin} <span aria-hidden="true">→</span> {destination}</h2>
            </div>
          </div>
          <JourneyResults routes={routes} origin={origin} destination={destination} />
        </section>
      )}
    </>
  );
}