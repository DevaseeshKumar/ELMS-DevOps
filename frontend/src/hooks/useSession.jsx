import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

// Public routes that don't require authentication
const PUBLIC_ROUTES = [
  "/", "/login", "/about", "/help", "/support", "/hr/register",
  "/forgot-password", "/reset-password", "/email-support",
  "/report-bug", "/privacy-policy", "/terms-of-service", "/guidelines"
];

const isPublicRoute = (path) => {
  return PUBLIC_ROUTES.some((route) => path === route || path.startsWith(route + "/"));
};

export const useSession = () => {
  const navigate = useNavigate();
  const currentPath = window.location.pathname;

  // Read cached session from localStorage
  const getCachedUser = () => {
    const cached = localStorage.getItem("elms_session");
    try {
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  };

  const cachedUser = getCachedUser();
  const isRedirectNeeded = !cachedUser && !isPublicRoute(currentPath);

  const [user, setUser] = useState(cachedUser);
  const [loading, setLoading] = useState(!isRedirectNeeded);

  useEffect(() => {
    // If there's no cached session on a protected route, redirect immediately
    if (isRedirectNeeded) {
      setLoading(false);
      setUser(null);
      navigate("/login", {
        state: { message: "Session expired. Please login again." },
        replace: true,
      });
      return;
    }

    let active = true;

    axios
      .get((import.meta.env.VITE_API_BASE_URL) + "/api/auth/me", {
        withCredentials: true,
      })
      .then((res) => {
        if (!active) return;
        setUser(res.data);
        localStorage.setItem("elms_session", JSON.stringify(res.data));
      })
      .catch((err) => {
        if (!active) return;

        // If unauthorized, clear cache and redirect
        if (err.response?.status === 401) {
          setUser(null);
          localStorage.removeItem("elms_session");
          if (!isPublicRoute(currentPath)) {
            navigate("/login", {
              state: { message: "Session expired. Please login again." },
              replace: true,
            });
          }
        } else {
          // Fall back to cache on transient errors
          const cached = localStorage.getItem("elms_session");
          try {
            setUser(cached ? JSON.parse(cached) : null);
          } catch {
            setUser(null);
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

  return { user, loading, role: user?.role || null };
};
