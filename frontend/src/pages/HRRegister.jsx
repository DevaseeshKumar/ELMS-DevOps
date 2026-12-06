import React, { useState } from "react";
import axios from "axios";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";
import BackButton from "../components/BackButton";
import { FaUserTie, FaUser, FaEnvelope, FaPhone, FaBuilding } from "react-icons/fa";

const HRRegister = () => {
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    department: ""
  });

  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await axios.post((import.meta.env.VITE_API_BASE_URL) + "/api/hr/register", form);
      setMessage(res.data.message);
      setForm({ username: "", email: "", phone: "", department: "" });
    } catch (err) {
      setMessage(err.response?.data?.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const fields = [
    { name: "username", label: "Full Name", type: "text", placeholder: "e.g. Jane Smith", icon: <FaUser /> },
    { name: "email", label: "Email Address", type: "email", placeholder: "e.g. jane@company.com", icon: <FaEnvelope /> },
    { name: "phone", label: "Phone Number", type: "text", placeholder: "e.g. +91 98765 43210", icon: <FaPhone /> },
    { name: "department", label: "Department", type: "text", placeholder: "e.g. Human Resources", icon: <FaBuilding /> },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 transition-colors duration-300 dark:text-cyan-50">
      <MainNavbar />
      
      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full">
          <BackButton fallbackPath="/login" className="mb-5" />

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Header */}
            <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-6 text-center border-b border-cyan-800 dark:border-slate-700">
              <div className="inline-flex items-center justify-center w-14 h-14 bg-white/10 rounded-xl mb-3">
                <FaUserTie className="text-white text-2xl" />
              </div>
              <h2 className="text-2xl font-bold text-white">HR Registration</h2>
              <p className="text-cyan-100 text-sm mt-1">Submit your request to join as an HR Manager</p>
            </div>

            {/* Form Body */}
            <div className="p-8">
              <form onSubmit={handleSubmit} className="space-y-5">
                {fields.map((field) => (
                  <div key={field.name}>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {field.label}
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 dark:text-slate-500">
                        {field.icon}
                      </span>
                      <input
                        name={field.name}
                        type={field.type}
                        placeholder={field.placeholder}
                        className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        value={form[field.name]}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white py-3 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg mt-2 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                      Submitting...
                    </>
                  ) : (
                    "Register Account"
                  )}
                </button>

                {message && (
                  <div className={`text-sm text-center mt-3 p-3 rounded-xl font-semibold ${
                    message.toLowerCase().includes("success") || message.toLowerCase().includes("pending")
                      ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                      : "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                  }`}>
                    {message}
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default HRRegister;
