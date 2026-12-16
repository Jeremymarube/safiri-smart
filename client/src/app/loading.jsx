export default function Loading() {
  return (
    <main className="container" aria-live="polite">
      <div className="card" style={{ maxWidth: 520, margin: "80px auto", padding: 28 }}>
        <p className="eyebrow"><span className="eyebrow-dot" />Loading your journey</p>
        <div
          aria-label="Loading"
          role="status"
          style={{
            width: 38,
            height: 38,
            marginTop: 18,
            border: "3px solid var(--line)",
            borderTopColor: "var(--primary)",
            borderRadius: "50%",
            animation: "spin 900ms linear infinite",
          }}
        />
      </div>
    </main>
  );
}