import { NextRequest, NextResponse } from "next/server";
import { authenticatedUser, bearerToken, createOAuthState, googleConfigReady, GOOGLE_SCOPES, oauthCookieOptions } from "@/lib/google-integration";

export async function POST(request: NextRequest) {
  if (!googleConfigReady()) {
    return NextResponse.json({
      error: "A conexão com o Google ainda precisa ser ativada no Google Cloud. Veja as instruções nesta tela.",
      needsSetup: true,
    }, { status: 503 });
  }

  const accessToken = bearerToken(request);
  const result = await authenticatedUser(accessToken);
  if (!result.user) {
    return NextResponse.json({ error: "Sua sessão expirou. Entre novamente na Mente do Reolo." }, { status: 401 });
  }

  try {
    const state = createOAuthState(result.user.id);
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", process.env.GOOGLE_OAUTH_CLIENT_ID || "");
    authUrl.searchParams.set("redirect_uri", process.env.GOOGLE_OAUTH_REDIRECT_URI || "");
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "select_account consent");
    authUrl.searchParams.set("include_granted_scopes", "true");
    authUrl.searchParams.set("state", state);
    const response = NextResponse.json({ url: authUrl.toString() });
    response.cookies.set("google_oauth_state", state, oauthCookieOptions());
    response.cookies.set("google_oauth_user_token", accessToken, oauthCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "Não consegui iniciar a conexão com o Google." }, { status: 500 });
  }
}
