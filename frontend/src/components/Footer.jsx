import React from "react";

const Footer = () => {
  return (
    <footer className="bg-white dark:bg-cyan-950 border-t border-slate-200 dark:border-cyan-800 text-slate-600 dark:text-cyan-200 py-4 px-4 shadow-inner mt-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto text-center">
        <p className="text-sm text-slate-500 dark:text-cyan-300">
          &copy; {new Date().getFullYear()} <span className="font-semibold text-slate-800 dark:text-white">Leavo</span>. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
