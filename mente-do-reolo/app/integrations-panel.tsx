"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { AlertCircle, CheckCircle2, Copy, ExternalLink, Mail, CalendarDays, Sheet, MessageCircle, Unplug, UserRound, ShieldCheck } from "lucide-react";

type GoogleService = "gmail" | "calendar" | "sheets";
type GoogleStatus = {
  connected: boolean;
  scopes?: string[];
  setupReady?: boolean;
  email?: string;
  spreadsheetId?: string;
  spreadsheetRange?: string;
  lastSheetSyncAt?: string | null;
  lastCalendarSyncAt?: string | null;
};
type SheetPreview = {
  rows?: string[][]; rowCountPreview?: number; range?: string; note?: string; error?: string;
  ledgerRows?: string[][]; ledgerRange?: string; dashboardRows?: string[][]; dashboardError?: string;
  withdrawalRows?: string[][]; withdrawalError?: string; syncedAt?: string;
};
type GmailPreviewItem = { id: string; threadId: string; from: string; subject: string; date: string; snippet: string; url: string };
type GoogleDiagnostic = { account: string; allOk: boolean; checks: Array<{ name: string; ok: boolean; detail: string }>; testedAt: string };

const CALLBACK_URL = "https://mente-do-reolo-app.vercel.app/api/integrations/google/callback";
const SUPABASE_GOOGLE_CALLBACK_URL = "https://fkrhavjpuwitnttyimuy.supabase.co/auth/v1/callback";
const GOOGLE_SERVICE_SCOPES: Record<GoogleService, string> = {
  gmail: "https://www.googleapis.com/auth/gmail.readonly",
  calendar: "https://www.googleapis.com/auth/calendar.events.readonly",
  sheets: "https://www.googleapis.com/auth/spreadsheets",
};

