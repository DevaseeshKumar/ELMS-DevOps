import React from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";

const BackButton = ({ label = "Back", className = "", fallbackPath = "/" }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackPath);
    }
  };

  return (
    <button
      onClick={handleBack}
      className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl
        text-cyan-700 dark:text-cyan-200
        bg-cyan-50 dark:bg-cyan-900/60
        hover:bg-cyan-100 dark:hover:bg-cyan-800
        border border-cyan-200 dark:border-cyan-700
        shadow-sm hover:shadow-md
        transition-all duration-200 cursor-pointer
        ${className}`}
      title="Go back to previous page"
    >
      <FaArrowLeft className="text-sm" />
      <span>{label}</span>
    </button>
  );
};

export default BackButton;
