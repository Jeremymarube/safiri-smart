"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "../ui/Icon";

export default function JourneySearch() {
  const router = useRouter();
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const query = new URLSearchParams({ from: origin, to: destination });
    router.push(`/journey-planner?${query.toString()}`);
  }

  return (
    <form className="search-panel" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="quick-origin">Starting point</label>
        <input
          id="quick-origin"
          maxLength={120}
          placeholder="Enter a starting point"
          required
          value={origin}
          onChange={(event) => setOrigin(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="quick-destination">Destination</label>
        <input
          id="quick-destination"
          maxLength={120}
          placeholder="Enter a destination"
          required
          value={destination}
          onChange={(event) => setDestination(event.target.value)}
        />
      </div>
      <button className="btn" type="submit">
        <Icon name="search" size={17} /> Find a journey
      </button>
    </form>
  );
}