import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import EmployeeNavbar from "../components/EmployeeNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import {
  FaCheckCircle,
  FaHourglassHalf,
  FaTimesCircle,
  FaCalendarAlt,
  FaFilter,
  FaInfoCircle,
} from "react-icons/fa";

// ─── Public Holidays 2026/2027 ───────────────────────────────────────────────
const PUBLIC_HOLIDAYS = [
  "2026-01-01", // New Year's Day
  "2026-01-19", // Martin Luther King Jr. Day
  "2026-02-16", // Presidents' Day
  "2026-05-25", // Memorial Day
  "2026-07-04", // Independence Day
  "2026-09-07", // Labor Day
  "2026-11-26", // Thanksgiving Day
  "2026-12-25", // Christmas Day
  "2027-01-01",
  "2027-01-18",
  "2027-02-15",
  "2027-05-31",
  "2027-07-04",
  "2027-09-06",
  "2027-11-25",
  "2027-12-25",
];

const isWeekend = (date) => {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
};

const isHoliday = (dateStr) => {
  return PUBLIC_HOLIDAYS.includes(dateStr);
};

const getWorkingDatesInRange = (start, end) => {
  const dates = [];
  let current = new Date(start);
  const last = new Date(end);
  while (current <= last) {
    const dateStr = current.toISOString().slice(0, 10);
    if (!isWeekend(current) && !isHoliday(dateStr)) {
      dates.push(dateStr);
    }
    current.setDate(current.getDate() + 1);
  }
  return dates;
};

