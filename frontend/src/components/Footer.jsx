import React from "react";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="w-full bg-white dark:bg-cyan-950 border-t border-slate-200 dark:border-cyan-800/60 text-slate-600 dark:text-cyan-200 py-12 px-6 shadow-inner transition-colors duration-300 mt-auto">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        
        {/* Column 1: Brand Info */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-cyan-600 dark:text-cyan-400">
              Leavo
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-cyan-300 leading-6">
            A secure, enterprise-grade Employee Leave Management System designed to optimize leave validations, scheduling, and organizational audit flows.
          </p>
          <div className="flex items-center gap-4 pt-2">
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors" title="GitHub">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
              </svg>
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors" title="LinkedIn">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path fillRule="evenodd" d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" clipRule="evenodd" />
              </svg>
            </a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors" title="Twitter / X">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>

        {/* Column 2: Platform Access */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-4">
            Platform Access
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/about" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                About Portal
              </Link>
            </li>
            <li>
              <Link to="/help" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                Help & Guides
              </Link>
            </li>
            <li>
              <Link to="/support" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                Direct Support
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Tickets & Help */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-4">
            Support Tickets
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/report-bug" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                Report a Bug
              </Link>
            </li>
            <li>
              <Link to="/email-support" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                Send an Inquiry
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Resources & Policies */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-4">
            Resources
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/guidelines" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                System Guidelines
              </Link>
            </li>
            <li>
              <Link to="/privacy-policy" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
                Security Policies
              </Link>
            </li>
          </ul>
        </div>

      </div>

      {/* Lower Copyright & Links Bar */}
      <div className="max-w-7xl mx-auto border-t border-slate-100 dark:border-cyan-900 mt-8 pt-6 flex flex-col md:flex-row items-center justify-between text-xs text-slate-400 dark:text-cyan-400 pr-0 md:pr-24 gap-4">
        <div className="flex items-center gap-3">
          <p>&copy; {new Date().getFullYear()} Leavo. All rights reserved.</p>
          <span className="hidden sm:inline">&middot;</span>
          <SystemStatusBadge />
        </div>
        <div className="flex items-center gap-4">
          <Link to="/privacy-policy" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
            Privacy Policy
          </Link>
          <span>&middot;</span>
          <Link to="/terms-of-service" className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
};

const SystemStatusBadge = () => {
  const [status, setStatus] = React.useState("UP");

  React.useEffect(() => {
    const fetchStatus = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
        const res = await fetch(`${baseUrl}/health`);
        const data = await res.json();
        setStatus(data.status || "UP");
      } catch (err) {
        setStatus("DEGRADED");
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const isUp = status === "UP";

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-cyan-950/60 border border-slate-200 dark:border-cyan-800 text-[11px] font-medium">
      <span className={`w-2 h-2 rounded-full animate-pulse ${isUp ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" : "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]"}`} />
      <span className={isUp ? "text-slate-700 dark:text-cyan-200" : "text-amber-600 dark:text-amber-400"}>
        {isUp ? "System Health: Healthy" : "System Health: Unhealthy"}
      </span>
    </div>
  );
};

export default Footer;
