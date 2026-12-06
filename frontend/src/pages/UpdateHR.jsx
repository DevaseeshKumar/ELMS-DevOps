import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import AdminNavbar from "../components/AdminNavbar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import BackButton from "../components/BackButton";
import Footer from "../components/Footer";

const UpdateHR = () => {
  const { hrId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    phone: "",
    department: "",
    profileImage: "",
  });

  useEffect(() => {
    const fetchHR = async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/admin/hr/${hrId}`, {
          withCredentials: true,
        });
        setForm({
          username: res.data.username,
          email: res.data.email,
          phone: res.data.phone,
          department: res.data.department,
          profileImage: res.data.profileImage || "",
        });
      } catch (err) {
        console.error("Failed to load HR:", err);
        toast.error("Failed to load HR details", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      }
    };

    fetchHR();
  }, [hrId]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/admin/hr/${hrId}`, form, {
        withCredentials: true,
      });
      toast.success("HR updated successfully!", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => navigate("/admin/view-hrs"), 1500);
    } catch (err) {
      console.error("Failed to update HR:", err);
      toast.error(err.response?.data?.message || "Update failed", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminNavbar />
      <ToastContainer />

      <div className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/admin/view-hrs" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Header */}
          <div className="bg-indigo-900 dark:bg-slate-900 px-8 py-8 flex flex-col items-center border-b border-indigo-800 dark:border-slate-700">
            {form.profileImage ? (
              <img
                src={`${import.meta.env.VITE_API_BASE_URL}${form.profileImage}?t=${Date.now()}`}
                alt="Profile"
                className="w-24 h-24 rounded-full object-cover border-4 border-white/30 shadow-lg"
              />
            ) : (
              <div className="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center text-white text-3xl font-bold">
                {(form.username || "H")[0].toUpperCase()}
              </div>
            )}
            <h2 className="text-xl font-bold text-white mt-3">Update HR</h2>
            <p className="text-indigo-100 text-sm">Modify HR account details</p>
          </div>

          {/* Form */}
          <div className="p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {[
                { name: "username", label: "Full Name", type: "text" },
                { name: "email", label: "Email", type: "email" },
                { name: "phone", label: "Phone", type: "text" },
                { name: "department", label: "Department", type: "text" },
              ].map((field) => (
                <div key={field.name}>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">{field.label}</label>
                  <input
                    name={field.name}
                    type={field.type}
                    placeholder={field.label}
                    className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    value={form[field.name]}
                    onChange={handleChange}
                    required
                  />
                </div>
              ))}

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
              >
                Update HR
              </button>
            </form>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default UpdateHR;

