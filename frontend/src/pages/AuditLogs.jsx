import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import Footer from "../components/Footer";
import { useAdminSession } from "../hooks/useAdminSession";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const emptyCounts = { Admin: 0, HR: 0, Employee: 0, Guest: 0 };

const AuditLogs = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();

  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [roleCounts, setRoleCounts] = useState(emptyCounts);
  const [search, setSearch] = useState("");
  const [actorRole, setActorRole] = useState("");
  const [eventType, setEventType] = useState("");
  const [outcome, setOutcome] = useState("");
  const [deleteFrom, setDeleteFrom] = useState("");
  const [deleteTo, setDeleteTo] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      navigate("/login", { replace: true });
    }
  }, [admin, loading, navigate]);

  useEffect(() => {
    if (admin) {
      fetchLogs(page);
    }
  }, [admin, page, actorRole, eventType, outcome]);

  const fetchLogs = async (requestedPage = page) => {
    setIsLoading(true);
    try {
      const params = { page: requestedPage, limit: 25 };
      if (search) params.search = search;
      if (actorRole) params.actorRole = actorRole;
      if (eventType) params.eventType = eventType;
      if (outcome) params.outcome = outcome;

      const res = await axios.get((import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/admin/audit-logs", {
        withCredentials: true,
        params,
      });

      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.totalPages || 1);
      setRoleCounts({
        Admin: res.data.counts?.Admin || 0,
        HR: res.data.counts?.HR || 0,
        Employee: res.data.counts?.Employee || 0,
        Guest: res.data.counts?.Guest || 0,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to fetch audit logs", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchLogs(1);
  };

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const handleDeleteRange = (e) => {
    e.preventDefault();

    if (!deleteFrom || !deleteTo) {
      toast.error("Select both start and end date/time", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      return;
    }

    const start = new Date(deleteFrom);
    const end = new Date(deleteTo);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      toast.error("Invalid date/time range", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      return;
    }

    if (end < start) {
      toast.error("End date/time must be after start date/time", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      return;
    }

    setDeleteConfirmOpen(true);
  };

  const executeDeleteRange = async () => {
    try {
      const res = await axios.post(
        (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/admin/audit-logs/delete-range",
        { from: deleteFrom, to: deleteTo },
        { withCredentials: true }
      );

      toast.success(`${res.data.deletedCount || 0} audit log(s) deleted`, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });

      setPage(1);
      fetchLogs(1);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete audit logs", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  const formatActorRole = (log) => {
    const actorRoleText = log.actorRole || "Guest";
    const actorEmailText = log.actorEmail ? ` • ${log.actorEmail}` : "";
    return `${actorRoleText}${actorEmailText}`;
  };

  const outcomeClass = (value) => {
    if (value === "success") {
      return "bg-emerald-100 text-emerald-700";
    }

    return "bg-rose-100 text-rose-700";
  };

  let tableContent = (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-5 py-3">Time</th>
            <th className="px-5 py-3">Type</th>
            <th className="px-5 py-3">Action</th>
            <th className="px-5 py-3">Actor</th>
            <th className="px-5 py-3">Path</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">IP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {logs.map((log) => (
            <tr key={log._id} className="hover:bg-slate-50/70">
              <td className="px-5 py-4 text-sm text-slate-600 whitespace-nowrap">
                {new Date(log.createdAt).toLocaleString()}
              </td>
              <td className="px-5 py-4 text-sm font-medium text-slate-900 whitespace-nowrap">{log.eventType}</td>
              <td className="px-5 py-4 text-sm text-slate-700">{log.action}</td>
              <td className="px-5 py-4 text-sm text-slate-700 whitespace-nowrap">
                <div className="font-medium">{log.actorName || "Anonymous"}</div>
                <div className="text-xs text-slate-500">{formatActorRole(log)}</div>
              </td>
              <td className="px-5 py-4 text-sm text-slate-700 whitespace-nowrap">{log.path}</td>
              <td className="px-5 py-4 text-sm whitespace-nowrap">
                <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${outcomeClass(log.outcome)}`}>
                  {log.outcome} {log.statusCode}
                </span>
              </td>
              <td className="px-5 py-4 text-sm text-slate-500 whitespace-nowrap">{log.ipAddress || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (isLoading) {
    tableContent = <div className="p-8 text-center text-slate-500">Loading logs...</div>;
  } else if (logs.length === 0) {
    tableContent = <div className="p-8 text-center text-slate-500">No audit logs found.</div>;
  }

  if (loading) {
    return <p className="p-6">Loading...</p>;
  }

  if (!loading && !admin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-700 text-lg">Session expired. Redirecting to login...</p>
        <ToastContainer position="top-right" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminNavbar />
      <ToastContainer position="top-right" />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-indigo-600 dark:text-blue-400 font-semibold">Security trail</p>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Audit Logs</h1>
            <p className="text-slate-600 dark:text-slate-400 mt-2">All backend events captured across admin, HR, employee, and guest actions.</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-sm">
            <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">Total</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{total}</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">Admin</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{roleCounts.Admin}</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">HR</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{roleCounts.HR}</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">Employee</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{roleCounts.Employee}</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">Guest</p>
              <p className="text-xl font-bold text-slate-900 dark:text-white">{roleCounts.Guest}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSearch} className="grid grid-cols-1 lg:grid-cols-5 gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm mb-6">
          <div className="lg:col-span-2">
            <label htmlFor="audit-search" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Search</label>
            <input
              id="audit-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, actor, path..."
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="audit-role" className="block text-sm font-medium text-slate-700 mb-2">Role</label>
            <select
              id="audit-role"
              value={actorRole}
              onChange={(e) => {
                setPage(1);
                setActorRole(e.target.value);
              }}
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All roles</option>
              <option value="Admin">Admin</option>
              <option value="HR">HR</option>
              <option value="Employee">Employee</option>
              <option value="Guest">Guest</option>
            </select>
          </div>
          <div>
            <label htmlFor="audit-event-type" className="block text-sm font-medium text-slate-700 mb-2">Event type</label>
            <select
              id="audit-event-type"
              value={eventType}
              onChange={(e) => {
                setPage(1);
                setEventType(e.target.value);
              }}
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All event types</option>
              <option value="request">Request</option>
              <option value="auth.login">Login</option>
              <option value="auth.logout">Logout</option>
              <option value="audit.delete">Delete</option>
            </select>
          </div>
          <div>
            <label htmlFor="audit-outcome" className="block text-sm font-medium text-slate-700 mb-2">Outcome</label>
            <select
              id="audit-outcome"
              value={outcome}
              onChange={(e) => {
                setPage(1);
                setOutcome(e.target.value);
              }}
              className="w-full border border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </select>
          </div>
          <button
            type="submit"
            className="lg:col-span-5 justify-self-start bg-slate-800 text-white px-5 py-3 rounded-xl font-semibold hover:bg-slate-900 dark:bg-cyan-700 dark:hover:bg-cyan-600 transition shadow-md"
          >
            Search logs
          </button>
        </form>

        <form onSubmit={handleDeleteRange} className="grid grid-cols-1 lg:grid-cols-5 gap-3 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 rounded-2xl p-4 shadow-sm mb-6">
          <div className="lg:col-span-2">
            <label htmlFor="audit-delete-from" className="block text-sm font-medium text-slate-700 mb-2">Delete from</label>
            <input
              id="audit-delete-from"
              type="datetime-local"
              value={deleteFrom}
              onChange={(e) => setDeleteFrom(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="audit-delete-to" className="block text-sm font-medium text-slate-700 mb-2">Delete to</label>
            <input
              id="audit-delete-to"
              type="datetime-local"
              value={deleteTo}
              onChange={(e) => setDeleteTo(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
          <div className="lg:col-span-1 flex items-end">
            <button
              type="submit"
              className="w-full bg-red-800 text-white px-5 py-3 rounded-xl font-semibold hover:bg-red-900 transition shadow-md"
            >
              Delete Range
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Recent entries</h2>
            <span className="text-sm text-slate-500 dark:text-slate-400">Page {page} of {totalPages}</span>
          </div>

          {tableContent}
        </div>

        <div className="flex items-center justify-between gap-4 mt-6">
          <button
            onClick={() => setPage((current) => Math.max(current - 1, 1))}
            disabled={page <= 1}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-white disabled:opacity-50"
          >
            Previous
          </button>
          <button
            onClick={() => setPage((current) => Math.min(current + 1, totalPages))}
            disabled={page >= totalPages}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 dark:text-white disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </main>

      <Footer />

      {deleteConfirmOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-xl max-w-sm w-full mx-4 border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Confirm Delete</h3>
            <p className="text-slate-600 dark:text-slate-300 mb-6">
              Are you sure you want to delete audit logs from {new Date(deleteFrom).toLocaleString()} to {new Date(deleteTo).toLocaleString()}?
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  executeDeleteRange();
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 transition"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogs;