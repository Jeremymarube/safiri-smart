import Link from "next/link";
import Icon from "../ui/Icon";

export default function JourneyResults({ routes, origin, destination }) {
  if (!routes.length) {
    return (
      <div className="empty-state">
        <strong>No direct sample route found</strong>
        Try a nearby stage or browse all Nairobi routes for more options.
        <div style={{ marginTop: 14 }}>
          <Link className="text-link" href="/routes">Browse routes <Icon name="arrowRight" size={15} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="alert-list">
      {routes.map((route) => (
        <article className="card detail-card" key={route.slug}>
          <div className="route-card-top">
            <span className="route-number">Route {route.number}</span>
            <span className="status-pill">Illustrative guide</span>
          </div>
          <h3 style={{ margin: "16px 0 7px", color: "var(--primary-dark)", fontSize: 20 }}>
            {route.name}
          </h3>
          <p className="form-hint">{origin} → {destination} · {route.duration}</p>
          <div className="info-list" style={{ marginTop: 15 }}>
            <div className="info-row">
              <span>Estimated fare range</span>
              <strong>KSh {route.fareMin}–{route.fareMax}</strong>
            </div>
            <div className="info-row">
              <span>Route stages</span>
              <strong>{route.via.join(" · ")}</strong>
            </div>
          </div>
          <Link className="text-link" href={`/routes/${route.slug}`} style={{ marginTop: 16 }}>
            View route details <Icon name="arrowRight" size={15} />
          </Link>
        </article>
      ))}
    </div>
  );
}