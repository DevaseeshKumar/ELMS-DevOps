import React from 'react';
import { Link } from 'react-router-dom';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';

const supportOptions = [
  {
    to: '/email-support',
    title: 'Email Inquiry',
    description: 'Share general questions, feedback, or account concerns directly with our email ticketing system.',
    accent: 'from-cyan-500 to-blue-600',
    icon: (
      <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    )
  },
  {
    to: '/report-bug',
    title: 'Report a Bug',
    description: 'Encountered a glitch or system issue? Submit a report so our development team can resolve it.',
    accent: 'from-rose-500 to-orange-500',
    icon: (
      <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    )
  },
  {
    to: '/support',
    title: 'Portal Support',
    description: 'Get help with account profile settings, departmental leave tracking, or report generation.',
    accent: 'from-violet-500 to-indigo-600',
    icon: (
      <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    )
  },
];

const Help = () => {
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
      
      <main className="flex-grow px-6 py-16 md:px-16 lg:px-24 flex flex-col items-center">
        <div className="mb-12 max-w-2xl text-center space-y-4">
          <p className="inline-flex rounded-full bg-cyan-100 dark:bg-cyan-900/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
            Help Center
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-5xl">
            We are here to assist.
          </h1>
          <p className="text-base leading-7 text-slate-600 dark:text-cyan-100">
            Select an option below to submit a support request or contact the administrators directly.
          </p>
        </div>

        <div className="grid w-full max-w-5xl gap-8 md:grid-cols-3">
          {supportOptions.map((option) => (
            <Link
              key={option.title}
              to={option.to}
              className="group rounded-3xl border border-slate-200/80 bg-white/70 p-8 text-center shadow-lg shadow-slate-200/20 transition duration-300 hover:-translate-y-1.5 hover:shadow-xl dark:border-cyan-800/80 dark:bg-cyan-950/50 backdrop-blur-sm"
            >
              <div className={`mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${option.accent} shadow-md group-hover:scale-110 transition-transform duration-300`}>
                {option.icon}
              </div>
              <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                {option.title}
              </h2>
              <p className="text-xs leading-6 text-slate-500 dark:text-cyan-200">
                {option.description}
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-12 max-w-2xl rounded-2xl border border-cyan-100 bg-cyan-50/50 px-6 py-4 text-center text-xs font-semibold text-cyan-800 shadow-inner dark:border-cyan-800/60 dark:bg-cyan-900/40 dark:text-cyan-200">
          Need faster hands-on guidance? You can also message Admins or HRs directly using the Messages panel.
        </div>
      </main>
      
      <Footer />
    </div>
  );
};

export default Help;
