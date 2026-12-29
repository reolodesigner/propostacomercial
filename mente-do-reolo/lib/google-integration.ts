import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export const GOOGLE_BASE_SCOPES = ["openid", "email", "profile"] as const;

export const GOOGLE_SERVICE_SCOPES = {
  gmail: "https://www.googleapis.com/auth/gmail.readonly",
  calendar: "https://www.googleapis.com/auth/calendar.events.readonly",
  // Current URL-based integration needs this broad scope. Restricting it to one
  // file requires Google Picker and drive.file, which are not configured yet.
  sheets: "https://www.googleapis.com/auth/spreadsheets",
} as const;

export type GoogleService = keyof typeof GOOGLE_SERVICE_SCOPES;
export type GoogleServiceRequest = GoogleService | "all";

export function googleScopesForService(service: GoogleServiceRequest) {
  if (service === "all") {
    return [...GOOGLE_BASE_SCOPES, ...Object.values(GOOGLE_SERVICE_SCOPES)];
  }
  return [...GOOGLE_BASE_SCOPES, GOOGLE_SERVICE_SCOPES[service]];
}

export const GOOGLE_SCOPES = googleScopesForService("all");

export function googleConfigReady() {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
    process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
    process.env.GOOGLE_OAUTH_REDIRECT_URI &&
    process.env.GOOGLE_OAUTH_STATE_SECRET &&
    process.env.GOOGLE_TOKEN_ENCRYPTION_KEY &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function createUserClient(accessToken: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("A conexão segura com o banco não está configurada.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + accessToken } },
  });
}

export function bearerToken(request: NextRequest) {
  const header = request.headers.get("authorization") || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

export async function authenticatedUser(accessToken: string) {
  if (!accessToken) return { user: null, client: null };
  const client = createUserClient(accessToken);
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return { user: null, client: null };
  return { user: data.user, client };
}

type OAuthState = { sub: string; nonce: string; exp: number };

export function createOAuthState(userId: string) {
  const secret = process.env.GOOGLE_OAUTH_STATE_SECRET;
  if (!secret) throw new Error("Falta configurar a proteção da conexão Google.");
  const payload: OAuthState = {
    sub: userId,
    nonce: randomBytes(24).toString("hex"),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return body + "." + signature;
}

export function verifyOAuthState(value: string): OAuthState {
  const secret = process.env.GOOGLE_OAUTH_STATE_SECRET;
  if (!secret) throw new Error("Falta configurar a proteção da conexão Google.");
  const parts = value.split(".");
  if (parts.length !== 2) throw new Error("A confirmação do Google expirou. Tente conectar de novo.");
  const expected = createHmac("sha256", secret).update(parts[0]).digest();
  const actual = Buffer.from(parts[1], "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new Error("A confirmação do Google não passou na validação de segurança.");
  }
  const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as OAuthState;
  if (!payload.sub || !payload.nonce || payload.exp < Date.now()) {
    throw new Error("A confirmação do Google expirou. Tente conectar de novo.");
  }
  return payload;
}

function encryptionKey() {
  const raw = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new Error("Falta configurar a proteção dos dados do Google.");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("A chave de proteção do Google precisa ter 32 bytes.");
  return key;
}

export function encryptGoogleTokens(tokens: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptGoogleTokens<T>(value: string): T {
  const parts = value.split(".");
  if (parts.length !== 3) throw new Error("A conexão do Google precisa ser refeita.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(parts[0], "base64url"));
  decipher.setAuthTag(Buffer.from(parts[1], "base64url"));
  const plain = Buffer.concat([decipher.update(Buffer.from(parts[2], "base64url")), decipher.final()]).toString("utf8");
  return JSON.parse(plain) as T;
}

export function oauthCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/integrations/google",
    maxAge: 10 * 60,
  };
}

export type StoredGoogleTokens = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  token_type?: string;
  scope?: string;
};

export async function freshGoogleAccessToken(
  client: ReturnType<typeof createUserClient>,
  userId: string,
  stored: StoredGoogleTokens
): Promise<StoredGoogleTokens> {
  if (stored.access_token && stored.expires_at > Date.now() + 60_000) return stored;
  if (!stored.refresh_token) throw new Error("A autorização do Google expirou. Conecte a conta novamente.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || "",
      refresh_token: stored.refresh_token,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const renewed = await response.json() as {
    access_token?: string; expires_in?: number; token_type?: string; scope?: string;
  };
  if (!response.ok || !renewed.access_token) {
    throw new Error("Não consegui renovar o acesso ao Google. Conecte a conta novamente.");
  }
  const next: StoredGoogleTokens = {
    ...stored,
    access_token: renewed.access_token,
    expires_at: Date.now() + Number(renewed.expires_in || 3600) * 1000,
    token_type: renewed.token_type || stored.token_type,
    scope: renewed.scope || stored.scope,
  };
  const { data: row } = await client.from("google_connections").select("encrypted_tokens").eq("user_id", userId).maybeSingle();
  if (!row) throw new Error("Conecte sua conta Google novamente.");
  const { error } = await client.from("google_connections").update({
    encrypted_tokens: encryptGoogleTokens(next),
    updated_at: new Date().toISOString(),
  }).eq("user_id", userId);
  if (error) throw new Error("Não consegui atualizar a conexão do Google.");
  return next;
}

export function spreadsheetIdFromInput(input: string) {
  const value = input.trim();
  const match = value.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(value)) return value;
  return "";
}
