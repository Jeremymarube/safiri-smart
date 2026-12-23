export const metadata = {
  title: "Privacy Policy",
  description: "Learn how SafiriSmart collects, uses, stores, shares, and protects your information.",
};

const sections = [
  {
    title: "Information we collect",
    paragraphs: [
      "When you create an account, we collect your name, email address, and password credential. Passwords are stored as secure password hashes, not readable text. You may also choose to add a profile picture and notification preferences.",
      "When you use SafiriSmart, we store information needed to provide the service, such as saved routes, journey plans, recent searches, and reports you submit. Reports can include the details and location you provide. You may submit a report anonymously.",
      "Our service necessarily processes technical information such as authentication cookies, request data, and service logs to keep the API secure and reliable.",
    ],
  },
  {
    title: "How we use information",
    paragraphs: [
      "We use account information to authenticate you, maintain your profile, and provide your saved travel features. Journey and route information supports your travel planning and helps us operate your account.",
      "We use submitted reports to review and improve community transport information. Notification preferences are stored with your account; SafiriSmart does not currently send notification emails.",
      "We do not use account information for automated decisions that produce legal or similarly significant effects.",
    ],
  },
  {
    title: "Storage and security",
    paragraphs: [
      "SafiriSmart stores account and service data in its PostgreSQL database. Profile pictures are stored as image data with your account. Authentication uses protected, HTTP-only cookies and password hashes.",
      "We apply access controls and reasonable technical safeguards to protect information. No internet service can guarantee absolute security. Please use a unique password and keep your sign-in details confidential.",
      "We retain information for as long as needed to provide the service, meet operational needs, and address legal or security requirements. Deactivation disables account access but retains account data. Deleting your account removes its sign-in and account data; submitted community reports may remain for service integrity with the account association removed.",
    ],
  },
  {
    title: "When information is shared",
    paragraphs: [
      "We do not sell personal information. Information may be accessible to authorized SafiriSmart administrators who operate and support the service. Reports and related transport information may be reviewed by administrators and, where relevant, transport operators to investigate or respond to a report.",
      "We may disclose information when required by law, to protect users or the service, or to investigate abuse. Infrastructure providers may process data on our behalf to host and operate SafiriSmart; they are expected to protect it and use it only to provide those services.",
      "Information you include in a community report may be visible to people who can access that report. Do not include sensitive personal details in report descriptions.",
    ],
  },
  {
    title: "Your choices and rights",
    paragraphs: [
      "You can review and update your name, email address, and profile picture from Profile settings. You can change your password, update notification preferences, or deactivate or delete your account in Account settings.",
      "You may request access to, correction of, or deletion of your personal information, subject to applicable legal and operational obligations. Account deletion is permanent; deactivation is not deletion.",
      "To ask a privacy question or submit a data request, contact the SafiriSmart team through the contact options made available on this service.",
    ],
  },
  {
    title: "Cookies and changes",
    paragraphs: [
      "SafiriSmart uses authentication cookies to keep you signed in and protect account requests. These cookies are necessary for authenticated features. Your light or dark theme choice is stored in your browser.",
      "We may update this policy as the service changes. The date below indicates the latest revision. Continued use after a change means the updated policy applies to future use.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="privacy-page">
      <div className="container privacy-shell">
        <header className="privacy-header">
          <span className="privacy-eyebrow">SAFIRISMART · YOUR INFORMATION</span>
          <h1>Privacy Policy</h1>
          <p>Clear information about what we collect, how we use it, and the choices you have.</p>
          <span className="privacy-updated">Last updated: 22 December 2026</span>
        </header>
        <div className="privacy-layout">
          <aside className="privacy-toc" aria-label="On this page">
            <strong>On this page</strong>
            {sections.map((section, index) => (
              <a href={`#privacy-section-${index + 1}`} key={section.title}>{section.title}</a>
            ))}
          </aside>
          <article className="privacy-content">
            <p className="privacy-intro">
              This policy explains how SafiriSmart handles information when you use our Nairobi travel information and journey-planning service.
            </p>
            {sections.map((section, index) => (
              <section id={`privacy-section-${index + 1}`} key={section.title}>
                <h2>{section.title}</h2>
                {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </section>
            ))}
          </article>
        </div>
      </div>
    </main>
  );
}
