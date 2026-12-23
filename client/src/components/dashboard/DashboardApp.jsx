"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "../layout/ThemeToggle";
import BackButton from "../navigation/BackButton";
import AccountSettings from "./AccountSettings";
import AdminFareReview from "./AdminFareReview";
import ProfileSettings from "./ProfileSettings";
import { apiRequest, isApiConfigured } from "../../services/api";

const WORKSPACES = {
  passenger: {
    name: "Passenger",
    workspace: "My travel",
    person: "Signed out",
    initials: "SS",
    roleLabel: "Passenger",
    nav: [
      ["overview", "Overview", "grid"],
      ["journeys", "Journey history", "route"],
      ["saved", "Saved routes", "bookmark"],
      ["alerts", "Travel alerts", "bell"],
      ["searches", "Recent searches", "search"],
      ["reports", "My reports", "flag"],
      ["profile", "Profile settings", "users"],
      ["settings", "Account settings", "settings"],
    ],
  },
  admin: {
    name: "Administrator",
    workspace: "Platform admin",
    person: "Signed out",
    initials: "SS",
    roleLabel: "Platform admin",
    nav: [
      ["overview", "Overview", "grid"],
      ["users", "Users", "users"],
      ["routes", "Routes & stages", "map"],
      ["submissions", "Route submissions", "send"],
      ["fares", "Fare verification", "wallet"],
      ["operators", "Operators", "bus"],
      ["reports", "Report moderation", "flag"],
      ["alerts", "Travel alerts", "bell"],
      ["analytics", "Analytics", "chart"],
    ],
  },
  operator: {
    name: "Transport operator",
    workspace: "Operator portal",
    person: "Signed out",
    initials: "SS",
    roleLabel: "Transport operator",
    nav: [
      ["overview", "Overview", "grid"],
      ["routes", "My routes", "map"],
      ["fares", "Fare updates", "wallet"],
      ["operations", "Operating info", "clock"],
      ["reports", "Passenger reports", "flag"],
      ["submissions", "My submissions", "send"],
    ],
  },
};

const INITIAL_TABLES = {
  passenger: {
    journeys: {
      title: "Journey history",
      description: "A record of the trips you have planned with SafiriSmart.",
      columns: [["journey", "Journey"], ["date", "Travel date"], ["fare", "Fare"], ["status", "Status"]],
      action: "View trip",
      rows: [],
    },
    saved: {
      title: "Saved routes",
      description: "Your regular journeys, ready to plan again.",
      columns: [["route", "Route"], ["stages", "Key stages"], ["fare", "Typical fare"], ["updated", "Last checked"]],
      action: "Plan trip",
      rows: [],
    },
    alerts: {
      title: "Travel alerts",
      description: "Community updates that may affect your regular routes.",
      columns: [["alert", "Update"], ["route", "Area"], ["time", "Reported"], ["status", "Priority"]],
      action: "View alert",
      rows: [],
    },
    searches: {
      title: "Recent searches",
      description: "Pick up where you left off with your recent journey plans.",
      columns: [["journey", "Search"], ["searched", "Searched"], ["options", "Options"], ["fare", "From"]],
      action: "Search again",
      rows: [],
    },
    reports: {
      title: "My reports",
      description: "Follow the community reports you have shared.",
      columns: [["issue", "Report"], ["location", "Location"], ["details", "Details"], ["submitted", "Submitted"], ["status", "Status"]],
      action: "View report",
      rows: [],
    },
  },
  admin: {
    users: {
      title: "User management",
      description: "Review passenger accounts and workspace access.",
      columns: [["name", "User"], ["email", "Email"], ["joined", "Joined"], ["status", "Status"]],
      action: "Manage",
      rows: [],
    },
    routes: {
      title: "Routes & stages",
      description: "Keep route coverage and public stage information up to date.",
      columns: [["route", "Route"], ["stages", "Stages"], ["operator", "Primary operator"], ["verification_status", "Data verification"], ["status", "Status"]],
      action: "Edit route",
      rows: [],
    },
    submissions: {
      title: "Route submissions",
      description: "Review operator-submitted route additions and changes.",
      columns: [["submission", "Route"], ["type", "Submission type"], ["operator", "Operator"], ["submitted", "Submitted"], ["status", "Status"]],
      action: "Approve",
      rows: [],
    },
    fares: {
      title: "Fare verification",
      description: "Compare operator-submitted fares with community reports.",
      columns: [["route", "Route"], ["operator", "Operator"], ["fare", "Proposed fare"], ["submitted", "Submitted"], ["status", "Status"]],
      action: "Verify",
      rows: [],
    },
    operators: {
      title: "Operator management",
      description: "Manage Sacco profiles, verification and route coverage.",
      columns: [["operator", "Operator"], ["routes", "Routes"], ["contact", "Contact"], ["status", "Verification"]],
      action: "Review",
      rows: [],
    },
    reports: {
      title: "Report moderation",
      description: "Review community reports before they are shared with travellers.",
      columns: [["issue", "Report"], ["location", "Location"], ["reporter", "Submitted by"], ["submitted", "Received"], ["status", "Status"]],
      action: "Review",
      rows: [],
    },
    alerts: {
      title: "Travel alerts",
      description: "Publish or update verified service information for passengers.",
      columns: [["alert", "Alert"], ["area", "Affected area"], ["published", "Published"], ["status", "Status"]],
      action: "Edit alert",
      rows: [],
    },
    analytics: {
      title: "Platform analytics",
      description: "A snapshot of searches, route coverage and community activity.",
      columns: [["metric", "Metric"], ["thisWeek", "This week"], ["lastWeek", "Last week"], ["change", "Change"]],
      action: "View details",
      rows: [],
    },
  },
  operator: {
    routes: {
      title: "My routes",
      description: "Manage the routes and stages served by your Sacco.",
      columns: [["route", "Route"], ["stages", "Stages"], ["service", "Service hours"], ["status", "Status"]],
      action: "Manage stages",
      rows: [],
    },
    fares: {
      title: "Fare updates",
      description: "Submit fare changes for review before they appear to passengers.",
      columns: [["route", "Route"], ["currentFare", "Current fare"], ["proposedFare", "Proposed fare"], ["submitted", "Submitted"], ["status", "Status"]],
      action: "Edit submission",
      rows: [],
    },
    operations: {
      title: "Operating information",
      description: "Share service hours, disruptions and passenger guidance.",
      columns: [["item", "Information"], ["route", "Route"], ["updated", "Last updated"], ["status", "Status"]],
      action: "Update info",
      rows: [],
    },
    reports: {
      title: "Passenger reports",
      description: "Respond to passenger feedback about services on your routes.",
      columns: [["issue", "Report"], ["route", "Route"], ["received", "Received"], ["status", "Status"]],
      action: "Respond",
      rows: [],
    },
    submissions: {
      title: "My submissions",
      description: "Track the updates you have sent to the SafiriSmart team.",
      columns: [["submission", "Submission"], ["type", "Type"], ["sent", "Submitted"], ["status", "Review status"]],
      action: "View submission",
      rows: [],
    },
  },
};

