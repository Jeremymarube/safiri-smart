import Icon from "../ui/Icon";

export default function AlertCard({ alert }) {
  return (
    <article className="card alert-card">
      <span className={`alert-icon ${alert.kind === "info" ? "info" : ""}`}>
        <Icon name={alert.kind === "info" ? "info" : "warning"} size={20} />
      </span>
      <div>
        <h3>{alert.title}</h3>
        <p>{alert.description}</p>
        <div className="alert-meta">
          <span>{alert.route}</span>
          <span>{alert.time}</span>
          <span>{alert.category} · {alert.severity}</span>
        </div>
      </div>
      <span className="illustrative"><Icon name="info" size={13} />Published update</span>
    </article>
  );
}