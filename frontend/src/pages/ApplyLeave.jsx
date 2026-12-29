import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import EmployeeNavbar from "../components/EmployeeNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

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

const calculateDaysDetails = (startDate, endDate, holidayDates = PUBLIC_HOLIDAYS) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
    return { totalDays: 0, weekends: 0, holidays: 0, workingDays: 0 };
  }

  let totalDays = 0;
  let weekends = 0;
  let holidays = 0;
  let workingDays = 0;

  let current = new Date(start);
  while (current <= end) {
    totalDays++;
    const day = current.getDay();
    const dateStr = current.toISOString().slice(0, 10);
    
    const isWknd = day === 0 || day === 6;
    const isHldy = holidayDates.includes(dateStr);

    if (isWknd) {
      weekends++;
    } else if (isHldy) {
      holidays++;
    } else {
      workingDays++;
    }

    current.setDate(current.getDate() + 1);
  }

  return { totalDays, weekends, holidays, workingDays };
};

const ApplyLeave = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
  employeeId: "",
  startDate: "",
  endDate: "",
  leaveType: "",
  reason: "",
  latitude: "",
  longitude: "",
  ipAddress: "",
  locationConsent: false,
});

const fetchIPAddress = async () => {
  try {
    const response = await fetch("https://api64.ipify.org?format=json");
    const data = await response.json();
    setForm((prev) => ({ ...prev, ipAddress: data.ip }));
  } catch (error) {
    console.error("Failed to fetch IP address:", error);
    toast.warn("Unable to fetch IP address.");
  }
};
  const [submitting, setSubmitting] = useState(false);
  const [configuredHolidays, setConfiguredHolidays] = useState(null);
  const [leaveBalance, setLeaveBalance] = useState(null);

  const fetchLeaveBalance = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/employee/leave-balance`, { withCredentials: true });
      setLeaveBalance(res.data);
    } catch (error) {
      console.error("Failed to fetch leave balance", error);
    }
  };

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
  if (!loading) {
    if (!employee) {
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
      });
    } else {
      setForm((prev) => ({ ...prev, employeeId: employee.employeeId }));
      getCurrentLocation();
      fetchIPAddress(); // fetch IP here
      fetchLeaveBalance();
      axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/employee/public-holidays`, { withCredentials: true })
        .then((res) => setConfiguredHolidays([...new Set([...PUBLIC_HOLIDAYS, ...res.data.map((holiday) => holiday.date.slice(0, 10))])] ))
        .catch(() => setConfiguredHolidays(null));
    }
  }
}, [employee, loading, navigate]);

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setForm((prev) => ({
            ...prev,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }));
        },
        () => {
          toast.warn("Location is required to apply for leave. Enable location access and retry.");
        }
      );
    } else {
      toast.error("Geolocation not supported by this browser.");
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (new Date(form.startDate) > new Date(form.endDate)) {
      return toast.error("End date must be after start date.");
    }
    if (!form.locationConsent) return toast.error("Please consent to collection of location metadata before applying.");
    if (form.latitude === "" || form.longitude === "" || !form.ipAddress) return toast.error("GPS coordinates and a verifiable IP address are required before applying. Please enable location access and try again.");

    setSubmitting(true);

    try {
      const res = await axios.post(
        (import.meta.env.VITE_API_BASE_URL) + "/api/employee/apply-leave",
        form,
        { withCredentials: true }
      );

      toast.success(res.data.message || "Leave applied successfully!");
      await fetchLeaveBalance();
      setForm({
        employeeId: employee.employeeId,
        startDate: "",
        endDate: "",
        leaveType: "",
        reason: "",
        latitude: "",
        longitude: "",
        ipAddress: "",
        locationConsent: false,
      });
      getCurrentLocation();
      fetchIPAddress();
    } catch (err) {
      toast.error(err.response?.data?.message || "Leave application failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen />;
  if (!employee) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
      <EmployeeNavbar />
      <ToastContainer position="top-right" autoClose={3000} pauseOnHover theme="colored" />

      <main className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/employee/dashboard" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Header Banner */}
          <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-6 text-center border-b border-cyan-800 dark:border-slate-700">
            <h2 className="text-2xl font-bold text-white">Apply for Leave</h2>
            <p className="text-cyan-100 text-sm mt-1">Submit your leave request for approval</p>
          </div>

          {/* Form Content */}
          <div className="p-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee ID</label>
                <input
                  type="text"
                  name="employeeId"
                  value={form.employeeId}
                  readOnly
                  className="w-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-700/30 text-slate-500 dark:text-slate-400 px-4 py-2.5 rounded-xl text-sm cursor-not-allowed"
                />
              </div>

              {leaveBalance && (
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(leaveBalance.categories).map(([category, values]) => (
                    <div key={category} className="rounded-lg bg-slate-100 dark:bg-slate-700/50 p-2 text-center">
                      <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-300">{category}</p>
                      <p className="text-lg font-bold text-cyan-700 dark:text-cyan-300">{values.available}</p>
                      <p className="text-[10px] text-slate-500">days available</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
                  <input
                    type="date"
                    name="startDate"
                    value={form.startDate}
                    onChange={handleChange}
                    required
                    className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                  <input
                    type="date"
                    name="endDate"
                    value={form.endDate}
                    onChange={handleChange}
                    required
                    className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  />
                </div>
              </div>

              {form.startDate && form.endDate && (
                <div className="bg-cyan-50/80 dark:bg-slate-700/40 border border-cyan-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs rounded-xl p-4 space-y-1.5 shadow-sm">
                  <p className="font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider text-[10px] mb-1">Calculated Leave Duration</p>
                  <div className="flex justify-between">
                    <span>Total Days in Range:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{calculateDaysDetails(form.startDate, form.endDate, configuredHolidays || PUBLIC_HOLIDAYS).totalDays}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Weekends Excluded:</span>
                    <span>{calculateDaysDetails(form.startDate, form.endDate, configuredHolidays || PUBLIC_HOLIDAYS).weekends}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Public Holidays Excluded:</span>
                    <span>{calculateDaysDetails(form.startDate, form.endDate, configuredHolidays || PUBLIC_HOLIDAYS).holidays}</span>
                  </div>
                  <div className="flex justify-between border-t border-cyan-200 dark:border-slate-600/60 pt-2 font-bold text-xs text-cyan-800 dark:text-cyan-300 mt-1">
                    <span>Actual Leave Duration:</span>
                    <span className="text-sm font-extrabold">{calculateDaysDetails(form.startDate, form.endDate, configuredHolidays || PUBLIC_HOLIDAYS).workingDays} day(s)</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Leave Type</label>
                <select
                  name="leaveType"
                  value={form.leaveType}
                  onChange={handleChange}
                  required
                  className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition cursor-pointer"
                >
                  <option value="">Select Leave Type</option>
                  <option value="Earned Leave">Earned Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Casual Leave">Casual Leave</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Reason</label>
                <textarea
                  name="reason"
                  value={form.reason}
                  onChange={handleChange}
                  rows="3"
                  required
                  className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 transition resize-none"
                  placeholder="Briefly describe the reason for leave..."
                />
              </div>

              {/* Hidden location metadata */}
              <input type="hidden" name="latitude" value={form.latitude} />
              <input type="hidden" name="longitude" value={form.longitude} />
              <input type="hidden" name="ipAddress" value={form.ipAddress} />
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs">
                <p className="font-semibold text-slate-700 dark:text-slate-200">Verification status</p>
                <p className={form.latitude !== "" && form.longitude !== "" ? "text-emerald-600 dark:text-emerald-400 mt-1" : "text-amber-600 dark:text-amber-400 mt-1"}>GPS: {form.latitude !== "" && form.longitude !== "" ? "Location captured" : "Waiting for location permission"}</p>
                <p className={form.ipAddress ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>IP address: {form.ipAddress ? "Captured" : "Verifying connection"}</p>
                <button type="button" onClick={() => { getCurrentLocation(); fetchIPAddress(); }} className="mt-2 font-semibold text-cyan-700 dark:text-cyan-300 underline">Retry verification</button>
              </div>
              <label className="flex gap-2 items-start text-xs text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={form.locationConsent} onChange={(e) => setForm({ ...form, locationConsent: e.target.checked })} className="mt-0.5" />
                <span>I consent to the collection of approximate location and IP metadata for this leave application, as described in the Privacy Policy.</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all text-sm mt-2 flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Submitting...
                  </>
                ) : (
                  "Apply Leave"
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ApplyLeave;

