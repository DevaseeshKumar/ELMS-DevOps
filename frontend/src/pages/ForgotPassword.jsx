import React, { useState } from "react";
import axios from "axios";
import MainNavbar from "../components/MainNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    let success = false;
    let message = "";

    try {
      const url = `${import.meta.env.VITE_API_BASE_URL}/api/auth/forgot-password`;
      const res = await axios.post(url, { email });
      success = true;
      message = res.data.message || "Reset link sent! Check your email.";
    } catch (err) {
      // If the unified endpoint is implemented (returns a specific JSON error message), do not fall back.
      if (err.response && err.response.data && err.response.data.message) {
        success = false;
        message = err.response.data.message;
      } else {
        // Fallback: Define the list of forgot password endpoints to check sequentially
        const endpoints = [
          "/api/admin/forgot-password",
          "/api/hr/forgot-password",
          "/api/employee/forgot-password"
        ];

        for (const endpoint of endpoints) {
          try {
            const url = `${import.meta.env.VITE_API_BASE_URL}${endpoint}`;
            const res = await axios.post(url, { email });
            success = true;
            message = res.data.message || "Reset link sent! Check your email.";
            break; // Stop at first successful request
          } catch (fallbackErr) {
            // Keep checking other endpoints if it's user not found
            message = fallbackErr.response?.data?.message || "Error sending reset email";
          }
        }
      }
    }

    setIsLoading(false);

    if (success) {
      toast.success(message, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    } else {
      toast.error(message || "Email not registered in the system", {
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
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 px-4 py-12 flex flex-col justify-between">
        <div className="flex-grow flex items-center justify-center">
          <div className="max-w-md w-full bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 text-center">
            <h2 className="text-2xl font-bold mb-4 text-cyan-700 dark:text-cyan-400">Forgot Password</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Enter your email to receive a password reset link
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="email"
                placeholder="Enter your email"
                className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                  "Send Reset Link"
                )}
              </button>
            </form>
            <div className="mt-6 text-sm text-slate-500 dark:text-slate-400">
              <a href="/login" className="text-cyan-600 dark:text-cyan-400 hover:underline">
                Back to Login
              </a>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
};

export default ForgotPassword;

