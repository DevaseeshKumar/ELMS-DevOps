import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

export const useEmployeeSession = () => {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    axios.get((import.meta.env.VITE_API_BASE_URL || "http://localhost:8000") + "/api/employee/me", {
      withCredentials: true
    })
    .then((res) => setEmployee(res.data))
    .catch((err) => {
      setEmployee(null);
      if (err.response?.status === 401) {
        navigate("/login", {
          state: { message: "Session expired. Please login again." },
          replace: true
        });
      }
    })
    .finally(() => setLoading(false));
  }, [navigate]);

  return { employee, loading };
};
