"use client";

import { useEffect, useState } from "react";
import Icon from "../ui/Icon";
import JourneyResults from "./JourneyResults";
import { fetchJourneyOptions, fetchRoutes, getRouteLocations } from "../../services/routeService";
import { isApiConfigured } from "../../services/api";

export default function JourneyForm({ initialOrigin, initialDestination }) {
  const [origin, setOrigin] = useState(initialOrigin || "");
  const [destination, setDestination] = useState(initialDestination || "");
  const [searched, setSearched] = useState(Boolean(initialOrigin && initialDestination));
  const [locations, setLocations] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(isApiConfigured && Boolean(initialOrigin && initialDestination));
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchRoutes()
      .then((items) => {
        if (active) setLocations(getRouteLocations(items));
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Route locations could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function searchRoutes(from, to) {
    setLoading(true);
    setError("");
    try {
      setRoutes(await fetchJourneyOptions(from, to));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Journey options could not be loaded.");
      setRoutes([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialOrigin || !initialDestination) return undefined;
    let active = true;
    fetchJourneyOptions(initialOrigin, initialDestination)
      .then((items) => {
        if (active) setRoutes(items);
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Journey options could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialDestination, initialOrigin]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (origin.trim().toLocaleLowerCase() === destination.trim().toLocaleLowerCase()) {
      setError("Choose two different places for your journey.");
      setSearched(false);
      return;
    }

    setSearched(true);
    await searchRoutes(origin, destination);
  }

  return (
    <>
      <form className="card detail-card" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="journey-origin">Starting point</label>
            <input
              id="journey-origin"
              list="journey-route-locations"
              maxLength={120}
              placeholder="Enter a starting point"
              required
              value={origin}
              onChange={(event) => setOrigin(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="journey-destination">Destination</label>
            <input
              id="journey-destination"
              list="journey-route-locations"
              maxLength={120}
              placeholder="Enter a destination"
              required
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            />
          </div>
        </div>
        <datalist id="journey-route-locations">
          {locations.map((location) => <option key={location} value={location} />)}
        </datalist>
        {error && <p className="form-hint form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", marginTop: 18 }}>
          <button className="btn" type="submit">
            <Icon name="search" size={17} /> Find route options
          </button>
          <p className="form-hint">{loading ? "Finding route options…" : "Options use reviewed route listings, not live directions."}</p>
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
          {error
            ? <p className="form-error" role="alert">{error}</p>
            : <JourneyResults routes={routes} origin={origin} destination={destination} />}
        </section>
      )}
    </>
  );
}