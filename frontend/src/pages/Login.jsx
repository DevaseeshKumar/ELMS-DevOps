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
      
      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Header Banner */}
            <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-8 text-center border-b border-cyan-800 dark:border-slate-700">
              <div className="inline-flex items-center justify-center px-4 py-1.5 rounded-xl bg-white/10 text-white text-xl font-extrabold shadow-md mb-2">
                Leavo
              </div>
              <h2 className="text-2xl font-bold text-white">Welcome Back</h2>
              <p className="text-cyan-100 text-sm mt-1">Sign in to access your ELMS account</p>
            </div>

            <div className="p-8">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="w-12 h-12 border-4 border-cyan-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="mt-4 text-slate-700 dark:text-cyan-300 font-semibold text-sm">
                    Signing you in...
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      placeholder="Enter your email address"
                      className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      value={form.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <a
                        href="/forgot-password"
                        className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        Forgot Password?
                      </a>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        placeholder="Enter your password"
                        className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 pr-11 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        value={form.password}
                        onChange={handleChange}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-400 hover:text-cyan-600 transition"
                      >
                        {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-cyan-600 hover:bg-cyan-700 text-white py-3 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg mt-2"
                  >
                    Sign In
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="text-center mt-6 text-sm text-slate-500 dark:text-slate-400">
            New HR Manager?{" "}
            <a href="/hr/register" className="text-cyan-600 dark:text-cyan-400 hover:underline font-bold">
              Register Account
            </a>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Login;

