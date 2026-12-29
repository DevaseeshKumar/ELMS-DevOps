import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import { useAdminSession } from "../hooks/useAdminSession";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { ToastContainer, toast } from "react-toastify";
import { FaUserTie } from "react-icons/fa";
import QRCode from "react-qr-code";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";

const ViewEmployees = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [leavesByEmployee, setLeavesByEmployee] = useState({});
  const [leaveRecords, setLeaveRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [qrValue, setQrValue] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrTimestamp, setQrTimestamp] = useState(null);
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedBalance, setSelectedBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [adjustment, setAdjustment] = useState({ category: "casual", days: "", reason: "" });

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => {
        navigate("/login");
      }, 1000);
    }
  }, [admin, loading, navigate]);

  useEffect(() => {
    if (admin) fetchData();
  }, [admin]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      await fetchEmployees();
      await fetchLeaves();
    } catch (err) {
      toast.error("Failed to load data", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchEmployees = async () => {
    const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/employees", {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch employees");
    const data = await res.json();
    setEmployees(data);
    setEmployeeCount(data.length);
  };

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
    const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/leaves", {
      credentials: "include",
    });
    if (!res.ok) throw new Error("Failed to fetch leaves");
    const leaves = await res.json();
    setLeaveRecords(leaves);

    const empMap = {};
    leaves.forEach((leave) => {
      if (!leave.employee?._id) return;
      const empId = leave.employee._id;

      if (!empMap[empId]) {
        empMap[empId] = {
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
  };

  const handleDeleteClick = (id) => {
    setEmployeeToDelete(id);
  };

  const executeDelete = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/employee/${employeeToDelete}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (res.ok) {
        const updated = employees.filter((emp) => emp._id !== employeeToDelete);
        setEmployees(updated);
        setEmployeeCount(updated.length);
        toast.success("Employee deleted successfully", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      } else {
        toast.error("Delete failed", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      }
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Server error while deleting.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  const updateEmployee = (id) => {
    navigate(`/admin/update-employee/${id}`);
  };

  const viewEmployeeDetails = async (employee) => {
    setSelectedEmployee(employee);
    setSelectedBalance(null);
    setBalanceLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/employee/${employee._id}/leave-balance`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch leave balance");
      setSelectedBalance(await res.json());
    } catch (err) {
      toast.error("Failed to load employee leave details");
    } finally {
      setBalanceLoading(false);
    }
  };

  const submitAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/employee/${selectedEmployee._id}/leave-balance/adjustments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...adjustment, days: Number(adjustment.days), year: selectedBalance?.year }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success("Leave balance updated");
      setAdjustment({ category: "casual", days: "", reason: "" });
      viewEmployeeDetails(selectedEmployee);
    } catch (err) {
      toast.error(err.message || "Failed to update leave balance");
    }
  };

  const exportToExcel = () => {
    const data = employees.map((emp) => {
      const leaveSummary = leavesByEmployee[emp._id] || {
        earnedDays: new Set(),
        sickDays: new Set(),
        casualDays: new Set(),
      };

      return {
        Username: emp.username,
        EmployeeID: emp.employeeId,
        Email: emp.email,
        Phone: emp.phone,
        Gender: emp.gender,
        Department: emp.department,
        "Earned Leave Taken": leaveSummary.earnedDays.size,
        "Sick Leave Taken": leaveSummary.sickDays.size,
        "Casual Leave Taken": leaveSummary.casualDays.size,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Employees");

    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    const fileData = new Blob([excelBuffer], {
      type: "application/octet-stream",
    });

    saveAs(fileData, "Employees_List.xlsx");
  };

  const departments = Array.from(new Set(employees.map((e) => e.department).filter(Boolean)));

  const filteredEmployees = employees.filter((emp) => {
    const matchesDept = departmentFilter === "all" || (emp.department || "").toLowerCase() === departmentFilter.toLowerCase();
    const matchesQuery =
      (emp.username || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (emp.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (emp.department || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (emp.employeeId || "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDept && matchesQuery;
  });

  return (
    <div>
      <AdminNavbar />
      <ToastContainer position="top-right" />

      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <BackButton fallbackPath="/admin/dashboard" className="mb-3" />
            <h2 className="text-3xl font-extrabold text-slate-800 dark:text-white">All Employees Directory</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage, update, or generate ID credentials for your organization.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button
              onClick={() => navigate("/admin/add-employee")}
              className="bg-cyan-600 hover:bg-cyan-700 transition text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm flex items-center gap-2"
            >
              + Add Employee
            </button>
            <button
              onClick={exportToExcel}
              className="bg-green-600 hover:bg-green-700 transition text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm shrink-0"
            >
              Download Excel
            </button>
          </div>
        </div>

        {/* Filters & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6 bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
            <input
              type="text"
              placeholder="Search by name, email, department, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-80 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm"
            />
            {/* Department Dropdown Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
            >
              <option value="all">All Departments ({employees.length})</option>
              {departments.map((dept, idx) => (
                <option key={idx} value={dept}>
                  {dept} ({employees.filter((e) => e.department === dept).length})
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs font-mono text-slate-400 shrink-0">
            Showing {filteredEmployees.length} of {employees.length} employees
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 bg-slate-200 dark:bg-slate-700 rounded-xl w-full" />
            ))}
          </div>
        ) : employees.length === 0 ? (
          <p className="text-center text-slate-600 dark:text-slate-400 py-10">No employees found in system.</p>
        ) : filteredEmployees.length === 0 ? (
          <p className="text-center text-slate-600 dark:text-slate-400 py-10">No employees found matching filter criteria.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEmployees.map((emp) => {
              const leaveSummary = leavesByEmployee[emp._id] || {
                earnedDays: new Set(),
                sickDays: new Set(),
                casualDays: new Set(),
              };
              return (
                <div
                  key={emp._id}
                  className="bg-white border border-gray-200 rounded-lg p-5 shadow hover:shadow-lg transition-shadow duration-300"
                >
                  <div className="flex items-center gap-4">
                    {emp.profileImage ? (
                      <img
                        src={`${import.meta.env.VITE_API_BASE_URL}${emp.profileImage}`}
                        alt="Employee"
                        className="w-16 h-16 rounded-full object-cover border"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl select-none">
                        {emp.username?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="text-lg font-bold">{emp.username}</h3>
                      <p className="text-sm text-gray-500">{emp.email}</p>
                      <p className="text-sm text-gray-500">{emp.phone}</p>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-gray-700 space-y-1">
                    <p><strong>Employee ID:</strong> {emp.employeeId}</p>
                    <p><strong>Gender:</strong> {emp.gender}</p>
                    <p><strong>Department:</strong> {emp.department}</p>
                    <p><strong>Earned Leave Taken:</strong> <span className="text-green-700 font-semibold">{leaveSummary.earnedDays.size}</span></p>
                    <p><strong>Sick Leave Taken:</strong> <span className="text-red-600 font-semibold">{leaveSummary.sickDays.size}</span></p>
                    <p><strong>Casual Leave Taken:</strong> <span className="text-yellow-600 font-semibold">{leaveSummary.casualDays.size}</span></p>
                  </div>
                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      onClick={() => updateEmployee(emp._id)}
                      className="bg-yellow-500 text-white px-3 py-1 rounded hover:bg-yellow-600 transition"
                    >
                      Update
                    </button>
                    <button
                      onClick={() => viewEmployeeDetails(emp)}
                      className="bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-700 transition"
                    >
                      Details
                    </button>
                    <button
                      onClick={() => handleDeleteClick(emp._id)}
                      className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600 transition"
                    >
                      Delete
                    </button>
                    <button
                     onClick={() => {
  const timestamp = new Date().toLocaleString();
  const qrData = `Employee Details:
ID: ${emp.employeeId}
Username: ${emp.username}
Email: ${emp.email}
Department: ${emp.department}
Generated At: ${timestamp}
View Profile: http://localhost:8000/employee/${emp._id}`;

  setQrValue(qrData);
  setQrTimestamp(timestamp);
  setQrModalOpen(true);
}}

                      className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition"
                    >
                      Show QR
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* QR Modal */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 text-slate-800 dark:text-white">
            <div className="flex justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4 mb-4">
              <div>
                <h2 className="text-xl font-bold">{selectedEmployee.username}</h2>
                <p className="text-sm text-slate-500">{selectedEmployee.employeeId} · {selectedEmployee.department || "No department"}</p>
              </div>
              <button onClick={() => setSelectedEmployee(null)} className="text-sm px-3 py-1 rounded bg-slate-600 text-white">Close</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-6">
              <p><strong>Email:</strong> {selectedEmployee.email}</p>
              <p><strong>Phone:</strong> {selectedEmployee.phone || "Not recorded"}</p>
              <p><strong>Gender:</strong> {selectedEmployee.gender || "Not recorded"}</p>
              <p><strong>Role:</strong> Employee</p>
            </div>
            <h3 className="font-bold mb-3">{selectedBalance?.year || new Date().getFullYear()} Leave Balance</h3>
            {balanceLoading ? <p className="text-sm text-slate-500">Loading leave balance…</p> : selectedBalance && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                  {Object.entries(selectedBalance.categories).map(([category, values]) => (
                    <div key={category} className="border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                      <p className="font-semibold capitalize">{category} Leave</p>
                      <p className="text-2xl font-bold text-cyan-600">{values.available} available</p>
                      <p className="text-xs text-slate-500 mt-1">Base {values.allocation} · Carried {values.carriedForward} · Added {values.adjusted} · Pending {values.pending} · Used {values.used}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={submitAdjustment} className="border-t border-slate-200 dark:border-slate-700 pt-4">
                  <h3 className="font-bold mb-3">Adjust Leave Balance</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select value={adjustment.category} onChange={(e) => setAdjustment({ ...adjustment, category: e.target.value })} className="border rounded-lg p-2 dark:bg-slate-800">
                      <option value="casual">Casual</option><option value="sick">Sick</option><option value="earned">Earned</option>
                    </select>
                    <input type="number" step="1" required value={adjustment.days} onChange={(e) => setAdjustment({ ...adjustment, days: e.target.value })} placeholder="Days (+/-)" className="border rounded-lg p-2 dark:bg-slate-800" />
                    <input required value={adjustment.reason} onChange={(e) => setAdjustment({ ...adjustment, reason: e.target.value })} placeholder="Reason for adjustment" className="border rounded-lg p-2 dark:bg-slate-800" />
                  </div>
                  <button className="mt-3 bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 rounded-lg text-sm font-semibold">Save adjustment</button>
                </form>
                {selectedBalance.adjustments?.length > 0 && <div className="mt-5 border-t border-slate-200 dark:border-slate-700 pt-4"><h3 className="font-bold mb-2">Adjustment History</h3>{selectedBalance.adjustments.slice().reverse().map((item) => <p key={item._id} className="text-xs py-1"><strong className="capitalize">{item.category}</strong>: {item.days > 0 ? "+" : ""}{item.days} day(s) — {item.reason}</p>)}</div>}
              </>
            )}
            <div className="mt-5 border-t border-slate-200 dark:border-slate-700 pt-4">
              <h3 className="font-bold mb-2">Approved & Rejected Leave History</h3>
              {leaveRecords.filter((leave) => leave.employee?._id === selectedEmployee._id && ["Approved", "Rejected"].includes(leave.status)).length === 0 ? <p className="text-sm text-slate-500">No decided leave requests.</p> : (
                <div className="space-y-2 max-h-52 overflow-y-auto">{leaveRecords.filter((leave) => leave.employee?._id === selectedEmployee._id && ["Approved", "Rejected"].includes(leave.status)).map((leave) => <div key={leave._id} className="text-xs rounded border border-slate-200 dark:border-slate-700 p-2"><div className="flex justify-between gap-3"><strong>{leave.leaveType}</strong><span className={leave.status === "Approved" ? "text-emerald-600" : "text-red-600"}>{leave.status}</span></div><p>{new Date(leave.startDate).toLocaleDateString()} – {new Date(leave.endDate).toLocaleDateString()} · {leave.workingDays || "—"} working day(s)</p><p>Reason: {leave.reason}</p>{leave.comment && <p>Comment: {leave.comment}</p>}</div>)}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-80">
            <h2 className="text-lg font-bold mb-4 text-center">Employee QR Code</h2>
            <QRCode value={qrValue} size={150} className="mx-auto" />
            <p className="text-xs mt-2 text-center text-gray-500">Generated: {qrTimestamp}</p>
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => setQrModalOpen(false)}
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-1 rounded"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {employeeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
          <div className="bg-white dark:bg-cyan-950 p-6 rounded-lg shadow-xl max-w-sm w-full text-slate-800 dark:text-white border border-slate-200 dark:border-cyan-800">
            <h3 className="text-lg font-bold mb-4">Confirm Deletion</h3>
            <p className="text-sm text-slate-600 dark:text-cyan-200 mb-6">
              Are you sure you want to permanently delete this employee? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setEmployeeToDelete(null)}
                className="px-4 py-2 border rounded-lg hover:bg-slate-50 dark:hover:bg-cyan-900 transition text-sm text-slate-700 dark:text-cyan-100"
              >
                Cancel
              </button>
              <button
                onClick={executeDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition text-sm font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
};

export default ViewEmployees;
