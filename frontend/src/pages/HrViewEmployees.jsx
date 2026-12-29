import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import HRNavbar from "../components/HRNavbar";
import { useHRSession } from "../hooks/useHRSession";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import axios from "axios";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";

const ViewEmployeesHR = () => {
  const { hr, loading } = useHRSession();
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState({});
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeDetails, setEmployeeDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  useEffect(() => {
    if (!loading && !hr) {
      toast.warning("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 3000);
    }
  }, [hr, loading, navigate]);

  useEffect(() => {
    if (hr) {
      fetchEmployees();
      fetchLeaves();
    }
  }, [hr]);

  const fetchEmployees = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/hr-employees", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch employees");
      const data = await res.json();
      setEmployees(data);
    } catch (err) {
      console.error("Error fetching employees:", err);
      toast.error("Could not load employee list.");
    }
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
    try {
      const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/hr/leaves", {
        withCredentials: true,
      });
      const leaves = res.data;

      const summary = {};
      leaves.forEach((leave) => {
        if (!leave.employee?._id || leave.status !== "Approved") return;

        const empId = leave.employee._id;
        if (!summary[empId]) {
          summary[empId] = {
            earnedDays: new Set(),
            sickDays: new Set(),
            casualDays: new Set(),
          };
        }

        const dates = getDatesInRange(leave.startDate, leave.endDate);
        const type = (leave.leaveType || "").toLowerCase();

        if (type.includes("earned")) {
          dates.forEach((d) => summary[empId].earnedDays.add(d));
        } else if (type.includes("sick")) {
          dates.forEach((d) => summary[empId].sickDays.add(d));
        } else if (type.includes("casual")) {
          dates.forEach((d) => summary[empId].casualDays.add(d));
        }
      });

      setLeaveSummary(summary);
    } catch (err) {
      console.error("Error fetching leaves:", err);
    }
  };

  const exportToExcel = () => {
    const data = employees.map((emp) => {
      const summary = leaveSummary[emp._id] || {
        earnedDays: new Set(),
        sickDays: new Set(),
        casualDays: new Set(),
      };
      return {
        Name: emp.username,
        EmployeeID: emp.employeeId,
        Email: emp.email,
        Phone: emp.phone,
        Gender: emp.gender,
        Department: emp.department,
        "Earned Leave Taken": summary.earnedDays.size,
        "Sick Leave Taken": summary.sickDays.size,
        "Casual Leave Taken": summary.casualDays.size,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Employees");

    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const fileData = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(fileData, "Employees_HR_View.xlsx");
  };

  const viewEmployeeDetails = async (employee) => {
    setSelectedEmployee(employee);
    setEmployeeDetails(null);
    setDetailsLoading(true);
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/hr/hr-employees/${employee._id}/leave-details`, { withCredentials: true });
      setEmployeeDetails(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load employee leave details");
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-grow">
        <HRNavbar />
        <ToastContainer position="top-right" autoClose={3000} theme="colored" />
        <div className="p-6">
          <BackButton fallbackPath="/hr/dashboard" className="mb-3" />
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-bold text-gray-800">All Employees</h2>
            <button
              onClick={exportToExcel}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 transition"
            >
              Download Excel
            </button>
          </div>

          {employees.length === 0 ? (
            <p className="text-gray-500">No employees found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {employees.map((emp) => {
                const summary = leaveSummary[emp._id] || {
                  earnedDays: new Set(),
                  sickDays: new Set(),
                  casualDays: new Set(),
                };
                return (
                  <div
                    key={emp._id}
                    className="bg-white rounded-lg shadow-md p-4 border border-gray-200 hover:shadow-lg transition"
                  >
                    <div className="flex items-center space-x-4 mb-4">
                      <img
                        src={
                          emp.profileImage
                            ? `${import.meta.env.VITE_API_BASE_URL}${emp.profileImage}`
                            : "https://via.placeholder.com/48"
                        }
                        alt="Profile"
                        className="w-16 h-16 rounded-full object-cover border"
                      />
                      <div>
                        <h3 className="text-xl font-semibold text-gray-800">
                          {emp.username}
                        </h3>
                        <p className="text-sm text-gray-500">{emp.email}</p>
                      </div>
                    </div>
                    <div className="text-sm text-gray-700">
                      <p><strong>Employee ID:</strong> {emp.employeeId}</p>
                      <p><strong>Phone:</strong> {emp.phone}</p>
                      <p><strong>Gender:</strong> {emp.gender}</p>
                      <p><strong>Department:</strong> {emp.department}</p>
                    </div>
                    <div className="mt-4 text-sm bg-gray-100 p-2 rounded">
                      <p><strong>Earned Leave:</strong> {summary.earnedDays.size} days</p>
                      <p><strong>Sick Leave:</strong> {summary.sickDays.size} days</p>
                      <p><strong>Casual Leave:</strong> {summary.casualDays.size} days</p>
                    </div>
                    <button onClick={() => viewEmployeeDetails(emp)} className="mt-4 w-full bg-indigo-600 text-white px-3 py-2 rounded hover:bg-indigo-700 transition text-sm font-semibold">View Employee Details</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {selectedEmployee && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6">
              <div className="flex justify-between gap-4 border-b pb-4 mb-4 dark:border-slate-700"><div><h2 className="text-xl font-bold">{selectedEmployee.username}</h2><p className="text-sm text-slate-500">{selectedEmployee.employeeId} · {selectedEmployee.department || "No department"}</p></div><button onClick={() => setSelectedEmployee(null)} className="bg-slate-600 text-white px-3 py-1 rounded text-sm">Close</button></div>
              {detailsLoading ? <p className="text-sm text-slate-500">Loading employee details…</p> : employeeDetails && <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-5"><p><strong>Email:</strong> {employeeDetails.employee.email}</p><p><strong>Phone:</strong> {employeeDetails.employee.phone || "Not recorded"}</p><p><strong>Gender:</strong> {employeeDetails.employee.gender || "Not recorded"}</p><p><strong>Department:</strong> {employeeDetails.employee.department || "Not recorded"}</p></div>
                <h3 className="font-bold mb-3">{employeeDetails.year} Leave Balance</h3><div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">{Object.entries(employeeDetails.categories).map(([category, values]) => <div key={category} className="border dark:border-slate-700 rounded-lg p-3"><p className="capitalize font-semibold">{category} Leave</p><p className="text-2xl font-bold text-cyan-600">{values.available} available</p><p className="text-xs text-slate-500">Base {values.allocation} · Carried {values.carriedForward} · Added {values.adjusted} · Pending {values.pending} · Used {values.used}</p></div>)}</div>
                <div className="border-t dark:border-slate-700 pt-4"><h3 className="font-bold mb-2">Approved & Rejected Leave History</h3>{employeeDetails.leaveHistory.length === 0 ? <p className="text-sm text-slate-500">No decided leave requests.</p> : <div className="space-y-2 max-h-64 overflow-y-auto">{employeeDetails.leaveHistory.map((leave) => <div key={leave._id} className="border dark:border-slate-700 rounded p-2 text-xs"><div className="flex justify-between gap-3"><strong>{leave.leaveType}</strong><span className={leave.status === "Approved" ? "text-emerald-600" : "text-red-600"}>{leave.status}</span></div><p>{new Date(leave.startDate).toLocaleDateString()} – {new Date(leave.endDate).toLocaleDateString()} · {leave.workingDays || "—"} working day(s)</p><p>Reason: {leave.reason}</p>{leave.comment && <p>Comment: {leave.comment}</p>}</div>)}</div>}</div>
              </>}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ViewEmployeesHR;

