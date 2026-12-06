import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef } from "react";
import axios from "axios";
import Home from "./pages/Home";
import Login from "./pages/Login";

import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminDashboard from "./pages/AdminDashboard";
import AdminHRApproval from "./pages/AdminHRApproval";

import HRRegister from "./pages/HRRegister";
import HrDashboard from "./pages/HrDashboard";
import AddEmployee from "./pages/AddEmployee";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import ApplyLeave from "./pages/ApplyLeave";
import ManageLeaves from "./pages/ManageLeaves";
import LeaveHistory from "./pages/LeaveHistory";
import EmployeeProfile from "./pages/EmployeeProfile";
import UpdateProfile from "./pages/UpdateProfile";
import AdminProfile from "./pages/AdminProfile";
import AuditLogs from "./pages/AuditLogs";
import ViewHRs from "./pages/ViewHRs";
import UpdateHR from "./pages/UpdateHR";
import ViewEmployees from "./pages/ViewEmployees";
import UpdateEmployee from "./pages/UpdateEmployee";
import HRManageLeaves from "./pages/HRManageLeaves";
import HRProfile from "./pages/HRProfile";
import HrViewEmployees from "./pages/HrViewEmployees";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import About from "./pages/About";
import EmailSupport from './pages/EmailSupport';
import ReportBug from './pages/ReportBug';
import Support from "./pages/Support";
import Help from "./pages/Help";
import PrivacyPolicy from "./pages/Privacy";
import TermsOfService from "./pages/Terms";
import SystemGuidelines from "./pages/Guidelines";
import NotFoundTV from "./pages/NotFoundTV";
import Messages from "./pages/Messages";
import NotificationHistory from "./pages/NotificationHistory";
import LeaveCalendar from "./pages/LeaveCalendar";
import ChatbotWidget from "./components/ChatbotWidget";
import GlobalSearchModal from "./components/GlobalSearchModal";
import { isPublicRoute } from "./utils/publicRoutes";

const getAuditSessionId = () => {
  if (typeof window === "undefined") return null;

  let sessionId = sessionStorage.getItem("elms-audit-session");
  if (!sessionId) {
    sessionId = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    sessionStorage.setItem("elms-audit-session", sessionId);
  }

  return sessionId;
};

