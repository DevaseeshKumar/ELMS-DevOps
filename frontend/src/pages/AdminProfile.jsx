import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import Avatar from "../components/Avatar";
import { useAdminSession } from "../hooks/useAdminSession";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import LoadingScreen from "../components/LoadingScreen";
import BackButton from "../components/BackButton";

const AdminProfile = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    phone: "",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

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

  const fetchProfile = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/my-profile", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch admin profile");
      const data = await res.json();
      setFormData({
        username: data.username,
        email: data.email,
        phone: data.phone || "",
        profileImage: data.profileImage || "",
      });
    } catch (err) {
      console.error("Fetch admin profile error:", err);
      toast.error("Failed to load profile", {
        position: "top-right",
        theme: "colored",
      });
    }
  };

  useEffect(() => {
    if (admin) fetchProfile();
  }, [admin]);

  const handleUpdate = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/my-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || "Profile updated successfully", {
          position: "top-right",
          theme: "colored",
        });
        fetchProfile();
      } else {
        toast.error(data.message || "Update failed", {
          position: "top-right",
          theme: "colored",
        });
      }
    } catch {
      toast.error("Server error while updating", {
        position: "top-right",
        theme: "colored",
      });
    }
  };

  const handlePasswordChange = async () => {
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      toast.error("New password and confirm password do not match", {
        position: "top-right",
        theme: "colored",
      });
      return;
    }

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/change-password", {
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
        toast.success(data.message || "Password changed successfully", {
          position: "top-right",
          theme: "colored",
        });
        setPasswords({
          currentPassword: "",
          newPassword: "",
          confirmNewPassword: "",
        });
      } else {
        toast.error(data.message || "Password change failed", {
          position: "top-right",
          theme: "colored",
        });
      }
    } catch {
      toast.error("Server error while changing password", {
        position: "top-right",
        theme: "colored",
      });
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const imageData = new FormData();
    imageData.append("profileImage", file);

    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/upload-profile-picture", {
        method: "POST",
        credentials: "include",
        body: imageData,
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Profile picture uploaded", {
          position: "top-right",
          theme: "colored",
        });
        fileInputRef.current.value = "";
        fetchProfile();
      } else {
        toast.error(data.message || "Image upload failed", {
          position: "top-right",
          theme: "colored",
        });
      }
    } catch (err) {
      console.error("Image upload error:", err);
      toast.error("Upload failed", {
        position: "top-right",
        theme: "colored",
      });
    }
  };

  const handleRemoveProfilePicture = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/remove-profile-picture", {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();
      if (res.ok) {
        toast.success("Profile picture removed", {
          position: "top-right",
          theme: "colored",
        });
        fetchProfile();
      } else {
        toast.error(data.message || "Failed to remove picture", {
          position: "top-right",
          theme: "colored",
        });
      }
    } catch (err) {
      console.error("Remove image error:", err);
      toast.error("Server error while removing picture", {
        position: "top-right",
        theme: "colored",
      });
    }
  };

  if (loading || !formData.email) return <LoadingScreen />;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminNavbar />
      <ToastContainer />

      <div className="max-w-lg mx-auto px-4 py-8">
        <BackButton fallbackPath="/admin/dashboard" className="mb-5" />

        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Profile Header */}
          <div className="bg-indigo-900 dark:bg-slate-900 px-8 py-8 flex flex-col items-center border-b border-indigo-800 dark:border-slate-700">
            <Avatar
              username={formData.username}
              imageUrl={
                formData.profileImage
                  ? `${import.meta.env.VITE_API_BASE_URL}${formData.profileImage}?t=${Date.now()}`
                  : ""
              }
              size={100}
            />
            <h2 className="text-xl font-bold text-white mt-3">{formData.username || "Admin"}</h2>
            <p className="text-indigo-100 text-sm">Administrator</p>

            <input type="file" accept="image/*" onChange={handleImageUpload} ref={fileInputRef} className="hidden" />

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => fileInputRef.current.click()}
                className="px-4 py-2 bg-white/10 text-white rounded-xl text-sm font-medium hover:bg-white/20 transition border border-white/20"
              >
                Upload Photo
              </button>
              {formData.profileImage && (
                <button
                  onClick={handleRemoveProfilePicture}
                  className="px-4 py-2 bg-red-500/20 text-white rounded-xl text-sm font-medium hover:bg-red-500/40 transition border border-red-300/30"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          {/* Profile Info */}
          <div className="p-8 space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Username</label>
              <input
                type="text"
                placeholder="Username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                value={formData.email}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-700/30 text-slate-500 dark:text-slate-400 px-4 py-3 rounded-xl cursor-not-allowed"
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Phone</label>
              <input
                type="text"
                placeholder="Phone"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
              />
            </div>
            <button
              onClick={handleUpdate}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
            >
              Update Profile
            </button>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-200 dark:border-slate-700" />

          {/* Password Section */}
          <div className="p-8 space-y-5">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">Change Password</h3>
            <input
              type="password"
              placeholder="Current Password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
            />
            <input
              type="password"
              placeholder="New Password"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
            />
            <input
              type="password"
              placeholder="Confirm New Password"
              value={passwords.confirmNewPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmNewPassword: e.target.value })}
              className="w-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-900 dark:text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
            />
            <button
              onClick={handlePasswordChange}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl font-semibold shadow-md hover:shadow-lg transition-all"
            >
              Change Password
            </button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default AdminProfile;

