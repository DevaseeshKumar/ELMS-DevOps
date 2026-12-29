import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import EmployeeNavbar from "../components/EmployeeNavbar";
import LoadingScreen from "../components/LoadingScreen";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import axios from "axios";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import Footer from "../components/Footer";

const COLORS = ["#0088FE", "#FF8042", "#00C49F"];

// ─── Public Holidays 2026/2027 ───────────────────────────────────────────────
const PUBLIC_HOLIDAYS = [
  // ─── 2026 Indian Gazetted Holidays ───
  "2026-01-26", // Republic Day
  "2026-03-04", // Holi
  "2026-03-20", // Eid al-Fitr
  "2026-03-27", // Ram Navami
  "2026-04-01", // Mahavir Jayanti
  "2026-04-03", // Good Friday
  "2026-05-01", // Buddha Purnima
  "2026-05-27", // Eid al-Adha
  "2026-06-25", // Muharram
  "2026-08-15", // Independence Day
  "2026-09-04", // Janmashtami
  "2026-09-25", // Milad-un-Nabi
  "2026-10-02", // Gandhi Jayanti
  "2026-10-20", // Dussehra
  "2026-11-08", // Diwali
  "2026-11-24", // Guru Nanak Jayanti
  "2026-12-25", // Christmas Day

  // ─── 2027 Indian Gazetted Holidays ───
  "2027-01-26", // Republic Day
  "2027-03-22", // Holi
  "2027-03-26", // Good Friday
  "2027-05-19", // Buddha Purnima
  "2027-08-15", // Independence Day
  "2027-09-15", // Milad-un-Nabi
  "2027-10-02", // Gandhi Jayanti
  "2027-10-09", // Dussehra
  "2027-10-29", // Diwali
  "2027-11-13", // Guru Nanak Jayanti
  "2027-12-25", // Christmas Day
];

const isWeekend = (date) => {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
};

const isHoliday = (dateStr) => {
  return PUBLIC_HOLIDAYS.includes(dateStr);
};

// ─── Premium circular progress indicator component ──────────────────────────
const CircularProgress = ({ taken, total, title, colorTheme }) => {
  const remaining = Math.max(0, total - taken);
  const percentage = total > 0 ? Math.min(100, Math.max(0, (taken / total) * 100)) : 0;
  
  const radius = 35;
  const strokeWidth = 6;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  
  const colors = {
    cyan: {
      stroke: "stroke-cyan-500",
      track: "stroke-slate-100 dark:stroke-slate-700/60",
      text: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-50/50 dark:bg-cyan-950/20",
      border: "border-cyan-100/80 dark:border-cyan-900/40"
    },
    emerald: {
      stroke: "stroke-emerald-500",
      track: "stroke-slate-100 dark:stroke-slate-700/60",
      text: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50/50 dark:bg-emerald-950/20",
      border: "border-emerald-100/80 dark:border-emerald-900/40"
    },
    purple: {
      stroke: "stroke-purple-500",
      track: "stroke-slate-100 dark:stroke-slate-700/60",
      text: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50/50 dark:bg-purple-950/20",
      border: "border-purple-100/80 dark:border-purple-900/40"
    }
  };

  const theme = colors[colorTheme] || colors.cyan;

  return (
    <div className={`flex flex-col items-center p-5 rounded-2xl border ${theme.border} ${theme.bg} backdrop-blur-sm transition-all hover:scale-[1.02] hover:shadow-md`}>
      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">{title}</h3>
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="48"
            cy="48"
            r={radius}
            className={`${theme.track} fill-none`}
            strokeWidth={strokeWidth}
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            className={`${theme.stroke} fill-none transition-all duration-700 ease-out`}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute text-center">
          <span className="text-xl font-extrabold text-slate-800 dark:text-white">{remaining}</span>
          <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold">Left</p>
        </div>
      </div>
      <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-medium">
        <span>{taken} / {total} days taken</span>
      </div>
    </div>
  );
};

