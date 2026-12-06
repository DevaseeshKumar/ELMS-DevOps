import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useEmployeeSession } from "../hooks/useEmployeeSession";
import EmployeeNavbar from "../components/EmployeeNavbar";
import Avatar from "../components/Avatar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

const UpdateProfile = () => {
  const { employee, loading } = useEmployeeSession();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    phone: "",
    gender: "",
    department: "",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  const [profile, setProfile] = useState(null);

  useEffect(() => {
    if (!loading && !employee) {
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
      });
    }
  }, [employee, loading, navigate]);

  useEffect(() => {
    if (employee) fetchProfile();
  }, [employee]);

  const fetchProfile = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-profile", {
        credentials: "include",
      });
      const data = await res.json();
      setProfile(data);
      setFormData(data);
    } catch (err) {
      toast.error("Failed to load profile");
    }
  };

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handlePasswordChange = async () => {
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      toast.error("New passwords do not match");
      return;
    }

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });

      const data = await res.json();
      toast.success(data.message || "Password changed successfully");

      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
    } catch (err) {
      toast.error("Password update failed");
    }
  };

  const handleUpdate = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/employee/my-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      toast.success(data.message || "Profile updated");
      fetchProfile();
    } catch (err) {
      toast.error("Profile update failed");
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const uploadData = new FormData();
    uploadData.append("profileImage", file);

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/employee/upload-profile-picture", {
        method: "POST",
        credentials: "include",
        body: uploadData,
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Image uploaded");
        fetchProfile();
        fileInputRef.current.value = "";
      } else {
        toast.error(data.message || "Upload failed");
      }
    } catch (err) {
      toast.error("Upload failed");
    }
  };

  const handleRemoveImage = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/employee/remove-profile-picture", {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Profile image removed");
        fetchProfile();
      } else {
        toast.error(data.message || "Removal failed");
      }
    } catch (err) {
      toast.error("Failed to remove profile image");
    }
  };

  if (loading || !profile) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
      <EmployeeNavbar />
      <ToastContainer position="top-right" autoClose={3000} theme="colored" />

      <main className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/employee/my-profile" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Header Banner */}
          <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-8 flex flex-col items-center relative border-b border-cyan-800 dark:border-slate-700">
            <Avatar
              username={profile.username}
              imageUrl={profile.profileImage ? `${import.meta.env.VITE_API_BASE_URL}${profile.profileImage}?t=${Date.now()}` : ""}
              size={96}
            />
            <h2 className="text-xl font-bold text-white mt-3">Edit My Profile</h2>
            <p className="text-cyan-100 text-sm">Update personal information & password</p>

            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              ref={fileInputRef}
              className="hidden"
            />

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => fileInputRef.current.click()}
                className="px-4 py-2 bg-white/10 text-white rounded-xl text-xs font-semibold hover:bg-white/20 transition border border-white/20 shadow-sm"
              >
                Upload Image
              </button>
              {profile.profileImage && (
                <button
                  onClick={handleRemoveImage}
                  className="px-4 py-2 bg-rose-500/20 text-white rounded-xl text-xs font-semibold hover:bg-rose-500/40 transition border border-rose-300/30 shadow-sm"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* Details Form */}
          <div className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Profile Details</h3>

            {["username", "email", "phone", "gender", "department"].map((field) => (
              <div key={field}>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 capitalize">
                  {field}
                </label>
                <input
                  type={field === "email" ? "email" : "text"}
                  name={field}
                  placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                  value={formData[field] || ""}
                  onChange={handleChange}
                  readOnly={field === "email"}
                  className={`w-full border border-slate-300 dark:border-slate-600 px-4 py-2.5 rounded-xl text-sm transition ${
                    field === "email"
                      ? "bg-slate-100 dark:bg-slate-700/30 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                      : "bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  }`}
                />
              </div>
            ))}

            <button
              onClick={handleUpdate}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all text-sm mt-2"
            >
              Save Profile Changes
            </button>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-700" />

          {/* Change Password Section */}
          <div className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Security & Password</h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Current Password</label>
              <input
                type="password"
                name="currentPassword"
                placeholder="Current Password"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">New Password</label>
              <input
                type="password"
                name="newPassword"
                placeholder="New Password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Confirm New Password</label>
              <input
                type="password"
                name="confirmNewPassword"
                placeholder="Confirm New Password"
                value={passwords.confirmNewPassword}
                onChange={(e) => setPasswords({ ...passwords, confirmNewPassword: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <button
              onClick={handlePasswordChange}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all text-sm"
            >
              Update Password
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default UpdateProfile;