const LeaveHistory = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();
  const location = useLocation();

  const [leaves, setLeaves] = useState([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterType, setFilterType] = useState("");
  const [leaveSummary, setLeaveSummary] = useState({
    approved: 0,
    pending: 0,
    rejected: 0,
    earned: 0,
    sick: 0,
    casual: 0,
  });

  const [error, setError] = useState("");
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [cancelModal, setCancelModal] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");

  useEffect(() => {
    if (location.state?.message) {
      toast.warn(location.state.message, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  }, [location.state]);

  useEffect(() => {
    if (!loading && !employee) {
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
      });
    }

    const fetchLeaves = async () => {
      try {
        const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-leaves", {
          withCredentials: true,
        });
        // Sort leaves newest first
        const sorted = res.data.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
        setLeaves(sorted);
        calculateSummary(sorted);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to fetch leave history");
      } finally {
        setIsLoadingData(false);
      }
    };

    const calculateSummary = (leavesList) => {
      const summary = {
        approved: 0,
        pending: 0,
        rejected: 0,
        earned: 0,
        sick: 0,
        casual: 0,
      };

      leavesList.forEach((leave) => {
        const status = leave.status.toLowerCase();
        if (summary[status] !== undefined) {
          summary[status]++;
        }

        if (leave.status === "Approved") {
          const workingDays = leave.workingDays ?? getWorkingDatesInRange(leave.startDate, leave.endDate).length;
          const type = leave.leaveType.toLowerCase();
          if (type.includes("earned")) summary.earned += workingDays;
          if (type.includes("sick")) summary.sick += workingDays;
          if (type.includes("casual")) summary.casual += workingDays;
        }
      });

      setLeaveSummary(summary);
    };

    if (employee) {
      fetchLeaves();
    }
  }, [employee, loading, navigate]);

  const getStatusStyle = (status) => {
    switch (status.toLowerCase()) {
      case "approved":
        return "text-emerald-700 bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900";
      case "pending":
        return "text-amber-700 bg-amber-100 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200 dark:border-amber-900";
      case "rejected":
        return "text-rose-700 bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200 dark:border-rose-900";
      case "cancelled":
        return "text-slate-700 bg-slate-100 border-slate-300 dark:!bg-slate-700 dark:!text-slate-100 dark:!border-slate-500";
      default:
        return "text-slate-600 bg-slate-100 border-slate-200";
    }
  };

  const getGradientByType = (type) => {
    const t = type.toLowerCase();
    if (t.includes("earned")) {
      return "border-l-4 border-cyan-500 bg-gradient-to-r from-cyan-500/5 to-transparent";
    }
    if (t.includes("sick")) {
      return "border-l-4 border-purple-500 bg-gradient-to-r from-purple-500/5 to-transparent";
    }
    if (t.includes("casual")) {
      return "border-l-4 border-orange-500 bg-gradient-to-r from-orange-500/5 to-transparent";
    }
    return "border-l-4 border-slate-300";
  };

  const filteredLeaves = leaves.filter((leave) => {
    const matchesStatus = filterStatus ? leave.status === filterStatus : true;
    const matchesType = filterType ? leave.leaveType === filterType : true;
    return matchesStatus && matchesType;
  });
  const canRequestCancellation = (leave) => {
    const tomorrow = new Date(); tomorrow.setHours(0, 0, 0, 0); tomorrow.setDate(tomorrow.getDate() + 1);
    const start = new Date(leave.startDate); start.setHours(0, 0, 0, 0);
    return ["Pending", "Approved"].includes(leave.status) && start >= tomorrow && leave.changeRequest?.status !== "Pending";
  };

  const requestCancellation = async () => {
    if (!cancelModal) return;
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/employee/leaves/${cancelModal}/cancellation`, { reason: cancellationReason }, { withCredentials: true });
      toast.success(res.data.message);
      const refreshed = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/employee/my-leaves`, { withCredentials: true });
      setLeaves(refreshed.data.sort((a, b) => new Date(b.startDate) - new Date(a.startDate)));
      setCancelModal(null); setCancellationReason("");
    } catch (err) { toast.error(err.response?.data?.message || "Could not request cancellation"); }
  };

  if (loading) return <LoadingScreen />;
  if (!employee) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-cyan-950 text-slate-800 dark:text-white flex flex-col justify-between">
      <div>
        <EmployeeNavbar />
        <ToastContainer position="top-right" autoClose={3000} theme="colored" />

        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          <header className="mb-8">
            <BackButton fallbackPath="/employee/dashboard" className="mb-3" />
            <h1 className="text-3xl font-extrabold text-cyan-800 dark:text-cyan-400">
              Leave History & Schedule
            </h1>
            <p className="text-slate-500 dark:text-cyan-200 mt-2">
              Track your leave balances, history of requests, and calendar view.
            </p>
          </header>

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 flex items-center gap-3">
              <FaInfoCircle />
              <span>{error}</span>
            </div>
          )}

          {/* Stats Section */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
            <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-5 rounded-xl shadow-sm flex items-center gap-4">
              <div className="p-3 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-full text-2xl">
                <FaCheckCircle />
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Approved Leaves</p>
                <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
                  {leaveSummary.approved}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-5 rounded-xl shadow-sm flex items-center gap-4">
              <div className="p-3 bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-full text-2xl">
                <FaHourglassHalf />
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Pending Approvals</p>
                <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
                  {leaveSummary.pending}
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-5 rounded-xl shadow-sm flex items-center gap-4">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-full text-2xl">
                <FaTimesCircle />
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Rejected Leaves</p>
                <p className="text-2xl font-bold mt-1 text-rose-600 dark:text-rose-400">
                  {leaveSummary.rejected}
                </p>
              </div>
            </div>
          </div>

          {/* Main Content List */}
          <div className="space-y-6 max-w-4xl mx-auto">
            
            {/* Filters Header */}
            <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-4 rounded-xl shadow-sm flex flex-wrap gap-4 items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <FaFilter className="text-cyan-600 dark:text-cyan-400" />
                <span>Filter Requests</span>
              </div>
              <div className="flex gap-3">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="border border-slate-200 dark:border-cyan-800 rounded-lg p-2 dark:bg-cyan-950 text-xs font-medium"
                >
                  <option value="">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="border border-slate-200 dark:border-cyan-800 rounded-lg p-2 dark:bg-cyan-950 text-xs font-medium"
                >
                  <option value="">All Types</option>
                  <option value="Earned Leave">Earned Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Casual Leave">Casual Leave</option>
                </select>
              </div>
            </div>

            {/* Leave Cards */}
            {isLoadingData ? (
              <div className="animate-pulse space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-32 bg-slate-200 dark:bg-cyan-900/60 rounded-xl" />
                ))}
              </div>
            ) : filteredLeaves.length === 0 ? (
              <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 rounded-xl p-12 text-center text-slate-500 dark:text-cyan-200">
                <FaCalendarAlt className="mx-auto text-4xl mb-4 text-slate-300" />
                <p className="text-sm font-medium">No matching leave records found.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredLeaves.map((leave) => (
                  <div
                    key={leave._id}
                    className={`bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-5 rounded-xl shadow-sm transition hover:shadow-md ${getGradientByType(
                      leave.leaveType
                    )}`}
                  >
                    <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
                          {leave.leaveType}
                        </span>
                        <h4 className="text-base font-bold mt-0.5">
                          {new Date(leave.startDate).toLocaleDateString()} —{" "}
                          {new Date(leave.endDate).toLocaleDateString()}
                        </h4>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusStyle(
                          leave.status
                        )}`}
                      >
                        {leave.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mt-3 pt-3 border-t border-slate-100 dark:border-cyan-800/40 text-slate-600 dark:text-cyan-200">
                      <div>
                        <p className="font-semibold text-slate-400 uppercase tracking-wider text-[9px] mb-0.5">Reason</p>
                        <p className="text-sm font-medium text-slate-800 dark:text-white">
                          {leave.reason || "N/A"}
                        </p>
                      </div>
                      {leave.status !== "Pending" && (
                        <div>
                          <p className="font-semibold text-slate-400 uppercase tracking-wider text-[9px] mb-0.5">
                            Reviewed By ({leave.reviewedBy?.role || "Approver"})
                          </p>
                          <p className="text-sm font-medium text-slate-800 dark:text-white">
                            {leave.reviewedBy?.username || "Admin"}
                          </p>
                          {leave.comment && (
                            <p className="text-xs italic text-slate-500 mt-1">
                              "{leave.comment}"
                            </p>
                          )}
                        </div>
                      )}
                      {canRequestCancellation(leave) && <button onClick={() => setCancelModal(leave._id)} className="mt-3 text-xs font-semibold px-3 py-1.5 rounded bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:!bg-red-950 dark:!text-red-100 dark:!border-red-800 dark:hover:!bg-red-900">Request cancellation</button>}
                      {leave.changeRequest?.status === "Pending" && <p className="mt-3 text-xs text-amber-600 font-semibold">Cancellation request pending review</p>}
                      {leave.changeRequest?.type === "Cancellation" && leave.changeRequest.status === "Rejected" && (
                        <details className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                          <summary className="font-semibold cursor-pointer">Cancellation request rejected — view details</summary>
                          <p className="mt-1">Your leave remains {leave.status.toLowerCase()}.</p>
                          <p className="mt-1">Reviewed by: {leave.changeRequest.reviewedBy?.username ? `${leave.changeRequest.reviewedBy.username} (${leave.changeRequest.reviewedBy.role})` : "Not recorded"}</p>
                          {leave.changeRequest.reviewComment && <p className="mt-1">Reviewer comment: {leave.changeRequest.reviewComment}</p>}
                          {leave.changeRequest.reviewedAt && <p className="mt-1">Reviewed: {new Date(leave.changeRequest.reviewedAt).toLocaleString()}</p>}
                        </details>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {cancelModal && <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"><div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl"><h3 className="text-lg font-bold">Request leave cancellation</h3><p className="text-sm text-slate-500 mt-2">Your balance is restored only after approval.</p><textarea value={cancellationReason} onChange={(e) => setCancellationReason(e.target.value)} placeholder="Reason (optional)" className="w-full border rounded-lg p-3 mt-4" rows="3"/><div className="flex justify-end gap-3 mt-5"><button onClick={() => setCancelModal(null)} className="px-4 py-2 border rounded-lg">Keep leave</button><button onClick={requestCancellation} className="px-4 py-2 bg-red-600 text-white rounded-lg">Send request</button></div></div></div>}
      <Footer />
    </div>
  );
};

export default LeaveHistory;