function RouteAuditTracker() {
  const location = useLocation();
  const navigate = useNavigate();
  // Tracks the current visit: generates a new ID only when the route actually changes.
  // Persists across React StrictMode re-renders so duplicate effects reuse the same visitId.
  const visitRef = useRef({ route: "", id: "" });

  useEffect(() => {
    const sessionId = getAuditSessionId();
    const routePath = location.pathname || "/";

    // Generate a new visit ID only when route truly changes (not on StrictMode re-render)
    if (visitRef.current.route !== routePath) {
      visitRef.current = {
        route: routePath,
        id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`
      };
    }

    const visitId = visitRef.current.id;

    // Debounce: wait 100ms to absorb StrictMode double-fires.
    // The backend middleware eagerly creates the route log on the first API call,
    // so this POST mainly serves pages with no API calls.
    const timer = setTimeout(() => {
      axios.post(`${import.meta.env.VITE_API_BASE_URL || ""}/api/audit/route-visit`, {
        route: routePath,
        visitId,
      }, {
        withCredentials: true,
        headers: {
          "X-Frontend-Route": routePath,
          "X-Audit-Session-Id": sessionId,
          "X-Audit-Visit-Id": visitId,
        },
      }).catch((error) => {
        console.error("Failed to track frontend route", error);
      });
    }, 100);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  useEffect(() => {
    let isRefreshing = false;
    let failedQueue = [];

    const processQueue = (error, token = null) => {
      failedQueue.forEach((prom) => {
        if (error) {
          prom.reject(error);
        } else {
          prom.resolve();
        }
      });
      failedQueue = [];
    };

    // Intercept Axios requests
    const requestInterceptor = axios.interceptors.request.use((config) => {
      const sessionId = getAuditSessionId();
      const routePath = window.location.pathname || "/";
      const visitId = visitRef.current.id || "";

      config.headers = config.headers || {};
      config.headers["X-Frontend-Route"] = routePath;
      config.headers["X-Audit-Session-Id"] = sessionId;
      config.headers["X-Audit-Visit-Id"] = visitId;
      return config;
    });

    // Intercept Axios responses globally to handle 401 and refresh token silently
    const responseInterceptor = axios.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
          // Guest-accessible pages must never try to refresh or redirect due
          // to an unauthenticated request (for example, a contact form).
          if (isPublicRoute(window.location.pathname)) {
            return Promise.reject(error);
          }

          if (isRefreshing) {
            return new Promise((resolve, reject) => {
              failedQueue.push({ resolve, reject });
            })
              .then(() => axios(originalRequest))
              .catch((err) => Promise.reject(err));
          }

          originalRequest._retry = true;
          isRefreshing = true;

          try {
            await axios.post(
              (import.meta.env.VITE_API_BASE_URL || "") + "/api/auth/refresh",
              {},
              { withCredentials: true }
            );
            isRefreshing = false;
            processQueue(null);
            return axios(originalRequest);
          } catch (refreshError) {
            isRefreshing = false;
            processQueue(refreshError);
            
            // Refresh failed: clear session cache and redirect
            localStorage.removeItem("elms_session");
            navigate("/login", {
              state: { message: "Session expired. Please login again." },
              replace: true,
            });
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );

    // Intercept window.fetch requests globally
    const originalFetch = window.fetch;
    window.fetch = async function (input, init) {
      const sessionId = getAuditSessionId();
      const routePath = window.location.pathname || "/";
      const visitId = visitRef.current.id || "";

      // Ensure init is an object
      init = init || {};
      
      // Clone headers to avoid modifying original headers object directly if frozen
      let headers = {};
      if (init.headers) {
        if (init.headers instanceof Headers) {
          headers = new Headers(init.headers);
        } else if (Array.isArray(init.headers)) {
          headers = [...init.headers];
        } else {
          headers = { ...init.headers };
        }
      }
      init.headers = headers;

      if (init.headers instanceof Headers) {
        if (!init.headers.has("X-Frontend-Route")) init.headers.set("X-Frontend-Route", routePath);
        if (!init.headers.has("X-Audit-Session-Id")) init.headers.set("X-Audit-Session-Id", sessionId);
        if (!init.headers.has("X-Audit-Visit-Id")) init.headers.set("X-Audit-Visit-Id", visitId);
      } else if (Array.isArray(init.headers)) {
        const hasRoute = init.headers.some(([k]) => k.toLowerCase() === "x-frontend-route");
        const hasSession = init.headers.some(([k]) => k.toLowerCase() === "x-audit-session-id");
        const hasVisit = init.headers.some(([k]) => k.toLowerCase() === "x-audit-visit-id");
        
        if (!hasRoute) init.headers.push(["X-Frontend-Route", routePath]);
        if (!hasSession) init.headers.push(["X-Audit-Session-Id", sessionId]);
        if (!hasVisit) init.headers.push(["X-Audit-Visit-Id", visitId]);
      } else {
        if (!init.headers["X-Frontend-Route"]) init.headers["X-Frontend-Route"] = routePath;
        if (!init.headers["X-Audit-Session-Id"]) init.headers["X-Audit-Session-Id"] = sessionId;
        if (!init.headers["X-Audit-Visit-Id"]) init.headers["X-Audit-Visit-Id"] = visitId;
      }

      try {
        const res = await originalFetch.apply(this, arguments);
        if (res.status === 401) {
          if (!isPublicRoute(window.location.pathname)) {
            localStorage.removeItem("elms_session");
            navigate("/login", {
              state: { message: "Session expired. Please login again." },
              replace: true,
            });
          }
        }
        return res;
      } catch (err) {
        throw err;
      }
    };

    return () => {
      axios.interceptors.request.eject(requestInterceptor);
      axios.interceptors.response.eject(responseInterceptor);
      window.fetch = originalFetch;
    };
  }, [navigate]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteAuditTracker />
      <div>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />

          {/* Unified Login */}
          <Route path="/login" element={<Login />} />

          {/* Old login URLs → redirect to unified login */}
          <Route path="/admin/login" element={<Navigate to="/login" replace />} />
          <Route path="/hr/login" element={<Navigate to="/login" replace />} />
          <Route path="/employee/login" element={<Navigate to="/login" replace />} />

          {/* Admin Routes */}
          <Route path="/admin/forgot-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/login/reset-password/:token" element={<ResetPassword />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/hr-approvals" element={<AdminHRApproval />} />
          <Route path="/admin/leave-decision/:leaveId" element={<ManageLeaves />} />
          <Route path="/admin/profile" element={<AdminProfile />} />
          <Route path="/admin/audit-logs" element={<AuditLogs />} />
          <Route path="/admin/view-hrs" element={<ViewHRs />} />
          <Route path="/admin/update-hr/:hrId" element={<UpdateHR />} />
          <Route path="/admin/manage-employees" element={<ViewEmployees />} />
          <Route path="/admin/update-employee/:id" element={<UpdateEmployee />} />
          <Route path="/admin/add-employee" element={<AddEmployee />} />

          {/* HR Routes */}
          <Route path="/hr/register" element={<HRRegister />} />
          <Route path="/hr/forgot-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/hr/reset-password/:token" element={<ResetPassword />} />
          <Route path="/hr/dashboard" element={<HrDashboard />} />
          <Route path="/hr/manage-leaves" element={<HRManageLeaves />} />
          <Route path="/hr/profile" element={<HRProfile />} />
          <Route path="/hr/leave-requests" element={<HRManageLeaves />} />
          <Route path="/hr/hr-employees" element={<HrViewEmployees />} />

          {/* Employee Routes */}
          <Route path="/employee/forgot-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/employee/reset-password/:token" element={<ResetPassword />} />
          <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
          <Route path="/employee/apply-leave" element={<ApplyLeave />} />
          <Route path="/employee/leave-history" element={<LeaveHistory />} />
          <Route path="/employee/leave-calendar" element={<LeaveCalendar />} />
          <Route path="/employee/my-profile" element={<EmployeeProfile />} />
          <Route path="/employee/update-profile" element={<UpdateProfile />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/notifications/history" element={<NotificationHistory />} />

          <Route path="/email-support" element={<EmailSupport />} />
          <Route path="/support" element={<Support />} />
          <Route path="/report-bug" element={<ReportBug />} />
          <Route path="/help" element={<Help />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/guidelines" element={<SystemGuidelines />} />
          <Route path="*" element={<NotFoundTV />} />
        </Routes>

        {/* Global ToastContainer (always active) */}
        <ToastContainer position="top-right" autoClose={3000} theme="colored" />
        
        {/* Global Chatbot Assistant Widget */}
        <ChatbotWidget />
        
        {/* Global Feature Search Bar / Command Palette */}
        <GlobalSearchModal />
      </div>
    </BrowserRouter>
  );
}
