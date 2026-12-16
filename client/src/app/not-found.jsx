import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container" style={{ paddingBlock: 90, textAlign: "center" }}>
      <span className="eyebrow"><span className="eyebrow-dot" />Route not found</span>
      <h1 style={{ margin: "16px 0 10px", color: "var(--primary-dark)", fontSize: 38 }}>
        We couldn&apos;t find that page.
      </h1>
      <p className="form-hint" style={{ margin: "0 auto 22px", maxWidth: 460, fontSize: 14 }}>
        The route may have moved, or the address may not be right. Try exploring the route guide instead.
      </p>
      <Link className="btn" href="/routes">Explore routes</Link>
    </main>
  );
}