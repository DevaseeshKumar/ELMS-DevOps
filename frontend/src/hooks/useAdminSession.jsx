import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export const useAdminSession = () => {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    axios
      .get((import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/admin/me", {
        withCredentials: true,
      })
      .then((res) => setAdmin(res.data))
      .catch((err) => {
        setAdmin(null);
        if (err.response?.status === 401) {
          navigate("/login", {
            state: { message: "Session expired. Please login again." },
            replace: true
          });
        }
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  return { admin, loading };
};
