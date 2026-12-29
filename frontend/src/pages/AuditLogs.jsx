import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import Footer from "../components/Footer";
import { useAdminSession } from "../hooks/useAdminSession";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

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
  const [expandedLogId, setExpandedLogId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmSelected, setConfirmSelected] = useState(false);
  const [deletingSelected, setDeletingSelected] = useState(false);

  const setPreset = (preset) => {
    const end = new Date();
    const start = new Date(end);
    if (preset === "month") start.setDate(1), start.setHours(0, 0, 0, 0);
    else if (preset === "older" || preset === "all") { start.setFullYear(1970, 0, 1); start.setHours(0, 0, 0, 0); if (preset === "older") end.setDate(end.getDate() - 90); }
    else start.setDate(start.getDate() - Number(preset));
    const localValue = (date) => { const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16); };
    setDeleteFrom(localValue(start)); setDeleteTo(localValue(end));
  };

  const deleteSelected = async () => {
    setDeletingSelected(true);
    try {
      const response = await axios.post(`${import.meta.env.VITE_API_BASE_URL || ""}/api/admin/audit-logs/delete-selected`, { ids: selectedIds }, { withCredentials: true });
      toast.success(`${response.data.deletedCount} audit log(s) deleted`);
      setSelectedIds([]); setConfirmSelected(false); await fetchLogs(page);
    } catch (error) { toast.error(error.response?.data?.message || "Failed to delete selected logs"); }
    finally { setDeletingSelected(false); }
  };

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

      const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/admin/audit-logs", {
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
        (import.meta.env.VITE_API_BASE_URL) + "/api/admin/audit-logs/delete-range",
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

  const isFrontendRouteLog = (log) => {
    return log.eventType === "frontend.route" || Boolean(log.frontendRoute || log.details?.frontendRoute);
  };

  const getBackendApiCalls = (log) => {
    const calls = Array.isArray(log.details?.backendApiCalls) ? log.details.backendApiCalls : [];
    // Handle both old format (strings) and new format (objects)
    return calls.filter(Boolean).map((call) => {
      if (typeof call === "string") {
        return { method: "GET", path: call, statusCode: 200, outcome: "success", timestamp: null };
      }
      return call;
    });
  };

  const formatRouteName = (route) => {
    if (!route) return "Unknown page";

    const normalized = route.split("?")[0].trim();
    const routeMap = {
      "/": "Home",
      "/about": "About",
      "/login": "Login",
      "/forgot-password": "Forgot Password",
      "/reset-password": "Reset Password",
      "/admin/dashboard": "Admin Dashboard",
      "/admin/hr-approvals": "HR Approvals",
      "/admin/profile": "Admin Profile",
      "/admin/audit-logs": "Audit Logs",
      "/admin/view-hrs": "View HRs",
      "/admin/manage-employees": "Manage Employees",
      "/admin/add-employee": "Add Employee",
      "/hr/register": "HR Register",
      "/hr/dashboard": "HR Dashboard",
      "/hr/manage-leaves": "Manage Leaves",
      "/hr/profile": "HR Profile",
      "/hr/hr-employees": "HR Employees",
      "/employee/dashboard": "Employee Dashboard",
      "/employee/apply-leave": "Apply Leave",
      "/employee/leave-history": "Leave History",
      "/employee/my-profile": "Employee Profile",
      "/employee/update-profile": "Update Profile",
      "/email-support": "Email Support",
      "/support": "Support",
      "/report-bug": "Report Bug",
      "/help": "Help"
    };

    if (routeMap[normalized]) return routeMap[normalized];

    if (normalized.startsWith("/admin/")) {
      const label = normalized.replace("/admin/", "").replace(/-/g, " ");
      return label.split("/")[0].replace(/\b\w/g, (char) => char.toUpperCase());
    }

    if (normalized.startsWith("/hr/")) {
      const label = normalized.replace("/hr/", "").replace(/-/g, " ");
      return label.split("/")[0].replace(/\b\w/g, (char) => char.toUpperCase());
    }

    if (normalized.startsWith("/employee/")) {
      const label = normalized.replace("/employee/", "").replace(/-/g, " ");
      return label.split("/")[0].replace(/\b\w/g, (char) => char.toUpperCase());
    }

    return normalized
      .split("/")
      .filter(Boolean)
      .map((segment) => segment.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()))
      .join(" > ");
  };

  const formatApiPath = (path) => {
    if (!path) return "Unknown request";

    const normalized = path.split("?")[0].trim();
    const apiMap = {
      "/api/getemployee": "Get Employee",
      "/api/getemployees": "Get Employees",
      "/api/gethr": "Get HR",
      "/api/gethrs": "Get HRs",
      "/api/getleaves": "Get Leaves",
      "/api/addleave": "Add Leave",
      "/api/updateleave": "Update Leave",
      "/api/deleteleave": "Delete Leave",
      "/api/getprofile": "Get Profile",
      "/api/updateprofile": "Update Profile",
      "/api/login": "Login",
      "/api/logout": "Logout",
      "/api/admin/audit-logs": "Admin Audit Logs",
      "/api/admin/users": "Admin Users",
      "/api/admin/leaves": "Admin Leaves"
    };

    if (apiMap[normalized]) return apiMap[normalized];

    const cleaned = normalized.replace(/^\/api\/?/, "").replace(/^admin\/?/, "Admin ");
    const parts = cleaned.split("/").filter(Boolean);

    if (!parts.length) return "API Request";

    return parts
      .map((segment) => segment.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()))
      .join(" / ");
  };

  const toggleLogDetails = (logId) => {
    setExpandedLogId((current) => (current === logId ? null : logId));
  };

  const methodBadge = (method) => {
    const styles = {
      GET: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
      POST: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
      PUT: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
      PATCH: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
      DELETE: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
    };
    return styles[method] || "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300";
  };

  const outcomeClass = (value) => {
    if (value === "success") {
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
    }
    return "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300";
  };

  const eventTypeBadge = (type) => {
    const styles = {
      "frontend.route": "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
      "request": "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300",
      "auth.login": "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300",
      "auth.logout": "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
      "audit.delete": "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
    };
    return styles[type] || "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300";
  };

  let tableContent = (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <tr>
            <th className="px-3 py-3"><input type="checkbox" aria-label="Select all logs on this page" checked={logs.length > 0 && logs.every((log) => selectedIds.includes(log._id))} onChange={(e) => setSelectedIds(e.target.checked ? logs.map((log) => log._id) : [])} /></th>
            <th className="px-5 py-3 w-8"></th>
            <th className="px-5 py-3">Time</th>
            <th className="px-5 py-3">Type</th>
            <th className="px-5 py-3">Page / Action</th>
            <th className="px-5 py-3">Actor</th>
            <th className="px-5 py-3">API Calls</th>
            <th className="px-5 py-3">Status</th>
            <th className="px-5 py-3">IP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {logs.map((log) => {
            const isRoute = isFrontendRouteLog(log);
            const apiCalls = getBackendApiCalls(log);
            const hasApiCalls = apiCalls.length > 0;
            const isExpanded = expandedLogId === log._id;
            const route = log.frontendRoute || log.details?.frontendRoute || log.path || "-";
            const device = log.deviceInfo || log.details?.deviceInfo;

            return (
              <React.Fragment key={log._id}>
                {/* --- Primary row --- */}
                <tr
                  className={`transition-colors duration-150 ${
                    isExpanded
                      ? "bg-indigo-50/60 dark:bg-indigo-950/20"
                      : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  } ${hasApiCalls ? "cursor-pointer" : ""}`}
                  onClick={() => hasApiCalls && toggleLogDetails(log._id)}
                >
                  <td className="px-3 py-4"><input type="checkbox" aria-label={`Select log ${log.action || log._id}`} checked={selectedIds.includes(log._id)} onClick={(e) => e.stopPropagation()} onChange={(e) => setSelectedIds((current) => e.target.checked ? [...current, log._id] : current.filter((id) => id !== log._id))} /></td>
                  {/* Expand chevron */}
                  <td className="px-3 py-4 text-center">
                    {hasApiCalls ? (
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full transition-all duration-200 ${
                          isExpanded
                            ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-300 rotate-90"
                            : "bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-500"
                        }`}
                        style={{ transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.2s ease" }}
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <path d="M4.5 2.5L8 6L4.5 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    ) : (
                      <span className="inline-flex items-center justify-center w-6 h-6 text-slate-300 dark:text-slate-600">
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor">
                          <circle cx="4" cy="4" r="3" />
                        </svg>
                      </span>
                    )}
                  </td>

                  {/* Time */}
                  <td className="px-5 py-4 text-sm text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>

                  {/* Event Type */}
                  <td className="px-5 py-4 text-sm whitespace-nowrap">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${eventTypeBadge(log.eventType)}`}>
                      {log.eventType === "frontend.route" ? "Page Visit" : log.eventType}
                    </span>
                  </td>

                  {/* Page / Action */}
                  <td className="px-5 py-4 text-sm text-slate-700 dark:text-slate-300 max-w-[360px]">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {isRoute ? formatRouteName(route) : log.action || formatApiPath(log.path)}
                    </div>
                    {isRoute && (
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-500 font-mono">
                        {route}
                      </div>
                    )}
                    {device && (device.device || device.browser || device.os) && (
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                          <line x1="8" y1="21" x2="16" y2="21" />
                          <line x1="12" y1="17" x2="12" y2="21" />
                        </svg>
                        {[device.device, device.browser, device.os].filter(Boolean).join(" • ")}
                      </div>
                    )}
                  </td>

                  {/* Actor */}
                  <td className="px-5 py-4 text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    <div className="font-medium">{log.actorName || "Anonymous"}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-500">{formatActorRole(log)}</div>
                  </td>

                  {/* API Calls count */}
                  <td className="px-5 py-4 text-sm whitespace-nowrap">
                    {hasApiCalls ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-700/40">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                        </svg>
                        {apiCalls.length} request{apiCalls.length === 1 ? "" : "s"}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="px-5 py-4 text-sm whitespace-nowrap">
                    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${outcomeClass(log.outcome)}`}>
                      {log.outcome} {log.statusCode}
                    </span>
                  </td>

                  {/* IP */}
                  <td className="px-5 py-4 text-sm text-slate-500 dark:text-slate-500 whitespace-nowrap">{log.ipAddress || "-"}</td>
                </tr>

                {/* --- Expanded dropdown: Backend API Calls --- */}
                {isExpanded && hasApiCalls && (
                  <tr className="bg-slate-50/80 dark:bg-slate-800/40">
                    <td colSpan="9" className="px-0 py-0">
                      <div
                        className="overflow-hidden"
                        style={{
                          animation: "slideDown 0.25s ease-out forwards",
                        }}
                      >
                        <div className="mx-5 my-4">
                          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm overflow-hidden">
                            {/* Dropdown header */}
                            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80">
                              <div className="flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-500">
                                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                  <line x1="12" y1="22.08" x2="12" y2="12" />
                                </svg>
                                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                  Backend API Calls
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {apiCalls.length} call{apiCalls.length === 1 ? "" : "s"} during this page visit
                              </span>
                            </div>

                            {/* API calls sub-table wrapper for scrollability */}
                            <div className="max-h-72 overflow-y-auto">
                              <table className="min-w-full divide-y divide-slate-100 dark:divide-slate-700">
                                <thead className="text-left text-xs uppercase tracking-wide text-slate-400 dark:text-slate-500 bg-slate-50/50 dark:bg-slate-800/80 sticky top-0 z-10">
                                  <tr>
                                    <th className="px-4 py-2.5">Method</th>
                                    <th className="px-4 py-2.5">Endpoint</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5">Outcome</th>
                                    <th className="px-4 py-2.5">Time</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50 dark:divide-slate-700/30">
                                  {apiCalls.map((call, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/20 transition-colors duration-100">
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${methodBadge(call.method)}`}>
                                          {call.method}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                          {formatApiPath(call.path)}
                                        </div>
                                        <div className="text-xs text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                                          {call.path}
                                        </div>
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                          call.statusCode >= 400
                                            ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
                                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                                        }`}>
                                          {call.statusCode || "—"}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${outcomeClass(call.outcome)}`}>
                                          {call.outcome || "—"}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        {call.timestamp ? new Date(call.timestamp).toLocaleTimeString() : "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      {/* Slide-down animation keyframe */}
      <style>{`
        @keyframes slideDown {
          from {
            max-height: 0;
            opacity: 0;
          }
          to {
            max-height: 600px;
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );

  if (isLoading) {
    tableContent = <div className="p-8 text-center text-slate-500 dark:text-slate-400">Loading logs...</div>;
  } else if (logs.length === 0) {
    tableContent = <div className="p-8 text-center text-slate-500 dark:text-slate-400">No audit logs found.</div>;
  }

  if (loading) {
    return <LoadingScreen />;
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
        <BackButton fallbackPath="/admin/dashboard" className="mb-3" />
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-indigo-600 dark:text-blue-400 font-semibold">Security trail</p>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Audit Logs</h1>
            <p className="text-slate-600 dark:text-slate-400 mt-2">Frontend page visits with their backend API calls grouped together.</p>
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
            <label htmlFor="audit-role" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role</label>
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
            <label htmlFor="audit-event-type" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Event type</label>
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
              <option value="frontend.route">Page Visit</option>
              <option value="request">Request</option>
              <option value="auth.login">Login</option>
              <option value="auth.logout">Logout</option>
              <option value="audit.delete">Delete</option>
            </select>
          </div>
          <div>
            <label htmlFor="audit-outcome" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Outcome</label>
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

        <div className="flex flex-wrap gap-2 mb-3">{[["7", "Last 7 days"], ["30", "Last 30 days"], ["month", "This month"], ["older", "Older than 90 days"], ["all", "All time"]].map(([value, label]) => <button type="button" key={value} onClick={() => setPreset(value)} className="border rounded-lg px-3 py-2 text-sm dark:text-white">{label}</button>)}</div>
        <form onSubmit={handleDeleteRange} className="flex flex-wrap items-end gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 mb-6">
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="audit-delete-from" className="block text-sm font-medium mb-1">Delete logs from</label>
            <input id="audit-delete-from" type="datetime-local" value={deleteFrom} onChange={(e) => setDeleteFrom(e.target.value)} className="w-full border rounded-lg px-3 py-2 dark:bg-slate-700 dark:text-white" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="audit-delete-to" className="block text-sm font-medium mb-1">Until</label>
            <input id="audit-delete-to" type="datetime-local" value={deleteTo} onChange={(e) => setDeleteTo(e.target.value)} className="w-full border rounded-lg px-3 py-2 dark:bg-slate-700 dark:text-white" />
          </div>
          <button type="submit" className="bg-red-600 text-white px-4 py-2 rounded-lg font-semibold">Delete logs</button>
        </form>

        <button type="button" disabled={!selectedIds.length} onClick={() => setConfirmSelected(true)} className="mb-3 bg-red-600 text-white rounded-lg px-4 py-2 disabled:opacity-50">Delete selected ({selectedIds.length})</button>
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

      {confirmSelected && <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"><div role="dialog" aria-modal="true" aria-labelledby="delete-selected-title" className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-xl max-w-sm w-full"><h3 id="delete-selected-title" className="font-bold text-lg">Delete selected logs?</h3><p className="text-sm mt-2 mb-5">Permanently delete {selectedIds.length} selected log(s)? This cannot be undone.</p><div className="flex justify-end gap-3"><button onClick={() => setConfirmSelected(false)} className="border rounded px-4 py-2">Cancel</button><button onClick={deleteSelected} disabled={deletingSelected} className="bg-red-600 text-white rounded px-4 py-2 disabled:opacity-50">{deletingSelected ? "Deleting…" : "Delete"}</button></div></div></div>}

      {deleteConfirmOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-xl max-w-sm w-full mx-4 border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Confirm Delete</h3>
            <p className="text-slate-600 dark:text-slate-300 mb-6">
              Permanently delete audit logs from {new Date(deleteFrom).toLocaleString()} to {new Date(deleteTo).toLocaleString()}? This cannot be undone.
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
