import { NextRequest, NextResponse } from "next/server";
import { authenticatedUser, bearerToken, googleConfigReady } from "@/lib/google-integration";

export async function GET(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data, error } = await client
    .from("google_connections")
    .select("google_email, scopes, spreadsheet_id, spreadsheet_range, last_sheet_sync_at, last_calendar_sync_at, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Não consegui consultar a conexão." }, { status: 500 });
  if (!data) return NextResponse.json({ connected: false, setupReady: googleConfigReady() });
  return NextResponse.json({
    connected: true,
    setupReady: googleConfigReady(),
    email: data.google_email,
    scopes: data.scopes || [],
    spreadsheetId: data.spreadsheet_id || "",
    spreadsheetRange: data.spreadsheet_range || "Lançamentos!A1:Z10",
    lastSheetSyncAt: data.last_sheet_sync_at,
    lastCalendarSyncAt: data.last_calendar_sync_at,
  });
}
