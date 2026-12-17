import { AuthContext } from "@/hooks/use-auth-context";
import { supabase } from "@/lib/supabase";
import { useTaskStore } from "@/features/calendar/store/calendar-store";
import { PropsWithChildren, useEffect, useState } from "react";

export default function AuthProvider({ children }: PropsWithChildren) {
  const [claims, setClaims] = useState<Record<string, any> | undefined | null>();
  const [profile, setProfile] = useState<any>();
  const [isLoading, setIsLoading] = useState(true);
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const setUserId = useTaskStore((s) => s.setUserId);

  useEffect(() => {
    // Use the session supplied by the event. Calling another Supabase auth
    // method inside this callback can block on the auth client's internal lock.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user?.id ?? null;
      setClaims(userId ? { sub: userId } : null);
      setUserId(userId);
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [setUserId]);

  useEffect(() => {
    let cancelled = false;

    const fetchProfile = async () => {
      setIsProfileLoading(true);
      try {
        if (!claims) {
          if (!cancelled) setProfile(null);
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", claims.sub)
          .single();

        if (error?.code === "PGRST205") {
          // Optional profiles table is not provisioned in every deployment.
          if (!cancelled) setProfile(null);
          return;
        }
        if (error) throw error;
        if (!cancelled) setProfile(data);
      } catch (error) {
        console.error("Error fetching profile:", error);
        if (!cancelled) setProfile(null);
      } finally {
        if (!cancelled) setIsProfileLoading(false);
      }
    };

    void fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [claims?.sub]);

  return (
    <AuthContext.Provider
      value={{
        claims,
        isLoading,
        profile,
        isLoggedIn: claims !== undefined && claims !== null,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
