import Link from "next/link";
import Icon from "../ui/Icon";

export default function RouteCard({ route }) {
  return (
    <Link className="card route-card" href={`/routes/${route.slug}`}>
      <div className="route-card-top">
        <span className="route-number">{route.number}</span>
        <span className="status-pill">Reviewed listing</span>
      </div>
      <h3>{route.name}</h3>
      <p>Via {route.via.slice(1, -1).join(" · ") || route.via[1]}</p>
      <div className="route-card-bottom">
        <span>
          <strong>{route.fareMin > 0 && route.fareMax > 0 ? `KSh ${route.fareMin}–${route.fareMax}` : "Fare unavailable"}</strong>
          {route.fareMin > 0 && route.fareMax > 0 ? " reviewed estimate" : ""}
        </span>
        <span className="text-link"><Icon name="arrowRight" size={16} /></span>
      </div>
    </Link>
  );
}