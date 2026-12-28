import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { decryptGoogleTokens, StoredGoogleTokens } from "@/lib/google-integration";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function authorized(request: NextRequest) {
  const expected = process.env.MDR_SHEET_REPAIR_ONCE_TOKEN || "";
  const supplied = request.nextUrl.searchParams.get("key") || "";
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function googleFetch(url: string, accessToken: string, init: RequestInit = {}) {
  return fetch(url, {
    ...init,
    headers: {
      Authorization: "Bearer " + accessToken,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const encrypted = process.env.MDR_SHEET_REPAIR_ENCRYPTED_TOKENS || "";
  const spreadsheetId = process.env.MDR_SHEET_REPAIR_SPREADSHEET_ID || "";
  if (!encrypted || !spreadsheetId) {
    return NextResponse.json({ error: "Temporary repair configuration is missing." }, { status: 500 });
  }

  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(encrypted);
    let accessToken = stored.access_token || "";
    if (!accessToken || stored.expires_at <= Date.now() + 60_000) {
      if (!stored.refresh_token) {
        return NextResponse.json({ error: "Google connection needs to be authorized again." }, { status: 409 });
      }
      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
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
      const tokenResult = await tokenResponse.json() as { access_token?: string; error_description?: string };
      if (!tokenResponse.ok || !tokenResult.access_token) {
        return NextResponse.json({ error: "Google token refresh failed.", detail: tokenResult.error_description || "" }, { status: 400 });
      }
      accessToken = tokenResult.access_token;
    }

    const sheetName = "'Painel PF — Visão Financeira'!A1:Z70";
    const readUrl = "https://sheets.googleapis.com/v4/spreadsheets/" +
      encodeURIComponent(spreadsheetId) + "/values/" + encodeURIComponent(sheetName) +
      "?majorDimension=ROWS&valueRenderOption=FORMULA";
    const read = await googleFetch(readUrl, accessToken);
    const readResult = await read.json() as { values?: string[][]; error?: { message?: string } };
    if (!read.ok) {
      return NextResponse.json({ error: "Could not read PF dashboard formulas.", detail: readResult.error?.message || "" }, { status: 400 });
    }

    const rangeRegex = /(\$?[A-Z]{1,3}\$?27:\$?[A-Z]{1,3}\$?)60\b/gi;
    const toColumnLetters = (index: number) => {
      let value = index + 1;
      let letters = "";
      while (value > 0) {
        const remainder = (value - 1) % 26;
        letters = String.fromCharCode(65 + remainder) + letters;
        value = Math.floor((value - 1) / 26);
      }
      return letters;
    };
    const updates: { range: string; majorDimension: "ROWS"; values: string[][] }[] = [];
    (readResult.values || []).forEach((cells, rowIndex) => {
      cells.forEach((value, columnIndex) => {
        if (typeof value !== "string" || !value.startsWith("=") || !rangeRegex.test(value)) {
          rangeRegex.lastIndex = 0;
          return;
        }
        rangeRegex.lastIndex = 0;
        const nextFormula = value.replace(rangeRegex, (_match, prefix: string) => prefix + "1000");
        rangeRegex.lastIndex = 0;
        if (nextFormula !== value) {
          updates.push({
            range: "'Painel PF — Visão Financeira'!" + toColumnLetters(columnIndex) + (rowIndex + 1),
            majorDimension: "ROWS",
            values: [[nextFormula]],
          });
        }
      });
    });

    if (updates.length) {
      const updateUrl = "https://sheets.googleapis.com/v4/spreadsheets/" +
        encodeURIComponent(spreadsheetId) + "/values:batchUpdate";
      const updateResponse = await googleFetch(updateUrl, accessToken, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: updates }),
      });
      const updateResult = await updateResponse.json() as { totalUpdatedCells?: number; error?: { message?: string } };
      if (!updateResponse.ok) {
        return NextResponse.json({ error: "Google rejected the formula repair.", detail: updateResult.error?.message || "" }, { status: 400 });
      }
    }

    const verify = await googleFetch(readUrl, accessToken);
    const verifyResult = await verify.json() as { values?: string[][]; error?: { message?: string } };
    if (!verify.ok) {
      return NextResponse.json({ error: "Formulas were sent, but verification failed.", detail: verifyResult.error?.message || "" }, { status: 502 });
    }
    const remainingNarrowReferences = (verifyResult.values || []).flat()
      .filter(value => typeof value === "string" && value.startsWith("=") && rangeRegex.test(value)).length;
    rangeRegex.lastIndex = 0;

    return NextResponse.json({
      success: true,
      updatedCells: updates.length,
      verified: remainingNarrowReferences === 0,
      remainingNarrowReferences,
      message: updates.length
        ? "PF dashboard formulas now reference personal expense rows through row 1000."
        : "No PF dashboard formulas limited to row 60 were found; no cells changed.",
      note: "No transaction rows or amounts were changed.",
    });
  } catch {
    return NextResponse.json({ error: "The temporary formula repair could not be completed." }, { status: 500 });
  }
}
