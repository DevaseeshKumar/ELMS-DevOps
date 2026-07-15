import React from "react";
import MainNavbar from "../components/MainNavbar";
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from "../components/Footer";
import Card from "../components/Card";

const highlights = [
  {
    title: "Admin",
    accent: "border-cyan-500 text-cyan-600 dark:text-cyan-400",
    bullets: [
      "Manage and approve HRs and employees",
      "Oversee organization-wide leave operations",
      "Control leave policies and holidays",
      "Access unified audit logs tracking all route visits & API calls",
    ],
  },
  {
    title: "HR",
    accent: "border-emerald-500 text-emerald-600 dark:text-emerald-400",
    bullets: [
      "Manage departmental employees",
      "Process and approve leave requests",
      "Track leave trends and generate reports",
      "Communicate in real-time with admins and employees via chat",
    ],
  },
  {
    title: "Employee",
    accent: "border-violet-500 text-violet-600 dark:text-violet-400",
    bullets: [
      "Apply for Casual, Sick, or Earned leaves",
      "Track leave status and balances",
      "Stay informed via real-time alerts & persistent history",
      "Instant message with colleagues and upload attachments",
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

      <main className="flex-grow px-6 py-12 md:px-16 lg:px-24">
        <section className="mx-auto mb-14 max-w-6xl rounded-3xl border border-slate-200 bg-white/90 p-8 shadow-xl shadow-slate-200/70 backdrop-blur dark:border-cyan-800 dark:bg-cyan-950/70 dark:shadow-cyan-950/40 md:p-12">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-600 dark:text-cyan-400">
                About Leavo
              </p>
              <h1 className="mb-4 text-4xl font-extrabold text-slate-900 dark:text-white md:text-5xl">
                Modern leave management for every team.
              </h1>
              <p className="text-lg leading-8 text-slate-600 dark:text-cyan-100">
                <strong>Leavo</strong> is a secure and efficient employee leave management experience designed to simplify approvals, improve transparency, and reduce administrative effort.
                With dedicated roles for <strong>Admins</strong>, <strong>HRs</strong>, and <strong>Employees</strong>, it keeps every stage of the leave process clear, collaborative, and organized.
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-100 bg-cyan-50 p-6 text-left shadow-inner dark:border-cyan-800 dark:bg-cyan-900/70">
              <h2 className="mb-3 text-xl font-semibold text-cyan-700 dark:text-cyan-300">
                Why teams use Leavo
              </h2>
              <ul className="space-y-3 text-sm text-slate-700 dark:text-cyan-100">
                <li>• Faster leave requests and approvals</li>
                <li>• Clear visibility for employees and managers</li>
                <li>• Real-time chat & file transfers between roles</li>
                <li>• Persistent notification center & history logs</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {highlights.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60 transition hover:-translate-y-1 hover:shadow-xl dark:border-cyan-800 dark:bg-cyan-950/80 dark:shadow-cyan-950/40"
            >
              <h3 className={`mb-4 border-t-4 pt-3 text-xl font-bold ${item.accent}`}>
                {item.title}
              </h3>
              <ul className="space-y-2 text-sm leading-7 text-slate-600 dark:text-cyan-100">
                {item.bullets.map((bullet) => (
                  <li key={bullet}>• {bullet}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section className="mx-auto mt-16 max-w-5xl rounded-3xl border border-slate-200 bg-white/80 px-6 py-10 text-center shadow-lg shadow-slate-200/60 dark:border-cyan-800 dark:bg-cyan-950/70 dark:shadow-cyan-950/40 md:px-10">
          <h2 className="mb-4 text-3xl font-bold text-slate-900 dark:text-white">
            Why choose <span className="text-cyan-600 dark:text-cyan-400">Leavo</span>?
          </h2>
          <p className="mx-auto mb-6 max-w-3xl text-lg leading-8 text-slate-600 dark:text-cyan-100">
            Leavo simplifies every part of leave management while keeping the experience polished, dependable, and easy to follow for your whole organization.
          </p>

          <div className="flex flex-wrap justify-center gap-3">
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
                className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 dark:bg-cyan-900 dark:text-cyan-100"
              >
                {chip}
              </span>
            ))}
          </div>
        </section>
      </main>

      <div className="mt-16 flex justify-center px-6 pb-8">
        <Card />
      </div>

      <Footer />
    </div>
  );
};

export default About;