const FORMS = {
  passenger: {
    reports: [
      ["report_type", "Report type", "select", ["fare", "disruption", "safety", "other"]],
      ["location", "Stage or location", "text"],
      ["details", "What happened?", "textarea"],
    ],
  },
  admin: {
    users: [["name", "Full name", "text"], ["email", "Email address", "email"], ["password", "Temporary password (12+ characters)", "password"]],
    routes: [["route_number", "Route number", "text"], ["name", "Route name", "text"], ["origin", "Starting point", "text"], ["destination", "Destination", "text"], ["stages", "Stages (comma-separated)", "textarea"]],
    fares: [["route_id", "Route ID", "number"], ["min_fare", "Minimum fare (KES)", "number"], ["max_fare", "Maximum fare (KES)", "number"], ["note", "Review note", "text"]],
    operators: [["name", "Account holder", "text"], ["email", "Contact email", "email"], ["password", "Temporary password (12+ characters)", "password"], ["operator_name", "Operator / Sacco name", "text"], ["license_number", "License number", "text"]],
    alerts: [["title", "Alert title", "text"], ["description", "Details", "textarea"], ["area", "Affected area", "text"], ["severity", "Severity", "select", ["information", "moderate", "high"]]],
  },
  operator: {
    routes: [["route_number", "Route number", "text"], ["name", "Route name", "text"], ["origin", "Starting point", "text"], ["destination", "Destination", "text"], ["stages", "Stages (comma-separated)", "textarea"]],
    fares: [["route_id", "Route ID", "number"], ["min_fare", "Minimum fare (KES)", "number"], ["max_fare", "Maximum fare (KES)", "number"], ["note", "Fare note", "text"]],
    operations: [["title", "Update title", "text"], ["details", "Passenger information", "textarea"], ["route_id", "Route ID", "number"], ["service_hours", "Service hours", "text"]],
    submissions: [["route_id", "Route ID", "number"], ["route_number", "Updated route number (optional)", "text"], ["name", "Updated route name (optional)", "text"], ["origin", "Updated origin (optional)", "text"], ["destination", "Updated destination (optional)", "text"], ["stages", "Replacement stages (comma-separated, optional)", "textarea"]],
  },
};

