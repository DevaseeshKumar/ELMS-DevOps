import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FaEye, FaEyeSlash } from "react-icons/fa";

const getPasswordStrength = (password) => {
  if (!password) return { score: 0, label: "", color: "bg-slate-250", width: "w-0" };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { score, label: "Weak", color: "bg-rose-500", width: "w-1/3" };
  if (score <= 4) return { score, label: "Medium", color: "bg-amber-500", width: "w-2/3" };
  return { score, label: "Strong", color: "bg-emerald-500", width: "w-full" };
};

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const strength = getPasswordStrength(newPassword);
  const isMatching = confirmPassword && newPassword === confirmPassword;
  const hasConfirmPassword = confirmPassword.length > 0;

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

    let success = false;
    let message = "";

    try {
      const url = `${import.meta.env.VITE_API_BASE_URL}/api/auth/reset-password/${token}`;
      const res = await axios.post(url, { newPassword });
      success = true;
      message = res.data.message || "Password reset successful! Redirecting to login...";
    } catch (err) {
      // If the unified endpoint is implemented (returns a specific JSON error message), do not fall back.
      if (err.response && err.response.data && err.response.data.message) {
        success = false;
        message = err.response.data.message;
      } else {
        // Fallback: Define the list of reset password endpoints to check sequentially
        const endpoints = [
          `/api/admin/reset-password/${token}`,
          `/api/hr/reset-password/${token}`,
          `/api/employee/reset-password/${token}`
        ];

        for (const endpoint of endpoints) {
          try {
            const url = `${import.meta.env.VITE_API_BASE_URL}${endpoint}`;
            const res = await axios.post(url, { newPassword });
            success = true;
            message = res.data.message || "Password reset successful! Redirecting to login...";
            break; // Stop at first successful response
          } catch (fallbackErr) {
            // Keep checking other roles
            message = fallbackErr.response?.data?.message || "Password reset failed";
          }
        }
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
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    placeholder="New password"
                    className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 pr-10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300 hover:text-cyan-600 transition"
                  >
                    {showNewPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                  </button>
                </div>
                
                {newPassword && (
                  <div className="px-1 pt-1 text-left transition-all duration-300">
                    <div className="flex justify-between items-center text-[10px] mb-1">
                      <span className="text-slate-400">Password Strength:</span>
                      <span className="font-bold uppercase tracking-wider text-[9px]" style={{ color: strength.score <= 2 ? '#f43f5e' : strength.score <= 4 ? '#f59e0b' : '#10b981' }}>
                        {strength.label}
                      </span>
                    </div>
                    <div className="h-1 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${strength.color} ${strength.width} transition-all duration-300 ease-out`} />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm password"
                    className={`w-full border p-3 pr-10 rounded-xl focus:outline-none focus:ring-2 transition ${
                      !hasConfirmPassword
                        ? 'border-slate-300 dark:border-slate-600 focus:ring-cyan-500'
                        : isMatching
                        ? 'border-emerald-500 focus:ring-emerald-500 dark:border-emerald-500'
                        : 'border-rose-500 focus:ring-rose-500 dark:border-rose-500'
                    } bg-white dark:bg-slate-700 text-slate-900 dark:text-white`}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300 hover:text-cyan-600 transition"
                  >
                    {showConfirmPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                  </button>
                </div>

                {hasConfirmPassword && (
                  <div className="px-1 text-left transition-all duration-200">
                    {isMatching ? (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        ✓ Passwords match
                      </span>
                    ) : (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                        ✗ Passwords do not match
                      </span>
                    )}
                  </div>
                )}
              </div>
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

