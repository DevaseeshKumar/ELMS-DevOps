import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      return;
    }

    setIsLoading(true);

    const endpoints = [
      `/api/admin/reset-password/${token}`,
      `/api/hr/reset-password/${token}`,
      `/api/employee/reset-password/${token}`
    ];

    let success = false;
    let message = "";

    for (const endpoint of endpoints) {
      try {
        const url = `${import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"}${endpoint}`;
        const res = await axios.post(url, { newPassword });
        success = true;
        message = res.data.message || "Password reset successful! Redirecting to login...";
        break; // Stop at first successful response
      } catch (err) {
        // Keep checking other roles
        message = err.response?.data?.message || "Password reset failed";
      }
    }

    setIsLoading(false);

    if (success) {
      toast.success(message, {
        position: "top-right",
        autoClose: 2000,
        theme: "colored",
      });
      setTimeout(() => navigate("/login"), 2000);
    } else {
      toast.error(message || "Invalid or expired token", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  return (
    <>
      <MainNavbar />
      <ToastContainer />
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 px-4 py-12 flex flex-col justify-between transition-colors duration-300">
        <div className="flex-grow flex items-center justify-center">
          <div className="max-w-md w-full bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 text-center">
            <h2 className="text-2xl font-bold mb-4 text-cyan-700 dark:text-cyan-400">Set New Password</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Enter and confirm your new password below
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="password"
                placeholder="New password"
                className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                disabled={isLoading}
              />
              <input
                type="password"
                placeholder="Confirm password"
                className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-cyan-700 hover:bg-cyan-800 text-white p-3 rounded-xl font-semibold transition shadow-md flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                ) : (
                  "Set Password"
                )}
              </button>
            </form>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
};

export default ResetPassword;
