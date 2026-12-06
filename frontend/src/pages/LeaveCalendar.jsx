import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { FaCalendarAlt } from "react-icons/fa";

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

// Clean local date string generator (yyyy-mm-dd) to avoid timezone shifts!
const getLocalDateString = (date) => {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const LeaveCalendar = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();
  const [leaves, setLeaves] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState({ earned: 0, sick: 0, casual: 0 });

  useEffect(() => {
    if (!loading && !employee) {
      navigate("/login");
    }

    const fetchLeaves = async () => {
      try {
        const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-leaves", {
          withCredentials: true,
        });
        setLeaves(res.data);
        
        // Sum approved days for legend
        const summary = { earned: 0, sick: 0, casual: 0 };
        res.data.forEach((leave) => {
          if (leave.status === "Approved") {
            const start = new Date(leave.startDate);
            const end = new Date(leave.endDate);
            let current = new Date(start);
            while (current <= end) {
              const dateStr = getLocalDateString(current);
              if (!isWeekend(current) && !isHoliday(dateStr)) {
                const type = leave.leaveType.toLowerCase();
                if (type.includes("earned")) summary.earned++;
                if (type.includes("sick")) summary.sick++;
                if (type.includes("casual")) summary.casual++;
              }
              current.setDate(current.getDate() + 1);
            }
          }
        });
        setLeaveSummary(summary);
      } catch (err) {
        console.error("Failed to fetch leaves for calendar:", err);
      }
    };

    if (employee) fetchLeaves();
  }, [employee, loading, navigate]);

  if (loading) return <LoadingScreen />;
  if (!employee) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-cyan-950 text-slate-800 dark:text-white flex flex-col justify-between">
      <div>
        <EmployeeNavbar />
        <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
          <header className="mb-8">
            <BackButton fallbackPath="/employee/dashboard" className="mb-3" />
            <h1 className="text-3xl font-extrabold text-cyan-800 dark:text-cyan-400">
              Leave Calendar
            </h1>
            <p className="text-slate-500 dark:text-cyan-200 mt-2">
              Visual overview of your approved leaves and corporate public holidays.
            </p>
          </header>

          <div className="bg-white dark:bg-cyan-900 border border-slate-200 dark:border-cyan-800 p-6 sm:p-8 rounded-2xl shadow-xl max-w-xl mx-auto">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-cyan-800 dark:text-cyan-300">
              <FaCalendarAlt />
              <span>Company Calendar View</span>
            </h3>

            <div className="flex justify-center border rounded-xl p-4 dark:border-cyan-800 bg-slate-50 dark:bg-cyan-950/40">
              <Calendar
                tileClassName={({ date, view }) => {
                  if (view !== "month") return null;

                  const dateStr = getLocalDateString(date);

                  if (isHoliday(dateStr) || isWeekend(date)) {
                    return "!bg-red-100 dark:!bg-red-950/40 !text-red-600 dark:!text-red-400 font-bold rounded-lg border border-red-200 dark:border-red-900";
                  }

                  const matchedLeaves = leaves.filter((leave) => {
                    if (leave.status !== "Approved") return false;
                    const start = new Date(leave.startDate);
                    const end = new Date(leave.endDate);
                    
                    const d = new Date(date);
                    d.setHours(0, 0, 0, 0);
                    const s = new Date(start);
                    s.setHours(0, 0, 0, 0);
                    const e = new Date(end);
                    e.setHours(0, 0, 0, 0);
                    return d >= s && d <= e;
                  });

                  if (matchedLeaves.length === 0) return null;

                  let colorClass = "";
                  matchedLeaves.forEach((leave) => {
                    const t = leave.leaveType.toLowerCase();
                    if (t.includes("earned")) colorClass = "!bg-cyan-500 !text-white rounded-full";
                    if (t.includes("sick")) colorClass = "!bg-purple-500 !text-white rounded-full";
                    if (t.includes("casual")) colorClass = "!bg-orange-500 !text-white rounded-full";
                  });

                  return colorClass;
                }}
                tileContent={({ date, view }) => {
                  if (view !== "month") return null;

                  const dateStr = getLocalDateString(date);

                  if (isHoliday(dateStr) || isWeekend(date)) {
                    return <span className="block text-[8px] text-center text-red-500 font-extrabold uppercase mt-0.5">Hldy</span>;
                  }

                  const matched = leaves.find((leave) => {
                    if (leave.status !== "Approved") return false;
                    const start = new Date(leave.startDate);
                    const end = new Date(leave.endDate);
                    
                    const d = new Date(date);
                    d.setHours(0, 0, 0, 0);
                    const s = new Date(start);
                    s.setHours(0, 0, 0, 0);
                    const e = new Date(end);
                    e.setHours(0, 0, 0, 0);
                    return d >= s && d <= e;
                  });
                  return matched ? <abbr className="no-underline block h-1 w-1 mx-auto bg-white rounded-full mt-0.5"></abbr> : null;
                }}
              />
            </div>

            {/* Calendar Legend */}
            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-cyan-800/40 space-y-3">
              <h4 className="text-xs uppercase font-bold text-slate-400 tracking-wider mb-2">
                Approved Calendar Legend
              </h4>
              <div className="flex items-center gap-3 text-xs">
                <span className="h-3.5 w-3.5 rounded-full bg-cyan-500 block shadow-sm"></span>
                <span className="font-semibold text-slate-600 dark:text-slate-200">Earned Leave ({leaveSummary.earned} days approved)</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="h-3.5 w-3.5 rounded-full bg-purple-500 block shadow-sm"></span>
                <span className="font-semibold text-slate-600 dark:text-slate-200">Sick Leave ({leaveSummary.sick} days approved)</span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="h-3.5 w-3.5 rounded-full bg-orange-500 block shadow-sm"></span>
                <span className="font-semibold text-slate-600 dark:text-slate-200">Casual Leave ({leaveSummary.casual} days approved)</span>
              </div>
              <div className="flex items-center gap-3 text-xs border-t border-slate-150 dark:border-cyan-800/40 pt-3 mt-3">
                <span className="h-4 w-8 rounded bg-red-100 dark:bg-red-950/40 border border-red-200 dark:border-red-900 block flex items-center justify-center text-[8px] text-red-600 font-bold uppercase shadow-sm">Hldy</span>
                <span className="font-semibold text-slate-500 dark:text-cyan-200">Public Holidays & Weekends (Automatically excluded from leave days balance)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default LeaveCalendar;
