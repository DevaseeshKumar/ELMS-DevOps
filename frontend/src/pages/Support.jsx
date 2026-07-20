import React, { useState } from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';
import axios from 'axios';

const Support = () => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', reason: '' });
  const [status, setStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/contact/support-request`, form);
      setStatus('Support request sent successfully!');
      setForm({ name: '', email: '', phone: '', reason: '' });
    } catch (err) {
      setStatus('Failed to send support request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isSuccess = status.includes('successfully');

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
        <div className="mb-10 max-w-2xl text-center space-y-4">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-cyan-950/20">
            <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">Support Request</h1>
          <p className="text-base text-slate-600 dark:text-cyan-100 leading-7">
            Need help with your account, approvals, or portal access? Describe your inquiry below and our support team will assist you.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-2xl rounded-3xl border border-slate-200/80 bg-white/70 p-8 shadow-xl shadow-slate-200/20 backdrop-blur-md dark:border-cyan-800/80 dark:bg-cyan-950/50">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Your Name</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="Your Name" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" required />
            </div>
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Email Address</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="Your Email" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Phone Number</label>
              <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="Your Phone Number" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">How can we help?</label>
              <textarea name="reason" value={form.reason} onChange={handleChange} placeholder="Please detail your request..." className="min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" rows="4" required />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="mt-6 w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3.5 font-semibold text-white shadow-md hover:from-violet-700 hover:to-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-1.5">
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Sending Request...
              </span>
            ) : "Submit Support Request"}
          </button>

          {status && (
            <p className={`mt-5 text-center text-sm font-semibold ${isSuccess ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {status}
            </p>
          )}
        </form>
      </main>
      
      <Footer />
    </div>
  );
};

export default Support;

