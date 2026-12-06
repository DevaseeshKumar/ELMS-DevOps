import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useHRSession } from "../hooks/useHRSession";
import HRNavbar from "../components/HRNavbar";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const HRManageLeaves = () => {
  const { hr, loading } = useHRSession();
  const navigate = useNavigate();

  const [leaves, setLeaves] = useState([]);
  const [rejectingLeaveId, setRejectingLeaveId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [leavesByEmployee, setLeavesByEmployee] = useState({});
  const [approvingLeaveId, setApprovingLeaveId] = useState(null);
  const [rejectingNowId, setRejectingNowId] = useState(null);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDepartment, setFilterDepartment] = useState("");
  const [isLoadingData, setIsLoadingData] = useState(true);

  useEffect(() => {
    if (!loading && !hr) {
      toast.error("Session expired. Please login again.");
      navigate("/login");
    }
  }, [hr, loading, navigate]);

  useEffect(() => {
    if (hr) {
      fetchLeaves();
    }
  }, [hr, searchQuery, filterStatus, filterDepartment]);

  const getDatesInRange = (start, end) => {
    const dates = [];
    let current = new Date(start);
    const last = new Date(end);
    while (current <= last) {
      dates.push(current.toISOString().slice(0, 10));
      current.setDate(current.getDate() + 1);
    }
    return dates;
  };

  const fetchLeaves = async () => {
    setIsLoadingData(true);
    try {
      const params = {};
      if (searchQuery) params.search = searchQuery;
      if (filterStatus) params.status = filterStatus;
      if (filterDepartment) params.department = filterDepartment;

      const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/hr/leaves", {
        withCredentials: true,
        params,
      });

      const sortedLeaves = res.data.sort((a, b) => {
        const statusOrder = { Pending: 0, Approved: 1, Rejected: 2 };
        const statusCompare = statusOrder[a.status] - statusOrder[b.status];
        return statusCompare !== 0 ? statusCompare : new Date(b.createdAt) - new Date(a.createdAt);
      });

      setLeaves(sortedLeaves);

      const empMap = {};
      sortedLeaves.forEach((leave) => {
        if (!leave.employee?._id) return;
        const empId = leave.employee._id;

        if (!empMap[empId]) {
          empMap[empId] = {
            employee: leave.employee,
            earnedDays: new Set(),
            sickDays: new Set(),
            casualDays: new Set(),
          };
        }

        if (leave.status !== "Approved") return;

        const dates = getDatesInRange(leave.startDate, leave.endDate);
        const type = (leave.leaveType || "").toLowerCase();

        if (type.includes("earned")) {
          dates.forEach((d) => empMap[empId].earnedDays.add(d));
        } else if (type.includes("sick")) {
          dates.forEach((d) => empMap[empId].sickDays.add(d));
        } else if (type.includes("casual")) {
          dates.forEach((d) => empMap[empId].casualDays.add(d));
        }
      });

      setLeavesByEmployee(empMap);
    } catch (err) {
      toast.error("Failed to fetch leaves.");
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleApprove = async (id) => {
    setApprovingLeaveId(id);
    try {
      const res = await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/api/hr/leaves/${id}`,
        {
          action: "Approved",
          reviewer: { username: hr.username, role: "HR" },
        },
        { withCredentials: true }
      );
      toast.success(res.data.message || "Leave approved");
      await fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || "Approval failed");
    } finally {
      setApprovingLeaveId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      toast.warn("Please provide a reason for rejection.");
      return;
    }
    setRejectingNowId(rejectingLeaveId);
    try {
      const res = await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/api/hr/leaves/${rejectingLeaveId}`,
        {
          action: "Rejected",
          reason: rejectionReason,
          reviewer: { username: hr.username, role: "HR" },
        },
        { withCredentials: true }
      );
      toast.success(res.data.message || "Leave rejected");
      setRejectingLeaveId(null);
      setRejectionReason("");
      await fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || "Rejection failed");
    } finally {
      setRejectingNowId(null);
    }
  };

  const exportToExcel = () => {
    const data = leaves.map((leave) => ({
      Employee: leave.employee?.username,
      ID: leave.employee?.employeeId,
      Type: leave.leaveType,
      Status: leave.status,
      Reason: leave.reason,
      From: new Date(leave.startDate).toLocaleDateString(),
      To: new Date(leave.endDate).toLocaleDateString(),
      ReviewedBy: leave.reviewedBy?.username || "Pending",
      ReviewedAt: leave.reviewedAt ? new Date(leave.reviewedAt).toLocaleString() : "N/A",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leaves");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const file = new Blob([buf], { type: "application/octet-stream" });
    saveAs(file, "LeaveRequests.xlsx");
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const tableData = leaves.map((leave) => [
      leave.employee?.username,
      leave.employee?.employeeId,
      leave.leaveType,
      leave.status,
      leave.reason || "N/A",
      new Date(leave.startDate).toLocaleDateString(),
      new Date(leave.endDate).toLocaleDateString(),
    ]);

    autoTable(doc, {
      head: [["Name", "ID", "Type", "Status", "Reason", "Start", "End"]],
      body: tableData,
    });

    doc.save("LeaveRequests.pdf");
  };

  if (loading) return <LoadingScreen />;
  if (!hr) return null;

  return (
    <div>
      <HRNavbar />
      <ToastContainer />
      <div className="p-6 max-w-7xl mx-auto">
        <BackButton fallbackPath="/hr/dashboard" className="mb-4" />
        <h2 className="text-2xl font-bold mb-6 text-center text-indigo-700 dark:text-cyan-400">Manage Leave Requests</h2>

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
          <div className="flex flex-wrap gap-3 flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ID, status, or type..."
              className="flex-1 min-w-[240px] border border-slate-300 dark:border-cyan-800 rounded-lg p-2 dark:bg-cyan-950 dark:text-white"
            />
            
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="border border-slate-300 dark:border-cyan-800 rounded-lg p-2 dark:bg-cyan-950 dark:text-white text-sm"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
              className="border border-slate-300 dark:border-cyan-800 rounded-lg p-2 dark:bg-cyan-950 dark:text-white text-sm"
            >
              <option value="">All Departments</option>
              <option value="CSE">CSE</option>
              <option value="ECE">ECE</option>
              <option value="EEE">EEE</option>
              <option value="MECH">MECH</option>
              <option value="CIVIL">CIVIL</option>
              <option value="IT">IT</option>
              <option value="HR">HR</option>
              <option value="Finance">Finance</option>
              <option value="Marketing">Marketing</option>
            </select>
          </div>
          
          <div className="flex gap-2">
            <button onClick={exportToExcel} className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 font-medium text-sm transition">
              Export Excel
            </button>
            <button onClick={exportToPDF} className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 font-medium text-sm transition">
              Export PDF
            </button>
          </div>
        </div>

        {isLoadingData ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-cyan-950/60 h-48 rounded-lg border border-slate-200 dark:border-cyan-800" />
            ))}
          </div>
        ) : leaves.length === 0 ? (
          <p className="text-center text-gray-600 dark:text-cyan-200">No leave requests match your search.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {leaves.map((leave) => {
              const empLeaves = leavesByEmployee[leave.employee?._id] || {
                earnedDays: new Set(),
                sickDays: new Set(),
                casualDays: new Set(),
              };

              return (
                <div
                  key={leave._id}
                  className="bg-white dark:bg-cyan-950/60 rounded-lg shadow-lg p-5 space-y-3 border border-slate-200 dark:border-cyan-800 hover:shadow-2xl transition text-slate-800 dark:text-white"
                >
                  <div className="text-lg font-semibold">
                    {leave.employee?.username} ({leave.employee?.employeeId})
                  </div>
                  <div className="text-sm text-slate-500 dark:text-cyan-300">
                    {new Date(leave.startDate).toLocaleDateString()} -{" "}
                    {new Date(leave.endDate).toLocaleDateString()}
                  </div>
                  <p className="text-sm"><strong>Type:</strong> {leave.leaveType}</p>
                  <p className="text-sm"><strong>Reason:</strong> {leave.reason || "N/A"}</p>
                  <p className="text-sm"><strong>Status:</strong> {leave.status}</p>
                  <p className="text-sm"><strong>Reviewed By:</strong> {leave.reviewedBy?.username || "Pending"}</p>
                  <p className="text-sm">
                    <strong>Reviewed At:</strong>{" "}
                    {leave.reviewedAt ? new Date(leave.reviewedAt).toLocaleString() : "Not reviewed yet"}
                  </p>
                  <p className="text-sm">
                    <strong>Leave Taken:</strong><br />
                    Earned: {empLeaves.earnedDays.size} days | Sick: {empLeaves.sickDays.size} days | Casual: {empLeaves.casualDays.size} days
                  </p>

                  <div className="flex gap-2 mt-2">
                    <button
                      disabled={leave.status !== "Pending" || approvingLeaveId === leave._id}
                      onClick={() => handleApprove(leave._id)}
                      className={`flex-1 px-3 py-1 text-white rounded ${
                        leave.status !== "Pending" ? "bg-gray-400 cursor-not-allowed" : "bg-green-600 hover:bg-green-700"
                      } flex items-center justify-center`}
                    >
                      {approvingLeaveId === leave._id ? (
                        <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                      ) : (
                        "Approve"
                      )}
                    </button>

                    <button
                      disabled={leave.status !== "Pending" || rejectingNowId === leave._id}
                      onClick={() => setRejectingLeaveId(leave._id)}
                      className={`flex-1 px-3 py-1 text-white rounded ${
                        leave.status !== "Pending" ? "bg-gray-400 cursor-not-allowed" : "bg-red-600 hover:bg-red-700"
                      } flex items-center justify-center`}
                    >
                      {rejectingNowId === leave._id ? (
                        <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                      ) : (
                        "Reject"
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Rejection Modal */}
        {rejectingLeaveId && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-sm">
              <h3 className="text-lg font-bold mb-3 text-red-600">Enter Rejection Reason</h3>
              <textarea
                rows="4"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full border p-2 rounded mb-4"
                placeholder="Reason for rejecting leave..."
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setRejectingLeaveId(null);
                    setRejectionReason("");
                  }}
                  className="px-4 py-1 bg-gray-400 text-white rounded"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReject}
                  className="px-4 py-1 bg-red-600 text-white rounded flex items-center justify-center"
                >
                  {rejectingNowId === rejectingLeaveId ? (
                    <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                  ) : (
                    "Submit"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default HRManageLeaves;
