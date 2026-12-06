import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import HRNavbar from "../components/HRNavbar";
import { useHRSession } from "../hooks/useHRSession";
import Avatar from "../components/Avatar";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

const HRProfile = () => {
  const { hr, loading } = useHRSession();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    phone: "",
    department: "",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  useEffect(() => {
    if (!loading && !hr) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => navigate("/login"), 3000);
    }
  }, [hr, loading, navigate]);

  const fetchProfile = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/profile", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Profile fetch failed");
      const data = await res.json();
      setProfile(data);
      setFormData(data);
    } catch (err) {
      toast.error("Failed to fetch HR profile");
      console.error(err);
    }
  };

  useEffect(() => {
    if (hr) fetchProfile();
  }, [hr]);

  const handleUpdate = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      toast.success(data.message || "Profile updated successfully");
      fetchProfile();
    } catch (err) {
      toast.error("Failed to update profile");
    }
  };

  const handlePasswordChange = async () => {
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      toast.error("New password and confirm password do not match.");
      return;
    }

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Password changed successfully");
      } else {
        toast.error(data.message || "Password change failed");
      }
      setPasswords({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
    } catch (err) {
      toast.error("Failed to change password");
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("profileImage", file);

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/upload-profile-picture", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Profile picture uploaded successfully");
        fileInputRef.current.value = "";
        fetchProfile();
      } else {
        toast.error(data.message || "Image upload failed");
      }
    } catch (err) {
      toast.error("Upload failed");
      console.error(err);
    }
  };

  const handleRemoveProfilePicture = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/remove-profile-picture", {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();
      if (res.ok) {
        toast.info("Profile picture removed");
        fetchProfile();
      } else {
        toast.error(data.message || "Failed to remove image");
      }
    } catch (err) {
      toast.error("Failed to remove profile picture");
    }
  };

  if (loading || !profile) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
      <HRNavbar />
      <ToastContainer position="top-right" autoClose={3000} theme="colored" />

      <main className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/hr/dashboard" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Header Banner */}
          <div className="bg-cyan-900 dark:bg-slate-900 px-8 py-8 flex flex-col items-center relative border-b border-cyan-800 dark:border-slate-700">
            <div className="relative">
              <Avatar
                username={profile.username}
                imageUrl={
                  profile.profileImage
                    ? `${import.meta.env.VITE_API_BASE_URL}${profile.profileImage}?t=${Date.now()}`
                    : ""
                }
                size={96}
              />
            </div>
            <h2 className="text-xl font-bold text-white mt-3">{formData.username || "HR Manager"}</h2>
            <p className="text-cyan-100 text-sm">{formData.department || "Human Resources"}</p>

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
                Upload Photo
              </button>
              {profile.profileImage && (
                <button
                  onClick={handleRemoveProfilePicture}
                  className="px-4 py-2 bg-rose-500/20 text-white rounded-xl text-xs font-semibold hover:bg-rose-500/40 transition border border-rose-300/30 shadow-sm"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* HR Info Form */}
          <div className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Account Details</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
              <input
                type="text"
                placeholder="Username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                value={formData.email}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-700/30 text-slate-500 dark:text-slate-400 px-4 py-2.5 rounded-xl text-sm cursor-not-allowed"
                readOnly
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Phone Number</label>
              <input
                type="text"
                placeholder="Phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
              <input
                type="text"
                placeholder="Department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition text-sm"
              />
            </div>

            <button
              onClick={handleUpdate}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all text-sm mt-2"
            >
              Update Profile Details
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

export default HRProfile;

