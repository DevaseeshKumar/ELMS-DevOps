import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";

export const useEmployeeSession = () => {
  const [employee, setEmployee] = useState(() => {
    const cached = localStorage.getItem("elms_employee_session");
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

    axios.get((import.meta.env.VITE_API_BASE_URL) + "/api/employee/me", {
      withCredentials: true
    })
    .then((res) => {
      if (!active) return;
      setEmployee(res.data);
      localStorage.setItem("elms_employee_session", JSON.stringify(res.data));
    })
    .catch((err) => {
      if (!active) return;

      if (err.response?.status === 401) {
        setEmployee(null);
        localStorage.removeItem("elms_employee_session");
        navigate("/login", {
          state: { message: "Session expired. Please login again." },
          replace: true
        });
      } else if (err.response?.status === 429) {
        const cached = localStorage.getItem("elms_employee_session");
        try {
          setEmployee(cached ? JSON.parse(cached) : null);
        } catch {
          setEmployee(null);
        }
        toast.error("Too many requests. Please try again later.", {
          toastId: "employee-rate-limit-toast",
          position: "top-right",
          autoClose: 5000,
          theme: "colored",
        });
      } else {
        const cached = localStorage.getItem("elms_employee_session");
        try {
          setEmployee(cached ? JSON.parse(cached) : null);
        } catch {
          setEmployee(null);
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

  return { employee, loading };
};

