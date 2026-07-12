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
} from "react-icons/fa";

const AdminNavbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { dark, toggleTheme } = useTheme();
  const [admin, setAdmin] = useState(null);
  const [expanded, setExpanded] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        const res = await fetch((import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/admin/my-profile", {
          credentials: "include",
        });
        if (res.ok) setAdmin(await res.json());
      } catch (err) {
        console.error("Fetch admin error:", err);
      }
    };
    fetchAdmin();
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
      await fetch((import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/admin/logout", {
        method: "POST",
        credentials: "include",
      });
      localStorage.clear();
      navigate("/login");
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const navItems = [
    { label: "Dashboard", icon: <FaTachometerAlt />, path: "/admin/dashboard" },
    { label: "Manage HR", icon: <FaUserShield />, path: "/admin/view-hrs" },
    { label: "Manage Employees", icon: <FaUsers />, path: "/admin/manage-employees" },
    { label: "Approve HR", icon: <FaClipboardList />, path: "/admin/hr-approvals" },
    { label: "Add Employee", icon: <FaUserPlus />, path: "/admin/add-employee" },
    { label: "Leaves", icon: <FaClipboardList />, path: "/admin/leave-decision/leaveId" },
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
                      ? `${import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"}${admin.profileImage}?t=${Date.now()}`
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
                className={`flex items-center rounded-lg py-2.5 text-sm font-medium transition ${
                  expanded ? "gap-3 px-3" : "gap-3 px-3 lg:justify-center lg:px-0"
                } ${
                  isActive(item.path)
                    ? "bg-cyan-600 text-white shadow-md"
                    : "text-slate-600 dark:text-cyan-200 hover:bg-slate-100 dark:hover:bg-cyan-900/60"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className={expanded ? "" : "lg:hidden"}>{item.label}</span>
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
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 dark:text-yellow-400 hover:bg-slate-100 dark:hover:bg-cyan-800 transition"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <FaSun size={18} /> : <FaMoon size={18} />}
            </button>
            <span className="font-semibold text-slate-800 dark:text-slate-200 hidden sm:inline">
              {admin?.username || "Admin"}
            </span>
            <img
              src={
                admin?.profileImage
                  ? `${import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"}${admin.profileImage}?t=${Date.now()}`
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
