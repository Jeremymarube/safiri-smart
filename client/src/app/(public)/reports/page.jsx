import ReportForm from "../../../components/reports/ReportForm";

export const metadata = {
  title: "Report an issue",
  description: "Share a Nairobi transport fare, route, disruption or safety update.",
};

export default function ReportsPage() {
  return (
    <main>
      <section className="page-intro">
        <div className="container">
          <span className="eyebrow"><span className="eyebrow-dot" />Help your community</span>
          <h1>Report an issue</h1>
          <p>Share a fare change, route disruption or safety concern. Please leave out personal or sensitive information.</p>
        </div>
      </section>
      <section className="section">
        <div className="container detail-layout">
          <ReportForm />
          <aside className="detail-main">
            <div className="card detail-card">
              <span className="step-icon"><span aria-hidden="true">i</span></span>
              <h2 style={{ marginTop: 18 }}>{process.env.NEXT_PUBLIC_API_URL ? "How submissions work" : "A note about this demo"}</h2>
              <p className="form-hint">
                {process.env.NEXT_PUBLIC_API_URL
                  ? "Submissions are sent to SafiriSmart for review. They are not an emergency service."
                  : "Without a configured backend, submissions are stored only in this browser and are not monitored for emergencies."}
              </p>
            </div>
            <div className="notice">
              For urgent safety concerns, contact the appropriate local authorities directly.
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}