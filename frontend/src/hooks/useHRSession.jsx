// hooks/useHRSession.js
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

export const useHRSession = () => {
  const [hr, setHr] = useState(() => {
    const cached = localStorage.getItem("elms_hr_session");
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

    const checkSession = async () => {
      try {
        const res = await fetch((import.meta.env.VITE_API_BASE_URL) + "/api/hr/profile", {
          credentials: "include",
        });

        if (!active) return;

        if (res.status === 401) {
          setHr(null);
          localStorage.removeItem("elms_hr_session");
          navigate("/login", {
            state: { message: "Session expired. Please login again." },
          });
        } else if (res.status === 429) {
          const cached = localStorage.getItem("elms_hr_session");
          try {
            setHr(cached ? JSON.parse(cached) : null);
          } catch {
            setHr(null);
          }
          toast.error("Too many requests. Please try again later.", {
            toastId: "hr-rate-limit-toast",
            position: "top-right",
            autoClose: 5000,
            theme: "colored",
          });
        } else if (res.ok) {
          const data = await res.json();
          setHr(data);
          localStorage.setItem("elms_hr_session", JSON.stringify(data));
        } else {
          const cached = localStorage.getItem("elms_hr_session");
          try {
            setHr(cached ? JSON.parse(cached) : null);
          } catch {
            setHr(null);
          }
        }
      } catch (err) {
        if (!active) return;
        const cached = localStorage.getItem("elms_hr_session");
        try {
          setHr(cached ? JSON.parse(cached) : null);
        } catch {
          setHr(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    checkSession();

    return () => {
      active = false;
    };
  }, [navigate]);

  return { hr, loading };
};

