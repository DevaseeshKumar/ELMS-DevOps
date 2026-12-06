import React, { useEffect, useState } from "react";
import axios from "axios";
import EmployeeNavbar from "../components/EmployeeNavbar";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import { useNavigate, useLocation } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";
import { FaUser, FaEnvelope, FaPhone, FaVenusMars, FaBuilding, FaIdBadge, FaPen, FaUserCheck } from "react-icons/fa";

const EmployeeProfile = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [profile, setProfile] = useState(null);

  // Show session expired toast if redirected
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
    if (!loading && !employee) {
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
      });
    }
  }, [employee, loading, navigate]);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-profile", {
          withCredentials: true,
        });
        setProfile(res.data);
      } catch (err) {
        toast.error("Failed to load profile.");
        console.error("Profile error", err);
      }
    };

    fetchProfile();
  }, []);

  if (loading || !profile) {
    return (
      <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900">
        <EmployeeNavbar />
        <div className="flex-grow flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-800 shadow-xl rounded-2xl p-8 border border-slate-200 dark:border-slate-700 animate-pulse">
            <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 rounded-full bg-slate-200 dark:bg-slate-700 mb-3" />
              <div className="h-6 w-36 bg-slate-200 dark:bg-slate-700 rounded-lg mb-2" />
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 bg-slate-100 dark:bg-slate-700/50 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const profileDetails = [
    { label: "Employee ID", value: profile.employeeId || "N/A", icon: <FaIdBadge className="text-cyan-600 dark:text-cyan-400" /> },
    { label: "Email Address", value: profile.email, icon: <FaEnvelope className="text-cyan-600 dark:text-cyan-400" /> },
    { label: "Phone Number", value: profile.phone || "Not specified", icon: <FaPhone className="text-cyan-600 dark:text-cyan-400" /> },
    { label: "Gender", value: profile.gender || "Not specified", icon: <FaVenusMars className="text-cyan-600 dark:text-cyan-400" /> },
    { label: "Department", value: profile.department || "General", icon: <FaBuilding className="text-cyan-600 dark:text-cyan-400" /> },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
      <EmployeeNavbar />
      <ToastContainer position="top-right" autoClose={3000} theme="colored" />

      <main className="flex-grow flex items-start justify-center px-4 py-8">
        <div className="max-w-lg w-full">
          <BackButton fallbackPath="/employee/dashboard" className="mb-5" />

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden transition duration-300">
            {/* Header Banner */}
            <div className="bg-cyan-900 dark:bg-slate-900 px-6 py-8 text-center relative border-b border-cyan-800 dark:border-slate-700">
              <div className="flex flex-col items-center">
                <div className="relative">
                  {profile.profileImage ? (
                    <img
                      src={`${import.meta.env.VITE_API_BASE_URL}${profile.profileImage}`}
                      alt={`${profile.username}'s profile`}
                      className="w-24 h-24 rounded-full object-cover border-4 border-white/80 shadow-xl"
                    />
                  ) : (
                    <div className="w-24 h-24 bg-cyan-700 rounded-full flex items-center justify-center text-white text-3xl font-bold border-4 border-white/80 shadow-xl">
                      {profile.username?.[0]?.toUpperCase() || "E"}
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 bg-emerald-500 border-2 border-white w-4 h-4 rounded-full" title="Active Employee" />
                </div>

                <h2 className="text-2xl font-bold text-white mt-3 tracking-wide">{profile.username}</h2>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 mt-1 rounded-full bg-white/10 text-white text-xs font-semibold">
                  <FaUserCheck className="text-emerald-300 text-xs" />
                  Employee Profile
                </span>
              </div>
            </div>

            {/* Info Cards List */}
            <div className="p-6 space-y-3">
              {profileDetails.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-700/40 border border-slate-200/80 dark:border-slate-700 hover:border-cyan-500/50 dark:hover:border-cyan-500/50 transition-all duration-200"
                >
                  <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
                    {item.icon}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                      {item.label}
                    </p>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                      {item.value}
                    </p>
                  </div>
                </div>
              ))}

              <button
                className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white py-3 px-4 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all duration-200"
                onClick={() => navigate("/employee/update-profile")}
              >
                <FaPen className="text-xs" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default EmployeeProfile;
