import React from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';

const TermsOfService = () => {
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

      <main className="flex-grow px-6 py-16 md:px-16 lg:px-24 max-w-4xl mx-auto space-y-12">
        <div className="text-center space-y-4">
          <p className="inline-flex rounded-full bg-cyan-100 dark:bg-cyan-900/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
            Terms & Agreement
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Terms of Service</h1>
          <p className="text-sm text-slate-500 dark:text-cyan-300">Last updated: July 2026</p>
        </div>

        <section className="bg-white/70 dark:bg-cyan-950/50 rounded-3xl p-8 border border-slate-200/85 dark:border-cyan-850/80 shadow-md space-y-8 backdrop-blur-sm">
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              1. Acceptable Use
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              The Leavo Portal is provided exclusively for corporate leave submissions, status inquiries, and internal communication between Employees, HR Managers, and Administrators. Unauthorized attempts to bypass rate limits, forge geolocation cookies, or inject scripts are strictly audited and logged.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              2. Leave Balance Calculations
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              Leave counts represent active working days. Submissions spanning across corporate public holidays or weekly rest days (Saturdays and Sundays) automatically filter those dates out of calculations to prevent double-charging your balances.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              3. Rate Limiting Policy
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              To defend database resources, authentications and API routing are protected by request-throttling layers. Users who exceed 300 requests in 15 minutes will see temporary access blocks with HTTP 429 Status messages.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default TermsOfService;
