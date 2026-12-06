import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminNavbar from "../components/AdminNavbar";
import { useAdminSession } from "../hooks/useAdminSession";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { ToastContainer, toast } from "react-toastify";
import { FaUsers } from "react-icons/fa";
import "react-toastify/dist/ReactToastify.css";
import Footer from "../components/Footer";
import QRCode from "react-qr-code";
import BackButton from "../components/BackButton";

const ViewHRs = () => {
  const { admin, loading } = useAdminSession();
  const navigate = useNavigate();
  const [hrs, setHRs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [selectedHR, setSelectedHR] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");

  const departments = Array.from(new Set(hrs.map((h) => h.department).filter(Boolean)));

  const filteredHRs = hrs.filter((hr) => {
    const matchesDept = departmentFilter === "all" || (hr.department || "").toLowerCase() === departmentFilter.toLowerCase();
    const matchesQuery =
      (hr.username || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (hr.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (hr.department || "").toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDept && matchesQuery;
  });

  // For QR Modal
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const [qrTimestamp, setQrTimestamp] = useState("");

  useEffect(() => {
    if (!loading && !admin) {
      toast.warn("Session expired. Please login again.", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setTimeout(() => navigate("/login"), 1000);
    }
  }, [admin, loading, navigate]);

  useEffect(() => {
    if (admin) fetchHRs();
  }, [admin]);

  const fetchHRs = async () => {
    try {
      setIsLoading(true);
      setFetchError(false);
      const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/admin/hrs", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch HRs");

      const data = await res.json();
      setHRs(data);
      setTotalCount(data.length);
    } catch (err) {
      console.error("Fetch error:", err);
      toast.error("Failed to fetch HRs", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
      setFetchError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedHR) return;
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/admin/hr/${selectedHR._id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        const updated = hrs.filter((hr) => hr._id !== selectedHR._id);
        setHRs(updated);
        setTotalCount(updated.length);
        toast.success("HR deleted successfully", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      } else {
        toast.error("Failed to delete HR", {
          position: "top-right",
          autoClose: 3000,
          theme: "colored",
        });
      }
    } catch (err) {
      console.error(err);
      toast.error("Server error while deleting", {
        position: "top-right",
        autoClose: 3000,
        theme: "colored",
      });
    } finally {
      setShowModal(false);
      setSelectedHR(null);
    }
  };

  const updateHR = (hrId) => {
    navigate(`/admin/update-hr/${hrId}`);
  };

  const exportToExcel = () => {
    const data = hrs.map((hr) => ({
      Username: hr.username,
      Email: hr.email,
      Phone: hr.phone,
      Department: hr.department,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "HRs");
    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const fileData = new Blob([excelBuffer], { type: "application/octet-stream" });
    saveAs(fileData, "HRs_List.xlsx");
  };

  const GradientInitials = ({ name }) => {
    const colors = [
      "from-purple-500 to-indigo-600",
      "from-pink-500 to-red-600",
      "from-green-400 to-teal-500",
      "from-yellow-400 to-orange-500",
    ];
    const colorClass = colors[name.charCodeAt(0) % colors.length];
    return (
      <div
        className={`w-16 h-16 rounded-full bg-gradient-to-br ${colorClass} flex items-center justify-center text-white font-bold text-xl`}
        title={name}
      >
        {name.charAt(0).toUpperCase()}
      </div>
    );
  };

  return (
    <>
      <div className="min-h-screen bg-gray-50">
        <AdminNavbar />
        <ToastContainer position="top-right" />

        <div className="p-6 max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
            <div>
              <BackButton fallbackPath="/admin/dashboard" className="mb-3" />
              <h2 className="text-3xl font-extrabold text-slate-800 dark:text-white">All HR Accounts Directory</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage HR profiles, update roles, or generate ID credentials.</p>
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <button
                onClick={exportToExcel}
                className="bg-green-600 hover:bg-green-700 transition text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-sm shrink-0"
              >
                Download Excel
              </button>
            </div>
          </div>

          {/* Filters & Search Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6 bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
              <input
                type="text"
                placeholder="Search HRs by name, email, or department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-80 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm"
              />
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 cursor-pointer"
              >
                <option value="all">All Departments ({hrs.length})</option>
                {departments.map((dept, idx) => (
                  <option key={idx} value={dept}>
                    {dept} ({hrs.filter((h) => h.department === dept).length})
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs font-mono text-slate-400 shrink-0">
              Showing {filteredHRs.length} of {hrs.length} HRs
            </span>
          </div>

          {/* HR Cards */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-48 bg-slate-200 dark:bg-slate-700 rounded-xl w-full" />
              ))}
            </div>
          ) : fetchError ? (
            <p className="text-center text-red-600 font-semibold text-lg py-10">
              Failed to load HRs. Please try again later.
            </p>
          ) : hrs.length === 0 ? (
            <p className="text-center text-slate-600 dark:text-slate-400 py-10">No HR accounts found.</p>
          ) : filteredHRs.length === 0 ? (
            <p className="text-center text-slate-600 dark:text-slate-400 py-10">No HRs found matching filter criteria.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredHRs.map((hr) => (
                <div
                  key={hr._id}
                  className="bg-white border border-gray-200 rounded-xl p-6 shadow-md"
                >
                  <div className="flex items-center gap-5">
                    {hr.profileImage ? (
                      <img
                        src={`${import.meta.env.VITE_API_BASE_URL}${hr.profileImage}`}
                        alt="HR"
                        className="w-16 h-16 rounded-full object-cover border-2 border-indigo-500"
                      />
                    ) : (
                      <GradientInitials name={hr.username || "U"} />
                    )}
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900">{hr.username}</h3>
                      <p className="text-sm text-gray-500 truncate">{hr.email}</p>
                      <p className="text-sm text-gray-500">{hr.phone || "-"}</p>
                    </div>
                  </div>

                  <div className="mt-5 text-sm text-gray-700 space-y-2">
                    <p>
                      <span className="font-semibold">Department:</span> {hr.department || "N/A"}
                    </p>

                    <div className="mt-6 flex justify-end gap-3">
  <button
    onClick={() => updateHR(hr._id)}
    className="bg-yellow-500 hover:bg-yellow-600 text-white px-4 py-2 rounded-md"
  >
    Update
  </button>
  <button
    onClick={() => {
      setSelectedHR(hr);
      setShowModal(true);
    }}
    className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md"
  >
    Delete
  </button>
  <button
    onClick={() => {
      const timestamp = new Date().toLocaleString();
const qrContent = `HR Details:
ID: ${hr._id}
Username: ${hr.username}
Email: ${hr.email}
Department: ${hr.department || "N/A"}
Generated At: ${timestamp}

View Profile: http://localhost:8000/hr/${hr._id}`;

setQrValue(qrContent);
setQrTimestamp(timestamp);
      setQrModalOpen(true);
    }}
    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md"
  >
    Show QR
  </button>
</div>

                  </div>

                  
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-md text-center">
              <h3 className="text-lg font-semibold mb-4 text-gray-800">Confirm Deletion</h3>
              <p className="mb-6 text-gray-600">
                Are you sure you want to delete HR <strong>{selectedHR?.username}</strong>?
              </p>
              <div className="flex justify-center gap-4">
                <button
                  onClick={handleDelete}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md"
                >
                  Yes, Delete
                </button>
                <button
                  onClick={() => {
                    setShowModal(false);
                    setSelectedHR(null);
                  }}
                  className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-4 py-2 rounded-md"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* QR Code Modal */}
        {/* QR Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-80">
            <h2 className="text-lg font-bold mb-4 text-center">HR QR Code</h2>
            <QRCode value={qrValue} size={150} className="mx-auto" />
            <p className="text-xs mt-2 text-center text-gray-500">Generated: {qrTimestamp}</p>
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => setQrModalOpen(false)}
                className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-1 rounded"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
      <Footer />
    </>
  );
};

export default ViewHRs;

