import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";

export const useAdminSession = () => {
  const [admin, setAdmin] = useState(() => {
    const cached = localStorage.getItem("elms_admin_session");
    try {
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    axios
      .get((import.meta.env.VITE_API_BASE_URL) + "/api/admin/me", {
        withCredentials: true,
      })
      .then((res) => {
        if (!active) return;
        setAdmin(res.data);
        localStorage.setItem("elms_admin_session", JSON.stringify(res.data));
      })
      .catch((err) => {
        if (!active) return;

        if (err.response?.status === 401) {
          setAdmin(null);
          localStorage.removeItem("elms_admin_session");
          navigate("/login", {
            state: { message: "Session expired. Please login again." },
            replace: true,
          });
        } else if (err.response?.status === 429) {
          // Keep the cached admin session if available
          const cached = localStorage.getItem("elms_admin_session");
          try {
            setAdmin(cached ? JSON.parse(cached) : null);
          } catch {
            setAdmin(null);
          }
          // Prevent multiple toast alerts by using a unique toastId
          toast.error("Too many requests. Please try again later.", {
            toastId: "admin-rate-limit-toast",
            position: "top-right",
            autoClose: 5000,
            theme: "colored",
          });
        } else {
          // Fall back to cached session for other transient network or server errors
          const cached = localStorage.getItem("elms_admin_session");
          try {
            setAdmin(cached ? JSON.parse(cached) : null);
          } catch {
            setAdmin(null);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  return { admin, loading };
};

