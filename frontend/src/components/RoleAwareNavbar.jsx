import AdminNavbar from "./AdminNavbar";
import EmployeeNavbar from "./EmployeeNavbar";
import HrNavbar from "./HRNavbar";
import MainNavbar from "./MainNavbar";
import { useSession } from "../hooks/useSession";

// Public pages use the guest navigation by default, but retain the appropriate
// navigation for visitors who already have a logged-in session.
export default function RoleAwareNavbar() {
  const { role } = useSession();
  const normalizedRole = role?.toLowerCase();

  if (normalizedRole === "admin") return <AdminNavbar />;
  if (normalizedRole === "hr") return <HrNavbar />;
  if (normalizedRole === "employee") return <EmployeeNavbar />;

  return <MainNavbar />;
}