const EMPTY_OVERVIEW = {
  title: "Workspace overview",
  intro: "Live overview data is not available.",
  stats: [],
  activityTitle: "Recent activity",
  activity: [],
};
const EMPTY_TABLE = { title: "", description: "", columns: [], action: "", rows: [] };
const DIALOG_TITLES = {
  passenger: { reports: "Share a travel report" },
  admin: {
    users: "Add a user",
    routes: "Add a route",
    fares: "Add a fare update",
    operators: "Add an operator",
    alerts: "Create a travel alert",
  },
  operator: {
    routes: "Add a route",
    fares: "Submit a fare update",
    operations: "Add operating information",
    submissions: "Submit an update",
  },
};
const PAGE_META = {
  journeys: ["Journey history", "Your recent trips and saved journey details."],
  saved: ["Saved routes", "The routes you travel most, all in one place."],
  alerts: ["Travel alerts", "Stay up to date with community travel information."],
  searches: ["Recent searches", "Your recently planned journeys."],
  reports: ["Submitted reports", "Track and manage the updates you've shared."],
  settings: ["Account settings", "Update your personal account details."],
  profile: ["Profile settings", "Manage your profile picture and personal information."],
  users: ["User management", "Review accounts and manage access across the platform."],
  routes: ["Routes & stages", "Keep route and stage information accurate and useful."],
  fares: ["Fare verification", "Review fare updates and help passengers travel with confidence."],
  operators: ["Operator management", "Manage operator profiles and service verification."],
  analytics: ["Platform analytics", "Explore service performance across SafiriSmart."],
  operations: ["Operating information", "Keep service hours and passenger guidance up to date."],
  submissions: ["My submissions", "Track the updates you have shared with SafiriSmart."],
};

function Glyph({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    route: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="19" r="2" /><path d="M8 5h4a3 3 0 0 1 3 3v8a3 3 0 0 0 3 3M6 7v10a2 2 0 0 0 2 2h8" /></>,
    bookmark: <path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-4-6 4V4.8Z" />,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    flag: <><path d="M5 21V5" /><path d="M5 5c5-4 9 4 14 0v10c-5 4-9-4-14 0" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15m6-12v15" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18m-5 5h2" /><path d="M7 5V3h10v2" /></>,
    bus: <><path d="M5 17h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2Z" /><path d="M7 17v2m10-2v2M3 11h18M8 6V4h8v2M7 14h.01M17 14h.01" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    sparkle: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 14 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {paths[name] || paths.grid}
    </svg>
  );
}

function Status({ children }) {
  const tone = /pending|review|attention|response|draft/i.test(children)
    ? "pending"
    : /active|approved|published|verified|completed|resolved|live|clear/i.test(children)
      ? "good"
      : "neutral";
  return <span className={`dash-status dash-status-${tone}`}><span />{children}</span>;
}

