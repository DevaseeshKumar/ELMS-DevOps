import { useSession } from "./useSession";

export const useHRSession = () => {
  const { user, loading } = useSession();
  return { hr: user?.role === "hr" ? user : null, loading };
};
