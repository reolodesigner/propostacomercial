import { NextRequest, NextResponse } from "next/server";
import {
  authenticatedUser,
  bearerToken,
  decryptGoogleTokens,
  freshGoogleAccessToken,
  StoredGoogleTokens,
} from "@/lib/google-integration";

type GoogleError = { error?: { message?: string } };
type Check = { name: string; ok: boolean; detail: string };

async function getGoogleJson<T extends object>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
  });
  const data = await response.json() as T & GoogleError;
  if (!response.ok) {
    throw new Error(data.error?.message || "O Google recusou esse acesso (HTTP " + response.status + ").");
  }
  return data;
}

function normalizeRange(input: string) {
  const value = input.trim();
  if (!value) return "";
  const cellRange = /^\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?$/i;
  const quoteSheet = (sheet: string) => "'" + sheet.replace(/'/g, "''") + "'";
  const bang = value.lastIndexOf("!");
  if (bang >= 0) {
    const sheet = value.slice(0, bang).trim().replace(/^'(.*)'$/, "$1").replace(/''/g, "'");
    const cells = value.slice(bang + 1).trim();
    if (!sheet || !cellRange.test(cells)) throw new Error("Confira o nome da aba e o intervalo (ex.: 'Minha aba'!B2:G2).");
    return quoteSheet(sheet) + "!" + cells;
  }
  if (cellRange.test(value)) return value;
  const joined = value.match(/^(.*)(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)$/i);
  if (joined && joined[1].trim() && cellRange.test(joined[2])) {
    return quoteSheet(joined[1].trim()) + "!" + joined[2];
  }
  return value;
}

function safeError(error: unknown) {
  return (error instanceof Error ? error.message : "Falha ao consultar o serviço.").slice(0, 260);
}

export async function GET(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Sua sessão expirou. Entre novamente na central." }, { status: 401 });

  const { data: row, error } = await client.from("google_connections")
    .select("google_email, encrypted_tokens, spreadsheet_id, spreadsheet_range")
    .eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte sua conta Google primeiro." }, { status: 409 });

  let accessToken: string;
  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const renewed = await freshGoogleAccessToken(client, user.id, stored);
    accessToken = renewed.access_token;
  } catch (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 400 });
  }

  const checks: Check[] = [];

  try {
    const profile = await getGoogleJson<{ emailAddress?: string; messagesTotal?: number }>(
      "https://gmail.googleapis.com/gmail/v1/users/me/profile", accessToken
    );
    checks.push({
      name: "Gmail",
      ok: true,
      detail: "Acesso confirmado" + (typeof profile.messagesTotal === "number" ? " · " + profile.messagesTotal + " mensagens na caixa" : "") + ".",
    });
  } catch (error) {
    checks.push({ name: "Gmail", ok: false, detail: safeError(error) });
  }

  try {
    const min = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const max = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
    url.searchParams.set("timeMin", min);
    url.searchParams.set("timeMax", max);
    url.searchParams.set("maxResults", "1");
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("fields", "items(id,summary,start(dateTime,date))");
    const result = await getGoogleJson<{ items?: Array<{ id?: string }> }>(url.toString(), accessToken);
    checks.push({
      name: "Google Agenda",
      ok: true,
      detail: "Acesso confirmado · consulta de eventos funcionando" + ((result.items || []).length ? "." : " (sem evento no período consultado)."),
    });
  } catch (error) {
    checks.push({ name: "Google Agenda", ok: false, detail: safeError(error) });
  }

  try {
    if (!row.spreadsheet_id) throw new Error("Nenhuma planilha foi escolhida ainda.");
    const metadataUrl = new URL("https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id));
    metadataUrl.searchParams.set("fields", "spreadsheetId,properties(title),sheets(properties(title,sheetId))");
    const metadata = await getGoogleJson<{
      properties?: { title?: string };
      sheets?: Array<{ properties?: { title?: string } }>;
    }>(metadataUrl.toString(), accessToken);
    const range = normalizeRange(row.spreadsheet_range || "'Lançamentos'!A1:Z10");
    const rangeUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values/" + encodeURIComponent(range) + "?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE";
    const values = await getGoogleJson<{ values?: string[][] }>(rangeUrl, accessToken);
    const sheetName = metadata.properties?.title || "planilha";
    const tabs = (metadata.sheets || []).map((sheet) => sheet.properties?.title).filter(Boolean);
    checks.push({
      name: "Google Planilhas",
      ok: true,
      detail: "Acesso confirmado · " + sheetName + " · intervalo " + range + " · " + (values.values || []).length + " linhas lidas na prévia" +
        (tabs.length ? " · abas: " + tabs.slice(0, 5).join(", ") : "") + ".",
    });
  } catch (error) {
    checks.push({ name: "Google Planilhas", ok: false, detail: safeError(error) });
  }

  return NextResponse.json({
    account: row.google_email,
    allOk: checks.every((check) => check.ok),
    checks,
    testedAt: new Date().toISOString(),
  });
}
