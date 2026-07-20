import React, { useState } from "react";
import axios from "axios";
import MainNavbar from "../components/MainNavbar";
import Footer from "../components/Footer";

const HRRegister = () => {
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    department: ""
  });

  const [message, setMessage] = useState("");

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post((import.meta.env.VITE_API_BASE_URL) + "/api/hr/register", form);
      setMessage(res.data.message);
    } catch (err) {
      setMessage(err.response?.data?.message || "Registration failed");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 transition-colors duration-300 dark:text-cyan-50">
      <MainNavbar />
      
      <main className="flex-grow flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              HR Registration
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Submit your request to join as an HR Manager
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            {["username", "email", "phone", "department"].map((field) => (
              <div key={field}>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 capitalize">
                  {field}
                </label>
                <input
                  name={field}
                  type={field === "email" ? "email" : "text"}
                  placeholder={`Enter your ${field}`}
                  className="w-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                  value={form[field]}
                  onChange={handleChange}
                  required
                />
              </div>
            ))}
            <button 
              type="submit" 
              className="w-full bg-cyan-700 hover:bg-cyan-800 text-white p-3 rounded-xl font-semibold transition shadow-md hover:shadow-lg mt-4"
            >
              Register Account
            </button>
            {message && (
              <p className={`text-sm text-center mt-4 font-semibold ${message.toLowerCase().includes("success") ? "text-emerald-600" : "text-rose-600"}`}>
                {message}
              </p>
            )}
          </form>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default HRRegister;

