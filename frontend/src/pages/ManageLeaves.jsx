import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useAdminSession } from "../hooks/useAdminSession";
import AdminNavbar from "../components/AdminNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const ManageLeaves = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();

  const [leaves, setLeaves] = useState([]);
  const [leavesByEmployee, setLeavesByEmployee] = useState({});
  const [approvingLeaveId, setApprovingLeaveId] = useState(null);
  const [rejectingLeaveId, setRejectingLeaveId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectingNowId, setRejectingNowId] = useState(null);
  const [showMap, setShowMap] = useState(null);
  const [showInfo, setShowInfo] = useState(null);

  // Filters and Deletion States
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterDepartment, setFilterDepartment] = useState("");
  const [deleteFrom, setDeleteFrom] = useState("");
  const [deleteTo, setDeleteTo] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [singleDeleteId, setSingleDeleteId] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(true);

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      navigate("/login");
    }
  }, [admin, loading, navigate]);

  useEffect(() => {
    if (admin) {
      fetchLeaves();
    }
  }, [admin, searchTerm, filterStatus, filterDepartment]);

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
      if (searchTerm) params.search = searchTerm;
      if (filterStatus) params.status = filterStatus;
      if (filterDepartment) params.department = filterDepartment;

      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/admin/leaves`, {
        withCredentials: true,
        params,
      });

      const sortedLeaves = res.data.sort((a, b) => {
        const statusOrder = { Pending: 0, Approved: 1, Rejected: 2 };
        const statusCompare = statusOrder[a.status] - statusOrder[b.status];
        if (statusCompare !== 0) return statusCompare;
        return new Date(b.createdAt) - new Date(a.createdAt);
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
      console.error(err);
      toast.error("Failed to fetch leave data", {
        position: "top-right",
        theme: "colored",
      });
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleApprove = async (id) => {
    setApprovingLeaveId(id);
    try {
      const res = await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/api/admin/leave-decision/${id}`,
        {
          action: "Approved",
          reviewer: { username: admin.username, role: "Admin" },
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
        `${import.meta.env.VITE_API_BASE_URL}/api/admin/leave-decision/${rejectingLeaveId}`,
        {
          action: "Rejected",
          reason: rejectionReason,
          reviewer: { username: admin.username, role: "Admin" },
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
        `${import.meta.env.VITE_API_BASE_URL}/api/admin/leaves/delete-range`,
        { from: deleteFrom, to: deleteTo },
        { withCredentials: true }
      );

      toast.success(`${res.data.deletedCount || 0} leave request(s) deleted`, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });

      fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete leave requests", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  const handleDeleteLeave = (id) => {
    setSingleDeleteId(id);
  };

  const executeSingleDelete = async () => {
    try {
      const res = await axios.delete(
        `${import.meta.env.VITE_API_BASE_URL}/api/admin/leaves/${singleDeleteId}`,
        { withCredentials: true }
      );
      toast.success(res.data.message || "Leave request deleted successfully");
      fetchLeaves();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete leave request");
    } finally {
      setSingleDeleteId(null);
    }
  };

  const exportToExcel = () => {
    const data = leaves.map((leave) => ({
      Employee: leave.employee?.username,
      ID: leave.employee?.employeeId,
      Type: leave.leaveType,
      Reason: leave.reason,
      Status: leave.status,
      From: leave.startDate,
      To: leave.endDate,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leaves");
    XLSX.writeFile(wb, "leaves.xlsx");
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text("Leave Requests", 14, 15);
    const tableData = leaves.map((leave) => [
      leave.employee?.username,
      leave.employee?.employeeId,
      leave.leaveType,
      new Date(leave.startDate).toLocaleDateString(),
      new Date(leave.endDate).toLocaleDateString(),
      leave.status,
      leave.reviewedBy?.username || "Pending",
    ]);

    autoTable(doc, {
      head: [["Name", "Employee ID", "Type", "Start", "End", "Status", "Reviewed By"]],
      body: tableData,
      startY: 25,
    });

    doc.save("LeaveRequests.pdf");
  };

  return (
    <div>
      <AdminNavbar />
      <ToastContainer />
      <div className="p-6 max-w-7xl mx-auto">
        <BackButton fallbackPath="/admin/dashboard" className="mb-4" />
        <h2 className="text-2xl font-bold mb-6 text-center text-indigo-700 dark:text-cyan-400">
          Manage Leave Requests
        </h2>

        {/* Date Range Delete (Same as Audit Logs) */}
        <div className="bg-slate-50 dark:bg-cyan-950/40 border border-slate-200 dark:border-cyan-800 p-4 rounded-lg mb-6 shadow-inner text-slate-800 dark:text-white">
          <h3 className="text-sm font-semibold mb-3">Delete Leave Requests in Date Range (by Creation Date)</h3>
          <form onSubmit={handleDeleteRange} className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-cyan-300 uppercase tracking-wider mb-1">From</label>
              <input
                type="datetime-local"
                value={deleteFrom}
                onChange={(e) => setDeleteFrom(e.target.value)}
                className="w-full border rounded-lg p-2 dark:bg-cyan-950 dark:border-cyan-800 text-sm"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-cyan-300 uppercase tracking-wider mb-1">To</label>
              <input
                type="datetime-local"
                value={deleteTo}
                onChange={(e) => setDeleteTo(e.target.value)}
                className="w-full border rounded-lg p-2 dark:bg-cyan-950 dark:border-cyan-800 text-sm"
              />
            </div>
            <button type="submit" className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg text-sm transition">
              Delete Range
            </button>
          </form>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap gap-3 flex-1">
            <input
              type="text"
              placeholder="Search employee, email, ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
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
            <button onClick={exportToExcel} className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium transition text-sm">
              Export Excel
            </button>
            <button onClick={exportToPDF} className="px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 font-medium transition text-sm">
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
          <p className="text-center text-gray-600 dark:text-cyan-200">No leave requests available.</p>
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
                  <p className="text-sm">
                    <strong>Type:</strong> {leave.leaveType}
                  </p>
                  <p className="text-sm">
                    <strong>Reason:</strong> {leave.reason || "N/A"}
                  </p>
                  <p className="text-sm">
                    <strong>Status:</strong> {leave.status}
                  </p>
                  <p className="text-sm">
                    <strong>Reviewed By:</strong>{" "}
                    {leave.reviewedBy?.username
                      ? `${leave.reviewedBy.username} (${leave.reviewedBy.role})`
                      : "Pending"}
                  </p>
                  <p className="text-sm">
                    <strong>Reviewed At:</strong>{" "}
                    {leave.reviewedAt
                      ? new Date(leave.reviewedAt).toLocaleString()
                      : "Not reviewed yet"}
                  </p>
                  <p className="text-sm">
                    <strong>Leave Taken:</strong>
                    <br />
                    Earned: {empLeaves.earnedDays.size} days | Sick:{" "}
                    {empLeaves.sickDays.size} days | Casual:{" "}
                    {empLeaves.casualDays.size} days
                  </p>

                  <div className="flex gap-2 mt-2">
                    <button
                      disabled={
                        leave.status !== "Pending" ||
                        approvingLeaveId === leave._id
                      }
                      onClick={() => handleApprove(leave._id)}
                      className={`flex-1 px-3 py-1 text-white rounded ${
                        leave.status !== "Pending"
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-green-600 hover:bg-green-700"
                      } flex items-center justify-center`}
                    >
                      {approvingLeaveId === leave._id ? (
                        <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                      ) : (
                        "Approve"
                      )}
                    </button>

                    <button
                      disabled={
                        leave.status !== "Pending" ||
                        rejectingNowId === leave._id
                      }
                      onClick={() => setRejectingLeaveId(leave._id)}
                      className={`flex-1 px-3 py-1 text-white rounded ${
                        leave.status !== "Pending"
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-red-600 hover:bg-red-700"
                      } flex items-center justify-center`}
                    >
                      {rejectingNowId === leave._id ? (
                        <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                      ) : (
                        "Reject"
                      )}
                    </button>
                  </div>

                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => setShowMap(leave)}
                      className="flex-1 px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs"
                    >
                      View Location
                    </button>
                    <button
                      onClick={() => setShowInfo(leave)}
                      className="flex-1 px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs"
                    >
                      More Info
                    </button>
                    <button
                      onClick={() => handleDeleteLeave(leave._id)}
                      className="flex-1 px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Delete Confirm Modal */}
        {deleteConfirmOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-cyan-950 p-6 rounded-lg shadow-xl max-w-sm w-full text-slate-800 dark:text-white border border-slate-200 dark:border-cyan-800">
              <h3 className="text-lg font-bold mb-4">Confirm Deletion</h3>
              <p className="text-sm text-slate-600 dark:text-cyan-200 mb-6">
                Are you sure you want to permanently delete all leave requests created from {deleteFrom} to {deleteTo}? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="px-4 py-2 border rounded-lg hover:bg-slate-50 dark:hover:bg-cyan-900 transition text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setDeleteConfirmOpen(false);
                    executeDeleteRange();
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Single Delete Confirm Modal */}
        {singleDeleteId && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-cyan-950 p-6 rounded-lg shadow-xl max-w-sm w-full text-slate-800 dark:text-white border border-slate-200 dark:border-cyan-800">
              <h3 className="text-lg font-bold mb-4">Confirm Deletion</h3>
              <p className="text-sm text-slate-600 dark:text-cyan-200 mb-6">
                Are you sure you want to permanently delete this leave request? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setSingleDeleteId(null)}
                  className="px-4 py-2 border rounded-lg hover:bg-slate-50 dark:hover:bg-cyan-900 transition text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={executeSingleDelete}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm font-semibold"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {rejectingLeaveId && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-sm">
              <h3 className="text-lg font-bold mb-3 text-red-600">
                Enter Rejection Reason
              </h3>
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
                  className="px-4 py-1 bg-red-600 text-white rounded"
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        )}

        {showMap && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-4 rounded-lg shadow-lg w-full max-w-md relative">
              <h3 className="text-lg font-bold mb-2 text-blue-700">Location Map</h3>
              <iframe
                title="Google Maps"
                width="100%"
                height="300"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                src={`https://maps.google.com/maps?q=${showMap.latitude},${showMap.longitude}&z=15&output=embed`}
              ></iframe>
              <div className="flex justify-end mt-4">
                <button
                  onClick={() => setShowMap(null)}
                  className="px-4 py-1 bg-gray-500 text-white rounded"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {showInfo && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-lg w-full max-w-sm">
              <h3 className="text-lg font-bold mb-3 text-indigo-700">More Info</h3>
              <p className="text-sm mb-2">
                <strong>IP Address:</strong> {showInfo.ipAddress || "Not Available"}
              </p>
              <p className="text-sm mb-4">
                <strong>Location Name:</strong> {showInfo.locationName || "Not Available"}
              </p>
              <div className="flex justify-end">
                <button
                  onClick={() => setShowInfo(null)}
                  className="px-4 py-1 bg-gray-500 text-white rounded"
                >
                  Close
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

export default ManageLeaves;
