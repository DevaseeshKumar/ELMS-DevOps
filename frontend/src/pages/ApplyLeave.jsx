import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import EmployeeNavbar from "../components/EmployeeNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";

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

const calculateDaysDetails = (startDate, endDate) => {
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
    const isHldy = PUBLIC_HOLIDAYS.includes(dateStr);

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
        (error) => {
          toast.warn("Location access denied. Location won't be stored.");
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

    setSubmitting(true);

    try {
      const res = await axios.post(
        (import.meta.env.VITE_API_BASE_URL) + "/api/employee/apply-leave",
        form,
        { withCredentials: true }
      );

      toast.success(res.data.message || "Leave applied successfully!");
      setForm({
        employeeId: employee.employeeId,
        startDate: "",
        endDate: "",
        leaveType: "",
        reason: "",
        latitude: "",
        longitude: "",
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Leave application failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen />;
  if (!employee) return null;

  return (
    <div>
      <EmployeeNavbar />

      <ToastContainer position="top-right" autoClose={3000} pauseOnHover theme="colored" />

      <div className="max-w-md mx-auto mt-12 p-6 bg-white shadow-xl rounded-xl animate-fade-in transition">
        <h2 className="text-2xl font-bold mb-6 text-center text-cyan-700">Apply for Leave</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID</label>
            <input
              type="text"
              name="employeeId"
              value={form.employeeId}
              readOnly
              className="w-full border p-2 rounded bg-gray-100 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
            <input
              type="date"
              name="startDate"
              value={form.startDate}
              onChange={handleChange}
              required
              className="w-full border p-2 rounded"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input
              type="date"
              name="endDate"
              value={form.endDate}
              onChange={handleChange}
              required
              className="w-full border p-2 rounded"
            />
          </div>

          {form.startDate && form.endDate && (
            <div className="bg-cyan-50 dark:bg-slate-800 border border-cyan-150 dark:border-slate-700 text-cyan-800 dark:text-cyan-200 text-xs rounded-xl p-4 space-y-1.5 shadow-inner">
              <p className="font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider text-[9px] mb-1">Calculated Days Details:</p>
              <div className="flex justify-between">
                <span>Total Days in Range:</span>
                <span className="font-bold text-slate-700 dark:text-white">{calculateDaysDetails(form.startDate, form.endDate).totalDays}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Weekends Excluded:</span>
                <span>{calculateDaysDetails(form.startDate, form.endDate).weekends}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Public Holidays Excluded:</span>
                <span>{calculateDaysDetails(form.startDate, form.endDate).holidays}</span>
              </div>
              <div className="flex justify-between border-t border-cyan-100 dark:border-slate-700/60 pt-2 font-bold text-xs text-cyan-700 dark:text-cyan-300 mt-1">
                <span>Actual Requested Leave Days:</span>
                <span className="text-sm font-extrabold">{calculateDaysDetails(form.startDate, form.endDate).workingDays} day(s)</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Leave Type</label>
            <select
              name="leaveType"
              value={form.leaveType}
              onChange={handleChange}
              required
              className="w-full border p-2 rounded"
            >
              <option value="">Select Leave Type</option>
              <option value="Earned Leave">Earned Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Casual Leave">Casual Leave</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
            <textarea
              name="reason"
              value={form.reason}
              onChange={handleChange}
              rows="3"
              required
              className="w-full border p-2 rounded resize-none"
              placeholder="Briefly describe the reason..."
            />
          </div>

          {/* Hidden latitude & longitude */}
          <input type="hidden" name="latitude" value={form.latitude} />
          <input type="hidden" name="longitude" value={form.longitude} />
          <input type="hidden" name="ipAddress" value={form.ipAddress} />


          <button
            type="submit"
            disabled={submitting}
            className={`w-full flex items-center justify-center text-white p-2 rounded transition ${
              submitting ? "bg-cyan-400 cursor-not-allowed" : "bg-cyan-600 hover:bg-cyan-700"
            }`}
          >
            {submitting ? (
              <>
                <svg className="animate-spin h-5 w-5 mr-2 text-white" viewBox="0 0 24 24">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Applying...
              </>
            ) : (
              "Apply Leave"
            )}
          </button>
        </form>
      </div>

      <Footer />
    </div>
  );
};

export default ApplyLeave;

