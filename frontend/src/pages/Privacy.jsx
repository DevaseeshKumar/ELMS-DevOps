import React from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';

const PrivacyPolicy = () => {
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
            Legal & Compliance
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">Privacy Policy</h1>
          <p className="text-sm text-slate-500 dark:text-cyan-300">Last updated: July 2026</p>
        </div>

        <section className="bg-white/70 dark:bg-cyan-950/50 rounded-3xl p-8 border border-slate-200/85 dark:border-cyan-850/80 shadow-md space-y-8 backdrop-blur-sm">
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              1. Information We Collect
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              We collect information necessary to manage employee leaves, authenticate user access, and log administrative audits. This includes:
            </p>
            <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-cyan-200 space-y-2">
              <li><strong>Profile Details:</strong> Full name, corporate email address, employee ID, and department mapping.</li>
              <li><strong>Geolocation Metadata:</strong> When applying for leave, the system logs your approximate latitude, longitude, and corporate IP address to verify attendance authenticity.</li>
              <li><strong>Authentication Logs:</strong> Access tokens and refresh sessions stored in HTTP-Only cookies.</li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              2. How We Use Your Data
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              Your information is utilized solely for internal management, approval validation, audit tracking, and security monitoring. We do not distribute, sell, or share leave logs or personal session identifiers with third-party vendors.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              3. Security & Retention
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              All logins use dual-JWT security models with 15-minute access expirations. Sensitive payloads logged under audit records (like parameters and tokens) undergo automatic server-side encryption and redaction filters before saving.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