export function IntegrationsPanel() {
  const [accountEmail, setAccountEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [google, setGoogle] = useState<GoogleStatus>({ connected: false, setupReady: false });
  const [googleBusy, setGoogleBusy] = useState(false);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [googleMessage, setGoogleMessage] = useState("");
  const [googleError, setGoogleError] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [sheetRange, setSheetRange] = useState("'Lançamentos'!A1:O2000");
  const [sheetPreview, setSheetPreview] = useState<SheetPreview | null>(null);
  const [gmailItems, setGmailItems] = useState<GmailPreviewItem[]>([]);
  const [gmailLoaded, setGmailLoaded] = useState(false);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [diagnostic, setDiagnostic] = useState<GoogleDiagnostic | null>(null);
  const [diagnosticBusy, setDiagnosticBusy] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const hasServiceScope = (service: GoogleService) => Boolean(google.scopes?.includes(GOOGLE_SERVICE_SCOPES[service]));
  const gmailAuthorized = hasServiceScope("gmail");
  const calendarAuthorized = hasServiceScope("calendar");
  const sheetsAuthorized = hasServiceScope("sheets");
  const allServicesAuthorized = gmailAuthorized && calendarAuthorized && sheetsAuthorized;

  async function authHeaders() {
    if (!supabase) throw new Error("A central ainda não está conectada ao banco.");
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) throw new Error("Sua sessão expirou. Entre novamente na central.");
    return { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" };
  }

  async function loadStatus() {
    if (!supabase || !isSupabaseConfigured) return;
    try {
      const { data } = await supabase.auth.getUser();
      setAccountEmail(data.user?.email || "");
      const headers = await authHeaders();
      const response = await fetch("/api/integrations/google/status", { headers, cache: "no-store" });
      const result = await response.json() as GoogleStatus & { error?: string };
      if (!response.ok) throw new Error(result.error || "Não consegui consultar a conexão.");
      setGoogle(result);
      setSetupNeeded(result.setupReady === false);
      if (result.spreadsheetId) setSheetUrl("https://docs.google.com/spreadsheets/d/" + result.spreadsheetId + "/edit");
      if (result.spreadsheetRange) setSheetRange(result.spreadsheetRange);
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui carregar as conexões.");
    }
  }

  useEffect(() => { void loadStatus(); }, []);

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError("");
    setEmailMessage("");
    if (!supabase) return setEmailError("A central ainda não está conectada.");
    const normalized = newEmail.trim().toLowerCase();
    if (!normalized || normalized === accountEmail.toLowerCase()) return setEmailError("Digite o Gmail pessoal que você quer usar.");
    setEmailBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: normalized });
      if (error) throw error;
      setEmailMessage("Pedido enviado. Confira sua caixa de entrada e confirme a alteração do e-mail. Você não precisa criar outra central.");
      setNewEmail("");
    } catch (error) {
      setEmailError(error instanceof Error ? error.message : "Não consegui iniciar a troca de e-mail.");
    } finally {
      setEmailBusy(false);
    }
  }

  async function connectGoogle(service: GoogleService) {
    setGoogleError("");
    setGoogleMessage("");
    setGoogleBusy(true);
    try {
      const headers = await authHeaders();
      const response = await fetch("/api/integrations/google/start", {
        method: "POST",
        headers,
        body: JSON.stringify({ service }),
      });
      const result = await response.json() as { url?: string; error?: string; needsSetup?: boolean };
      if (!response.ok || !result.url) {
        if (result.needsSetup) setSetupNeeded(true);
        throw new Error(result.error || "Não consegui abrir a autorização do Google.");
      }
      window.location.assign(result.url);
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui iniciar a conexão.");
    } finally {
      setGoogleBusy(false);
    }
  }

  async function disconnectGoogle() {
    setGoogleError("");
    setGoogleMessage("");
    setGoogleBusy(true);
    try {
      const headers = await authHeaders();
      const response = await fetch("/api/integrations/google/disconnect", { method: "POST", headers });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Não consegui desconectar.");
      setGoogle({ connected: false, setupReady: true });
      setSheetPreview(null);
      setSheetUrl("");
      setGoogleMessage("Conta Google desconectada. Os dados já importados na central não foram apagados.");
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui desconectar o Google.");
    } finally {
      setGoogleBusy(false);
    }
  }

  async function saveAndPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoogleError("");
    setGoogleMessage("");
    setSheetPreview(null);
    setSheetBusy(true);
    try {
      const headers = await authHeaders();
      const saveResponse = await fetch("/api/integrations/google/sheet", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ spreadsheetUrl: sheetUrl, range: sheetRange }),
      });
      const saved = await saveResponse.json() as { error?: string };
      if (!saveResponse.ok) throw new Error(saved.error || "Não consegui salvar essa planilha.");
      const response = await fetch("/api/integrations/google/sheet", { headers, cache: "no-store" });
      const preview = await response.json() as SheetPreview;
      if (!response.ok) throw new Error(preview.error || "Não consegui ler essa planilha.");
      setSheetPreview({ ...preview, syncedAt: new Date().toISOString() });
      setGoogleMessage("Planilha conferida. O app lê a aba Lançamentos completa e a aba Painel PF separadamente; nenhum lançamento foi alterado.");
      setSheetRange(preview.range || "'Lançamentos'!A1:O2000");
      setGoogle((current) => ({ ...current, spreadsheetId: sheetUrl, spreadsheetRange: preview.range || "'Lançamentos'!A1:O2000" }));
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui testar a planilha.");
    } finally {
      setSheetBusy(false);
    }
  }

  async function searchImportantMail() {
    setGoogleError("");
    setGoogleMessage("");
    setGmailBusy(true);
    try {
      const headers = await authHeaders();
      const query = "in:inbox newer_than:14d -category:promotions -category:social -category:forums";
      const response = await fetch("/api/integrations/google/gmail?query=" + encodeURIComponent(query), { headers, cache: "no-store" });
      const result = await response.json() as { messages?: GmailPreviewItem[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Não consegui consultar o Gmail.");
      setGmailItems(result.messages || []);
      setGmailLoaded(true);
      setGoogleMessage((result.messages || []).length + " e-mails encontrados. Só mostrei uma prévia; não alterei nem enviei mensagens.");
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui consultar o Gmail.");
    } finally {
      setGmailBusy(false);
    }
  }

  async function syncCalendar() {
    setGoogleError("");
    setGoogleMessage("");
    setGoogleBusy(true);
    try {
      const headers = await authHeaders();
      const response = await fetch("/api/integrations/google/calendar", { method: "POST", headers });
      const result = await response.json() as { synced?: number; message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Não consegui sincronizar a Agenda.");
      const url = new URL(window.location.href);
      url.searchParams.set("integration", "calendar_synced");
      url.searchParams.set("count", String(result.synced || 0));
      window.location.assign(url.pathname + url.search);
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui sincronizar a Agenda.");
    } finally {
      setGoogleBusy(false);
    }
  }

  async function runGoogleDiagnostics() {
    setGoogleError("");
    setGoogleMessage("");
    setDiagnosticBusy(true);
    try {
      const headers = await authHeaders();
      const response = await fetch("/api/integrations/google/diagnostics", { headers, cache: "no-store" });
      const result = await response.json() as GoogleDiagnostic & { error?: string };
      if (!response.ok) throw new Error(result.error || "Não consegui testar as conexões.");
      setDiagnostic(result);
      setGoogleMessage(result.allOk
        ? "Tudo certo: Gmail, Agenda e Planilhas responderam ao teste."
        : "Encontrei um ponto que precisa de ajuste. Veja o resultado de cada serviço abaixo.");
    } catch (error) {
      setGoogleError(error instanceof Error ? error.message : "Não consegui testar as conexões.");
    } finally {
      setDiagnosticBusy(false);
    }
  }

  async function copyCallback() {
    try {
      await navigator.clipboard.writeText(CALLBACK_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setGoogleError("Não consegui copiar automaticamente. Selecione e copie o endereço exibido.");
    }
  }

  const formatSyncDate = (value?: string | null) => value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "Ainda não consultada";

  const sheetHealth = (() => {
    if (!sheetPreview) return null;
    const rows = sheetPreview.ledgerRows || sheetPreview.rows || [];
    const normalize = (value: string) => String(value || "").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const required = ["data", "descricao", "categoria", "tipo", "natureza", "valor"];
    const headerIndex = rows.slice(0, 30).findIndex((row) => required.every((key) => row.some((cell) => normalize(cell).includes(key))));
    const missing = headerIndex < 0 ? required : required.filter((key) => !rows[headerIndex].some((cell) => normalize(cell).includes(key)));
    const populatedRows = rows.filter((row) => row.some((cell) => String(cell || "").trim())).length;
    return {
      rowCount: populatedRows,
      transactionCount: headerIndex >= 0 ? rows.slice(headerIndex + 1).filter((row) => row.some((cell) => String(cell || "").trim())).length : 0,
      headersOk: headerIndex >= 0,
      missing,
      dashboardOk: !!sheetPreview.dashboardRows?.length && !sheetPreview.dashboardError,
      withdrawalOk: !!sheetPreview.withdrawalRows?.length && !sheetPreview.withdrawalError,
    };
  })();

  return (
    <div className="integrations-panel">
      <div className="integration-intro">
        <span className="eyebrow">AJUSTES DA CENTRAL</span>
        <h2>Conectar suas ferramentas</h2>
        <p>Escolhe as contas que a Mente do Reolo vai consultar. As conexões começam em modo de leitura, sem enviar e-mails ou alterar seus compromissos automaticamente.</p>
      </div>

      <section className="integration-card">
        <div className="integration-heading">
          <span className="integration-icon"><UserRound size={19} /></span>
          <div className="integration-heading-copy">
            <h3>Conta da Mente do Reolo</h3>
            <p>O e-mail usado para entrar e guardar seus dados pessoais.</p>
          </div>
          <span className="integration-status"><CheckCircle2 size={13} /> Ativa</span>
        </div>
        <div className="integration-current"><span>Conta atual</span><strong>{accountEmail || "Não consegui identificar o e-mail da sessão"}</strong></div>
        <form className="integration-form" onSubmit={changeEmail}>
          <label className="integration-field">
            <span>Trocar para meu Gmail pessoal</span>
            <input type="email" autoComplete="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} placeholder="seu.gmail@gmail.com" required />
          </label>
          <button className="primary integration-button" type="submit" disabled={emailBusy}>{emailBusy ? "Enviando pedido…" : "Usar este e-mail na central"}</button>
        </form>
        <p className="integration-help">Você receberá uma confirmação por e-mail. Não é necessário criar outra conta nem perder os registros salvos.</p>
        {emailMessage && <div className="integration-message"><CheckCircle2 size={15} />{emailMessage}</div>}
        {emailError && <div className="integration-error"><AlertCircle size={15} />{emailError}</div>}
      </section>

      <section className="integration-card">
        <div className="integration-heading">
          <span className="integration-icon google-icon"><Mail size={19} /></span>
          <div className="integration-heading-copy">
            <h3>Google: Gmail, Agenda e Planilhas</h3>
            <p>Autorize uma conta Google — escolha seu Gmail pessoal na próxima tela.</p>
          </div>
          <span className={google.connected ? "integration-status" : "integration-status status-muted"}>
            {google.connected ? <><CheckCircle2 size={13} /> Conectado</> : "Pendente"}
          </span>
        </div>
        {google.connected ? (
          <>
            <div className="integration-current"><span>Conta Google conectada</span><strong>{google.email}</strong></div>
            <div className="integration-services">
              <span className={gmailAuthorized ? "integration-service-status is-connected" : "integration-service-status"}><Mail size={14} /> Gmail <strong>{gmailAuthorized ? "Autorizado" : "Pendente"}</strong></span>
              <span className={calendarAuthorized ? "integration-service-status is-connected" : "integration-service-status"}><CalendarDays size={14} /> Agenda <strong>{calendarAuthorized ? "Autorizado" : "Pendente"}</strong></span>
              <span className={sheetsAuthorized ? "integration-service-status is-connected" : "integration-service-status"}><Sheet size={14} /> Planilhas <strong>{sheetsAuthorized ? "Autorizado" : "Pendente"}</strong></span>
            </div>
            <div className="integration-permission-actions">
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("gmail")} disabled={googleBusy}><Mail size={14}/>{gmailAuthorized ? "Reautorizar Gmail" : "Autorizar Gmail"}</button>
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("calendar")} disabled={googleBusy}><CalendarDays size={14}/>{calendarAuthorized ? "Reautorizar Agenda" : "Autorizar Agenda"}</button>
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("sheets")} disabled={googleBusy}><Sheet size={14}/>{sheetsAuthorized ? "Reautorizar Planilhas" : "Autorizar Planilhas"}</button>
            </div>
            <p className="integration-scope-note">Cada serviço é autorizado separadamente. Atenção: a integração de Planilhas atual usa um escopo amplo de edição da conta; para restringi-lo ao arquivo escolhido, precisamos configurar o seletor Google Picker.</p>
            <div className="integration-sheet-edit-permission">
              <div><strong>Revisar fórmulas financeiras</strong><p>Para corrigir o painel PF e considerar todas as linhas de extrato, reconecte o Google uma vez e autorize edição da planilha. Nenhum lançamento será alterado.</p></div>
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("sheets")} disabled={googleBusy}><Sheet size={14}/>{googleBusy ? "Abrindo autorização…" : "Reautorizar Planilhas"}</button>
            </div>
            <div className="integration-last-sync">
              <span><Sheet size={13}/> Planilha <strong>{formatSyncDate(google.lastSheetSyncAt)}</strong></span>
              <span><CalendarDays size={13}/> Agenda <strong>{formatSyncDate(google.lastCalendarSyncAt)}</strong></span>
            </div>
            <div className="integration-sync-actions">
              <button className="secondary integration-button" type="button" onClick={() => void searchImportantMail()} disabled={gmailBusy || !gmailAuthorized}>
                <Mail size={14} /> {gmailBusy ? "Buscando e-mails…" : "Buscar e-mails importantes"}
              </button>
              <button className="secondary integration-button" type="button" onClick={() => void syncCalendar()} disabled={googleBusy || !calendarAuthorized}>
                <CalendarDays size={14} /> {googleBusy ? "Sincronizando…" : "Sincronizar Agenda"}
              </button>
            </div>
            <button className="primary integration-button diagnostics-button" type="button" onClick={() => void runGoogleDiagnostics()} disabled={diagnosticBusy || !allServicesAuthorized}>
              <ShieldCheck size={14} /> {diagnosticBusy ? "Testando Gmail, Agenda e Planilhas…" : allServicesAuthorized ? "Testar as 3 conexões" : "Autorize os 3 serviços para testar"}
            </button>
            {diagnostic && (
              <div className="diagnostic-results">
                <div className="sheet-preview-title">
                  <strong>Resultado do teste</strong>
                  <span>{new Date(diagnostic.testedAt).toLocaleString("pt-BR")}</span>
                </div>
                {diagnostic.checks.map((check) => (
                  <div className="diagnostic-row" key={check.name}>
                    {check.ok ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                    <div><strong>{check.name}</strong><p>{check.detail}</p></div>
                    <span className={check.ok ? "diagnostic-ok" : "diagnostic-fail"}>{check.ok ? "OK" : "Falhou"}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="gmail-preview">
              {gmailLoaded && gmailItems.length === 0 && <p className="integration-help">Não encontrei mensagens na busca inicial de 14 dias. Você pode tentar uma busca diferente depois.</p>}
              {gmailItems.length > 0 && (
                <div className="gmail-list">
                  {gmailItems.map((item) => (
                    <a className="gmail-row" key={item.id} href={item.url} target="_blank" rel="noreferrer">
                      <div className="gmail-row-top"><strong>{item.subject}</strong><span>{item.date ? new Date(item.date).toLocaleDateString("pt-BR") : ""}</span></div>
                      <small>{item.from}</small>
                      <p>{item.snippet}</p>
                    </a>
                  ))}
                </div>
              )}
            </div>
            <form className="integration-form sheet-form" onSubmit={saveAndPreview}>
              <label className="integration-field">
                <span>Link da sua planilha financeira</span>
                <input type="url" value={sheetUrl} onChange={(event) => setSheetUrl(event.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." required />
              </label>
              <label className="integration-field">
                <span>Aba e intervalo principal dos lançamentos</span>
                <input value={sheetRange} onChange={(event) => setSheetRange(event.target.value)} placeholder="'Lançamentos'!A1:O2000" required />
              </label>
              <p className="integration-help">Além deste intervalo, a Mente do Reolo consulta o “Painel PF — Visão Financeira”, a aba de retiradas e o extrato detalhado “Gastos Pessoais (PF)” para acompanhar saldo pessoal e comparar meses.</p>
              <button className="primary integration-button" type="submit" disabled={sheetBusy}>{sheetBusy ? "Conferindo planilha…" : "Salvar e testar a planilha"}</button>
            </form>
            {sheetPreview && sheetHealth && (
              <div className="sheet-health" aria-live="polite">
                <div className="sheet-health-heading"><strong>Integridade das fontes</strong><span>{sheetHealth.headersOk ? "Estrutura conferida" : "Precisa de revisão"}</span></div>
                <div className="sheet-health-grid">
                  <div className={"sheet-health-check " + (sheetHealth.headersOk ? "ok" : "warning")}><strong>{sheetHealth.headersOk ? "✓" : "!"} Livro-caixa</strong><small>{sheetHealth.headersOk ? `${sheetHealth.transactionCount} linhas com conteúdo após o cabeçalho` : "Cabeçalho não reconhecido"}</small></div>
                  <div className={"sheet-health-check " + (sheetHealth.dashboardOk ? "ok" : "warning")}><strong>{sheetHealth.dashboardOk ? "✓" : "!"} Painel PF</strong><small>{sheetHealth.dashboardOk ? "Aba encontrada e com dados" : sheetPreview.dashboardError || "A aba não retornou dados; saldo e resumo podem ficar indisponíveis."}</small></div>
                  <div className={"sheet-health-check " + (sheetHealth.withdrawalOk ? "ok" : "warning")}><strong>{sheetHealth.withdrawalOk ? "✓" : "!"} Retiradas</strong><small>{sheetHealth.withdrawalOk ? "Aba encontrada e com dados" : sheetPreview.withdrawalError || "Aba vazia ou sem valores retornados."}</small></div>
                </div>
                {!sheetHealth.headersOk && <p className="sheet-health-warning">Use cabeçalhos identificáveis para Data, Descrição, Categoria, Tipo, Natureza e Valor. Sem eles, os totais não são considerados confiáveis.</p>}
                <small className="sheet-health-meta">Intervalo lido: {sheetPreview.ledgerRange || sheetPreview.range || sheetRange} · Conferido em {sheetPreview.syncedAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(sheetPreview.syncedAt)) : "agora"}</small>
              </div>
            )}

            {sheetPreview?.rows && (
              <div className="sheet-preview">
                <div className="sheet-preview-title"><strong>Prévia da planilha</strong><span>{sheetPreview.rowCountPreview || 0} linhas exibidas</span></div>
                <div className="sheet-preview-scroll">
                  <table><tbody>{sheetPreview.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table>
                </div>
                <p>{sheetPreview.note}</p>
              </div>
            )}
            <button className="secondary integration-button disconnect-button" type="button" onClick={() => void disconnectGoogle()} disabled={googleBusy}><Unplug size={14} /> Desconectar conta Google</button>
          </>
        ) : (
          <>
            <p className="integration-help">Escolha o serviço que deseja conectar. O Google pedirá permissão somente para essa finalidade; nenhuma senha é compartilhada com a central.</p>
            <div className="integration-permission-actions">
              <button className="primary integration-button" type="button" onClick={() => void connectGoogle("gmail")} disabled={googleBusy}><Mail size={14}/>{googleBusy ? "Preparando…" : "Conectar Gmail"}</button>
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("calendar")} disabled={googleBusy}><CalendarDays size={14}/>{googleBusy ? "Preparando…" : "Conectar Agenda"}</button>
              <button className="secondary integration-button" type="button" onClick={() => void connectGoogle("sheets")} disabled={googleBusy}><Sheet size={14}/>{googleBusy ? "Preparando…" : "Conectar Planilhas"}</button>
            </div>
            <p className="integration-scope-note">A conexão de Planilhas ainda solicita um escopo amplo de edição. Não conecte esse serviço até precisarmos dele; para limitar ao arquivo financeiro, falta configurar Google Picker.</p>
            {setupNeeded && (
              <div className="google-setup">
                <h4>Falta liberar a conexão do Google uma única vez</h4>
                <p>Para compartilhar com a Melissa, o consentimento do Google precisa aceitar mais de uma conta. Configure o app como <strong>External / Externo</strong> e adicione seu Gmail e o dela como test users enquanto o app estiver em teste.</p>
                <ol>
                  <li>Abra o <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">Google Auth Platform</a> e configure o público como <strong>External / Externo</strong>.</li>
                  <li>Em <strong>Audience / Público</strong>, adicione seu e-mail Google e o da Melissa como <strong>test users</strong> enquanto o app estiver em teste.</li>
                  <li>Crie um cliente OAuth do tipo <strong>Web application / Aplicativo da Web</strong> e cadastre os dois URIs de retorno: integração Google e login Supabase.</li>
                  <li>Integração Google: <code>{"https://mente-do-reolo-app.vercel.app/api/integrations/google/callback"}</code></li>
                  <li>Login Google: <code>{"https://fkrhavjpuwitnttyimuy.supabase.co/auth/v1/callback"}</code></li>
                  <li>Copie o <strong>Client ID</strong> e o <strong>Client secret</strong>. Use esse mesmo cliente em Vercel (integrações Google) e no provedor Google do Supabase (login).</li>
                  <li>Na Biblioteca de APIs, ative <strong>Gmail API</strong>, <strong>Google Calendar API</strong> e <strong>Google Sheets API</strong>, se forem usar esses serviços.</li>
                </ol>
                <div className="callback-copy"><code>{CALLBACK_URL}</code><button type="button" className="secondary" onClick={() => void copyCallback()} aria-label="Copiar endereço de retorno"><Copy size={14} /> {copied ? "Copiado" : "Copiar"}</button></div>
                <p>Se seu cliente atual foi criado no modo Personal, crie um cliente External e substitua <code>GOOGLE_OAUTH_CLIENT_ID</code> e <code>GOOGLE_OAUTH_CLIENT_SECRET</code> na Vercel (Production, Preview e Development). Em Supabase → Authentication → Sign In / Providers → Google, habilite o provedor com os mesmos valores. Em Authentication → URL Configuration, use <code>https://mente-do-reolo-app.vercel.app</code> como Site URL e permita esse domínio como redirect URL.</p>
                <p className="integration-help"><ShieldCheck size={14} /> Não cole o segredo aqui no chat. Ele fica só nas configurações privadas da Vercel.</p>
                <p className="integration-help">Enquanto o app estiver em teste, todas as contas precisam estar na lista de test users e os tokens de atualização dos serviços Google podem expirar após 7 dias. Para uso contínuo, será necessário concluir a publicação/verificação OAuth aplicável. O Gmail fica em leitura; a central não envia mensagens.</p>
              </div>
            )}
          </>
        )}
        {googleMessage && <div className="integration-message"><CheckCircle2 size={15} />{googleMessage}</div>}
        {googleError && <div className="integration-error"><AlertCircle size={15} />{googleError}</div>}
      </section>

      <section className="integration-card integration-card-muted">
        <div className="integration-heading">
          <span className="integration-icon whatsapp-icon"><MessageCircle size={19} /></span>
          <div className="integration-heading-copy">
            <h3>Assistente do WhatsApp</h3>
            <p>Aguardando identificar o bot que você já usa.</p>
          </div>
          <span className="integration-status status-muted">Próxima etapa</span>
        </div>
        <p className="integration-help">Depois de saber qual é o serviço, vamos escolher o caminho de integração. A meta é mandar mensagens como “paguei R$ 80 no mercado” e transformar isso num registro, sem precisar abrir a central.</p>
      </section>
    </div>
  );
}
