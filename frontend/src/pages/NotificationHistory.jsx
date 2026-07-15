import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FaBell, FaArrowLeft, FaTrash, FaHistory, FaInbox } from "react-icons/fa";
import { toast } from "react-toastify";
import AdminNavbar from "../components/AdminNavbar";
import HrNavbar from "../components/HRNavbar";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from "../components/Footer";

const NotificationHistory = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/notifications/history`,
        { credentials: "include" }
      );
      if (res.ok) setNotifications(await res.json());
    } catch (err) {
      console.error("Failed to fetch notification history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/notifications/${id}`,
        { method: "DELETE", credentials: "include" }
      );
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n._id !== id));
        toast.success("Notification deleted");
      } else {
        toast.error("Failed to delete notification");
      }
    } catch (err) {
      console.error("Delete notification error:", err);
      toast.error("Failed to delete notification");
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Determine which navbar to render based on user role
  const renderNavbar = () => {
    const role = localStorage.getItem("role") || "employee";
    if (role === "admin") return <AdminNavbar />;
    if (role === "hr") return <HrNavbar />;
    return <EmployeeNavbar />;
  };

  return (
    <>
      {renderNavbar()}
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-cyan-50 to-slate-100 dark:from-slate-900 dark:via-cyan-950 dark:to-slate-900 p-4 sm:p-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition text-sm font-medium"
            >
              <FaArrowLeft />
              Back
            </button>
            <div className="flex items-center gap-3 flex-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
                <FaHistory className="text-white text-base" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">Notification History</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">Previously cleared notifications</p>
              </div>
            </div>
            {notifications.length > 0 && (
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-cyan-100 dark:bg-cyan-900/60 text-cyan-700 dark:text-cyan-300">
                {notifications.length} item{notifications.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* Content */}
          <div className="bg-white dark:bg-slate-800/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <div className="w-8 h-8 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-slate-400">Loading history…</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-700/50 flex items-center justify-center">
                  <FaInbox className="text-slate-300 dark:text-slate-500 text-2xl" />
                </div>
                <div className="text-center">
                  <p className="text-slate-500 dark:text-slate-400 font-medium">No history yet</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Cleared notifications will appear here</p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {notifications.map((n, idx) => (
                  <li
                    key={n._id}
                    className="flex items-start gap-4 px-5 py-4 group hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                    style={{ animationDelay: `${idx * 30}ms` }}
                  >
                    {/* Bell icon */}
                    <div className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                      <FaBell className="text-slate-400 dark:text-slate-500 text-sm" />
                    </div>
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          Received: {formatDate(n.createdAt)}
                        </span>
                        {n.clearedAt && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500">
                              Cleared: {formatDate(n.clearedAt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    {/* Delete button */}
                    <button
                      onClick={() => handleDelete(n._id)}
                      disabled={deletingId === n._id}
                      className="opacity-0 group-hover:opacity-100 flex-shrink-0 mt-0.5 p-1.5 rounded-lg text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
                      title="Delete permanently"
                    >
                      {deletingId === n._id ? (
                        <div className="w-3.5 h-3.5 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FaTrash className="text-xs" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {notifications.length > 0 && (
            <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-4">
              Hover over a notification and click the trash icon to permanently delete it.
            </p>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

export default NotificationHistory;
