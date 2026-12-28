import { NextRequest, NextResponse } from "next/server";

function normalizeA1Range(input: string) {
  const value = input.trim();
  if (!value) return "";

  const cellRange = /^\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?$/i;
  const quoteSheet = (sheet: string) => "'" + sheet.replace(/'/g, "''") + "'";
  const bang = value.lastIndexOf("!");

  if (bang >= 0) {
    const rawSheet = value.slice(0, bang).trim().replace(/^'(.*)'$/, "$1").replace(/''/g, "'");
    const cells = value.slice(bang + 1).trim();
    if (!rawSheet || !cellRange.test(cells)) throw new Error("Use o formato 'Nome da aba'!B2:G2 no campo de intervalo.");
    return quoteSheet(rawSheet) + "!" + cells;
  }

  if (cellRange.test(value)) return value;

  // Corrige o formato que costuma acontecer ao colar o nome da aba junto com o intervalo,
  // por exemplo: "📱 Minha planilhaB2:G2".
  const joined = value.match(/^(.*)(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)$/i);
  if (joined && joined[1].trim() && cellRange.test(joined[2])) {
    return quoteSheet(joined[1].trim()) + "!" + joined[2];
  }

  return value;
}

function normalizeSheetName(value: string) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function expandA1Range(input: string, maxRows = 2000) {
  const bang = input.lastIndexOf("!");
  const sheetPrefix = bang >= 0 ? input.slice(0, bang + 1) : "";
  const cells = bang >= 0 ? input.slice(bang + 1) : input;
  const match = cells.match(/^(\$?[A-Z]{1,3}\$?\d+):(\$?[A-Z]{1,3}\$?)\d+$/i);
  if (!match) return input;
  const startCell = match[1];
  const endColumn = match[2];
  const startRow = Number(startCell.match(/\d+$/)?.[0] || 1);
  if (startRow > maxRows) return input;
  return sheetPrefix + startCell + ":" + endColumn + maxRows;
}


import {
  authenticatedUser,
  bearerToken,
  decryptGoogleTokens,
  encryptGoogleTokens,
  freshGoogleAccessToken,
  spreadsheetIdFromInput,
  StoredGoogleTokens,
} from "@/lib/google-integration";

export async function GET(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const { data: row, error } = await client.from("google_connections")
    .select("encrypted_tokens, spreadsheet_id, spreadsheet_range")
    .eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });
  if (!row.spreadsheet_id) return NextResponse.json({ error: "Adicione o link da sua planilha financeira.", needsSpreadsheet: true }, { status: 400 });

  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const tokens = await freshGoogleAccessToken(client, user.id, stored);
    const configuredRange = normalizeA1Range(row.spreadsheet_range || "'Lançamentos'!A1:O2000");
    const rangeHasSheet = configuredRange.includes("!");
    const configuredSheet = rangeHasSheet
      ? configuredRange.slice(0, configuredRange.lastIndexOf("!")).replace(/^'(.*)'$/, "$1").replace(/''/g, "'")
      : "";
    // Financial summaries require the complete ledger schema. An unqualified or narrow legacy range
    // can accidentally read the first dashboard tab (or omit Natureza/Categoria/MEI columns).
    const ledgerRange = !rangeHasSheet || normalizeSheetName(configuredSheet) === normalizeSheetName("Lançamentos")
      ? "'Lançamentos'!A1:O2000"
      : expandA1Range(configuredRange);
    const range = ledgerRange;
    if (row.spreadsheet_range !== ledgerRange) {
      await client.from("google_connections")
        .update({ spreadsheet_range: ledgerRange, updated_at: new Date().toISOString() })
        .eq("user_id", user.id);
    }
    const url = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values/" + encodeURIComponent(ledgerRange) + "?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE";
    const apiResponse = await fetch(url, {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const result = await apiResponse.json() as { values?: string[][]; error?: { message?: string } };
    if (!apiResponse.ok) {
      const detail = (result.error?.message || "").slice(0, 240);
      return NextResponse.json({ error: "O Google não conseguiu ler esse intervalo. " + (detail || "Confira o link e o nome da aba.") }, { status: 400 });
    }
    const dashboardRange = "'Painel PF — Visão Financeira'!A1:Z500";
    const dashboardUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values/" + encodeURIComponent(dashboardRange) + "?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE";
    let dashboardRows: string[][] = [];
    let dashboardError = "";
    try {
      const dashboardResponse = await fetch(dashboardUrl, {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
      });
      const dashboardResult = await dashboardResponse.json() as { values?: string[][]; error?: { message?: string } };
      if (dashboardResponse.ok) dashboardRows = (dashboardResult.values || []).slice(0, 500);
      else dashboardError = "Não consegui ler a aba “Painel PF — Visão Financeira”. Confira se o nome está exato e se a planilha conectada contém essa aba.";
    } catch {
      dashboardError = "Não foi possível consultar a aba “Painel PF — Visão Financeira”. Confira a conexão com o Google.";
    }

    const personalExpenseRange = "'Gastos Pessoais (PF)'!A1:I1000";
    let personalExpenseRows: string[][] = [];
    let personalExpenseError = "";
    try {
      const personalExpenseUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
        "/values/" + encodeURIComponent(personalExpenseRange) + "?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE";
      const personalExpenseResponse = await fetch(personalExpenseUrl, {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
      });
      const personalExpenseResult = await personalExpenseResponse.json() as { values?: string[][]; error?: { message?: string } };
      if (personalExpenseResponse.ok) personalExpenseRows = (personalExpenseResult.values || []).slice(0, 1000);
      else personalExpenseError = "Não consegui ler a aba “Gastos Pessoais (PF)”. Confira se o nome está exato.";
    } catch {
      personalExpenseError = "Não foi possível consultar os gastos pessoais da planilha.";
    }

    const withdrawalRange = "'Retirada PJ -> CPF'!A1:E30";
    const withdrawalUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values/" + encodeURIComponent(withdrawalRange) + "?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE";
    let withdrawalRows: string[][] = [];
    let withdrawalError = "";
    try {
      const withdrawalResponse = await fetch(withdrawalUrl, {
        headers: { Authorization: "Bearer " + tokens.access_token },
        cache: "no-store",
      });
      const withdrawalResult = await withdrawalResponse.json() as { values?: string[][]; error?: { message?: string } };
      if (withdrawalResponse.ok) withdrawalRows = (withdrawalResult.values || []).slice(0, 30);
      else withdrawalError = "Não consegui ler a aba “Retirada PJ -> CPF”.";
    } catch {
      withdrawalError = "Não foi possível consultar a aba de retiradas.";
    }

    await client.from("google_connections").update({ last_sheet_sync_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("user_id", user.id);
    return NextResponse.json({
      title: "Prévia da planilha",
      range,
      rows: (result.values || []).slice(0, 10),
      rowCountPreview: Math.min((result.values || []).length, 10),
      ledgerRange,
      ledgerRows: (result.values || []).slice(0, 2000),
      dashboardRange,
      dashboardRows,
      dashboardRowCount: dashboardRows.length,
      dashboardError,
      withdrawalRange,
      withdrawalRows,
      withdrawalError,
      personalExpenseRange,
      personalExpenseRows,
      personalExpenseError,
      note: "Intervalo principal e gastos pessoais lidos separadamente; nenhum lançamento é alterado durante a sincronização.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não consegui ler a planilha.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { spreadsheetUrl?: string; spreadsheetId?: string; range?: string };
  const spreadsheetId = spreadsheetIdFromInput(body.spreadsheetUrl || body.spreadsheetId || "");
  let range = (body.range || "'Lançamentos'!A1:Z10").trim();
  if (!spreadsheetId) return NextResponse.json({ error: "Cole o link completo de uma planilha Google válida." }, { status: 400 });
  if (!range || range.length > 180 || /[\r\n]/.test(range)) return NextResponse.json({ error: "Confira o nome da aba e o intervalo." }, { status: 400 });
  try { range = normalizeA1Range(range); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Confira o nome da aba e o intervalo." }, { status: 400 }); }

  const { data: row, error: selectError } = await client.from("google_connections").select("user_id").eq("user_id", user.id).maybeSingle();
  if (selectError || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });
  const { error } = await client.from("google_connections").update({
    spreadsheet_id: spreadsheetId,
    spreadsheet_range: range,
    updated_at: new Date().toISOString(),
  }).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Não consegui salvar a planilha escolhida." }, { status: 500 });
  return NextResponse.json({ saved: true, spreadsheetId, range });
}


export async function POST(request: NextRequest) {
  const { user, client } = await authenticatedUser(bearerToken(request));
  if (!user || !client) return NextResponse.json({ error: "Entre novamente na sua central." }, { status: 401 });

  const body = await request.json().catch(() => ({})) as { action?: string };
  if (body.action !== "repairPersonalSheetFormulas") {
    return NextResponse.json({ error: "Ação de atualização desconhecida." }, { status: 400 });
  }

  const { data: row, error } = await client.from("google_connections")
    .select("encrypted_tokens, spreadsheet_id")
    .eq("user_id", user.id).maybeSingle();
  if (error || !row) return NextResponse.json({ error: "Conecte primeiro sua conta Google." }, { status: 409 });
  if (!row.spreadsheet_id) return NextResponse.json({ error: "Adicione o link da sua planilha financeira." }, { status: 400 });

  try {
    const stored = decryptGoogleTokens<StoredGoogleTokens>(row.encrypted_tokens);
    const tokens = await freshGoogleAccessToken(client, user.id, stored);
    const targetRange = "'Painel PF — Visão Financeira'!A1:Z70";
    const valuesUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values/" + encodeURIComponent(targetRange) + "?majorDimension=ROWS&valueRenderOption=FORMULA";
    const valuesResponse = await fetch(valuesUrl, {
      headers: { Authorization: "Bearer " + tokens.access_token },
      cache: "no-store",
    });
    const valuesResult = await valuesResponse.json() as { values?: string[][]; error?: { message?: string } };
    if (!valuesResponse.ok) {
      return NextResponse.json({ error: "Não consegui ler as fórmulas do painel PF. " + (valuesResult.error?.message || "") }, { status: 400 });
    }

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
    const rangeRegex = /(\$?[A-Z]{1,3}\$?27:\$?[A-Z]{1,3}\$?)60\b/gi;
    const updates: { range: string; majorDimension: "ROWS"; values: string[][] }[] = [];
    const rows = valuesResult.values || [];
    rows.forEach((cells, rowIndex) => {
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

    if (!updates.length) {
      return NextResponse.json({
        updated: false,
        updatedCells: 0,
        message: "Não encontrei fórmulas do painel PF limitadas à linha 60. Nenhuma célula foi alterada.",
      });
    }

    const updateUrl = "https://sheets.googleapis.com/v4/spreadsheets/" + encodeURIComponent(row.spreadsheet_id) +
      "/values:batchUpdate";
    const updateResponse = await fetch(updateUrl, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + tokens.access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: updates }),
      cache: "no-store",
    });
    const updateResult = await updateResponse.json() as { totalUpdatedCells?: number; error?: { message?: string } };
    if (!updateResponse.ok) {
      return NextResponse.json({ error: "O Google recusou a atualização das fórmulas. " + (updateResult.error?.message || "") }, { status: 400 });
    }

    await client.from("google_connections")
      .update({ last_sheet_sync_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    return NextResponse.json({
      updated: true,
      updatedCells: updateResult.totalUpdatedCells ?? updates.length,
      updatedRanges: updates.map((item) => item.range),
      message: "O painel PF agora considera os lançamentos detalhados até a linha 1000. Nenhum lançamento foi alterado.",
    });
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "Não consegui atualizar as fórmulas do painel PF.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
