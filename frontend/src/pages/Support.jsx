import React, { useState } from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';
import axios from 'axios';
import contactIcon from '../assets/support.png';

const Support = () => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', reason: '' });
  const [status, setStatus] = useState('');

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/contact/support-request`, form);
      setStatus('Support request sent successfully!');
      setForm({ name: '', email: '', phone: '', reason: '' });
    } catch (err) {
      setStatus('Failed to send support request.');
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
    <>
      {renderNavbar()}
      <div className="flex min-h-screen flex-col items-center bg-slate-50 px-4 py-12 text-slate-800 transition-colors duration-300 dark:bg-cyan-950 dark:text-cyan-50">
        <div className="mb-8 max-w-2xl text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-lg">
            <img src={contactIcon} alt="Support" className="h-10 w-10 rounded-full object-cover" onError={(e) => (e.target.style.display = 'none')} />
          </div>
          <h1 className="text-3xl font-bold md:text-4xl">Support Request</h1>
          <p className="mt-3 text-lg text-slate-600 dark:text-cyan-100">
            Need help with your account, approvals, or portal access? Tell us what you need and our team will assist you.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white/90 p-8 shadow-xl shadow-slate-200/70 backdrop-blur dark:border-cyan-800 dark:bg-cyan-950/80 dark:shadow-cyan-950/40">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-cyan-100">Your Name</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="Your Name" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-cyan-700 dark:bg-cyan-900/70 dark:text-cyan-50 dark:placeholder:text-cyan-200" required />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-cyan-100">Email Address</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="Your Email" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-cyan-700 dark:bg-cyan-900/70 dark:text-cyan-50 dark:placeholder:text-cyan-200" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-cyan-100">Phone Number</label>
              <input type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="Your Phone Number" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-cyan-700 dark:bg-cyan-900/70 dark:text-cyan-50 dark:placeholder:text-cyan-200" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-cyan-100">How can we help?</label>
              <textarea name="reason" value={form.reason} onChange={handleChange} placeholder="Reason for contacting support" className="min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-800 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-cyan-700 dark:bg-cyan-900/70 dark:text-cyan-50 dark:placeholder:text-cyan-200" rows="4" required />
            </div>
          </div>

          <button type="submit" className="mt-6 w-full rounded-xl bg-violet-700 px-4 py-3 font-semibold text-white transition hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500">
            Submit Support Request
          </button>

          {status && (
            <p className={`mt-4 text-center text-sm font-medium ${isSuccess ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {status}
            </p>
          )}
        </form>
      </div>
      <Footer />
    </>
  );
};

export default Support;

