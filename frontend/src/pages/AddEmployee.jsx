import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import { useAdminSession } from "../hooks/useAdminSession";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";
import { FaUserPlus, FaUser, FaIdBadge, FaEnvelope, FaPhone, FaBuilding, FaVenusMars } from "react-icons/fa";

const AddEmployee = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: "",
    employeeId: "",
    email: "",
    phone: "",
    gender: "",
    department: "",
    joiningDate: "",
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      navigate("/login", { state: { message: "Session expired" } });
    }
  }, [admin, loading, navigate]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const res = await axios.post(
        (import.meta.env.VITE_API_BASE_URL) + "/api/admin/add-employee",
        form,
        { withCredentials: true }
      );

      toast.success(res.data.message || "Employee added successfully", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });

      setForm({
        username: "",
        employeeId: "",
        email: "",
        phone: "",
        gender: "",
        department: "",
        joiningDate: "",
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add employee", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen />;
  if (!admin) return null;

  const inputFields = [
    { name: "username", label: "Full Name", type: "text", placeholder: "e.g. John Doe", icon: <FaUser /> },
    { name: "employeeId", label: "Employee ID", type: "text", placeholder: "e.g. EMP-001", icon: <FaIdBadge /> },
    { name: "email", label: "Email Address", type: "email", placeholder: "e.g. john@company.com", icon: <FaEnvelope /> },
    { name: "phone", label: "Phone Number", type: "text", placeholder: "e.g. +91 98765 43210", icon: <FaPhone /> },
    { name: "department", label: "Department", type: "text", placeholder: "e.g. Engineering", icon: <FaBuilding /> },
    { name: "joiningDate", label: "Joining Date", type: "date", icon: <FaIdBadge /> },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminNavbar />
      <ToastContainer />

      <div className="flex-grow flex items-start justify-center px-4 py-8">
        <div className="max-w-lg w-full">
          <BackButton fallbackPath="/admin/manage-employees" className="mb-5" />

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Header */}
            <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-6 text-center border-b border-cyan-800 dark:border-slate-700">
              <div className="inline-flex items-center justify-center w-14 h-14 bg-white/10 rounded-xl mb-3">
                <FaUserPlus className="text-white text-2xl" />
              </div>
              <h2 className="text-2xl font-bold text-white">Add New Employee</h2>
              <p className="text-cyan-100 text-sm mt-1">Create a new employee account in the system</p>
            </div>

            {/* Form Body */}
            <div className="p-8">
              <form onSubmit={handleSubmit} className="space-y-5">
                {inputFields.map((field) => (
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

                {/* Gender Select */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Gender
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 dark:text-slate-500">
                      <FaVenusMars />
                    </span>
                    <select
                      name="gender"
                      className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white pl-10 pr-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent transition appearance-none cursor-pointer"
                      value={form.gender}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white py-3 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg mt-2 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                      Adding...
                    </>
                  ) : (
                    "Add Employee"
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default AddEmployee;
