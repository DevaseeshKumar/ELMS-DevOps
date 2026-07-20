import { useSession } from "./useSession";

export const useEmployeeSession = () => {
  const { user, loading } = useSession();
  return { employee: user?.role === "employee" ? user : null, loading };
};
