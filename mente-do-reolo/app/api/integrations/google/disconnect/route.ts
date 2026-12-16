import { NextRequest, NextResponse } from "next/server";
import { authenticatedUser, bearerToken, decryptGoogleTokens, StoredGoogleTokens } from "@/lib/google-integration";

export async function POST(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data } = await client.from("google_connections").select("encrypted_tokens").eq("user_id", user.id).maybeSingle();
  if (data?.encrypted_tokens) {
    try {
      const tokens = decryptGoogleTokens<StoredGoogleTokens>(data.encrypted_tokens);
      const token = tokens.refresh_token || tokens.access_token;
      if (token) {
        await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(token), { method: "POST", cache: "no-store" });
      }
    } catch {
      // Even if Google revocation fails, remove the local connection.
    }
  }
  const { error } = await client.from("google_connections").delete().eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Não consegui desconectar o Google." }, { status: 500 });
  return NextResponse.json({ connected: false });
}
