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

const PUBLIC_HOLIDAY_DETAILS = [
  ["2026-01-26", "Republic Day"], ["2026-03-04", "Holi"], ["2026-03-20", "Eid al-Fitr"], ["2026-03-27", "Ram Navami"], ["2026-04-01", "Mahavir Jayanti"], ["2026-04-03", "Good Friday"], ["2026-05-01", "Buddha Purnima"], ["2026-05-27", "Eid al-Adha"], ["2026-06-25", "Muharram"], ["2026-08-15", "Independence Day"], ["2026-09-04", "Janmashtami"], ["2026-09-25", "Milad-un-Nabi"], ["2026-10-02", "Gandhi Jayanti"], ["2026-10-20", "Dussehra"], ["2026-11-08", "Diwali"], ["2026-11-24", "Guru Nanak Jayanti"], ["2026-12-25", "Christmas Day"],
  ["2027-01-26", "Republic Day"], ["2027-03-22", "Holi"], ["2027-03-26", "Good Friday"], ["2027-05-19", "Buddha Purnima"], ["2027-08-15", "Independence Day"], ["2027-09-15", "Milad-un-Nabi"], ["2027-10-02", "Gandhi Jayanti"], ["2027-10-09", "Dussehra"], ["2027-10-29", "Diwali"], ["2027-11-13", "Guru Nanak Jayanti"], ["2027-12-25", "Christmas Day"],
].map(([date, name]) => ({ date, name }));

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
  const [showHolidayList, setShowHolidayList] = useState(false);
  const [holidayDetails, setHolidayDetails] = useState(PUBLIC_HOLIDAY_DETAILS);
  const holidayDates = new Set(holidayDetails.map((holiday) => holiday.date));

  useEffect(() => {
    if (!loading && !employee) {
      navigate("/login");
    }

    const fetchLeaves = async () => {
      try {
        const [res, holidayRes] = await Promise.all([
          axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-leaves", { withCredentials: true }),
          axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/public-holidays", { withCredentials: true }),
        ]);
        const configured = holidayRes.data.map((holiday) => ({ date: new Date(holiday.date).toISOString().slice(0, 10), name: holiday.name }));
        setHolidayDetails([...PUBLIC_HOLIDAY_DETAILS, ...configured.filter((holiday) => !PUBLIC_HOLIDAY_DETAILS.some((item) => item.date === holiday.date))].sort((a, b) => a.date.localeCompare(b.date)));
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
              if (!isWeekend(current) && !holidayDates.has(dateStr)) {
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

  const totalApproved = leaveSummary.earned + leaveSummary.sick + leaveSummary.casual;
  const upcomingHolidays = holidayDetails.filter((holiday) => new Date(`${holiday.date}T23:59:59`) >= new Date()).slice(0, 4);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-white flex flex-col justify-between">
      <div>
        <EmployeeNavbar />
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
          <header className="mb-7 rounded-2xl overflow-hidden bg-cyan-800 dark:bg-cyan-950 px-6 py-7 sm:px-9 sm:py-9 shadow-lg text-white relative">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-400/15" />
            <div className="relative">
              <BackButton fallbackPath="/employee/dashboard" className="mb-5 text-cyan-100" />
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-200">My time away</p>
              <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold">Leave Calendar</h1>
              <p className="max-w-xl text-sm text-cyan-100 mt-2">Plan time off confidently, see approved leave at a glance, and keep company holidays in view.</p>
            </div>
          </header>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {[
              ["Approved days", totalApproved, "bg-slate-900 dark:bg-slate-800", "text-white"],
              ["Earned leave", leaveSummary.earned, "bg-cyan-600", "text-white"],
              ["Sick leave", leaveSummary.sick, "bg-violet-600", "text-white"],
              ["Casual leave", leaveSummary.casual, "bg-orange-500", "text-white"],
            ].map(([label, value, background, color]) => <div key={label} className={`${background} ${color} rounded-2xl p-4 shadow-sm`}><p className="text-[11px] uppercase tracking-wider opacity-75 font-semibold">{label}</p><p className="text-3xl mt-1 font-extrabold">{value}</p><p className="text-xs opacity-75">approved day(s)</p></div>)}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_290px] gap-6 items-start">
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-7 rounded-3xl shadow-lg">
            <div className="flex flex-wrap justify-between gap-3 mb-6">
              <div><h3 className="text-lg font-bold flex items-center gap-2 text-slate-800 dark:text-white"><span className="grid place-items-center h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300"><FaCalendarAlt /></span> Calendar overview</h3><p className="text-xs text-slate-500 mt-1">Select a month to view approved leave and non-working days.</p></div>
              <span className="self-start text-xs font-semibold rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-600 dark:text-slate-300">Approved leave only</span>
            </div>

            <div className="flex justify-center rounded-2xl p-3 sm:p-5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 overflow-x-auto">
              <Calendar
                tileClassName={({ date, view }) => {
                  if (view !== "month") return null;

                  const dateStr = getLocalDateString(date);

                  if (holidayDates.has(dateStr) || isWeekend(date)) {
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

                  if (holidayDates.has(dateStr) || isWeekend(date)) {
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

            <div className="mt-7 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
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
          </section>
          <aside className="space-y-5">
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-lg"><div className="flex items-center justify-between"><div><h3 className="font-bold">Public holidays</h3><p className="text-xs text-slate-500">Company non-working days</p></div><button onClick={() => setShowHolidayList(!showHolidayList)} className="text-xs font-bold text-cyan-700 dark:text-cyan-300">{showHolidayList ? "Show fewer" : "View all"}</button></div><div className="mt-4 space-y-2">{(showHolidayList ? holidayDetails : upcomingHolidays).map((holiday) => <div key={holiday.date} className="flex items-center gap-3 rounded-xl bg-red-50 dark:bg-red-950/20 px-3 py-2"><span className="text-center rounded-lg bg-red-100 dark:bg-red-900/40 py-1 px-2 text-[10px] font-bold text-red-700 dark:text-red-200">{new Date(`${holiday.date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><span className="text-xs font-semibold">{holiday.name}</span></div>)}{upcomingHolidays.length === 0 && !showHolidayList && <p className="text-xs text-slate-500">No upcoming holidays are configured.</p>}</div></section>
            <section className="rounded-2xl bg-cyan-700 dark:bg-cyan-900 p-5 text-white shadow-lg"><p className="text-xs uppercase tracking-wider font-bold text-cyan-100">Planning tip</p><p className="font-bold mt-2">Weekends and public holidays do not reduce your leave balance.</p><p className="text-xs text-cyan-100 mt-2">Your duration is calculated from working days only.</p></section>
          </aside>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default LeaveCalendar;
