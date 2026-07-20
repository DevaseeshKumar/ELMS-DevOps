import { useSession } from "./useSession";

export const useAdminSession = () => {
  const { user, loading } = useSession();
  return { admin: user?.role === "admin" ? user : null, loading };
};
