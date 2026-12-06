import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "../hooks/useTheme";
import { FaBars, FaTimes, FaSun, FaMoon } from "react-icons/fa";

import { SearchTriggerButton } from "./GlobalSearchModal";

const MainNavbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { dark, toggleTheme } = useTheme();

  const links = [
    { label: "Home", to: "/" },
    { label: "Login", to: "/login" },
    { label: "HR Register", to: "/hr/register" },
    { label: "About", to: "/about" },
  ];

  return (
    <nav className="bg-white dark:bg-cyan-900 border-b border-slate-200 dark:border-cyan-800 shadow-sm text-slate-800 dark:text-white">
      <div className="w-full px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          {/* Brand & Search */}
          <div className="flex items-center gap-2">

            <Link to="/" className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-wide">
              <span className="bg-cyan-600 text-white px-4 py-1.5 rounded-lg shadow-md hover:bg-cyan-700 transition">
                Leavo
              </span>
            </Link>
            <SearchTriggerButton />
          </div>

          <div className="flex items-center gap-3">
            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 dark:text-yellow-400 hover:bg-slate-100 dark:hover:bg-cyan-800 transition"
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <FaSun size={18} /> : <FaMoon size={18} />}
            </button>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="sm:hidden rounded-lg p-2 text-slate-600 dark:text-cyan-100 hover:bg-slate-100 dark:hover:bg-cyan-800 transition"
            >
              {menuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
            </button>

            {/* Desktop links */}
            <div className="hidden sm:flex flex-wrap gap-3 text-sm font-medium items-center">
              {links.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`px-4 py-2 rounded-lg transition ${
                    location.pathname === link.to
                      ? "bg-cyan-600 text-white shadow-md"
                      : "text-slate-700 dark:text-cyan-100 bg-slate-100 dark:bg-cyan-800 hover:bg-slate-200 dark:hover:bg-cyan-700"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile links */}
        {menuOpen && (
          <div className="mt-4 flex flex-col gap-2 sm:hidden">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className={`block px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                  location.pathname === link.to
                    ? "bg-cyan-600 text-white shadow-md"
                    : "text-slate-700 dark:text-cyan-100 bg-slate-100 dark:bg-cyan-800 hover:bg-slate-200 dark:hover:bg-cyan-700"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
};

export default MainNavbar;