const EmployeeDashboard = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();

  const [leaveStats, setLeaveStats] = useState({
    approvedCount: 0,
    rejectedCount: 0,
    pendingCount: 0,
    earnedTaken: 0,
    sickTaken: 0,
    casualTaken: 0,
    pendingEarned: 0,
    pendingSick: 0,
    pendingCasual: 0,
  });

  const [balance, setBalance] = useState(null);
  const [balanceError, setBalanceError] = useState(false);
  const totalFor = (category) => category.allocation + category.carriedForward + category.adjusted;

  // Handle session expiry
  useEffect(() => {
    if (!loading && !employee) {
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
        replace: true,
      });
    }
  }, [employee, loading, navigate]);

  const handleLogout = async () => {
    try {
      await axios.post((import.meta.env.VITE_API_BASE_URL) + "/api/employee/logout", {}, { withCredentials: true });
      localStorage.clear();
      navigate("/login");
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  useEffect(() => {
    const fetchLeaveStats = async () => {
      try {
        const [res, balanceRes] = await Promise.all([
          axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-leaves", { withCredentials: true }),
          axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/leave-balance", { withCredentials: true }),
        ]);
        const categories = balanceRes.data.categories;
        setBalance(categories);
        setBalanceError(false);
        const leaves = res.data;

        const approvedDates = { earned: new Set(), sick: new Set(), casual: new Set() };
        const pendingDates = { earned: new Set(), sick: new Set(), casual: new Set() };

        let approvedCount = 0, rejectedCount = 0, pendingCount = 0;

        const getDatesInRange = (start, end) => {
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

        for (const leave of leaves) {
          const status = leave.status?.toLowerCase();
          const type = leave.leaveType?.toLowerCase();
          if (!status || !type) continue;

          if (status === "approved") approvedCount++;
          else if (status === "rejected") rejectedCount++;
          else if (status === "pending") pendingCount++;

          const leaveDates = getDatesInRange(leave.startDate, leave.endDate);

          if (status === "approved") {
            if (type.includes("earned")) leaveDates.forEach(d => approvedDates.earned.add(d));
            else if (type.includes("sick")) leaveDates.forEach(d => approvedDates.sick.add(d));
            else if (type.includes("casual")) leaveDates.forEach(d => approvedDates.casual.add(d));
          } else if (status === "pending") {
            if (type.includes("earned")) leaveDates.forEach(d => pendingDates.earned.add(d));
            else if (type.includes("sick")) leaveDates.forEach(d => pendingDates.sick.add(d));
            else if (type.includes("casual")) leaveDates.forEach(d => pendingDates.casual.add(d));
          }
        }

        setLeaveStats({
          approvedCount,
          rejectedCount,
          pendingCount,
          earnedTaken: categories.earned.used,
          sickTaken: categories.sick.used,
          casualTaken: categories.casual.used,
          pendingEarned: categories.earned.pending,
          pendingSick: categories.sick.pending,
          pendingCasual: categories.casual.pending,
        });
      } catch (err) {
        console.error("Failed to load leave stats:", err);
        setBalanceError(true);
      }
    };

    if (employee) fetchLeaveStats();
  }, [employee]);

  if (loading) return <LoadingScreen />;
  if (!employee) return null;

  const maxEarned = balance ? totalFor(balance.earned) : 0;
  const maxSick = balance ? totalFor(balance.sick) : 0;
  const maxCasual = balance ? totalFor(balance.casual) : 0;
  const remainingEarned = balance?.earned.available ?? 0;
  const remainingSick = balance?.sick.available ?? 0;
  const remainingCasual = balance?.casual.available ?? 0;

  const leaveTypeData = [
    {
      name: "Earned Leave",
      data: [
        { name: "Taken", value: leaveStats.earnedTaken },
        { name: "Remaining", value: Math.max(0, remainingEarned) },
      ],
    },
    {
      name: "Sick Leave",
      data: [
        { name: "Taken", value: leaveStats.sickTaken },
        { name: "Remaining", value: Math.max(0, remainingSick) },
      ],
    },
    {
      name: "Casual Leave",
      data: [
        { name: "Taken", value: leaveStats.casualTaken },
        { name: "Remaining", value: Math.max(0, remainingCasual) },
      ],
    },
  ];

  const statusData = [
    { name: "Approved", value: leaveStats.approvedCount },
    { name: "Pending", value: leaveStats.pendingCount },
    { name: "Rejected", value: leaveStats.rejectedCount },
  ];

  const getProgressColor = (taken, total) => {
    const remainingRatio = (total - taken) / total;
    if (remainingRatio > 0.5) return "bg-green-500";
    if (remainingRatio > 0.25) return "bg-yellow-500";
    return "bg-red-500";
  };

  return (
    <div>
      <EmployeeNavbar onLogout={handleLogout} />
      <div className="p-6 max-w-6xl mx-auto">
        <h1 className="text-xl font-bold mb-4">Welcome, {employee.username}!</h1>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {[
            { label: "Approved", value: leaveStats.approvedCount, color: "bg-green-600" },
            { label: "Pending", value: leaveStats.pendingCount, color: "bg-yellow-500" },
            { label: "Rejected", value: leaveStats.rejectedCount, color: "bg-red-500" },
          ].map((stat, idx) => (
            <div key={idx} className={`p-3 rounded shadow text-white ${stat.color}`}>
              <h4 className="text-md font-semibold">{stat.label} Leaves</h4>
              <p className="text-xl mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Pie Chart */}
        <div className="bg-white shadow rounded p-4 mb-4">
          <h2 className="text-md font-semibold mb-2">Leave Status Overview</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" outerRadius={80} label dataKey="value">
                {statusData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {balanceError && <p role="alert" className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-red-800">Leave balances could not be loaded. Refresh the page to try again.</p>}
        {balance && <>
        {/* Leave Type Pie Charts */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {leaveTypeData.map((type, idx) => (
            <div key={idx} className="bg-white shadow p-4 rounded">
              <h3 className="text-sm font-semibold mb-2">{type.name}</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={type.data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                    {type.data.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ))}
        </div>

        {/* Bar Chart */}
        <div className="bg-white shadow rounded p-4 mb-6 max-w-md mx-auto">
          <h2 className="text-md font-semibold mb-2 text-center">Leave Taken Comparison</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart
              data={[
                { name: "Earned", Taken: leaveStats.earnedTaken },
                { name: "Sick", Taken: leaveStats.sickTaken },
                { name: "Casual", Taken: leaveStats.casualTaken },
              ]}
              margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
            >
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="Taken">
                <Cell fill="#00C49F" />
                <Cell fill="#FF8042" />
                <Cell fill="#0088FE" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Premium Leave Balance circular progress cards */}
        <div className="bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 shadow rounded-2xl p-6 mb-6">
          <h2 className="text-md font-bold text-slate-800 dark:text-white mb-6">Current-year Leave Balances</h2>
          <p className="text-xs text-slate-500 mb-4">Pending requests do not reduce available leave.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <CircularProgress taken={leaveStats.earnedTaken} total={maxEarned} title="Earned Leave" colorTheme="cyan" />
            <CircularProgress taken={leaveStats.sickTaken} total={maxSick} title="Sick Leave" colorTheme="purple" />
            <CircularProgress taken={leaveStats.casualTaken} total={maxCasual} title="Casual Leave" colorTheme="emerald" />
          </div>
        </div>
        </>}
      </div>
      <Footer />
    </div>
  );
};

export default EmployeeDashboard;

