import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { FaEye, FaEyeSlash } from "react-icons/fa";

const Login = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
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

    try {
      const url = `${import.meta.env.VITE_API_BASE_URL}/api/auth/login`;
      const res = await axios.post(
        url,
        { email: form.email, password: form.password },
        { withCredentials: true }
      );

      const { role, employeeId } = res.data;

      // Store role and employeeId in localStorage
      localStorage.setItem("role", role);
      if (role === "employee" && employeeId) {
        localStorage.setItem("employeeId", employeeId);
      }

      // Fetch user profile info and set elms_session
      try {
        const profileRes = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL || ""}/api/auth/me`,
          { withCredentials: true }
        );
        localStorage.setItem("elms_session", JSON.stringify(profileRes.data));
      } catch (profileErr) {
        console.error("Failed to pre-fetch profile details", profileErr);
      }

      toast.success(res.data.message || "Login successful", {
        position: "top-right",
        autoClose: 1500,
        theme: "colored",
      });

      let redirectUrl = "/";
      if (role === "admin") redirectUrl = "/admin/dashboard";
      else if (role === "hr") redirectUrl = "/hr/dashboard";
      else if (role === "employee") redirectUrl = "/employee/dashboard";

      setTimeout(() => {
        setIsLoading(false);
        navigate(redirectUrl);
      }, 1500);
    } catch (err) {
      setIsLoading(false);
      const errorMsg = err.response?.data?.message || "Invalid email or password";
      toast.error(errorMsg, {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 transition-colors duration-300 dark:text-cyan-50">
      <MainNavbar />
      <ToastContainer />
      
      <main className="flex-grow flex items-center justify-center px-4 py-16">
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
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="Enter your password"
                      className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 pr-10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                      value={form.password}
                      onChange={handleChange}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-300 hover:text-cyan-600 transition"
                    >
                      {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                    </button>
                  </div>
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
      </main>

      <Footer />
    </div>
  );
};

export default Login;

