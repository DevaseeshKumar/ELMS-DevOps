import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const Login = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) {
      toast.warn(location.state.message, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  }, [location.state]);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const endpoints = [
      { role: "admin", api: "/api/admin/login", dashboard: "/admin/dashboard" },
      { role: "hr", api: "/api/hr/login", dashboard: "/hr/dashboard" },
      { role: "employee", api: "/api/employee/login", dashboard: "/employee/dashboard" }
    ];

    let success = false;
    let redirectUrl = "";
    let errorMsg = "";

    for (const ep of endpoints) {
      try {
        const url = `${import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"}${ep.api}`;
        const res = await axios.post(
          url,
          { email: form.email, password: form.password },
          { withCredentials: true }
        );
        
        success = true;
        redirectUrl = ep.dashboard;

        // Store employeeId for employee sessions if needed
        if (ep.role === "employee" && res.data.employeeId) {
          localStorage.setItem("employeeId", res.data.employeeId);
        }

        toast.success(res.data.message || "Login successful", {
          position: "top-right",
          autoClose: 1500,
          theme: "colored",
        });
        break; // Stop on first success
      } catch (err) {
        // Keep checking other roles. Keep track of error if it's the last one.
        errorMsg = err.response?.data?.message || "Invalid credentials";
      }
    }

    if (success) {
      setTimeout(() => {
        setIsLoading(false);
        navigate(redirectUrl);
      }, 1500);
    } else {
      setIsLoading(false);
      toast.error(errorMsg || "Invalid email or password", {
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
      <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-slate-900 px-4 py-12 transition-colors duration-300">
        <div className="flex-grow flex items-center justify-center">
          <div className="max-w-md w-full">
            <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Welcome to Leavo
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Sign in with your registered credentials
                </p>
              </div>

              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="w-12 h-12 border-4 border-cyan-700 border-dashed rounded-full animate-spin"></div>
                  <p className="mt-4 text-cyan-700 dark:text-cyan-400 font-medium">
                    Signing you in...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      placeholder="Enter your email"
                      className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <a
                        href="/forgot-password"
                        className="text-sm text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Forgot Password?
                      </a>
                    </div>
                    <input
                      type="password"
                      name="password"
                      placeholder="Enter your password"
                      className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                      value={form.password}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-cyan-700 hover:bg-cyan-800 text-white p-3 rounded-xl font-semibold transition shadow-md hover:shadow-lg"
                  >
                    Sign In
                  </button>
                </form>
              )}
            </div>

            <div className="text-center mt-6 text-sm text-slate-500 dark:text-slate-400">
              New HR?{" "}
              <a href="/hr/register" className="text-cyan-600 dark:text-cyan-400 hover:underline font-semibold">
                Register here
              </a>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
};

export default Login;
