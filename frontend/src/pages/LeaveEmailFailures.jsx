import React, { useEffect, useState } from "react";
import axios from "axios";
import AdminNavbar from "../components/AdminNavbar";
import BackButton from "../components/BackButton";
import Footer from "../components/Footer";

export default function LeaveEmailFailures() {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(null);
  const base = `${import.meta.env.VITE_API_BASE_URL || ""}/api/admin/leave-email-failures`;
  const load = async () => {
    try { const response = await axios.get(base, { withCredentials: true }); setJobs(response.data); setError(""); }
    catch (err) { setError(err.response?.data?.message || "Could not load failed emails."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const retry = async (id) => {
    setRetrying(id);
    try { await axios.post(`${base}/${id}/retry`, {}, { withCredentials: true }); await load(); }
    catch (err) { setError(err.response?.data?.message || "Could not retry email."); }
    finally { setRetrying(null); }
  };
  return <div className="min-h-screen flex flex-col"><AdminNavbar /><main className="w-full max-w-5xl mx-auto p-6 flex-1"><BackButton fallbackPath="/admin/dashboard" /><h1 className="text-2xl font-bold mt-5">Failed leave emails</h1><p className="text-sm text-slate-500 mt-1 mb-5">Emails shown here have exhausted their automatic retries.</p>{error && <p role="alert" className="text-red-700 mb-4">{error}</p>}{loading ? <p>Loading…</p> : jobs.length === 0 ? <p className="text-slate-500">No failed emails.</p> : <div className="space-y-3">{jobs.map(job => <div key={job._id} className="bg-white dark:bg-slate-900 border rounded-lg p-4"><div className="flex flex-wrap justify-between gap-3"><div><p className="font-semibold">{job.subject}</p><p className="text-sm">Recipient: {job.to}</p><p className="text-xs text-slate-500 mt-1">Attempts: {job.attempts} · Last updated: {new Date(job.updatedAt).toLocaleString()}</p><p className="text-xs text-red-700 mt-1">{job.lastError || "Delivery failed"}</p></div><button disabled={retrying === job._id} onClick={() => retry(job._id)} className="self-start bg-cyan-600 text-white rounded px-4 py-2 disabled:opacity-50">{retrying === job._id ? "Queuing…" : "Retry"}</button></div></div>)}</div>}</main><Footer /></div>;
}
