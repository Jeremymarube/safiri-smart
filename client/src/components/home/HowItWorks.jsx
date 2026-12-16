import Icon from "../ui/Icon";

const steps = [
  {
    icon: "search",
    title: "Find your route",
    description: "Search by route number, stage or destination to see the matatus that can get you there.",
  },
  {
    icon: "mapPin",
    title: "Know what to expect",
    description: "Check common stages, journey times and an illustrative fare range before you leave.",
  },
  {
    icon: "info",
    title: "Stay in the know",
    description: "See community travel updates and share a change that could help the next commuter.",
  },
];

export default function HowItWorks() {
  return (
    <section className="section muted-bg">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="eyebrow"><span className="eyebrow-dot" />Simple by design</span>
            <h2>A better trip starts here</h2>
          </div>
        </div>
        <div className="steps-grid">
          {steps.map((step) => (
            <div className="card step-card" key={step.title}>
              <span className="step-icon"><Icon name={step.icon} /></span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}