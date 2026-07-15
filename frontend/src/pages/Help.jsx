import React from 'react';
import { Link } from 'react-router-dom';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';
import bugIcon from '../assets/bug.jpeg';
import gmailIcon from '../assets/gmail.png';
import contactIcon from '../assets/support.png';

const supportOptions = [
  {
    to: '/email-support',
    title: 'Email Inquiry',
    description: 'Share general questions, feedback, or account concerns with our team.',
    icon: gmailIcon,
    accent: 'from-cyan-500 to-sky-600',
  },
  {
    to: '/report-bug',
    title: 'Report a Bug',
    description: 'Let us know about issues, glitches, or anything that is not behaving as expected.',
    icon: bugIcon,
    accent: 'from-rose-500 to-orange-500',
  },
  {
    to: '/support',
    title: 'Support',
    description: 'Reach out for hands-on help with account access, reports, or platform guidance.',
    icon: contactIcon,
    accent: 'from-violet-500 to-indigo-600',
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
    <>
      {renderNavbar()}
      <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-12 text-slate-800 transition-colors duration-300 dark:bg-cyan-950 dark:text-cyan-50">
        <div className="mb-10 max-w-3xl text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-600 dark:text-cyan-400">
            Help Center
          </p>
          <h1 className="mb-4 text-4xl font-extrabold md:text-5xl">We are here to help.</h1>
          <p className="text-lg leading-8 text-slate-600 dark:text-cyan-100">
            Choose the option that best fits your question and we will guide you through the next step.
          </p>
        </div>

        <div className="grid w-full max-w-6xl gap-8 md:grid-cols-3">
          {supportOptions.map((option) => (
            <Link
              key={option.title}
              to={option.to}
              className="group rounded-3xl border border-slate-200 bg-white/90 p-7 text-center shadow-lg shadow-slate-200/70 transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-cyan-800 dark:bg-cyan-950/80 dark:shadow-cyan-950/40"
            >
              <div className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${option.accent} text-white shadow-lg`}>
                <img src={option.icon} alt={option.title} className="h-10 w-10 rounded-full object-cover" />
              </div>
              <h2 className="mb-2 text-xl font-semibold text-slate-900 dark:text-white">{option.title}</h2>
              <p className="text-sm leading-7 text-slate-600 dark:text-cyan-100">{option.description}</p>
            </Link>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-cyan-100 bg-cyan-50 px-6 py-5 text-center text-sm text-slate-700 shadow-inner dark:border-cyan-800 dark:bg-cyan-900/70 dark:text-cyan-100">
          Prefer to speak with us directly? Use our support form for a faster response during working hours.
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Help;
