import { supabase } from "@/lib/supabase";

export function extractParamsFromUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    const searchParams = new URLSearchParams(parsedUrl.search);
    const hashStr = parsedUrl.hash.startsWith("#")
      ? parsedUrl.hash.substring(1)
      : parsedUrl.hash;
    const hashParams = new URLSearchParams(hashStr);

    const getParam = (key: string) =>
      searchParams.get(key) || hashParams.get(key);

    return {
      access_token: getParam("access_token"),
      expires_in: parseInt(getParam("expires_in") || "0", 10),
      refresh_token: getParam("refresh_token"),
      token_type: getParam("token_type"),
      provider_token: getParam("provider_token"),
      code: getParam("code"),
      error: getParam("error"),
      error_description: getParam("error_description"),
    };
  } catch (err) {
    console.error("[AUTH HELPERS] Error parsing redirect URL:", err, { url });
    return {};
  }
}

export async function handleAuthRedirectUrl(url: string) {
  console.log("[AUTH OAUTH] Processing redirect URL:", url);
  const params = extractParamsFromUrl(url);
  console.log("[AUTH OAUTH] Extracted params:", {
    hasCode: !!params.code,
    hasAccessToken: !!params.access_token,
    hasRefreshToken: !!params.refresh_token,
    error: params.error,
    error_description: params.error_description,
  });
  if (params.error) {
    console.error("[AUTH OAUTH ERROR]", params.error, params.error_description);
    return { success: false, error: params.error_description || params.error };
  }

  // PKCE Flow: exchange code for session
  if (params.code) {
    console.log(
      "[AUTH OAUTH] PKCE Code detected. Exchanging code for session...",
    );
    const { data, error } = await supabase.auth.exchangeCodeForSession(
      params.code,
    );
    if (error) {
      console.error(
        "[AUTH OAUTH ERROR] exchangeCodeForSession failed:",
        error.message,
      );
      return { success: false, error: error.message };
    }
    console.log(
      "[AUTH OAUTH SUCCESS] Code exchanged. User authenticated:",
      data.user?.id,
    );
    return { success: true, user: data.user, session: data.session };
  }

  // Implicit Flow: set session from tokens
  if (params.access_token && params.refresh_token) {
    console.log("[AUTH OAUTH] Implicit tokens detected. Setting session...");
    const { data, error } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    });
    if (error) {
      console.error("[AUTH OAUTH ERROR] setSession failed:", error.message);
      return { success: false, error: error.message };
    }
    console.log(
      "[AUTH OAUTH SUCCESS] Session set. User authenticated:",
      data.user?.id,
    );
    return { success: true, user: data.user, session: data.session };
  }

  // Fallback: check session from storage
  console.log("[AUTH OAUTH] Checking active session in storage as fallback...");
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData?.session) {
    console.log(
      "[AUTH OAUTH SUCCESS] Active session verified:",
      sessionData.session.user.id,
    );
    return {
      success: true,
      user: sessionData.session.user,
      session: sessionData.session,
    };
  }

  console.warn(
    "[AUTH OAUTH WARN] No tokens or code found in URL, and no storage session.",
  );
  return {
    success: false,
    error: "No authentication tokens found in redirect URL",
  };
}
