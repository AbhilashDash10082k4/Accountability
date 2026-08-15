import { useTaskStore } from "@/features/calendar/store/calendar-store";
import { AuthContext } from "@/hooks/use-auth-context";
import { supabase } from "@/lib/supabase";
import { PropsWithChildren, useEffect, useMemo, useState } from "react";

export default function AuthProvider({ children }: PropsWithChildren) {
  const [claims, setClaims] = useState<
    Record<string, any> | undefined | null
  >();
  const [isLoading, setIsLoading] = useState(true);
  const setUserId = useTaskStore((s: { setUserId: any }) => s.setUserId);

  useEffect(() => {
    const fetchClaims = async () => {
      console.log("[AUTH PROVIDER] Fetching initial auth claims...");

      const { data, error } = await supabase.auth.getClaims();

      if (error) {
        console.error("[AUTH PROVIDER] Error fetching claims:", error);
      } else {
        console.log(
          "[AUTH PROVIDER] Claims fetched:",
          data?.claims ? "valid" : "none",
        );
      }

      setClaims(data?.claims ?? null);
      setIsLoading(false);
    };

    fetchClaims();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("[AUTH PROVIDER] Auth state changed event:", event);
      setUserId(session?.user?.id ?? null);

      if (session) {
        // Use session claims directly — avoids duplicate /auth/v1/user call
        const { data } = await supabase.auth.getClaims();
        console.log(
          "[AUTH PROVIDER] Claims from state change:",
          data?.claims ? "valid" : "none",
        );
        setClaims(data?.claims ?? null);
      } else {
        console.log("[AUTH PROVIDER] No session, clearing claims");
        setClaims(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [setUserId]);

  const value = useMemo(
    () => ({
      claims,
      isLoading,
      isLoggedIn: claims !== undefined && claims !== null,
    }),
    [claims, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
