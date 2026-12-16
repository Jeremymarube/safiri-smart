"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../ui/Icon";
import { locationOptions } from "../../data/nairobi";

export default function JourneySearch() {
  const router = useRouter();
  const [origin, setOrigin] = useState("CBD / Kencom");
  const [destination, setDestination] = useState("Westlands");

  function handleSubmit(event) {
    event.preventDefault();
    const query = new URLSearchParams({ from: origin, to: destination });
    router.push(`/journey-planner?${query.toString()}`);
  }

  return (
    <form className="search-panel" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="quick-origin">Starting point</label>
        <select
          id="quick-origin"
          value={origin}
          onChange={(event) => setOrigin(event.target.value)}
        >
          {locationOptions.map((location) => <option key={location}>{location}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="quick-destination">Destination</label>
        <select
          id="quick-destination"
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
        >
          {locationOptions.map((location) => <option key={location}>{location}</option>)}
        </select>
      </div>
      <button className="btn" type="submit">
        <Icon name="search" size={17} /> Find a journey
      </button>
    </form>
  );
}