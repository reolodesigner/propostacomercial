import { NextRequest, NextResponse } from "next/server";
import {
  authenticatedUser,
  decryptGoogleTokens,
  encryptGoogleTokens,
  googleConfigReady,
  oauthCookieOptions,
  StoredGoogleTokens,
  verifyOAuthState,
} from "@/lib/google-integration";

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
};

function finish(request: NextRequest, status: string) {
  const origin = new URL(process.env.GOOGLE_OAUTH_REDIRECT_URI || request.url).origin;
  const url = new URL("/", origin);
  url.searchParams.set("integration", status);
  const response = NextResponse.redirect(url);
  const options = { ...oauthCookieOptions(), maxAge: 0 };
  response.cookies.set("google_oauth_state", "", options);
  response.cookies.set("google_oauth_user_token", "", options);
  return response;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return finish(request, "google_cancelled");
  if (!googleConfigReady()) return finish(request, "google_setup_needed");

  const returnedState = params.get("state") || "";
  const savedState = request.cookies.get("google_oauth_state")?.value || "";
  const userToken = request.cookies.get("google_oauth_user_token")?.value || "";
  const code = params.get("code") || "";
  if (!returnedState || !savedState || returnedState !== savedState || !userToken || !code) {
    return finish(request, "google_error");
  }

  try {
    const state = verifyOAuthState(returnedState);
    const { user, client } = await authenticatedUser(userToken);
    if (!user || !client || user.id !== state.sub) return finish(request, "google_session_expired");

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
        redirect_uri: process.env.GOOGLE_OAUTH_REDIRECT_URI || "",
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });
    const tokenData = await tokenResponse.json() as GoogleTokenResponse;
    if (!tokenResponse.ok || !tokenData.access_token) return finish(request, "google_error");

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: "Bearer " + tokenData.access_token },
      cache: "no-store",
    });
    const profile = await profileResponse.json() as { email?: string; email_verified?: boolean };
    if (!profileResponse.ok || !profile.email) return finish(request, "google_error");

    const { data: previous } = await client
      .from("google_connections")
      .select("google_email, encrypted_tokens, scopes, spreadsheet_id, spreadsheet_range")
      .eq("user_id", user.id)
      .maybeSingle();

    if (previous?.google_email && previous.google_email.toLowerCase() !== profile.email.toLowerCase()) {
      return finish(request, "google_account_mismatch");
    }

    let previousTokens: StoredGoogleTokens | null = null;
    if (previous?.encrypted_tokens) {
      try {
        previousTokens = decryptGoogleTokens<StoredGoogleTokens>(previous.encrypted_tokens);
      } catch {
        previousTokens = null;
      }
    }

    const grantedScopes = Array.from(new Set([
      ...((previous as { scopes?: string[] } | null)?.scopes || []),
      ...((tokenData.scope || "").split(" ").filter(Boolean)),
    ]));
    const tokens: StoredGoogleTokens = {
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token || previousTokens?.refresh_token,
      expires_at: Date.now() + Number(tokenData.expires_in || 3600) * 1000,
      token_type: tokenData.token_type || "Bearer",
      scope: grantedScopes.join(" ") || previousTokens?.scope,
    };
    const { error } = await client.from("google_connections").upsert({
      user_id: user.id,
      google_email: profile.email,
      encrypted_tokens: encryptGoogleTokens(tokens),
      scopes: grantedScopes,
      spreadsheet_id: previous?.spreadsheet_id || null,
      spreadsheet_range: previous?.spreadsheet_range || "Lançamentos!A1:Z10",
      updated_at: new Date().toISOString(),
    });
    if (error) return finish(request, "google_error");
    return finish(request, "google_connected");
  } catch {
    return finish(request, "google_error");
  }
}