function DashboardOverview({ role, onNavigate, overview }) {
  const data = overview
    ? {
        title: overview.title,
        intro: overview.intro,
        stats: overview.stats.map(({ label, value, note, icon }) => [label, value, note, icon]),
        activityTitle: overview.activity_title,
        activity: overview.activity.map(({ title, detail, time, icon }) => [title, detail, time, icon]),
      }
    : EMPTY_OVERVIEW;
  return (
    <>
      <section className="dash-welcome">
        <div>
          <div className="dash-eyebrow"><span className="dash-eyebrow-dot" /> {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase()}</div>
          <h1>{data.title}</h1>
          <p>{data.intro}</p>
        </div>
        <div className="dash-welcome-mark"><Glyph name="sparkle" size={29} /></div>
      </section>
      <section className="dash-stat-grid" aria-label="Workspace summary">
        {data.stats.map(([label, value, note, icon], index) => (
          <article className="dash-card dash-stat-card" key={label}>
            <div className={`dash-stat-icon dash-stat-icon-${index}`}><Glyph name={icon} size={19} /></div>
            <span className="dash-stat-label">{label}</span>
            <strong>{value}</strong>
            <span className="dash-stat-note">{note}</span>
          </article>
        ))}
      </section>
      {role === "admin" && (
        <section className="dash-card dash-approval-queue" aria-labelledby="approval-queue-title">
          <div className="dash-section-heading">
            <div>
              <h2 id="approval-queue-title">Pending approvals</h2>
              <p>New operator sign-ups, routes, and fares appear here. Counts refresh automatically.</p>
            </div>
          </div>
          <div className="dash-approval-grid">
            {[
              ["operators", "New operator sign-ups"],
              ["routes", "Routes awaiting review"],
              ["submissions", "Route updates to review"],
              ["fares", "Fare submissions"],
            ].map(([section, label]) => {
              const count = Number(data.stats.find(([statLabel]) => statLabel === label)?.[1] || 0);
              return (
                <button
                  aria-label={`${label}: ${count} pending`}
                  className="dash-approval-link"
                  key={section}
                  onClick={() => onNavigate(section)}
                  type="button"
                >
                  <span>{label}</span>
                  <strong>{count}</strong>
                  <small>{count === 1 ? "item awaiting review" : "items awaiting review"}</small>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="dash-overview-grid">
        <section className="dash-card dash-activity-card">
          <div className="dash-section-heading">
            <div><h2>{data.activityTitle}</h2><p>Latest updates from your SafiriSmart workspace</p></div>
            <button type="button" className="dash-link-button" onClick={() => onNavigate(role === "passenger" ? "alerts" : role === "admin" ? "reports" : "reports")}>See all <Glyph name="arrow" size={15} /></button>
          </div>
          <div className="dash-activity-list">
            {data.activity.map(([title, detail, time, icon], index) => (
              <div className="dash-activity-item" key={title}>
                <span className={`dash-activity-icon dash-activity-${icon}`}><Glyph name={icon} size={16} /></span>
                <div className="dash-activity-copy"><strong>{title}</strong><span>{detail}</span></div>
                <time>{time}</time>
                {index < data.activity.length - 1 && <span className="dash-activity-divider" />}
              </div>
            ))}
          </div>
        </section>
        <section className="dash-card dash-chart-card">
          <div className="dash-section-heading">
            <div><h2>{overview ? "Activity insights" : role === "passenger" ? "Your travel activity" : role === "admin" ? "Platform activity" : "Route engagement"}</h2><p>{overview ? "Usage trends will appear as time-series data becomes available." : "Journey searches over the last 12 days"}</p></div>
            {!overview && <span className="dash-chart-period">12 days</span>}
          </div>
          <div className="empty-state"><strong>Trend data is not available yet</strong>Current totals and operational queues are shown above.</div>
        </section>
      </div>
      <section className="dash-quick-section">
        <div className="dash-section-heading"><div><h2>Quick access</h2><p>Jump into the tools you use most.</p></div></div>
        <div className="dash-quick-grid">
          {WORKSPACES[role].nav.filter(([id]) => id !== "overview").slice(0, 4).map(([id, label, icon]) => (
            <button type="button" className="dash-card dash-quick-card" key={id} onClick={() => onNavigate(id)}>
              <span className="dash-quick-icon"><Glyph name={icon} /></span><span><strong>{label}</strong><small>Open workspace</small></span><Glyph name="arrow" size={16} />
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function DataTable({ table, rows, onAction, onRemove, onReject, getActionLabel }) {
  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead><tr>{table.columns.map(([key, label]) => <th key={key}>{label}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((row, index) => {
            const actionLabel = getActionLabel(row);
            return (
              <tr key={`${row[table.columns[0][0]]}-${index}`}>
                {table.columns.map(([key]) => (
                  <td key={key}>{key === "status" || key === "priority" ? <Status>{row[key]}</Status> : <span className={key === table.columns[0][0] ? "dash-primary-cell" : ""}>{row[key] || "—"}</span>}</td>
                ))}
                <td>
                  {actionLabel && <button className="dash-row-action" type="button" onClick={() => onAction(index)}>{actionLabel}<Glyph name="arrow" size={14} /></button>}
                  {onReject && <button className="dash-row-action" type="button" onClick={() => onReject(index)}>Reject</button>}
                  {onRemove && <button className="dash-row-action" type="button" onClick={() => onRemove(index)}>Remove</button>}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && <tr><td className="dash-empty-cell" colSpan={table.columns.length + 1}>No results found. Try a different search.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function DashboardApp({ role, initialSection = "overview" }) {
  const router = useRouter();
  const [active, setActive] = useState(initialSection);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [submissionRouteId, setSubmissionRouteId] = useState("");
  const [tables, setTables] = useState(() => JSON.parse(JSON.stringify(INITIAL_TABLES[role])));
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(isApiConfigured);
  const [loadError, setLoadError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const workspace = WORKSPACES[role];
  const table = tables[active] || EMPTY_TABLE;
  const formFields = FORMS[role][active];
  const pageMeta = PAGE_META[active];
  const visibleRows = useMemo(() => {
    if (!table) return [];
    const needle = query.trim().toLowerCase();
    return table.rows.filter((row) => {
      const matchesQuery = !needle || Object.values(row).some((value) => String(value).toLowerCase().includes(needle));
      const matchesStatus = statusFilter === "all" || row.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [query, statusFilter, table]);

  const applyDashboard = useCallback((data) => {
    setDashboard(data);
    setTables((current) => Object.fromEntries(
      Object.entries(current).map(([section, existing]) => [
        section,
        data.tables?.[section]
          ? { ...existing, rows: data.tables[section] }
          : { ...existing, rows: [] },
      ]),
    ));
  }, []);

  const refreshDashboard = useCallback(async () => {
    const data = await apiRequest(`/api/v1/dashboards/${role}`);
    applyDashboard(data);
    return data;
  }, [applyDashboard, role]);

  useEffect(() => {
    if (!isApiConfigured) return;
    let active = true;
    apiRequest(`/api/v1/dashboards/${role}`)
      .then((data) => {
        if (active) applyDashboard(data);
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadError(requestError instanceof Error ? requestError.message : "Dashboard access could not be verified.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyDashboard, role]);

  useEffect(() => {
    if (role !== "admin" || !isApiConfigured) return undefined;
    let active = true;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      refreshDashboard()
        .then(() => {
          if (active) setRefreshError("");
        })
        .catch(() => {
          if (active) setRefreshError("Live approvals could not be refreshed. The displayed queue may be stale.");
        });
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [refreshDashboard, role]);

  const accountName = dashboard?.user?.name || workspace.person;
  const accountInitials = accountName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const accountRoleLabel = isApiConfigured && dashboard && role === "operator" && dashboard.operator_status !== "approved"
    ? "Pending verification"
    : workspace.roleLabel;
  const statistic = (label, fallback) =>
    dashboard?.overview?.stats?.find((item) => item.label === label)?.value ?? fallback;
  const pendingNavCount = (section) => {
    const labels = {
      operators: "New operator sign-ups",
      routes: "Routes awaiting review",
      submissions: "Route updates to review",
      fares: "Fare submissions",
      reports: "Reports to review",
    };
    return Number(statistic(labels[section], 0)) || 0;
  };

  function navigate(id) {
    setActive(id);
    setQuery("");
    setStatusFilter("all");
    setMobileOpen(false);
  }

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  async function handleRowAction(index) {
    const row = visibleRows[index];
    if (!row) return;
    if (isApiConfigured) {
      if (role === "admin" && active === "routes") {
        router.push(`/admin/routes/${row.route_id}`);
        return;
      }
      if (role === "operator" && active === "routes") {
        setSubmissionRouteId(String(row.route_id));
        navigate("submissions");
        setModalOpen(true);
        return;
      }
      if (role === "passenger" && active === "journeys") {
        router.push(`/journey-planner?from=${encodeURIComponent(row.journey.split(" → ")[0])}&to=${encodeURIComponent(row.journey.split(" → ")[1])}`);
        return;
      }
      if (role === "passenger" && active === "saved") {
        if (!row.route_slug) {
          notify("This saved route is not available for planning.");
          return;
        }
        router.push(`/routes/${encodeURIComponent(row.route_slug)}`);
        return;
      }
      if (role === "passenger" && active === "searches") {
        const [origin, destination] = row.journey.split(" → ");
        router.push(`/journey-planner?from=${encodeURIComponent(origin)}&to=${encodeURIComponent(destination)}`);
        return;
      }
      let action;
      if (role === "passenger" && active === "reports" && row.status === "Needs review") {
        action = [`/api/v1/reports/${row.report_id}`, "DELETE"];
      } else if (role === "admin" && active === "submissions") {
        action = [
          `/api/v1/admin/route-submissions/${row.submission_id}/review`,
          "PATCH",
          { status: "approved" },
        ];
      } else if (role === "admin" && active === "users") {
        action = [`/api/v1/admin/users/${row.user_id}`, "PATCH", { is_active: row.status !== "Active" }];
      } else if (role === "admin" && active === "fares") {
        action = [`/api/v1/admin/fares/${row.fare_id}/review`, "PATCH", { status: row.status === "Approved" ? "rejected" : "approved" }];
      } else if (role === "admin" && active === "operators") {
        action = [`/api/v1/admin/operators/${row.operator_id}/review`, "PATCH", { status: row.status === "Approved" ? "rejected" : "approved" }];
      } else if (role === "admin" && active === "reports") {
        action = [`/api/v1/admin/reports/${row.report_id}`, "PATCH", { moderation_status: row.status === "Resolved" ? "in_review" : "resolved" }];
      } else if (role === "admin" && active === "alerts") {
        action = [`/api/v1/admin/alerts/${row.alert_id}`, "PATCH", { status: row.status === "Live" ? "archived" : "live" }];
      } else if (role === "operator" && active === "reports") {
        const response = window.prompt("Write a response for this passenger report:");
        if (response === null) return;
        action = [`/api/v1/operator/reports/${row.report_id}`, "PATCH", { operator_response: response }];
      } else if (role === "operator" && active === "submissions" && row.status === "Pending") {
        action = [`/api/v1/operator/route-submissions/${row.submission_id}`, "DELETE"];
      } else if (role === "operator" && active === "submissions") {
        notify("Only pending submissions can be withdrawn.");
        return;
      }

      if (!action) {
        notify("No change is available for this record.");
        return;
      }
      try {
        await apiRequest(action[0], {
          method: action[1],
          ...(action[2] ? { body: JSON.stringify(action[2]) } : {}),
        });
        await refreshDashboard();
        notify("The SafiriSmart record was updated.");
      } catch (requestError) {
        notify(requestError instanceof Error ? requestError.message : "The update failed.");
      }
      return;
    }
    notify("Connect to the SafiriSmart API to use dashboard actions.");
  }

  async function handleRowRemove(index) {
    const row = visibleRows[index];
    if (!row || !isApiConfigured) return;
    const path = role === "passenger" && active === "saved"
      ? `/api/v1/saved-routes/${row.saved_route_id}`
      : role === "passenger" && active === "journeys"
        ? `/api/v1/journeys/${row.journey_id}`
        : null;
    if (!path) return;
    try {
      await apiRequest(path, { method: "DELETE" });
      await refreshDashboard();
      notify("Record removed from your account.");
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : "The record could not be removed.");
    }
  }

  async function handleRouteSubmissionReject(index) {
    const row = visibleRows[index];
    if (!row || !isApiConfigured) return;
    try {
      await apiRequest(`/api/v1/admin/route-submissions/${row.submission_id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status: "rejected" }),
      });
      await refreshDashboard();
      notify("Route submission rejected.");
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : "Route submission could not be rejected.");
    }
  }

  function rowActionLabel(row) {
    if (role === "passenger") {
      if (active === "journeys") return "Plan again";
      if (active === "saved") return "Open route";
      if (active === "searches") return "Search again";
      if (active === "reports" && row.status === "Needs review") return "Withdraw";
      return null;
    }
    if (role === "admin") {
      if (active === "users") return row.status === "Active" ? "Suspend" : "Activate";
      if (active === "routes") return "Manage";
      if (active === "submissions") return "Approve";
      if (active === "fares") return row.status === "Pending" ? "Approve" : "Review";
      if (active === "operators") return row.status === "Pending" ? "Review" : "Change status";
      if (active === "reports") return row.status === "Resolved" ? "Reopen" : "Resolve";
      if (active === "alerts") return row.status === "Live" ? "Archive" : "Publish";
      return null;
    }
    if (role === "operator") {
      if (active === "routes" && row.status === "Approved") return "Submit update";
      if (active === "reports") return "Respond";
      if (active === "submissions" && row.status === "Pending") return "Withdraw";
      return null;
    }
    return null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (!isApiConfigured) {
      notify("Set NEXT_PUBLIC_API_URL before submitting workspace updates.");
      return;
    }
    try {
        const stages = values.stages
          ? values.stages.split(",").map((name) => name.trim()).filter(Boolean)
          : [];
        if (role === "passenger") {
          const type = values.report_type;
          await apiRequest("/api/v1/reports", {
            method: "POST",
            body: JSON.stringify({
              report_type: type,
              location: values.location,
              details: values.details,
            }),
          });
        } else if (role === "admin" && active === "users") {
          await apiRequest("/api/v1/admin/users", {
            method: "POST",
            body: JSON.stringify({ ...values, role: "passenger" }),
          });
        } else if (role === "admin" && active === "operators") {
          await apiRequest("/api/v1/admin/users", {
            method: "POST",
            body: JSON.stringify({ ...values, role: "operator" }),
          });
        } else if (role === "admin" && active === "routes") {
          await apiRequest("/api/v1/routes", {
            method: "POST",
            body: JSON.stringify({ ...values, stages: stages.map((name) => ({ name })) }),
          });
        } else if (role === "admin" && active === "fares") {
          await apiRequest(`/api/v1/routes/${values.route_id}/fares`, {
            method: "POST",
            body: JSON.stringify(values),
          });
        } else if (role === "admin" && active === "alerts") {
          await apiRequest("/api/v1/alerts", {
            method: "POST",
            body: JSON.stringify(values),
          });
        } else if (role === "operator" && active === "routes") {
          await apiRequest("/api/v1/routes", {
            method: "POST",
            body: JSON.stringify({ ...values, stages: stages.map((name) => ({ name })) }),
          });
        } else if (role === "operator" && active === "fares") {
          await apiRequest("/api/v1/operator/fare-updates", {
            method: "POST",
            body: JSON.stringify(values),
          });
        } else if (role === "operator" && active === "operations") {
          await apiRequest("/api/v1/operator/operating-updates", {
            method: "POST",
            body: JSON.stringify({
              ...values,
              route_id: values.route_id ? Number(values.route_id) : undefined,
            }),
          });
      } else if (role === "operator" && active === "submissions") {
        const changes = Object.fromEntries(
          ["route_number", "name", "origin", "destination"]
            .filter((key) => values[key]?.trim())
            .map((key) => [key, values[key].trim()]),
        );
          if (stages.length) changes.stages = stages;
        if (Object.keys(changes).length === 0) {
          throw new Error("Enter at least one route field or stage update.");
        }
          await apiRequest("/api/v1/operator/route-submissions", {
            method: "POST",
            body: JSON.stringify({
              submission_type: "update",
              route_id: Number(values.route_id),
              changes,
            }),
          });
        }
      await refreshDashboard();
      setModalOpen(false);
      setSubmissionRouteId("");
      notify("Your update was submitted to SafiriSmart.");
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : "Your update could not be submitted.");
    }
  }

  return (
    <main className="dash-app">
      <aside className={`dash-sidebar${mobileOpen ? " dash-sidebar-open" : ""}`}>
        <Link className="dash-brand" href="/" aria-label="SafiriSmart home">
          <span className="dash-brand-mark"><Glyph name="route" size={19} /></span>
          <span>Safiri<span>Smart</span></span>
        </Link>
        <div className="dash-workspace-label">YOUR WORKSPACE</div>
        <div className="dash-workspace-card">
          <span className="dash-workspace-icon"><Glyph name={role === "passenger" ? "route" : role === "admin" ? "grid" : "bus"} size={17} /></span>
          <span><strong>{workspace.workspace}</strong><small>{workspace.roleLabel}</small></span>
          <span className="dash-workspace-chevron">⌄</span>
        </div>
        <nav className="dash-navigation" aria-label={`${workspace.name} navigation`}>
          <div className="dash-nav-caption">MENU</div>
          {workspace.nav.map(([id, label, icon]) => (
            <button className={`dash-nav-link${active === id ? " is-active" : ""}`} type="button" key={id} aria-current={active === id ? "page" : undefined} onClick={() => navigate(id)}>
              <Glyph name={icon} size={18} /><span>{label}</span>
              {role === "admin" && pendingNavCount(id) > 0 && <span className="dash-nav-count">{pendingNavCount(id)}</span>}
              {role === "operator" && id === "reports" && statistic("Passenger reports", 0) > 0 && <span className="dash-nav-count">{statistic("Passenger reports", 0)}</span>}
            </button>
          ))}
        </nav>
        <div className="dash-sidebar-bottom">
          <div className="dash-demo-note"><span className="dash-demo-dot" /><span><strong>{dashboard ? "Live workspace" : "API workspace"}</strong><small>{dashboard ? "Role-authorized data" : "Sign in to load data"}</small></span></div>
          <div className="dash-profile">
            <span className="dash-avatar">{accountInitials}</span>
              <span className="dash-profile-name"><strong>{accountName}</strong><small>{accountRoleLabel}</small></span>
              <button type="button" className="dash-profile-more" aria-label="Sign out" onClick={async () => {
                if (!isApiConfigured) {
                  notify("Sign out is available when backend authentication is configured.");
                  return;
                }
                try {
                  await apiRequest("/api/v1/auth/logout", { method: "POST" });
                  router.push("/login");
                } catch (logoutError) {
                  notify(logoutError instanceof Error ? logoutError.message : "Sign out failed.");
                }
              }}>↪</button>
          </div>
        </div>
      </aside>
      {mobileOpen && <button className="dash-scrim" type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <section className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar-left">
            <button className="dash-menu-toggle" type="button" aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}><Glyph name={mobileOpen ? "close" : "menu"} size={20} /></button>
            <BackButton fallbackHref={initialSection === "overview" ? "/" : `/${role}/dashboard`} />
            <div className="dash-breadcrumb"><span>Workspace</span><span>/</span><strong>{active === "overview" ? "Overview" : workspace.nav.find(([id]) => id === active)?.[1]}</strong></div>
          </div>
          <div className="dash-topbar-actions">
            <label className="dash-search"><Glyph name="search" size={17} /><input type="search" placeholder="Search this workspace" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search current workspace" /></label>
            <button className="dash-notifications" type="button" aria-label="View updates" onClick={() => navigate(role === "passenger" ? "alerts" : role === "admin" ? "alerts" : "reports")}><Glyph name="bell" size={18} /><span /></button>
            <ThemeToggle />
            <span className="dash-top-avatar" aria-label={accountName}>{accountInitials}</span>
          </div>
        </header>
        <div className="dash-content">
          {refreshError && <p className="form-error" role="alert">{refreshError}</p>}
          {!isApiConfigured ? (
            <div className="card detail-card" role="alert">
              <h1>SafiriSmart API is not configured</h1>
              <p>Set NEXT_PUBLIC_API_URL and restart the Next.js development server to load secure, database-backed workspace data.</p>
            </div>
          ) : loading ? (
            <div className="card detail-card" role="status">Loading your secure workspace…</div>
          ) : loadError ? (
            <div className="card detail-card" role="alert">
              <h1>Dashboard unavailable</h1>
              <p>{loadError}</p>
              <Link className="btn" href="/login">Sign in to continue</Link>
            </div>
          ) : active === "overview" ? (
            <>
              {dashboard?.operator_status && dashboard.operator_status !== "approved" && (
                <div className="notice" role="status">{dashboard.message || "Your operator account is awaiting approval."}</div>
              )}
              <DashboardOverview role={role} onNavigate={navigate} overview={dashboard?.overview} />
              {role === "operator" && dashboard?.user?.operator && (
                <section className="dash-card detail-card" aria-labelledby="operator-profile-title">
                  <h2 id="operator-profile-title">Operator profile</h2>
                  <div className="info-list">
                    <div className="info-row"><span>Operator</span><strong>{dashboard.user.operator.name}</strong></div>
                    <div className="info-row"><span>License reference</span><strong>{dashboard.user.operator.license_number}</strong></div>
                    <div className="info-row"><span>Review status</span><strong>{dashboard.user.operator.approval_status}</strong></div>
                  </div>
                </section>
              )}
            </>
          ) : role === "passenger" && active === "settings" ? (
            <>
              <div className="dash-page-heading">
                <div><div className="dash-eyebrow"><span className="dash-eyebrow-dot" /> PASSENGER WORKSPACE</div><h1>Account settings</h1><p>Manage your notification preferences, security, and account access.</p></div>
                <Link className="account-secondary-button" href="/passenger/profile">Profile settings</Link>
              </div>
              <AccountSettings
                user={dashboard.user}
                onUpdated={(user) => setDashboard((current) => ({ ...current, user }))}
              />
            </>
          ) : role === "passenger" && active === "profile" ? (
            <>
              <div className="dash-page-heading">
                <div><div className="dash-eyebrow"><span className="dash-eyebrow-dot" /> PASSENGER WORKSPACE</div><h1>Profile settings</h1><p>Manage your profile picture and personal information.</p></div>
                <Link className="account-secondary-button" href="/passenger/settings">Account settings</Link>
              </div>
              <ProfileSettings
                user={dashboard.user}
                onUpdated={(user) => setDashboard((current) => ({ ...current, user }))}
              />
            </>
          ) : (
            <>
              <div className="dash-page-heading">
                <div><div className="dash-eyebrow"><span className="dash-eyebrow-dot" /> {workspace.name.toUpperCase()} WORKSPACE</div><h1>{table?.title || pageMeta?.[0]}</h1><p>{table?.description || pageMeta?.[1]}</p></div>
                {formFields && <button className="dash-primary-button" type="button" onClick={() => { if (active === "submissions") setSubmissionRouteId(""); setModalOpen(true); }}><Glyph name="plus" size={17} />{role === "passenger" ? "New report" : role === "operator" && active === "fares" ? "Submit fare update" : `Add ${active === "routes" ? "route" : active === "users" ? "user" : active === "alerts" ? "alert" : active === "operations" ? "update" : active === "submissions" ? "submission" : active === "fares" ? "fare update" : active === "operators" ? "operator" : "metric"}`}</button>}
              </div>
              {table && (
                <section className="dash-card dash-data-card">
                  <div className="dash-table-toolbar">
                    <div><strong>{table.rows.length} {table.rows.length === 1 ? "record" : "records"}</strong><span> · Updated just now</span></div>
                    <div className="dash-table-tools">
                      <span className="dash-live-label"><span /> Connected</span>
                      {table.rows.some((row) => row.status) && (
                        <label className="dash-filter-control">
                          <span className="sr-only">Filter by status</span>
                          <select aria-label="Filter by status" className="dash-filter-button" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                            <option value="all">All statuses</option>
                            {[...new Set(table.rows.map((row) => row.status).filter(Boolean))].sort().map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                        </label>
                      )}
                    </div>
                  </div>
                  {role === "admin" && active === "fares" ? (
                    <AdminFareReview rows={visibleRows} onUpdated={refreshDashboard} />
                  ) : (
                    <DataTable
                      table={table}
                      rows={visibleRows}
                      onAction={handleRowAction}
                      onRemove={role === "passenger" && ["journeys", "saved"].includes(active) ? handleRowRemove : undefined}
                      onReject={role === "admin" && active === "submissions" ? handleRouteSubmissionReject : undefined}
                      getActionLabel={rowActionLabel}
                    />
                  )}
                  <div className="dash-table-footer"><span>Showing {visibleRows.length} of {table.rows.length} records</span><button type="button" onClick={() => setQuery("")}>Clear filters <Glyph name="close" size={14} /></button></div>
                </section>
              )}
              {role === "passenger" && active === "alerts" && <div className="dash-info-banner"><Glyph name="sparkle" size={18} /><span><strong>Community-powered updates.</strong> Travel alerts are shared by passengers and operators; check the timestamp before you travel.</span></div>}
                      {role === "operator" && active === "fares" && <div className="dash-info-banner"><Glyph name="wallet" size={18} /><span><strong>Fare changes are reviewed before publishing.</strong> Published submissions have administrator review; confirm current prices locally.</span></div>}
            </>
          )}
          <footer className="dash-footer"><span>© 2026 SafiriSmart</span><span>Platform information can change · Verify travel details locally.</span></footer>
        </div>
      </section>
      {toast && <div className="dash-toast" role="status"><span className="dash-toast-check"><Glyph name="check" size={15} /></span>{toast}</div>}
      {modalOpen && formFields && (
        <div className="dash-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section className="dash-modal" role="dialog" aria-modal="true" aria-labelledby="dash-modal-title">
            <div className="dash-modal-heading"><div><div className="dash-eyebrow"><span className="dash-eyebrow-dot" /> {workspace.name.toUpperCase()}</div><h2 id="dash-modal-title">{DIALOG_TITLES[role][active]}</h2></div><button className="dash-modal-close" type="button" onClick={() => setModalOpen(false)} aria-label="Close dialog"><Glyph name="close" /></button></div>
            <form className="dash-form" onSubmit={handleSubmit}>
              {formFields.map(([name, label, type, options]) => (
                <label className={`dash-form-field${type === "textarea" ? " dash-form-field-wide" : ""}`} key={name}>
                  <span>{label}</span>
                  {type === "select" ? <select name={name} required>{options.map((option) => <option key={option}>{option}</option>)}</select>
                    : type === "textarea" ? <textarea name={name} rows={4} required={name !== "stages" && !(role === "operator" && active === "submissions")} placeholder="Add helpful details for the SafiriSmart team." />
                        : <input name={name} type={type} required={role === "operator" && active === "submissions" ? name === "route_id" : !(name === "route_id" && role === "operator" && active === "operations")} defaultValue={name === "route_id" && role === "operator" && active === "submissions" ? submissionRouteId : undefined} placeholder={label} min={type === "number" ? "1" : undefined} />}
                </label>
              ))}
              <p className="dash-form-note"><Glyph name="info" size={15} /> Your request is checked against your account permissions. Configure the API to save changes.</p>
              <div className="dash-modal-actions"><button className="dash-secondary-button" type="button" onClick={() => setModalOpen(false)}>Cancel</button><button className="dash-primary-button" type="submit">{role === "passenger" ? "Submit report" : "Save update"} <Glyph name="arrow" size={15} /></button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
