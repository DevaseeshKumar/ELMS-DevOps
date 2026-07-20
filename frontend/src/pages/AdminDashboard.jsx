import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";

import { useAdminSession } from "../hooks/useAdminSession";
import { ToastContainer, toast } from "react-toastify";
import {
  PieChart, Pie, Cell, Tooltip, BarChart, Bar,
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Legend, ResponsiveContainer
} from "recharts";
import axios from "axios";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import Papa from "papaparse";
import html2canvas from "html2canvas";
import "react-toastify/dist/ReactToastify.css";
import { FaFilePdf, FaFileCsv, FaUsers, FaUserShield, FaClock, FaClipboardList } from "react-icons/fa";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28"];

const AdminDashboard = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();
  const dashboardRef = useRef(null);

  const [employeeCount, setEmployeeCount] = useState(0);
  const [hrCount, setHRCount] = useState(0);
  const [leaveCounts, setLeaveCounts] = useState({ earned: 0, sick: 0, casual: 0 });
  const [monthlyLeaves, setMonthlyLeaves] = useState([]);
  const [users, setUsers] = useState([]);
  const [leavePerEmployee, setLeavePerEmployee] = useState([]);
  const [clickedLeaveType, setClickedLeaveType] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortField, setSortField] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");

  const monthLabels = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul",
    "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  // Session expiry and redirect logic:
  useEffect(() => {
    // If loading done and no admin session, show toast and redirect immediately
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
        pauseOnHover: false,
        closeOnClick: true,
      });
      // Use setTimeout for a short delay so toast shows briefly before redirect
      const timeoutId = setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);

      // Cleanup timeout if component unmounts
      return () => clearTimeout(timeoutId);
    }
  }, [admin, loading, navigate]);

  // Fetch dashboard data only if admin session exists
  useEffect(() => {
    if (admin) fetchDashboardData();
  }, [admin]);

  const fetchDashboardData = async () => {
    try {
      const empRes = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/employees", { credentials: "include" });
      const empData = await empRes.json();
      setEmployeeCount(empData.length);

      const hrRes = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/hrs", { credentials: "include" });
      const hrData = await hrRes.json();
      setHRCount(hrData.length);

      const combinedUsers = [
        ...empData.map((e) => ({
          id: e._id,
          name: e.username,
          role: "Employee",
          email: e.email,
          department: e.department || "General",
          phone: e.phone || "-",
          employeeId: e.employeeId || "-"
        })),
        ...hrData.map((h) => ({
          id: h._id,
          name: h.username,
          role: "HR",
          email: h.email,
          department: h.department || "HR",
          phone: h.phone || "-",
          employeeId: "-"
        }))
      ];
      setUsers(combinedUsers);

      const leaveRes = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/admin/leaves", { withCredentials: true });
      const leaves = leaveRes.data;
      const empMap = {};
      const monthlyMap = Array(12).fill(0);
      let totalEarned = 0, totalSick = 0, totalCasual = 0;

      const getDatesInRange = (start, end) => {
        const dates = [];
        let current = new Date(start);
        const last = new Date(end);
        while (current <= last) {
          dates.push(new Date(current));
          current.setDate(current.getDate() + 1);
        }
        return dates;
      };

      leaves.forEach((leave) => {
        const emp = leave.employee;
        if (!emp || leave.status !== "Approved") return;

        const days = getDatesInRange(leave.startDate, leave.endDate);
        const dayCount = days.length;
        const type = leave.leaveType?.toLowerCase() || "";

        if (type.includes("earned")) totalEarned += dayCount;
        else if (type.includes("sick")) totalSick += dayCount;
        else if (type.includes("casual")) totalCasual += dayCount;

        days.forEach((d) => {
          const month = new Date(d).getMonth();
          monthlyMap[month]++;
        });

        const empId = emp._id;
        if (!empMap[empId]) {
          empMap[empId] = { name: emp.username, Earned: 0, Sick: 0, Casual: 0 };
        }
        if (type.includes("earned")) empMap[empId].Earned += dayCount;
        else if (type.includes("sick")) empMap[empId].Sick += dayCount;
        else if (type.includes("casual")) empMap[empId].Casual += dayCount;
      });

      setLeaveCounts({ earned: totalEarned, sick: totalSick, casual: totalCasual });
      setMonthlyLeaves(monthLabels.map((label, idx) => ({ month: label, leaves: monthlyMap[idx] })));
      setLeavePerEmployee(Object.values(empMap));
    } catch (err) {
      toast.error("Failed to fetch dashboard data", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  const leaveTypeData = [
    { name: "Earned", value: leaveCounts.earned },
    { name: "Sick", value: leaveCounts.sick },
    { name: "Casual", value: leaveCounts.casual },
  ];

  const entityCountData = [
    { name: "Employees", count: employeeCount },
    { name: "HRs", count: hrCount },
  ];

  const filteredUsers = users
    .filter((u) => {
      const matchesRole = roleFilter === "all" || u.role.toLowerCase() === roleFilter.toLowerCase();
      const matchesSearch =
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.employeeId.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRole && matchesSearch;
    })
    .sort((a, b) => {
      const aVal = (a[sortField] || "").toLowerCase();
      const bVal = (b[sortField] || "").toLowerCase();
      return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });

  const handleExportCSV = () => {
    const csv = Papa.unparse(users);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "System_Users.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.text("System Users", 14, 10);
    autoTable(doc, {
      startY: 20,
      head: [["Name", "Role", "Email"]],
      body: users.map((u) => [u.name, u.role, u.email]),
    });
    doc.save("System_Users.pdf");
  };

  const handleExportDashboardPDF = () => {
    if (!dashboardRef.current) return;

    const input = dashboardRef.current;
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = 210; // A4 width mm
    const pdfHeight = 297; // A4 height mm
    const scale = 2;

    html2canvas(input, { scale }).then((canvas) => {
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      const pageCanvas = document.createElement("canvas");
      const pageCtx = pageCanvas.getContext("2d");
      const dpi = window.devicePixelRatio || 1;

      const mmToPx = (mm) => Math.floor(mm * dpi * (96 / 25.4));

      const pageHeightPx = mmToPx(pdfHeight);

      pageCanvas.width = canvas.width;
      pageCanvas.height = pageHeightPx;

      while (heightLeft > 0) {
        pageCtx.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
        pageCtx.drawImage(
          canvas,
          0,
          (position / pdfWidth) * canvas.width,
          canvas.width,
          pageHeightPx,
          0,
          0,
          canvas.width,
          pageHeightPx
        );

        const imgData = pageCanvas.toDataURL("image/png");

        if (position > 0) pdf.addPage();

        pdf.addImage(imgData, "PNG", 0, 0, imgWidth, pdfHeight);

        heightLeft -= pdfHeight;
        position += pdfHeight;
      }

      pdf.save("Admin_Dashboard_Multipage.pdf");
    }).catch(() => {
      toast.error("Failed to export dashboard as PDF", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    });
  };

  // Show a loading or redirect message while session check is happening or if session expired
  if (loading) {
    return <LoadingScreen />;
  }

  if (!loading && !admin) {
    // Show a message while redirecting (avoid white screen)
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-700 text-lg">Session expired. Redirecting to login...</p>
        <ToastContainer position="top-right" />
      </div>
    );
  }

  // If admin session valid, show the dashboard UI:
  return (
    <div>
      <AdminNavbar />
      <ToastContainer position="top-right" />
      <div ref={dashboardRef} className="p-6 bg-gray-100 dark:bg-slate-900 min-h-screen">
        {/* Quick Stats Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
          <div
            onClick={() => navigate("/admin/manage-employees")}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Employees</p>
                <h3 className="text-3xl font-extrabold text-slate-800 dark:text-white mt-1 group-hover:text-cyan-600 transition-colors">
                  {employeeCount}
                </h3>
              </div>
              <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-xl font-bold border border-cyan-100 dark:border-cyan-800">
                <FaUsers />
              </div>
            </div>
            <p className="text-[11px] text-cyan-600 dark:text-cyan-400 mt-3 flex items-center gap-1 font-medium">
              Manage Employees &rarr;
            </p>
          </div>

          <div
            onClick={() => navigate("/admin/view-hrs")}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active HR Accounts</p>
                <h3 className="text-3xl font-extrabold text-slate-800 dark:text-white mt-1 group-hover:text-indigo-600 transition-colors">
                  {hrCount}
                </h3>
              </div>
              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xl font-bold border border-indigo-100 dark:border-indigo-800">
                <FaUserShield />
              </div>
            </div>
            <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-3 flex items-center gap-1 font-medium">
              View HR List &rarr;
            </p>
          </div>

          <div
            onClick={() => navigate("/admin/hr-approvals")}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Pending HR Approvals</p>
                <h3 className="text-3xl font-extrabold text-slate-800 dark:text-white mt-1 group-hover:text-amber-600 transition-colors">
                  {users.filter((u) => u.role === "HR").length > 0 ? "Active" : "Pending"}
                </h3>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl font-bold border border-amber-100 dark:border-amber-800">
                <FaClock />
              </div>
            </div>
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-3 flex items-center gap-1 font-medium">
              Check Approvals &rarr;
            </p>
          </div>

          <div
            onClick={() => navigate("/admin/manage-employees")}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Approved Leaves</p>
                <h3 className="text-3xl font-extrabold text-slate-800 dark:text-white mt-1 group-hover:text-emerald-600 transition-colors">
                  {leaveCounts.earned + leaveCounts.sick + leaveCounts.casual} <span className="text-sm font-normal text-slate-400">Days</span>
                </h3>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl font-bold border border-emerald-100 dark:border-emerald-800">
                <FaClipboardList />
              </div>
            </div>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-3 flex items-center gap-1 font-medium">
              Manage Leaves &rarr;
            </p>
          </div>
        </div>

        {/* DevOps Health & System Metrics Panel */}
        <SystemHealthMetricsCard />

        <div className="mb-4 flex flex-wrap gap-3 justify-end">
          <button
            onClick={handleExportDashboardPDF}
            className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-semibold px-4 py-2.5 rounded-xl transition-all duration-200 shadow-md hover:shadow-lg text-sm border-0"
            title="Export entire dashboard as PDF"
          >
            <FaFilePdf size={16} />
            <span>Export Dashboard PDF</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-800 text-white font-semibold px-4 py-2.5 rounded-xl transition-all duration-200 shadow-md hover:shadow-lg text-sm border-0 dark:bg-cyan-950 dark:hover:bg-cyan-900 border border-slate-600"
          >
            <FaFileCsv size={16} />
            <span>Export Users CSV</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 border border-cyan-600 hover:bg-cyan-50 dark:hover:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400 font-semibold px-4 py-2.5 rounded-xl transition-all duration-200 shadow-md hover:shadow-lg text-sm bg-transparent"
          >
            <FaFilePdf size={16} />
            <span>Export Users PDF</span>
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-slate-800 p-4 rounded shadow">
            <h3 className="text-lg font-bold mb-2 dark:text-white">Leave Distribution (Click to View Details)</h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={leaveTypeData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                  onClick={(data) => setClickedLeaveType(data.name)}
                >
                  {leaveTypeData.map((entry, index) => (
                    <Cell key={index} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            {clickedLeaveType && (
              <div className="mt-4 text-sm text-gray-700 dark:text-slate-300 max-h-40 overflow-y-auto">
                <strong>{clickedLeaveType} Leave Taken By:</strong>
                <ul className="list-disc list-inside">
                  {leavePerEmployee
                    .filter((emp) => emp[clickedLeaveType])
                    .map((emp, idx) => (
                      <li key={idx}>
                        {emp.name} — {emp[clickedLeaveType]} days
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded shadow">
            <h3 className="text-lg font-bold mb-2 dark:text-white">System Users</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={entityCountData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="count" fill="#82ca9d" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded shadow">
            <h3 className="text-lg font-bold mb-2 dark:text-white">Monthly Leaves</h3>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={monthlyLeaves}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="leaves" stroke="#8884d8" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded shadow overflow-x-auto">
            <h3 className="text-lg font-bold mb-2 dark:text-white">Leaves Per Employee</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={leavePerEmployee}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="Earned" fill="#00C49F" />
                <Bar dataKey="Sick" fill="#FF8042" />
                <Bar dataKey="Casual" fill="#0088FE" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm mt-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h3 className="text-xl font-bold dark:text-white text-slate-800">All System Users Directory</h3>
              <p className="text-xs text-slate-400 mt-0.5">Filter, search, and inspect all active HRs and Employees.</p>
            </div>

            {/* Role Filter Tabs */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
              <button
                onClick={() => setRoleFilter("all")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  roleFilter === "all"
                    ? "bg-white dark:bg-cyan-950 text-cyan-600 dark:text-cyan-300 shadow-sm border border-slate-200 dark:border-cyan-800"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                All Users ({users.length})
              </button>
              <button
                onClick={() => setRoleFilter("employee")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  roleFilter === "employee"
                    ? "bg-white dark:bg-cyan-950 text-cyan-600 dark:text-cyan-300 shadow-sm border border-slate-200 dark:border-cyan-800"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                Employees ({users.filter((u) => u.role === "Employee").length})
              </button>
              <button
                onClick={() => setRoleFilter("hr")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  roleFilter === "hr"
                    ? "bg-white dark:bg-cyan-950 text-cyan-600 dark:text-cyan-300 shadow-sm border border-slate-200 dark:border-cyan-800"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                }`}
              >
                HR Accounts ({users.filter((u) => u.role === "HR").length})
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
            <input
              type="text"
              placeholder="Search by name, email, department, or ID..."
              className="px-4 py-2 border rounded-xl w-full sm:w-80 text-sm bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <span className="text-xs font-mono text-slate-400">
              Showing {filteredUsers.length} of {users.length} records
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <th
                    className="cursor-pointer px-4 py-3 hover:text-cyan-600"
                    onClick={() => {
                      setSortField("name");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    User Name {sortField === "name" ? (sortOrder === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th
                    className="cursor-pointer px-4 py-3 hover:text-cyan-600"
                    onClick={() => {
                      setSortField("role");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    Role {sortField === "role" ? (sortOrder === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th className="px-4 py-3">Email Address</th>
                  <th
                    className="cursor-pointer px-4 py-3 hover:text-cyan-600"
                    onClick={() => {
                      setSortField("department");
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    }}
                  >
                    Department {sortField === "department" ? (sortOrder === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((user, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-800 dark:text-white">
                        {user.name}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            user.role === "HR"
                              ? "bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                              : "bg-cyan-100 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800"
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-mono text-xs">{user.email}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{user.department}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 font-mono text-xs">{user.phone}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => navigate(user.role === "HR" ? "/admin/view-hrs" : "/admin/manage-employees")}
                          className="text-xs font-semibold text-cyan-600 hover:text-cyan-700 dark:text-cyan-400 hover:underline"
                        >
                          View Details &rarr;
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-6 text-slate-400">
                      No matching users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>  
      <Footer />
    </div>
  );
};

const SystemHealthMetricsCard = () => {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showMemoryModal, setShowMemoryModal] = useState(false);

  const fetchHealth = async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
      const res = await axios.get(`${baseUrl}/health`, { withCredentials: true });
      setHealth(res.data);
    } catch (err) {
      setHealth({
        status: "DEGRADED",
        uptimeSeconds: 0,
        database: { connected: false, status: "error" },
        redisCache: { ready: false, status: "offline" },
        memory: { heapUsedMB: 0, heapTotalMB: 0, rssMB: 0 },
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return null;

  const formatUptime = (totalSeconds) => {
    if (!totalSeconds) return "0s";
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  };

  const isUp = health?.status === "UP";
  const memoryPercent = health?.memory?.heapTotalMB
    ? Math.min(100, Math.round((health.memory.heapUsedMB / health.memory.heapTotalMB) * 100))
    : 0;

  return (
    <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-md border border-slate-100 dark:border-slate-700/60 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full animate-pulse ${isUp ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.6)]" : "bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.6)]"}`} />
          <h3 className="text-base font-bold text-slate-800 dark:text-white">System Health & Server Metrics</h3>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Environment:</span>
          <span className="font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
            {health?.environment || "production"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Uptime */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/50">
          <p className="text-xs font-semibold text-slate-400 mb-1">Server Uptime</p>
          <p className="text-lg font-bold text-slate-800 dark:text-cyan-300">
            {formatUptime(health?.uptimeSeconds)}
          </p>
        </div>

        {/* Metric 2: Database */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/50">
          <p className="text-xs font-semibold text-slate-400 mb-1">Database (MongoDB)</p>
          <div className="flex items-center gap-2">
            <span className={`text-base font-bold ${health?.database?.connected ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}`}>
              {health?.database?.connected ? "Connected" : "Disconnected"}
            </span>
          </div>
        </div>

        {/* Metric 3: Redis Cache */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/50">
          <p className="text-xs font-semibold text-slate-400 mb-1">Redis Cache</p>
          <div className="flex items-center gap-2">
            <span className={`text-base font-bold ${health?.redisCache?.ready ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"}`}>
              {health?.redisCache?.ready ? "Ready" : "Offline (Fallback)"}
            </span>
          </div>
        </div>

        {/* Metric 4: Memory Usage (Clickable for full breakdown) */}
        <div
          onClick={() => setShowMemoryModal(!showMemoryModal)}
          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-all relative"
          title="Click to view detailed Memory Breakdown"
        >
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-semibold text-slate-400">Memory (RAM)</p>
            <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
              {memoryPercent}%
            </span>
          </div>
          <p className="text-sm font-bold text-slate-800 dark:text-white mb-1.5">
            {health?.memory?.heapUsedMB || 0} MB / {health?.memory?.heapTotalMB || 0} MB
          </p>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-1.5 rounded-full transition-all duration-500 ${memoryPercent > 85 ? "bg-rose-500" : memoryPercent > 60 ? "bg-amber-500" : "bg-cyan-500"}`}
              style={{ width: `${memoryPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Memory Breakdown Modal */}
      {showMemoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          onClick={() => setShowMemoryModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-2xl max-w-md w-full border border-slate-200 dark:border-slate-700 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
              <h4 className="text-lg font-bold text-slate-800 dark:text-white">Node.js Memory Breakdown</h4>
              <button
                onClick={() => setShowMemoryModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl leading-none"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between border border-slate-100 dark:border-slate-700/50">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">Resident Set Size (RSS)</p>
                  <p className="text-xs text-slate-400">Total physical RAM footprint allocated by OS</p>
                </div>
                <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 text-base">
                  {health?.memory?.rssMB || 0} MB
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between border border-slate-100 dark:border-slate-700/50">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">Heap Used</p>
                  <p className="text-xs text-slate-400">RAM currently used by active objects & data</p>
                </div>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-base">
                  {health?.memory?.heapUsedMB || 0} MB
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between border border-slate-100 dark:border-slate-700/50">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">Heap Total</p>
                  <p className="text-xs text-slate-400">RAM pre-allocated by V8 engine pool</p>
                </div>
                <span className="font-mono font-bold text-slate-700 dark:text-cyan-200 text-base">
                  {health?.memory?.heapTotalMB || 0} MB
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between border border-slate-100 dark:border-slate-700/50">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-white">External Memory</p>
                  <p className="text-xs text-slate-400">C++ objects bound to Node.js (Buffers, Streams)</p>
                </div>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-base">
                  {health?.memory?.externalMB || 0} MB
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowMemoryModal(false)}
              className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold rounded-xl text-sm transition-colors mt-2"
            >
              Close Breakdown
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

