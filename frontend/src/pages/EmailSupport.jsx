import React, { useState } from 'react';
import MainNavbar from '../components/MainNavbar';
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from '../components/Footer';
import axios from 'axios';

const EmailInquiry = () => {
  const [form, setForm] = useState({ name: '', email: '', inquiry: '' });
  const [status, setStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/contact/inquiry`, {
        name: form.name,
        email: form.email,
        message: form.inquiry,
      });
      setStatus('Inquiry sent successfully!');
      setForm({ name: '', email: '', inquiry: '' });
    } catch (err) {
      setStatus('Failed to send inquiry.');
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
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-200 dark:shadow-cyan-950/20">
            <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">Email Inquiry</h1>
          <p className="text-base text-slate-600 dark:text-cyan-100 leading-7">
            Send us your questions, feedback, or general inquiries and our team will get back to you shortly.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-2xl rounded-3xl border border-slate-200/80 bg-white/70 p-8 shadow-xl shadow-slate-200/20 backdrop-blur-md dark:border-cyan-800/80 dark:bg-cyan-950/50">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Your Name</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="Your Name" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Email Address</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="Your Email" className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" required />
            </div>
            <div className="md:col-span-2">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-cyan-300">Your Inquiry</label>
              <textarea name="inquiry" value={form.inquiry} onChange={handleChange} placeholder="Describe your inquiry..." className="min-h-[140px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:bg-white dark:border-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-50 dark:placeholder:text-cyan-300 dark:focus:border-cyan-400" rows="4" required />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 py-3.5 font-semibold text-white shadow-md hover:from-cyan-700 hover:to-blue-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-1.5">
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Sending Inquiry...
              </span>
            ) : "Submit Inquiry"}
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

export default EmailInquiry;

