import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSession } from "../hooks/useSession";

const GlobalSearchModal = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { user } = useSession();
  const navigate = useNavigate();
  const inputRef = useRef(null);

  // Keyboard shortcut: Ctrl + K or Cmd + K to open
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  // App features dictionary matching role permissions
  const role = user?.role?.toLowerCase() || "guest";

  const allFeatures = [
    // Common / Public Features
    { title: "Home Page", category: "General", path: "/", roles: ["guest", "admin", "hr", "employee"] },
    { title: "Help & FAQ", category: "Support", path: "/help", roles: ["guest", "admin", "hr", "employee"] },
    { title: "System Guidelines", category: "Support", path: "/guidelines", roles: ["guest", "admin", "hr", "employee"] },
    { title: "Report a Bug", category: "Support", path: "/report-bug", roles: ["guest", "admin", "hr", "employee"] },
    { title: "Contact Support", category: "Support", path: "/support", roles: ["guest", "admin", "hr", "employee"] },
    { title: "API Documentation (Swagger)", category: "System", path: "http://localhost:8000/api-docs", external: true, roles: ["admin", "hr"] },

    // Authenticated Features (Messages & Notifications)
    { title: "Messages & Chat", category: "Communication", path: "/messages", roles: ["admin", "hr", "employee"] },
    { title: "Notification History", category: "Communication", path: "/notification-history", roles: ["admin", "hr", "employee"] },

    // Employee Features
    { title: "Employee Dashboard", category: "Dashboard", path: "/employee-dashboard", roles: ["employee"] },
    { title: "Apply for Leave", category: "Leave Management", path: "/apply-leave", roles: ["employee"] },
    { title: "My Leave History", category: "Leave Management", path: "/leave-history", roles: ["employee"] },
    { title: "Leave Calendar", category: "Leave Management", path: "/leave-calendar", roles: ["employee"] },
    { title: "My Profile", category: "Account", path: "/employee-profile", roles: ["employee"] },

    // HR Features
    { title: "HR Dashboard", category: "Dashboard", path: "/hr-dashboard", roles: ["hr"] },
    { title: "Manage Leave Requests", category: "Leave Management", path: "/hr-manage-leaves", roles: ["hr"] },
    { title: "View All Employees", category: "Employee Management", path: "/hr-view-employees", roles: ["hr"] },
    { title: "HR Profile", category: "Account", path: "/hr-profile", roles: ["hr"] },

    // Admin Features
    { title: "Admin Dashboard", category: "Dashboard", path: "/admin-dashboard", roles: ["admin"] },
    { title: "Approve HR Registrations", category: "User Approvals", path: "/admin-hr-approval", roles: ["admin"] },
    { title: "Manage All Leaves", category: "Leave Management", path: "/manage-leaves", roles: ["admin"] },
    { title: "View All HR Accounts", category: "User Management", path: "/view-hrs", roles: ["admin"] },
    { title: "View All Employees", category: "User Management", path: "/view-employees", roles: ["admin"] },
    { title: "Add New Employee", category: "User Management", path: "/add-employee", roles: ["admin"] },
    { title: "System Audit Logs", category: "Security & Audits", path: "/audit-logs", roles: ["admin"] },
    { title: "Admin Profile", category: "Account", path: "/admin-profile", roles: ["admin"] },
  ];

  // Filter features based on active user role and search query
  const filteredFeatures = allFeatures.filter((item) => {
    const matchesRole = item.roles.includes(role) || item.roles.includes("guest");
    const matchesQuery =
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase());
    return matchesRole && matchesQuery;
  });

  const handleSelect = (item) => {
    setIsOpen(false);
    if (item.external) {
      window.open(item.path, "_blank");
    } else {
      navigate(item.path);
    }
  };

  const handleListKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filteredFeatures.length || 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredFeatures.length) % (filteredFeatures.length || 1));
    } else if (e.key === "Enter" && filteredFeatures[selectedIndex]) {
      e.preventDefault();
      handleSelect(filteredFeatures[selectedIndex]);
    }
  };

  return (
    <>
      {/* Search Modal Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/60 backdrop-blur-sm p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input Bar */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center gap-3">
              <svg className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleListKeyDown}
                placeholder="Search pages, dashboards, features..."
                className="w-full bg-transparent text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none text-base"
              />
              <button
                onClick={() => setIsOpen(false)}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-700 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-96 overflow-y-auto p-2">
              {filteredFeatures.length > 0 ? (
                filteredFeatures.map((item, index) => {
                  const isSelected = index === selectedIndex;
                  return (
                    <div
                      key={index}
                      onClick={() => handleSelect(item)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${isSelected
                          ? "bg-cyan-50 dark:bg-cyan-950/60 text-cyan-900 dark:text-cyan-100 border border-cyan-200 dark:border-cyan-800"
                          : "hover:bg-slate-50 dark:hover:bg-slate-700/50 text-slate-700 dark:text-slate-200"
                        }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                          {item.category}
                        </span>
                        <span className="font-medium text-sm">{item.title}</span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        {item.external ? "External ↗" : "Jump to ↵"}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center text-slate-400 text-sm">
                  No features found matching "{query}"
                </div>
              )}
            </div>

            {/* Footer tips */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700/60 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Navigate with <kbd className="px-1 bg-white dark:bg-slate-800 border rounded">↑</kbd> <kbd className="px-1 bg-white dark:bg-slate-800 border rounded">↓</kbd></span>
              <span>Press <kbd className="px-1 bg-white dark:bg-slate-800 border rounded">Enter</kbd> to select</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const SearchTriggerButton = () => {
  const triggerSearch = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  };

  return (
    <button
      onClick={triggerSearch}
      className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-cyan-800/80 hover:bg-slate-200 dark:hover:bg-cyan-700/80 text-slate-600 dark:text-cyan-100 text-xs font-medium transition-all ml-2 border border-slate-200 dark:border-cyan-700"
      title="Search features (Ctrl + K)"
    >
      <svg className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <span className="hidden md:inline">Search...</span>
      <kbd className="px-1 py-0.5 rounded bg-white dark:bg-cyan-900 text-[10px] font-mono border border-slate-200 dark:border-cyan-600 text-slate-500 dark:text-cyan-300">
        Ctrl K
      </kbd>
    </button>
  );
};

export default GlobalSearchModal;
