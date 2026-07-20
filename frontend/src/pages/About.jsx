import React from "react";
import MainNavbar from "../components/MainNavbar";
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from "../components/Footer";

const highlights = [
  {
    title: "Administrators",
    accent: "border-cyan-500 text-cyan-600 dark:text-cyan-400",
    description: "Full oversight of organizational leave structures, audit logs, and account approvals.",
    icon: (
      <svg className="h-6 w-6 text-cyan-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
      </svg>
    ),
    bullets: [
      "Approve & manage HR registrations",
      "Configure global holiday calendar",
      "Inspect unified routing & database audit logs"
    ],
  },
  {
    title: "HR Managers",
    accent: "border-emerald-500 text-emerald-600 dark:text-emerald-400",
    description: "Streamlined team administration, leaves validation, and reporting portals.",
    icon: (
      <svg className="h-6 w-6 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    ),
    bullets: [
      "Process team leave request decisions",
      "Generate departmental status summaries",
      "Real-time chat & file transfers with employees"
    ],
  },
  {
    title: "Employees",
    accent: "border-violet-500 text-violet-600 dark:text-violet-400",
    description: "Intuitive self-service dashboards to request leaves and update personal profiles.",
    icon: (
      <svg className="h-6 w-6 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
    bullets: [
      "Submit leave requests & attach reasons",
      "Monitor leave balance & histories",
      "Keep track of active notifications"
    ],
  },
];

const About = () => {
  const renderNavbar = () => {
    const role = localStorage.getItem("role");
    if (role === "admin") return <AdminNavbar />;
    if (role === "hr") return <HrNavbar />;
    if (role === "employee") return <EmployeeNavbar />;
    return <MainNavbar />;
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800 transition-colors duration-300 dark:bg-cyan-950 dark:text-cyan-50">
      {renderNavbar()}

      <main className="flex-grow px-6 py-16 md:px-16 lg:px-24">
        
        {/* Banner Section */}
        <section className="mx-auto mb-16 max-w-6xl rounded-3xl border border-slate-200/80 bg-white/75 p-8 shadow-xl shadow-slate-200/50 backdrop-blur-md dark:border-cyan-800/80 dark:bg-cyan-950/60 dark:shadow-cyan-950/30 md:p-12">
          <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div className="space-y-6">
              <p className="inline-flex rounded-full bg-cyan-100 dark:bg-cyan-900/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                About Leavo
              </p>
              <h1 className="text-4xl font-extrabold text-slate-900 dark:text-white md:text-5xl tracking-tight leading-tight">
                Modern leave scheduling <br />
                <span className="bg-gradient-to-r from-cyan-600 to-indigo-600 dark:from-cyan-400 dark:to-indigo-400 bg-clip-text text-transparent">
                  built for every role.
                </span>
              </h1>
              <p className="text-base leading-8 text-slate-600 dark:text-cyan-100">
                <strong>Leavo</strong> is a secure, high-performance employee leave management solution designed to remove administrative friction. With custom dashboards tailored for <strong>Admins</strong>, <strong>HR managers</strong>, and <strong>Employees</strong>, Leavo makes coordinating schedules, tracking request flows, and updating profile data clean and effortless.
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-100 bg-gradient-to-br from-cyan-50 to-indigo-50/30 p-8 shadow-inner dark:border-cyan-800/60 dark:from-cyan-900/40 dark:to-cyan-950/20">
              <h2 className="mb-4 text-lg font-bold text-cyan-800 dark:text-cyan-300">
                Core Advantages
              </h2>
              <ul className="space-y-4">
                {[
                  "Fast leave validations & approvals",
                  "Consolidated caching & performance via Redis",
                  "Double JWT cookies with silent refresh validation",
                  "Real-time notifications & audit logging"
                ].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-cyan-100">
                    <svg className="h-5 w-5 text-cyan-600 dark:text-cyan-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Highlights Section */}
        <section className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3">
          {highlights.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-md shadow-slate-200/30 transition duration-300 hover:-translate-y-1.5 hover:shadow-lg dark:border-cyan-800/80 dark:bg-cyan-950/50"
            >
              <div className="flex items-center gap-4 mb-4 border-b border-slate-100 dark:border-cyan-900 pb-4">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-cyan-900/40">
                  {item.icon}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-cyan-300 mb-4 leading-5">
                {item.description}
              </p>
              <ul className="space-y-3">
                {item.bullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs leading-5 text-slate-600 dark:text-cyan-200">
                    <span className="text-cyan-500 mt-0.5">•</span>
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        {/* Chips Section */}
        <section className="mx-auto mt-16 max-w-5xl rounded-3xl border border-slate-200/80 bg-white/50 px-6 py-12 text-center shadow-md shadow-slate-200/30 dark:border-cyan-800/80 dark:bg-cyan-950/30 backdrop-blur-sm md:px-10">
          <h2 className="mb-4 text-2xl font-bold text-slate-900 dark:text-white">
            Comprehensive leave management modules.
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-sm leading-6 text-slate-500 dark:text-cyan-200">
            Leavo simplifies every part of leave management while keeping the experience polished, dependable, and easy to follow for your whole organization.
          </p>

          <div className="flex flex-wrap justify-center gap-3 max-w-3xl mx-auto">
            {[
              "Role-Based Access",
              "Real-Time Alerts",
              "Exportable Reports",
              "Smart Dashboards",
              "Real-Time Chat",
              "Audit Log Tracking",
              "Notification History",
              "File Attachments",
            ].map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-white dark:bg-cyan-900/60 border border-slate-200 dark:border-cyan-800/80 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-cyan-100 shadow-sm"
              >
                {chip}
              </span>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default About;
