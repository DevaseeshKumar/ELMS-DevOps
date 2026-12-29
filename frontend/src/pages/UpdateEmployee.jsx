import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import { useAdminSession } from "../hooks/useAdminSession";
import Avatar from "../components/Avatar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

const UpdateEmployee = () => {
  const { admin, loading } = useAdminSession();
  const { id } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    employeeId: "",
    email: "",
    phone: "",
    gender: "",
    department: "",
    joiningDate: "",
    password: "",
    profileImage: "",
  });

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => navigate("/login"), 1000);
    }
  }, [admin, loading, navigate]);

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/employee/${id}`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch employee");
        const data = await res.json();
        setFormData({ ...data, joiningDate: data.joiningDate ? data.joiningDate.slice(0, 10) : "" });
      } catch (err) {
        console.error("Error loading employee:", err);
        toast.error("Failed to load employee data", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      }
    };

    fetchEmployee();
  }, [id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleUpdate = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/employee/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Employee updated successfully", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      } else {
        toast.error(data.message || "Update failed", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      }
    } catch (err) {
      console.error("Update error:", err);
      toast.error("Server error while updating", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    }
  };

  if (loading || !formData) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminNavbar />
      <ToastContainer position="top-right" />

      <div className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/admin/manage-employees" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Header with avatar */}
          <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-8 flex flex-col items-center border-b border-cyan-800 dark:border-slate-700">
            <Avatar
              username={formData.username}
              imageUrl={
                formData.profileImage
                  ? `${import.meta.env.VITE_API_BASE_URL}${formData.profileImage}?t=${Date.now()}`
                  : ""
              }
              size={100}
            />
            <h2 className="text-xl font-bold text-white mt-3">Edit Employee</h2>
            <p className="text-cyan-100 text-sm">Update employee details</p>
          </div>

          {/* Form */}
          <div className="p-8 space-y-5">
            {[
              { name: "username", label: "Full Name", type: "text" },
              { name: "employeeId", label: "Employee ID", type: "text" },
              { name: "email", label: "Email", type: "email" },
              { name: "phone", label: "Phone", type: "text" },
              { name: "gender", label: "Gender", type: "text" },
              { name: "department", label: "Department", type: "text" },
              { name: "joiningDate", label: "Joining Date", type: "date" },
            ].map((field) => (
              <div key={field.name}>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">{field.label}</label>
                <input
                  type={field.type}
                  name={field.name}
                  value={formData[field.name]}
                  onChange={handleChange}
                  placeholder={field.label}
                  className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                />
              </div>
            ))}

            <button
              onClick={handleUpdate}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default UpdateEmployee;

