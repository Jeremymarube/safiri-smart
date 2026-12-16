import Link from "next/link";
import Icon from "../ui/Icon";
import RouteCard from "../routes/RouteCard";

export default function PopularRoutes({ routes }) {
  return (
    <section className="section">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow"><span className="eyebrow-dot" />Start somewhere</span>
            <h2>Popular around Nairobi</h2>
            <p>Common routes to help you get your bearings. Fares are estimates, not fixed prices.</p>
          </div>
          <Link className="text-link" href="/routes">
            Browse all routes <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <div className="route-grid">
          {routes.map((route) => <RouteCard key={route.slug} route={route} />)}
        </div>
      </div>
    </section>
  );
}