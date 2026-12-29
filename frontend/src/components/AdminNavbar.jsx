import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "../hooks/useTheme";
import {
  FaClipboard,
  FaTachometerAlt,
  FaUserShield,
  FaUsers,
  FaClipboardList,
  FaUserPlus,
  FaHistory,
  FaBars,
  FaSun,
  FaMoon,
  FaUser,
  FaSignOutAlt,
  FaBell,
  FaEnvelope,
} from "react-icons/fa";
import { SearchTriggerButton } from "./GlobalSearchModal";

const AdminNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { dark, toggleTheme } = useTheme();
  const [admin, setAdmin] = useState(null);
  const [expanded, setExpanded] = useState(window.innerWidth >= 1024);

  // Notification and badge counts state
  const [notifications, setNotifications] = useState([]);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0);
  const [pendingHRsCount, setPendingHRsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const dropdownRef = useRef(null);

  const fetchAdmin = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/my-profile", {
        credentials: "include",
      });
      if (res.ok) setAdmin(await res.json());
    } catch (err) {
      console.error("Fetch admin error:", err);
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/notifications", {
        credentials: "include",
      });
      if (res.ok) {
        setNotifications(await res.json());
      }
    } catch (err) {
      console.error("Fetch notifications error:", err);
    }
  };

  const fetchBadgeCounts = async () => {
    try {
      const leavesRes = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/leaves?status=Pending", {
        credentials: "include",
      });
      if (leavesRes.ok) {
        const data = await leavesRes.json();
        setPendingLeavesCount(data.length);
      }

      const hrRes = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/pending-hrs", {
        credentials: "include",
      });
      if (hrRes.ok) {
        const data = await hrRes.json();
        setPendingHRsCount(data.length);
      }

      const messagesRes = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/messages/unread-count", {
        credentials: "include",
      });
      if (messagesRes.ok) {
        const data = await messagesRes.json();
        setUnreadMessagesCount(data.count);
      }
    } catch (err) {
      console.error("Failed to load badge counts:", err);
    }
  };

  useEffect(() => {
    fetchAdmin();
    fetchNotifications();
    fetchBadgeCounts();

    // Poll for notifications and badge updates every 15 seconds
    const interval = setInterval(() => {
      fetchNotifications();
      fetchBadgeCounts();
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    document.body.classList.remove("sidebar-expanded", "sidebar-collapsed");
    if (window.innerWidth >= 1024) {
      document.body.classList.add(expanded ? "sidebar-expanded" : "sidebar-collapsed");
    }
    return () => document.body.classList.remove("sidebar-expanded", "sidebar-collapsed");
  }, [expanded]);

  useEffect(() => {
    const handleResize = () => {
      document.body.classList.remove("sidebar-expanded", "sidebar-collapsed");
      if (window.innerWidth >= 1024) {
        document.body.classList.add(expanded ? "sidebar-expanded" : "sidebar-collapsed");
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [expanded]);

  const handleLogout = async () => {
    try {
      await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/logout", {
        method: "POST",
        credentials: "include",
      });
      localStorage.clear();
      navigate("/login");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/notifications/${id}/read`, {
        method: "PUT",
        credentials: "include",
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/notifications/clear-all`, {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        // Remove all from dropdown — they'll live in history
        setNotifications([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const navItems = [
    { label: "Dashboard", icon: <FaTachometerAlt />, path: "/admin/dashboard" },
    { label: "Manage HR", icon: <FaUserShield />, path: "/admin/view-hrs" },
    { label: "Manage Employees", icon: <FaUsers />, path: "/admin/manage-employees" },
    { label: "Approve HR", icon: <FaClipboardList />, path: "/admin/hr-approvals", badge: pendingHRsCount },
    { label: "Add Employee", icon: <FaUserPlus />, path: "/admin/add-employee" },
    { label: "Leaves", icon: <FaClipboardList />, path: "/admin/leave-decision/leaveId", badge: pendingLeavesCount },
    { label: "Leave Settings", icon: <FaClipboardList />, path: "/admin/leave-settings" },
    { label: "Failed Leave Emails", icon: <FaEnvelope />, path: "/admin/leave-email-failures" },
    { label: "Messages", icon: <FaEnvelope />, path: "/messages", badge: unreadMessagesCount },
    { label: "Audit Logs", icon: <FaHistory />, path: "/admin/audit-logs" },
    { label: "Profile", icon: <FaUser />, path: "/admin/profile" },
  ];

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + "/");

  return (
    <>
      {/* Mobile overlay */}
      {expanded && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setExpanded(false)} />
      )}

      {/* Sidebar */}
      <nav
        className={`sidebar-nav fixed inset-y-0 left-0 z-40 flex flex-col overflow-y-auto
          bg-white dark:bg-cyan-950 text-slate-800 dark:text-white
          border-r border-slate-200 dark:border-cyan-800 shadow-xl
          transition-all duration-300 ${
          expanded
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full lg:translate-x-0 lg:w-[4.5rem]"
        }`}
      >
        <div className="flex h-full flex-col">
          {/* Sidebar header */}
          <div className={`flex items-center w-full p-5 border-b border-slate-200 dark:border-cyan-800 ${expanded ? "" : "lg:justify-center lg:px-3"}`}>
            {expanded ? (
              <div className="flex items-center gap-3">
                <img
                  src={
                    admin?.profileImage
                      ? `${import.meta.env.VITE_API_BASE_URL}${admin.profileImage}?t=${Date.now()}`
                      : `https://ui-avatars.com/api/?name=${admin?.username || "A"}&background=0ea5e9&color=fff`
                  }
                  alt="Avatar"
                  className="w-10 h-10 rounded-full object-cover border-2 border-slate-300 dark:border-cyan-700"
                />
                <div>
                  <p className="text-sm font-semibold">{admin?.username || "Admin"}</p>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Admin</p>
                </div>
              </div>
            ) : (
              <div className="hidden lg:flex items-center justify-center">
                <FaClipboard className="text-blue-500 text-xl" />
              </div>
            )}
          </div>

          {/* Nav items */}
          <div className={`flex flex-col gap-1 flex-1 ${expanded ? "p-4" : "p-4 lg:p-2"}`}>
            {navItems.map((item) => (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  if (window.innerWidth < 1024) setExpanded(false);
                }}
                title={!expanded ? item.label : undefined}
                className={`flex items-center rounded-lg py-2.5 text-sm font-medium transition relative ${
                  expanded ? "gap-3 px-3" : "gap-3 px-3 lg:justify-center lg:px-0"
                } ${
                  isActive(item.path)
                    ? "bg-cyan-600 text-white shadow-md"
                    : "text-slate-600 dark:text-cyan-200 hover:bg-slate-100 dark:hover:bg-cyan-900/60"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className={expanded ? "flex-1 text-left" : "lg:hidden"}>{item.label}</span>
                {item.badge > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold ${!expanded ? "absolute top-1 right-1" : "ml-2"}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Logout at bottom */}
          <div className={`border-t border-slate-200 dark:border-cyan-800 ${expanded ? "p-4" : "p-4 lg:p-2"}`}>
            <button
              onClick={handleLogout}
              title={!expanded ? "Logout" : undefined}
              className={`flex items-center rounded-lg py-2.5 w-full text-sm font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition ${
                expanded ? "gap-3 px-3" : "gap-3 px-3 lg:justify-center lg:px-0"
              }`}
            >
              <FaSignOutAlt className="text-base" />
              <span className={expanded ? "" : "lg:hidden"}>Logout</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Top bar */}
      <header className="topbar sticky top-0 z-20 bg-white dark:bg-cyan-900 border-b border-slate-200 dark:border-cyan-800 shadow-sm text-slate-800 dark:text-white">
        <div className="mx-auto flex items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setExpanded((prev) => !prev)}
              className="rounded-lg p-2 text-slate-600 dark:text-cyan-100 hover:bg-slate-100 dark:hover:bg-cyan-800 transition"
            >
              <FaBars size={20} />
            </button>

            <div className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <span>Leavo</span>
              <SearchTriggerButton />
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 dark:text-yellow-400 hover:bg-slate-100 dark:hover:bg-cyan-800 transition"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <FaSun size={18} /> : <FaMoon size={18} />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowNotifDropdown((prev) => !prev)}
                className="rounded-lg p-2 text-slate-600 dark:text-cyan-100 hover:bg-slate-100 dark:hover:bg-cyan-800 transition relative"
                title="Notifications"
              >
                <FaBell size={18} />
                {notifications.filter((n) => !n.isRead).length > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {notifications.filter((n) => !n.isRead).length}
                  </span>
                )}
              </button>

              {showNotifDropdown && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 dark:border-cyan-800 bg-white dark:bg-cyan-900 shadow-xl z-50 text-left text-slate-800 dark:text-white">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-cyan-800 px-4 py-2">
                    <span className="font-semibold text-sm">Notifications</span>
                    {notifications.length > 0 && (
                      <button
                        onClick={handleClearAll}
                        className="text-xs text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition font-medium"
                        title="Clear all — notifications move to history"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-slate-400 text-xs text-center py-6">No notifications yet</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => handleMarkAsRead(n._id)}
                          className={`px-4 py-3 border-b border-slate-100 dark:border-cyan-800/40 cursor-pointer transition hover:bg-slate-50 dark:hover:bg-cyan-800/40 ${
                            !n.isRead ? "bg-blue-50/20 dark:bg-cyan-800/20 font-semibold" : ""
                          }`}
                        >
                          <p className="text-xs text-slate-800 dark:text-slate-100">{n.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5">{n.message}</p>
                          <p className="text-[9px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-slate-100 dark:border-cyan-800/60 px-4 py-2">
                    <button
                      onClick={() => { setShowNotifDropdown(false); navigate("/notifications/history"); }}
                      className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline font-medium w-full text-left"
                    >
                      View notification history →
                    </button>
                  </div>
                </div>
              )}
            </div>

            <span className="font-semibold text-slate-800 dark:text-slate-200 hidden sm:inline text-sm">
              {admin?.username || "Admin"}
            </span>
            <img
              src={
                admin?.profileImage
                  ? `${import.meta.env.VITE_API_BASE_URL}${admin.profileImage}?t=${Date.now()}`
                  : `https://ui-avatars.com/api/?name=${admin?.username || "A"}&background=0ea5e9&color=fff`
              }
              alt="Avatar"
              className="w-9 h-9 rounded-full object-cover border-2 border-slate-300 dark:border-cyan-700"
            />
          </div>
        </div>
      </header>
    </>
  );
};

export default AdminNavbar;
