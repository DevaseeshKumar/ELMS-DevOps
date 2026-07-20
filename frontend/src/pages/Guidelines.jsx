import React from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';

const SystemGuidelines = () => {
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
            System Guides
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">System Guidelines</h1>
          <p className="text-sm text-slate-500 dark:text-cyan-300">Platform operational procedures and policies</p>
        </div>

        <section className="bg-white/70 dark:bg-cyan-950/50 rounded-3xl p-8 border border-slate-200/85 dark:border-cyan-850/80 shadow-md space-y-8 backdrop-blur-sm">
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              1. Applying for Leave
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              Employees can apply for three main categories of leave from their dashboard panel:
            </p>
            <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-cyan-200 space-y-2">
              <li><strong>Casual Leave:</strong> For short, unplanned personal engagements.</li>
              <li><strong>Sick Leave:</strong> Medical occurrences (requires standard approvals).</li>
              <li><strong>Earned Leave:</strong> Scheduled annual leaves planned in advance.</li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              2. Weekend & Holiday Filtering
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              You do not need to split your leaves if they cover weekends. The system automatically computes the difference, filtering out Saturdays, Sundays, and corporate public holidays from the calculated day counts.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white border-b pb-2 border-slate-200 dark:border-cyan-900">
              3. Chatbot Assistant
            </h2>
            <p className="text-sm leading-7 text-slate-600 dark:text-cyan-200">
              For any operational help (such as resetting passwords, leave calculations, or balance inquiries), click the chatbot icon on the bottom right corner of your page to interact with the local assistant.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default SystemGuidelines;
