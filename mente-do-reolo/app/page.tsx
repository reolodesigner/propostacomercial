"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, Brain, CalendarDays,
  Check, ChevronLeft, ChevronRight, Clock3, Droplets, Dumbbell, FileSpreadsheet, Film, Mail, RefreshCw,
  Footprints, GraduationCap, Heart, House, Leaf, ListTodo, LockKeyhole, LogOut,
  Moon, NotebookPen, Plus, Search, Settings, SlidersHorizontal, Sparkles, Eye, EyeOff,
  Target, Utensils, Wallet, WalletCards, X, Zap, BriefcaseBusiness, AlertCircle,
} from "lucide-react";
import { classifyEntry, cleanCaptureTitle, parseAmount, parseDateTime } from "@/lib/classify";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { IntegrationsPanel } from "./integrations-panel";
import { NotificationsCenter } from "./notifications-center";
import { DailyBriefing } from "./daily-briefing";
import type { PlannerTaskAttachment, PlannerTaskStatus, PlannerTaskStep, PlannerTaskDraft, PlannerTaskUpdates } from "./task-planner";
import { MonthlyRecap } from "./monthly-recap";
import { AgendaView } from "./agenda-view";
import { GoalsView, type GoalDraft, type GoalRow, type GoalUpdate } from "./goals-view";
import { WorkspacePages } from "./workspace-pages";
import { RoutineTemplates } from "./routine-templates";
import { ThemeToggle } from "./theme-toggle";

type Task = { id: string | number; title: string; tag: "Alta" | "Média" | "Baixa"; when: string; done: boolean; due_at?: string | null; category?: string; project_id?: string | null; created_at?: string | null; description?: string | null; status?: PlannerTaskStatus; steps?: PlannerTaskStep[]; attachments?: PlannerTaskAttachment[]; recurrence_rule?: "daily" | "weekdays" | null; recurrence_series_id?: string | null; recurrence_date?: string | null; recurrence_start_date?: string | null };
type Habit = { id: string | number; title: string; done: boolean; icon: string; created_at?: string | null };
type HabitLogRow = { id?: string | number; habit_id: string | number; log_date: string; completed: boolean };
type CheckinHistoryRow = { check_date: string; mood_level?: number | null; stress_level?: number | null; notes?: string | null };
type EventRow = { id: string | number; title: string; category: string; starts_at: string; ends_at?: string | null; notes?: string | null };
type FinanceRow = { id: string | number; title: string; kind: "entrada" | "saida"; category: string; amount: number | string; occurred_on: string; notes?: string | null };
type JournalRow = { id: string | number; title: string; body: string; mood?: string | null; entry_date: string; kind?: string };
type StudyRow = { id: string | number; title: string; kind: string; status: string; progress: number; notes?: string | null; created_at?: string | null; updated_at?: string | null };
type ProjectRow = { id: string | number; title: string; client?: string | null; status: string; due_date?: string | null; notes?: string | null; parent_project_id?: string | null; created_at?: string | null; updated_at?: string | null };
type WorkoutRow = { id: string | number; workout_date: string; activity: string; duration_minutes: number; intensity: "Leve" | "Moderada" | "Intensa"; notes?: string | null; created_at?: string };
type NutritionLogRow = { id: string | number; log_date: string; entry_type: "meal" | "water"; meal_type: string; description: string; water_ml: number; created_at: string };
type MediaItemRow = { id: string | number; title: string; media_type: string; status: string; notes?: string | null; rating?: number | null; created_at: string };
type HomeGmailMessage = { id: string; threadId: string; from: string; subject: string; date: string; snippet: string; url: string; unread?: boolean; important?: boolean };
type HomeGmailData = { count?: number; totalEstimate?: number; messages?: HomeGmailMessage[]; error?: string };
type HomeSheetData = {
  rows?: string[][];
  range?: string;
  rowCountPreview?: number;
  ledgerRows?: string[][];
  ledgerRange?: string;
  dashboardRows?: string[][];
  dashboardRange?: string;
  dashboardRowCount?: number;
  dashboardError?: string;
  withdrawalRows?: string[][];
  withdrawalRange?: string;
  withdrawalError?: string;
  personalExpenseRows?: string[][];
  personalExpenseRange?: string;
  personalExpenseError?: string;
  error?: string;
};
type HomeCalendarEvent = { id: string | number; title: string; starts_at: string; ends_at?: string | null; location?: string; url?: string; category?: string };
type SheetWeeklyExpense = { date: string; description: string; category: string; origin: string; type: string; amount: number };
type SheetLedgerTransaction = { id: string; title: string; kind: "entrada" | "saida"; category: string; amount: number; occurred_on: string; origin: string; destination: string; type: string; nature: string; meiConfirmed: string };
type SheetFinanceSummary = {
  pfAvailable: number | null;
  revenue: number | null;
  withdrawals: number | null;
  monthlyLimit: number | null;
  availableToWithdraw: number | null;
  monthlyExpense: number | null;
  weeklyExpense: number | null;
  weeklyExpenses: SheetWeeklyExpense[];
  weeklyExpenseTableFound: boolean;
};
type IconType = typeof House;

const navGroups = [
  { title: "VISÃO GERAL", items: [
    { label: "Hoje", value: "Início", icon: House },
  ]},
  { title: "TRABALHO", items: [
    { label: "Projetos", value: "Projetos", icon: BriefcaseBusiness },
    { label: "Tarefas", value: "Tarefas", icon: ListTodo },
    { label: "Agenda", value: "Agenda", icon: CalendarDays },
    { label: "Rotinas", value: "Rotinas", icon: Clock3 },
    { label: "Metas", value: "Metas", icon: Target },
    { label: "Estudos", value: "Estudos", icon: GraduationCap },
  ]},
  { title: "VIDA", items: [
    { label: "Saúde", value: "Saúde", icon: Heart },
    { label: "Fitness", value: "Fitness", icon: Dumbbell },
    { label: "Nutrição", value: "Nutrição", icon: Utensils },
    { label: "Finanças", value: "Finanças", icon: WalletCards },
    { label: "Casa", value: "Casa", icon: House },
    { label: "Caderno", value: "Diário", icon: NotebookPen },
    { label: "Entretenimento", value: "Entretenimento", icon: Film },
  ]},
  { title: "SISTEMA", items: [
    { label: "Ajustes", value: "Ajustes", icon: Settings },
  ]},
];
const HOME_CARD_GROUPS = [
  { key: "top-grid", title: "Seu dia", cards: [
    { id: "greeting", label: "Visão de hoje" }, { id: "mood", label: "Mood" }, { id: "habits", label: "Hábitos" },
  ]},
  { key: "middle-grid", title: "Fazer acontecer", cards: [
    { id: "tasks", label: "Tarefas" }, { id: "spending", label: "Gastos do mês" },
  ]},
  { key: "home-highlights-grid", title: "Acompanhar", cards: [
    { id: "upcoming", label: "Próximos compromissos" }, { id: "inbox", label: "Caixa de entrada" }, { id: "finance", label: "Seu financeiro" },
  ]},
  { key: "bottom-grid", title: "Planejar e cultivar", cards: [
    { id: "calendar", label: "Calendário" }, { id: "goals", label: "Metas do mês" }, { id: "reading", label: "Leitura e repertório" },
  ]},
  { key: "lower-grid", title: "Seu repertório", cards: [
    { id: "recent-notes", label: "Notas recentes" },
  ]},
];
const HOME_LAYOUT_KEY = "mente-do-reolo-home-layout-v6";
const HOME_MOOD_CHECKIN_KEY = "mente-do-reolo-mood-checkin-date";

const isPreviewShowcaseAllowed = () => {
  if (typeof window === "undefined") return false;
  const hostname = window.location.hostname.toLowerCase();
  const productionHosts = new Set([
    "mente-do-reolo-app.vercel.app",
    "mente-do-reolo-app-danielreolo56-9603.vercel.app",
    "mente-do-reolo-app-git-main-danielreolo56-9603.vercel.app",
  ]);
  return hostname.endsWith(".vercel.app") && !productionHosts.has(hostname);
};

const saoPauloParts = (value: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(value);
  const number = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: number("year"), month: number("month"), day: number("day") };
};
const todayISO = () => {
  const { year, month, day } = saoPauloParts(new Date());
  return [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
};
const isoOffset = (days: number) => {
  const { year, month, day } = saoPauloParts(new Date());
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
};
const dateTimeOffset = (days: number, hour: number) => new Date(`${isoOffset(days)}T${String(hour).padStart(2, "0")}:00:00-03:00`).toISOString();

type RecurrenceRule = "daily" | "weekdays";
const dateKeyFromParts = (value: { year: number; month: number; day: number }) =>
  [value.year, String(value.month).padStart(2, "0"), String(value.day).padStart(2, "0")].join("-");
const saoPauloDateKey = (value?: string | null) => value ? dateKeyFromParts(saoPauloParts(new Date(value))) : "";
const addISODateDays = (key: string, days: number) => {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
};
const recurrenceDates = (start: string, rule: RecurrenceRule, horizonDays = 14) => {
  const result: string[] = [];
  for (let offset = 0; offset < horizonDays; offset += 1) {
    const key = addISODateDays(start, offset);
    const weekday = new Date(key + "T12:00:00Z").getUTCDay();
    if (rule === "daily" || (weekday !== 0 && weekday !== 6)) result.push(key);
  }
  return result;
};
const recurrenceDueAt = (date: string, reference?: string | null) => {
  const time = reference
    ? new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(reference))
    : "00:00";
  return new Date(date + "T" + time + ":00-03:00").toISOString();
};
const mapTaskRow = (row: any): Task => ({
  id: row.id,
  title: row.title,
  tag: row.priority as Task["tag"],
  when: whenLabel(row.due_at),
  done: Boolean(row.completed),
  due_at: row.due_at ?? null,
  category: row.category,
  project_id: row.project_id ?? null,
  created_at: row.created_at ?? null,
  description: row.description ?? "",
  status: (row.status || (row.completed ? "Concluída" : "A fazer")) as PlannerTaskStatus,
  steps: Array.isArray(row.steps) ? row.steps : [],
  attachments: Array.isArray(row.attachments) ? row.attachments : [],
  recurrence_rule: row.recurrence_rule === "daily" || row.recurrence_rule === "weekdays" ? row.recurrence_rule : null,
  recurrence_series_id: row.recurrence_series_id ?? null,
  recurrence_date: row.recurrence_date ?? null,
  recurrence_start_date: row.recurrence_start_date ?? null,
});
const money = (value: number | string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(Number(value) || 0);
const moneyShort = (value: number | string) => "R$ " + (Number(value) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const todayLabel = () => new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date());
const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
};
const longDate = (value: string | Date) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(value));
const shortDate = (value: string | Date) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).format(new Date(value)).replace(".", "");
const timeLabel = (value: string | Date) => new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(value));
const whenLabel = (value?: string | null) => {
  if (!value) return "Sem prazo";
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Hoje" + (date.getHours() || date.getMinutes() ? ", " + timeLabel(date) : "");
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  if (date.toDateString() === tomorrow.toDateString()) return "Amanhã" + (date.getHours() || date.getMinutes() ? ", " + timeLabel(date) : "");
  return shortDate(date);
};
const iconForHabit = (name: string): IconType => ({
  droplets: Droplets, water: Droplets, book: BookOpen, "book-open": BookOpen,
  activity: Activity, fitness: Dumbbell, dumbbell: Dumbbell, heart: Heart, "calendar-check": CalendarDays,
  "briefcase-business": BriefcaseBusiness, sparkles: Sparkles, walk: Footprints, leaf: Leaf, coffee: Moon,
}[name] as IconType) ?? Sparkles;
const habitEmojis = ["💧", "📚", "🏃", "🧠", "📝", "🏋️", "🌿"];
const habitColors = ["#efb9a9", "#cfc8e9", "#b9cce1", "#ecc3cf", "#e2c45d", "#e7b79b", "#b8bbc3"];
const cleanTitle = (value: string) => value.replace(/^DEMO\s*·\s*/i, "").trim();

const demoTasks: Task[] = [
  { id: "demo-task-1", title: "Revisar as entregas da Casa Contra", tag: "Alta", when: "Hoje", done: false, category: "Reolo Studio" },
  { id: "demo-task-2", title: "Separar referências para a próxima identidade visual", tag: "Média", when: "Amanhã", done: false, category: "Reolo Studio", due_at: dateTimeOffset(1, 14) },
  { id: "demo-task-3", title: "Conferir o DAS e organizar comprovantes", tag: "Alta", when: "Sex", done: false, category: "Finanças", due_at: dateTimeOffset(2, 11) },
  { id: "demo-task-4", title: "Preparar a dinâmica do encontro de adolescentes", tag: "Média", when: "Amanhã", done: false, category: "Pessoal", due_at: dateTimeOffset(1, 18) },
];
const demoHabits: Habit[] = [
  { id: "demo-habit-1", title: "Beber água", done: true, icon: "droplets" },
  { id: "demo-habit-2", title: "Ler 20 minutos", done: true, icon: "book-open" },
  { id: "demo-habit-3", title: "Movimentar o corpo", done: false, icon: "activity" },
  { id: "demo-habit-4", title: "Cuidar da mente", done: false, icon: "heart" },
  { id: "demo-habit-5", title: "Planejar o dia", done: true, icon: "calendar-check" },
  { id: "demo-habit-6", title: "Treino curto", done: false, icon: "fitness" },
  { id: "demo-habit-7", title: "Ler um trecho da Bíblia", done: false, icon: "book" },
];
const demoEvents: EventRow[] = [
  { id: "demo-event-1", title: "Bloco de criação — sem notificações", category: "Trabalho", starts_at: dateTimeOffset(0, 15) },
  { id: "demo-event-2", title: "Conexão com adolescentes", category: "Ministério", starts_at: dateTimeOffset(1, 19) },
  { id: "demo-event-3", title: "Revisão de projetos e próximos passos", category: "Trabalho", starts_at: dateTimeOffset(2, 10) },
  { id: "demo-event-4", title: "Corrida leve no parque", category: "Saúde", starts_at: dateTimeOffset(4, 9) },
];
const demoFinances: FinanceRow[] = [
  { id: "demo-finance-1", title: "Contas fixas — exemplo", kind: "saida", category: "Contas fixas", amount: 2139, occurred_on: todayISO() },
  { id: "demo-finance-2", title: "Mercado — exemplo", kind: "saida", category: "Mercado", amount: 557, occurred_on: todayISO() },
  { id: "demo-finance-3", title: "Saúde — exemplo", kind: "saida", category: "Saúde", amount: 240, occurred_on: todayISO() },
  { id: "demo-finance-4", title: "Outros — exemplo", kind: "saida", category: "Outros", amount: 623, occurred_on: todayISO() },
  { id: "demo-finance-5", title: "Entrada de cliente — exemplo", kind: "entrada", category: "Clientes", amount: 3200, occurred_on: todayISO() },
];
const demoGoals: GoalRow[] = [
  { id: "demo-goal-1", title: "Ler 24 livros de literatura e ensaio", area: "Estudos", progress: 50, next_action: "Ler 10 páginas antes de dormir.", target_date: isoOffset(365), period: "annual" },
  { id: "demo-goal-2", title: "Deixar o portfólio redondo", area: "Trabalho", progress: 45, next_action: "Escolher os três projetos que melhor representam meu trabalho.", target_date: isoOffset(20), period: "monthly" },
  { id: "demo-goal-3", title: "Correr duas vezes na semana", area: "Saúde", progress: 50, next_action: "Separar roupa e tênis hoje à noite.", target_date: isoOffset(4), period: "weekly" },
  { id: "demo-goal-4", title: "Estruturar o portal profissional", area: "Trabalho", progress: 25, next_action: "Mapear a jornada do cliente.", target_date: isoOffset(180), period: "semiannual" },
];
const demoJournal: JournalRow[] = [
  { id: "demo-note-1", title: "Uma ideia para destravar a semana", body: "Organizar o que está aberto e escolher uma prioridade por vez. Exemplo de diário.", mood: "Focado", entry_date: todayISO(), kind: "diario" },
  { id: "demo-note-2", title: "Referência para guardar", body: "Observar como contraste e espaçamento criam hierarquia sem encher a tela. Exemplo.", mood: "Criativo", entry_date: isoOffset(-1), kind: "diario" },
];
const demoStudies: StudyRow[] = [
  { id: "demo-study-1", title: "Tipografia e hierarquia visual", kind: "Estudo", status: "Em andamento", progress: 65 },
  { id: "demo-study-2", title: "Branding para marcas culturais", kind: "Curso", status: "Pendente", progress: 20 },
  { id: "demo-study-3", title: "Criativamente", kind: "Leitura", status: "Em andamento", progress: 40 },
];
const demoProjects: ProjectRow[] = [
  { id: "demo-project-1", title: "Pacote mensal de conteúdo", client: "Casa Contra · exemplo", status: "Em andamento", due_date: isoOffset(6) },
  { id: "demo-project-2", title: "Apresentação comercial", client: "Reolo Studio · exemplo", status: "Em espera", due_date: isoOffset(4) },
];
const demoWorkouts: WorkoutRow[] = [
  { id: "demo-workout-1", workout_date: isoOffset(-1), activity: "Corrida leve no parque", duration_minutes: 25, intensity: "Moderada", notes: "Exemplo de registro." },
  { id: "demo-workout-2", workout_date: isoOffset(-3), activity: "Treino com halteres", duration_minutes: 35, intensity: "Intensa", notes: "Exemplo de registro." },
];
const demoNutritionLogs: NutritionLogRow[] = [];
const demoMediaItems: MediaItemRow[] = [
  { id: "demo-media-1", title: "Perfect Days", media_type: "Filme", status: "Quero conferir", notes: "Exemplo de item salvo.", created_at: new Date().toISOString() },
  { id: "demo-media-2", title: "Criativamente", media_type: "Livro", status: "Em andamento", notes: "Exemplo de leitura.", created_at: new Date().toISOString() },
];
const weekdays = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const moodOptions = [
  { value: 1, label: "Muito mal", emoji: "😞" },
  { value: 2, label: "Mal", emoji: "🙁" },
  { value: 3, label: "Neutro", emoji: "😐" },
  { value: 4, label: "Bem", emoji: "🙂" },
  { value: 5, label: "Ótimo", emoji: "😄" },
] as const;

const dailyInspirations = [
  { kind: "Música", text: "Andar com fé eu vou.", source: "Gilberto Gil · Andar com Fé" },
  { kind: "Livro", text: "O essencial é invisível aos olhos.", source: "O Pequeno Príncipe · Antoine de Saint-Exupéry" },
  { kind: "Filme", text: "Faça ou não faça. Não existe tentar.", source: "Star Wars: O Império Contra-Ataca" },
  { kind: "Pensador", text: "A jornada de mil milhas começa com um passo.", source: "Lao-Tsé" },
  { kind: "Personalidade", text: "Faça o melhor que puder até saber mais. Depois, quando souber mais, faça melhor.", source: "Maya Angelou" },
  { kind: "Música", text: "Quem acredita sempre alcança.", source: "Mais Uma Vez · Renato Russo e Flávio Venturini" },
  { kind: "Livro", text: "Tudo vale a pena quando a alma não é pequena.", source: "Mensagem · Fernando Pessoa" },
  { kind: "Filme", text: "Carpe diem. Aproveite o dia.", source: "Sociedade dos Poetas Mortos" },
  { kind: "Pensador", text: "Não ousamos porque as coisas são difíceis; elas são difíceis porque não ousamos.", source: "Sêneca" },
  { kind: "Personalidade", text: "Apesar de tudo, ainda acredito na bondade humana.", source: "Anne Frank · Diário" },
  { kind: "Música", text: "É melhor ser alegre que ser triste.", source: "Samba da Bênção · Vinicius de Moraes e Baden Powell" },
  { kind: "Livro", text: "Só se vê bem com o coração.", source: "O Pequeno Príncipe · Antoine de Saint-Exupéry" },
  { kind: "Filme", text: "Continue a nadar.", source: "Procurando Nemo" },
  { kind: "Pensador", text: "Concentre energia no que depende de você; solte o resto.", source: "Ideia estoica associada a Epicteto · paráfrase" },
  { kind: "Personalidade", text: "O que não me mata me fortalece.", source: "Friedrich Nietzsche" },
  { kind: "Música", text: "Mas é claro que o sol vai voltar amanhã.", source: "Mais Uma Vez · Renato Russo e Flávio Venturini" },
  { kind: "Livro", text: "Tu te tornas responsável para sempre por aquilo que cativas.", source: "O Pequeno Príncipe · Antoine de Saint-Exupéry" },
  { kind: "Filme", text: "Ao infinito e além!", source: "Toy Story" },
  { kind: "Pensador", text: "A virtude cresce quando é praticada.", source: "Reflexão inspirada na ética de Aristóteles" },
] as const;

const getDailyInspiration = () => {
  const [year, month, day] = todayISO().split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  return dailyInspirations[((dayNumber % dailyInspirations.length) + dailyInspirations.length) % dailyInspirations.length];
};

const parseBRL = (value: string): number | null => {
  const raw = String(value ?? "").trim();
  if (!raw || /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(raw)) return null;
  const negativeParens = /^\(.*\)$/.test(raw);
  let normalized = raw.replace(/R\$/gi, "").replace(/\s/g, "").replace(/[^\d,.-]/g, "");
  if (!normalized || !/\d/.test(normalized)) return null;
  if (normalized.includes(",")) normalized = normalized.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(normalized)) normalized = normalized.replace(/\./g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? (negativeParens ? -Math.abs(parsed) : parsed) : null;
};

const findSheetMoney = (rows: string[][], labelPattern: RegExp): number | null => {
  for (const row of rows) {
    for (let colIndex = 0; colIndex < row.length; colIndex++) {
      const label = String(row[colIndex] || "").trim();
      if (!label || !labelPattern.test(normalizeSheetText(label))) continue;
      // A KPI is valid only when it has an explicit currency in its label or a numeric value
      // in the immediately adjacent cell. Never search down into unrelated rows.
      if (/R\$/i.test(label)) {
        const inline = parseBRL(label);
        if (inline !== null) return inline;
      }
      const adjacent = String(row[colIndex + 1] || "").trim();
      if (!adjacent) continue;
      const amount = parseBRL(adjacent);
      if (amount !== null) return amount;
    }
  }
  return null;
};

const normalizeSheetText = (value: string) => String(value || "")
  .toLocaleLowerCase("pt-BR")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim();

const parseSheetDate = (value: string): string | null => {
  const raw = String(value || "").trim();
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return iso[1] + "-" + iso[2].padStart(2, "0") + "-" + iso[3].padStart(2, "0");
  const br = raw.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/);
  if (br) return br[3] + "-" + br[2].padStart(2, "0") + "-" + br[1].padStart(2, "0");
  return null;
};

const parseMonthKey = (value: string): string | null => {
  const raw = String(value || "").trim();
  const asDate = parseSheetDate(raw);
  if (asDate) return asDate.slice(0, 7);
  const normalized = normalizeSheetText(raw).replace(/\bde\b/g, "").replace(/\s+/g, " ").trim();
  const match = normalized.match(/^([a-z]{3,9})\s+(\d{4})$/);
  if (!match) return null;
  const months: Record<string, string> = {
    jan:"01", january:"01", fev:"02", feb:"02", february:"02",
    mar:"03", march:"03", abr:"04", apr:"04", april:"04",
    mai:"05", may:"05", jun:"06", june:"06", jul:"07", july:"07",
    ago:"08", aug:"08", august:"08", set:"09", sep:"09", september:"09",
    out:"10", oct:"10", october:"10", nov:"11", november:"11",
    dez:"12", dec:"12", december:"12",
  };
  const month = months[match[1]];
  return month ? match[2] + "-" + month : null;
};

const summarizeWithdrawalRows = (rows: string[][]): { monthlyLimit: number | null; withdrawals: number | null } => {
  if (!rows.length) return { monthlyLimit: null, withdrawals: null };
  const currentMonth = todayISO().slice(0, 7);
  let headerIndex = rows.findIndex((row) => {
    const values = row.map((cell) => normalizeSheetText(String(cell || "")));
    return values.some((value) => value === "mes" || value === "mês") &&
      values.some((value) => value.includes("retirada planejada")) &&
      values.some((value) => value.includes("transferido"));
  });
  if (headerIndex < 0) headerIndex = 1;
  const header = (rows[headerIndex] || []).map((cell) => normalizeSheetText(String(cell || "")));
  const monthCol = Math.max(0, header.findIndex((value) => value === "mes" || value === "mês"));
  const limitCol = header.findIndex((value) => value.includes("retirada planejada"));
  const transferredCol = header.findIndex((value) => value.includes("transferido"));
  if (limitCol < 0 || transferredCol < 0) return { monthlyLimit: null, withdrawals: null };
  for (const row of rows.slice(headerIndex + 1)) {
    if (parseMonthKey(String(row[monthCol] || "")) !== currentMonth) continue;
    return {
      monthlyLimit: parseBRL(String(row[limitCol] || "")),
      withdrawals: parseBRL(String(row[transferredCol] || "")) ?? 0,
    };
  }
  return { monthlyLimit: null, withdrawals: null };
};

const currentWeekStartISO = () => {
  const today = todayISO();
  const [year, month, day] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const monday = new Date(Date.UTC(year, month - 1, day - mondayOffset));
  return monday.getUTCFullYear() + "-" + String(monday.getUTCMonth() + 1).padStart(2, "0") + "-" + String(monday.getUTCDate()).padStart(2, "0");
};

const extractWeeklyExpenses = (rows: string[][]): { expenses: SheetWeeklyExpense[]; tableFound: boolean } => {
  let headerIndex = -1;
  let columns = { date: -1, description: -1, category: -1, origin: -1, type: -1, amount: -1 };
  for (let index = 0; index < rows.length; index++) {
    const header = (rows[index] || []).map((value) => normalizeSheetText(String(value || "")));
    const candidate = {
      date: header.findIndex((value) => /^(data|data do gasto|dia)$/.test(value)),
      description: header.findIndex((value) => /^(descricao|descricao do gasto|lancamento|gasto)$/.test(value)),
      category: header.findIndex((value) => /^categoria$/.test(value)),
      origin: header.findIndex((value) => /origem|conta/.test(value)),
      type: header.findIndex((value) => /tipo de movimentacao|^tipo$|movimentacao/.test(value)),
      amount: header.findIndex((value) => /^(valor|valor do gasto|total)$/.test(value)),
    };
    if (candidate.date >= 0 && candidate.description >= 0 && candidate.category >= 0 && candidate.amount >= 0) {
      headerIndex = index;
      columns = candidate;
      break;
    }
  }
  if (headerIndex < 0) return { expenses: [], tableFound: false };
  const weekStart = currentWeekStartISO();
  const today = todayISO();
  const expenses: SheetWeeklyExpense[] = [];
  for (const row of rows.slice(headerIndex + 1)) {
    const date = parseSheetDate(String(row[columns.date] || ""));
    const description = String(row[columns.description] || "").trim();
    const category = String(row[columns.category] || "Outros").trim() || "Outros";
    const type = columns.type >= 0 ? String(row[columns.type] || "").trim() : "";
    const origin = columns.origin >= 0 ? String(row[columns.origin] || "").trim() : "";
    const normalizedType = normalizeSheetText(type);
    const combined = normalizeSheetText(type + " " + description);
    const amountRaw = parseBRL(String(row[columns.amount] || ""));
    if (!date || !description || amountRaw === null || date < weekStart || date > today) continue;
    if (/transferencia|movimentacao interna|entre contas/.test(combined)) continue;
    if (/entrada|receita|recebimento|reembolso|credito/.test(normalizedType)) continue;
    if (normalizedType && !/saida|despesa|gasto|compra|pagamento|debito|cartao/.test(normalizedType)) continue;
    expenses.push({ date, description, category, origin, type, amount: Math.abs(amountRaw) });
  }
  expenses.sort((a, b) => b.date.localeCompare(a.date));
  return { expenses, tableFound: true };
};

const extractSheetLedger = (rows: string[][]): { transactions: SheetLedgerTransaction[]; tableFound: boolean } => {
  let headerIndex = -1;
  let columns = { date: -1, description: -1, category: -1, origin: -1, destination: -1, nature: -1, type: -1, amount: -1, meiConfirmed: -1 };
  for (let index = 0; index < rows.length; index++) {
    const header = (rows[index] || []).map((value) => normalizeSheetText(String(value || "")));
    const candidate = {
      date: header.findIndex((value) => /^(data|data da movimentacao|data do lancamento|data do gasto|dia)$/.test(value)),
      description: header.findIndex((value) => /^(descricao|descricao da movimentacao|descricao do lancamento|descricao do gasto|lancamento|historico|titulo|gasto)$/.test(value)),
      category: header.findIndex((value) => /^categoria$/.test(value)),
      origin: header.findIndex((value) => /^conta de origem$|^origem$|conta de origem|origem da movimentacao/.test(value)),
      destination: header.findIndex((value) => /^conta de destino$|^destino$|conta de destino|destino da movimentacao/.test(value)),
      nature: header.findIndex((value) => /^natureza$/.test(value)),
      type: header.findIndex((value) => /^(tipo|tipo de movimentacao|tipo de movimento|movimentacao)$/.test(value)),
      amount: header.findIndex((value) => /^(valor|valor da movimentacao|valor do lancamento|valor do gasto|total)$/.test(value)),
      meiConfirmed: header.findIndex((value) => /receita bruta mei/.test(value)),
    };
    // Require the actual ledger schema; a generic dashboard table must never masquerade as transactions.
    if (candidate.date >= 0 && candidate.description >= 0 && candidate.category >= 0 &&
        candidate.type >= 0 && candidate.nature >= 0 && candidate.amount >= 0) {
      headerIndex = index;
      columns = candidate;
      break;
    }
  }
  if (headerIndex < 0) return { transactions: [], tableFound: false };
  const transactions: SheetLedgerTransaction[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.slice(headerIndex + 1).entries()) {
    const date = parseSheetDate(String(row[columns.date] || ""));
    const title = String(row[columns.description] || "").trim();
    const category = String(row[columns.category] || "A classificar").trim() || "A classificar";
    const origin = columns.origin >= 0 ? String(row[columns.origin] || "").trim() : "";
    const destination = columns.destination >= 0 ? String(row[columns.destination] || "").trim() : "";
    const type = String(row[columns.type] || "").trim();
    const nature = String(row[columns.nature] || "A classificar").trim() || "A classificar";
    const meiConfirmed = columns.meiConfirmed >= 0 ? String(row[columns.meiConfirmed] || "").trim() : "";
    const amountRaw = parseBRL(String(row[columns.amount] || ""));
    if (!date || !title || amountRaw === null || amountRaw === 0) continue;
    const normalizedType = normalizeSheetText(type);
    const normalizedCategory = normalizeSheetText(category);
    const normalizedNature = normalizeSheetText(nature);
    if (/transferencia|movimentacao interna|entre contas/.test(normalizedType) ||
        /transferencia entre contas|transferencia entre contas proprias/.test(normalizedCategory)) continue;
    let kind: "entrada" | "saida" | null = null;
    if (/^(entrada|receita|recebimento|credito|rendimento|estorno|reembolso)/.test(normalizedType)) kind = "entrada";
    else if (/^(saida|despesa|gasto|compra|pagamento|debito)/.test(normalizedType)) kind = "saida";
    else if (amountRaw < 0) kind = "saida";
    if (!kind) continue;
    // A retirada PF is a cash movement, not an operating expense or business revenue.
    if (/retirada.*cpf|retirada para cpf/.test(normalizedCategory) && kind === "entrada") continue;
    const amount = Math.abs(amountRaw);
    const key = [date, normalizeSheetText(title), normalizedCategory, normalizeSheetText(origin), normalizeSheetText(destination), normalizedType, normalizedNature, amount.toFixed(2)].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    transactions.push({
      id: date + "-" + index + "-" + key,
      title, kind, category, amount, occurred_on: date, origin, destination, type, nature, meiConfirmed,
    });
  }
  transactions.sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
  return { transactions, tableFound: true };
};

const summarizeSheetFinance = (dashboardRows: string[][]): SheetFinanceSummary => {
  const pfAvailable = findSheetMoney(dashboardRows, /^saldo pf disponivel|^saldo pf atual$|^saldo pessoal disponivel$/);
  const revenue = findSheetMoney(dashboardRows, /^(faturamento profissional recebido|faturamento do mes|receita profissional recebida|receita bruta mei confirmada|faturamento profissional)$/);
  const withdrawals = findSheetMoney(dashboardRows, /^(retiradas pj.*cpf registradas no mes|retiradas cpf no mes|retiradas para cpf no mes|retiradas pj.*cpf)$/);
  const monthlyLimit = findSheetMoney(dashboardRows, /^(teto mensal planejado para retirada pj.*cpf|teto mensal orcado para retiradas cpf|teto de retirada mensal|retirada planejada)$/);
  const explicitAvailable = findSheetMoney(dashboardRows, /^(restante do teto planejado|restante do teto de retirada|disponivel para sacar do teto pf)$/);
  const weekly = extractWeeklyExpenses(dashboardRows);
  const weeklyFromRows = weekly.tableFound ? weekly.expenses.reduce((sum, item) => sum + item.amount, 0) : null;
  const weeklyExpense = findSheetMoney(dashboardRows, /^(gastos totais da semana|total de gastos da semana)$/) ?? weeklyFromRows;
  const monthlyExpense = findSheetMoney(dashboardRows, /^(gastos do mes|despesas do mes|despesas totais do mes|saidas de caixa do mes)$/);
  const availableToWithdraw = explicitAvailable !== null
    ? Math.max(0, explicitAvailable)
    : monthlyLimit !== null && withdrawals !== null
      ? Math.max(0, monthlyLimit - withdrawals)
      : null;
  return {
    pfAvailable, revenue, withdrawals, monthlyLimit, availableToWithdraw, monthlyExpense, weeklyExpense,
    weeklyExpenses: weekly.expenses, weeklyExpenseTableFound: weekly.tableFound,
  };
};

const moneyPrecise = (value: number) => new Intl.NumberFormat("pt-BR", {
  style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(value);

const homeEventDateLabel = (value: string) => {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
  const today = todayISO();
  const tomorrow = isoOffset(1);
  const time = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
  }).format(date);
  if (parts === today) return "Hoje, " + time;
  if (parts === tomorrow) return "Amanhã, " + time;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(date).replace(".", "");
};

export default function Page() {
  const [previewDemoMode, setPreviewDemoMode] = useState(false);
  const demoMode = !isSupabaseConfigured || previewDemoMode;
  const [active, setActive] = useState("Início");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hideHomeFinanceValue, setHideHomeFinanceValue] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("mente-do-reolo-sidebar-collapsed") === "true") setSidebarCollapsed(true);
      if (window.localStorage.getItem("mente-do-reolo-hide-home-finance-value") === "true") setHideHomeFinanceValue(true);
      if (demoMode) setMoodCheckinDone(window.localStorage.getItem(HOME_MOOD_CHECKIN_KEY) === todayISO());
      else setMoodCheckinDone(false);
    } catch {}
  }, [demoMode]);
  const [homeEditMode, setHomeEditMode] = useState(false);
  const [homeCardOrder, setHomeCardOrder] = useState<Record<string, string[]>>({});
  const [hiddenHomeCards, setHiddenHomeCards] = useState<string[]>(["spending"]);
  const [homeLayoutReady, setHomeLayoutReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [isError, setIsError] = useState(false);
  const [mood, setMood] = useState(3);
  const [moodCheckinDone, setMoodCheckinDone] = useState(false);
  const [moodSaving, setMoodSaving] = useState(false);
  const [stress, setStress] = useState(3);
  const [checkinNotes, setCheckinNotes] = useState("");
  const [tasks, setTasks] = useState<Task[]>(demoMode ? demoTasks : []);
  const [habits, setHabits] = useState<Habit[]>(demoMode ? demoHabits : []);
  const [habitLogs, setHabitLogs] = useState<HabitLogRow[]>([]);
  const [checkinHistory, setCheckinHistory] = useState<CheckinHistoryRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>(demoMode ? demoEvents : []);
  const [finances, setFinances] = useState<FinanceRow[]>(demoMode ? demoFinances : []);
  const [goals, setGoals] = useState<GoalRow[]>(demoMode ? demoGoals : []);
  const [journal, setJournal] = useState<JournalRow[]>(demoMode ? demoJournal : []);
  const [studies, setStudies] = useState<StudyRow[]>(demoMode ? demoStudies : []);
  const [projects, setProjects] = useState<ProjectRow[]>(demoMode ? demoProjects : []);
  const [workouts, setWorkouts] = useState<WorkoutRow[]>(demoMode ? demoWorkouts : []);
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLogRow[]>(demoMode ? demoNutritionLogs : []);
  const [mediaItems, setMediaItems] = useState<MediaItemRow[]>(demoMode ? demoMediaItems : []);
  const [homeGmail, setHomeGmail] = useState<HomeGmailData | null>(null);
  const [homeGmailError, setHomeGmailError] = useState("");
  const [homeSheet, setHomeSheet] = useState<HomeSheetData | null>(null);
  const [homeSheetError, setHomeSheetError] = useState("");
  const [homeAgenda, setHomeAgenda] = useState<HomeCalendarEvent[] | null>(null);
  const [homeAgendaError, setHomeAgendaError] = useState("");
  const [homeGoogleLoading, setHomeGoogleLoading] = useState(false);
  const [homeDashboardReload, setHomeDashboardReload] = useState(0);
  const [dataReloadKey, setDataReloadKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [composeDraft, setComposeDraft] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date(`${todayISO()}T12:00:00-03:00`));
  const [booksIndex, setBooksIndex] = useState(0);
  const [bookTab, setBookTab] = useState<"Livro" | "Série" | "Filme">("Livro");
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [localSaveReady, setLocalSaveReady] = useState(false);

  function loadDemoWorkspace() {
    setTasks(demoTasks);
    setHabits(demoHabits);
    setEvents(demoEvents);
    setFinances(demoFinances);
    setGoals(demoGoals);
    setJournal(demoJournal);
    setStudies(demoStudies);
    setProjects(demoProjects);
    setWorkouts(demoWorkouts);
    setNutritionLogs(demoNutritionLogs);
    setMediaItems(demoMediaItems);
    setMood(3);
    setStress(3);
    setCheckinNotes("");
    setLoadingData(false);
  }

  // A demonstração é exibida a quem ainda não entrou na conta; ela nunca grava no Supabase.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("showcase") !== "1" || !isPreviewShowcaseAllowed()) return;
    setPreviewDemoMode(true);
    setAuthReady(true);
    setUser(null);
    loadDemoWorkspace();
  }, []);

  // Enquanto o banco não é conectado, mantém os dados deste navegador entre visitas.
  useEffect(() => {
    if (!demoMode) return;
    try {
      const raw = window.localStorage.getItem("mente-do-reolo-showcase-v2");
      if (raw) {
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.tasks)) setTasks(saved.tasks);
        if (Array.isArray(saved.habits)) setHabits(saved.habits);
        if (Array.isArray(saved.events)) setEvents(saved.events);
        if (Array.isArray(saved.finances)) setFinances(saved.finances);
        if (Array.isArray(saved.goals)) setGoals(saved.goals);
        if (Array.isArray(saved.journal)) setJournal(saved.journal);
        if (Array.isArray(saved.studies)) setStudies(saved.studies);
        if (Array.isArray(saved.projects)) setProjects(saved.projects);
        if (Array.isArray(saved.workouts)) setWorkouts(saved.workouts);
        if (Array.isArray(saved.nutritionLogs)) setNutritionLogs(saved.nutritionLogs);
        if (Array.isArray(saved.mediaItems)) setMediaItems(saved.mediaItems);
        if (typeof saved.stressLevel === "number") setStress(Math.min(5, Math.max(1, saved.stressLevel)));
        if (typeof saved.checkinNotes === "string") setCheckinNotes(saved.checkinNotes);
        if (typeof saved.moodLevel === "number") setMood(Math.min(5, Math.max(1, saved.moodLevel)));
        else if (typeof saved.stress === "number") setMood(6 - Math.min(5, Math.max(1, saved.stress)));
      }
    } catch {
      // Se os dados locais estiverem inválidos, a central continua abrindo normalmente.
    }
    setLocalSaveReady(true);
  }, [demoMode]);

  useEffect(() => {
    if (!demoMode || !localSaveReady) return;
    try {
      window.localStorage.setItem("mente-do-reolo-showcase-v2", JSON.stringify({
        tasks, habits, events, finances, goals, journal, studies, projects, workouts, nutritionLogs, mediaItems, moodLevel: mood, stressLevel: stress, checkinNotes,
      }));
    } catch {
      // A central continua utilizável mesmo se o navegador bloquear o armazenamento.
    }
  }, [demoMode, localSaveReady, tasks, habits, events, finances, goals, journal, studies, projects, workouts, nutritionLogs, mediaItems, mood, stress, checkinNotes]);

  const classified = useMemo(() => classifyEntry(composeDraft), [composeDraft]);
  const openTasks = tasks.filter((task) => !task.done);
  const completedTasks = tasks.filter((task) => task.done);
  const taskCount = openTasks.length;
  const focusTask = openTasks.slice().sort((a, b) => {
    const dueA = a.due_at ? (Date.parse(a.due_at) || Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
    const dueB = b.due_at ? (Date.parse(b.due_at) || Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
    return dueA - dueB || (a.tag === "Alta" ? 0 : a.tag === "Média" ? 1 : 2) - (b.tag === "Alta" ? 0 : b.tag === "Média" ? 1 : 2);
  })[0] ?? null;
  const habitCount = habits.filter((habit) => habit.done).length;
  const expenses = finances.filter((item) => item.kind === "saida");
  const income = finances.filter((item) => item.kind === "entrada").reduce((sum, item) => sum + Number(item.amount), 0);
  const expenseTotal = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const categoryTotals = expenses.reduce<Record<string, number>>((totals, item) => {
    totals[item.category] = (totals[item.category] ?? 0) + Number(item.amount);
    return totals;
  }, {});
  const categories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const expenseColors = ["#df6c4d", "#6c88a7", "#c5a25c", "#b8b8b8", "#9989a9", "#b06f7c"];
  const maxCategory = Math.max(1, ...categories.map(([, value]) => value));
  const week = useMemo(() => {
    const [year, month, day] = todayISO().split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, day, 15));
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());
    return Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + index, 15)));
  }, []);
  const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());
  const books = demoMode
    ? [
        { title: "Pachinko", author: "Min Jin Lee", progress: 38, pages: "200/528", genre: "Ficção" },
        { title: "Criativamente", author: "365 ações para reconstruir a confiança criativa", progress: 24, pages: "88/365", genre: "Repertório" },
        { title: "Vivendo Compromisso", author: "Tony Zamba", progress: 70, pages: "105/150", genre: "Fé" },
      ]
    : studies.map((study) => ({ title: study.title, author: study.kind, progress: study.progress, pages: study.status, genre: "Estudos" }));
  const book = books.length ? books[((booksIndex % books.length) + books.length) % books.length] : null;

  function pushToast(text: string, error = false) {
    setNotice(text); setIsError(error);
    window.setTimeout(() => setNotice(""), 4000);
  }
  function openComposer(prefill = "") {
    setComposeDraft(prefill); setNotice(""); setAuthError(""); setShowComposer(true);
  }

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("showcase") === "1" && isPreviewShowcaseAllowed()) {
      setAuthReady(true);
      return;
    }
    if (!isSupabaseConfigured || !supabase) { setAuthReady(true); return; }
    const shouldOpenSignup = url.searchParams.get("criar-conta") === "1";
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setAuthError(error.message);
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (!sessionUser && shouldOpenSignup) setAuthMode("signup");
      setAuthReady(true);
    }).catch((error: unknown) => {
      if (alive) {
        setAuthError(error instanceof Error ? error.message : "Não consegui verificar sua sessão.");
        setAuthReady(true);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const status = url.searchParams.get("integration");
    if (!status) return;
    setActive("Ajustes");
    if (status === "google_connected") { setNotice("Autorização Google atualizada. Confira em Ajustes quais serviços estão conectados."); setIsError(false); }
    else if (status === "google_cancelled") { setNotice("A conexão com o Google foi cancelada."); setIsError(true); }
    else if (status === "google_account_mismatch") { setNotice("A conta Google escolhida é diferente da conta conectada antes. Use a mesma conta ou desconecte a conexão atual antes de trocar."); setIsError(true); }
    else if (status === "google_session_expired") { setNotice("Sua sessão expirou durante a conexão. Entre novamente e tente conectar."); setIsError(true); }
    else if (status === "google_setup_needed") { setNotice("Ainda falta configurar a autorização do Google Cloud."); setIsError(true); }
    else if (status === "calendar_synced") { const count = Number(url.searchParams.get("count") || "0"); setNotice(count + " compromissos do Google Agenda sincronizados com a Mente do Reolo."); setIsError(false); }
    else { setNotice("Não consegui concluir a conexão com o Google. Confira a configuração e tente novamente."); setIsError(true); }
    url.searchParams.delete("integration");
    url.searchParams.delete("count");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(HOME_LAYOUT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { order?: Record<string, string[]>; hidden?: string[] };
        if (parsed.order && typeof parsed.order === "object") setHomeCardOrder(parsed.order);
        if (Array.isArray(parsed.hidden)) setHiddenHomeCards(parsed.hidden.filter((item) => typeof item === "string"));
      }
    } catch {
      // A falha ao ler preferências locais não bloqueia o planner.
    } finally {
      setHomeLayoutReady(true);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      const modifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (modifier && key === "k") { event.preventDefault(); setShowComposer(false); setSearchQuery(""); setActive("Busca"); document.getElementById("global-toolbar-search")?.focus({ preventScroll: true }); return; }
      if (modifier && key === "n") { event.preventDefault(); setComposeDraft(""); setNotice(""); setAuthError(""); setShowComposer(true); return; }
      if (event.key === "Escape" && showComposer) { setShowComposer(false); return; }
      if (!editing && !modifier && event.key === "/") { event.preventDefault(); setSearchQuery(""); setActive("Busca"); document.getElementById("global-toolbar-search")?.focus({ preventScroll: true }); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showComposer]);

  useEffect(() => {
    if (!homeLayoutReady) return;
    try {
      window.localStorage.setItem(HOME_LAYOUT_KEY, JSON.stringify({ order: homeCardOrder, hidden: hiddenHomeCards }));
    } catch {
      // As preferências do layout são opcionais.
    }
  }, [homeLayoutReady, homeCardOrder, hiddenHomeCards]);

  const userId = user?.id;
  useEffect(() => {
    if (demoMode || !isSupabaseConfigured || !supabase || !userId) { setLoadingData(false); return; }
    const client = supabase;
    let alive = true;
    const load = async () => {
      setLoadingData(true);
      try {
        const [currentYear, currentMonthNumber] = todayISO().slice(0, 7).split("-").map(Number);
        const sixMonthStart = new Date(Date.UTC(currentYear, currentMonthNumber - 6, 1));
        const monthStart = sixMonthStart.getUTCFullYear() + "-" + String(sixMonthStart.getUTCMonth() + 1).padStart(2, "0") + "-01";
        const [taskRes, eventRes, habitRes, logRes, habitHistoryRes, goalRes, financeRes, projectRes, journalRes, studyRes, checkinRes, checkinHistoryRes, workoutRes, nutritionRes, mediaRes] = await Promise.all([
          client.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
          client.from("events").select("*").eq("user_id", userId).order("starts_at", { ascending: true }).limit(100),
          client.from("habits").select("*").eq("user_id", userId).eq("active", true).order("created_at", { ascending: true }).limit(30),
          client.from("habit_logs").select("*").eq("user_id", userId).eq("log_date", todayISO()),
          client.from("habit_logs").select("*").eq("user_id", userId).gte("log_date", monthStart).lte("log_date", todayISO()).order("log_date", { ascending: false }).limit(1000),
          client.from("goals").select("*").eq("user_id", userId).eq("active", true).order("updated_at", { ascending: false }).limit(30),
          client.from("finances").select("*").eq("user_id", userId).gte("occurred_on", monthStart).order("occurred_on", { ascending: false }).limit(300),
          client.from("projects").select("*").eq("user_id", userId).order("updated_at", { ascending: false }).limit(50),
          client.from("journal_entries").select("*").eq("user_id", userId).order("entry_date", { ascending: false }).limit(50),
          client.from("study_items").select("*").eq("user_id", userId).order("updated_at", { ascending: false }).limit(50),
          client.from("daily_checkins").select("*").eq("user_id", userId).eq("check_date", todayISO()).maybeSingle(),
          client.from("daily_checkins").select("check_date,mood_level,stress_level,notes").eq("user_id", userId).gte("check_date", monthStart).lte("check_date", todayISO()).order("check_date", { ascending: false }).limit(200),
          client.from("workout_sessions").select("*").eq("user_id", userId).order("workout_date", { ascending: false }).limit(100),
          client.from("nutrition_logs").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(300),
          client.from("media_items").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
        ]);
        if (!alive) return;
        const failed = [taskRes, eventRes, habitRes, logRes, habitHistoryRes, goalRes, financeRes, projectRes, journalRes, studyRes, workoutRes, nutritionRes, mediaRes, checkinHistoryRes].find((result) => result.error);
        if (failed?.error) throw failed.error;
        let taskRowsForState: any[] = [...((taskRes.data ?? []) as any[])];
        const recurringGroups = new Map<string, any[]>();
        for (const row of taskRowsForState) {
          if (row.recurrence_series_id && (row.recurrence_rule === "daily" || row.recurrence_rule === "weekdays")) {
            recurringGroups.set(String(row.recurrence_series_id), [...(recurringGroups.get(String(row.recurrence_series_id)) ?? []), row]);
          }
        }
        const missingOccurrences: Record<string, unknown>[] = [];
        const recurrenceToday = todayISO();
        for (const [seriesId, seriesRows] of recurringGroups) {
          const rule = seriesRows[0].recurrence_rule as RecurrenceRule;
          const storedStart = seriesRows.map((row) => String(row.recurrence_start_date || row.recurrence_date || recurrenceToday)).sort()[0];
          const rangeStart = storedStart > recurrenceToday ? storedStart : recurrenceToday;
          const knownDates = new Set(seriesRows.map((row) => String(row.recurrence_date || "")).filter(Boolean));
          const template = seriesRows.slice().sort((left, right) => String(right.updated_at || right.created_at || "").localeCompare(String(left.updated_at || left.created_at || "")))[0];
          for (const date of recurrenceDates(rangeStart, rule, 14)) {
            if (knownDates.has(date)) continue;
            knownDates.add(date);
            missingOccurrences.push({
              user_id: userId,
              title: template.title,
              category: template.category || "Trabalho",
              priority: template.priority || "Média",
              due_at: recurrenceDueAt(date, template.due_at),
              project_id: template.project_id ?? null,
              description: template.description ?? "",
              status: "A fazer",
              steps: Array.isArray(template.steps) ? template.steps.map((step: any) => ({ ...step, done: false })) : [],
              attachments: [],
              completed: false,
              recurrence_rule: rule,
              recurrence_series_id: seriesId,
              recurrence_date: date,
              recurrence_start_date: storedStart,
            });
          }
        }
        if (missingOccurrences.length) {
          const generated = await client.from("tasks").insert(missingOccurrences).select("*");
          if (!generated.error) {
            taskRowsForState = [...taskRowsForState, ...((generated.data ?? []) as any[])];
          } else if (generated.error.code === "23505") {
            const refreshedTasks = await client.from("tasks").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(500);
            if (!refreshedTasks.error) taskRowsForState = (refreshedTasks.data ?? []) as any[];
          } else {
            pushToast("Não consegui preparar as próximas ocorrências de uma rotina: " + generated.error.message, true);
          }
        }
        const doneHabitIds = new Set((logRes.data ?? []).filter((log: any) => log.completed).map((log: any) => log.habit_id));
        setHabitLogs((habitHistoryRes.data ?? []) as HabitLogRow[]);
        setCheckinHistory((checkinHistoryRes.data ?? []) as CheckinHistoryRow[]);
        setTasks(taskRowsForState.map(mapTaskRow));
        setEvents(eventRes.data ?? []);
        setHabits((habitRes.data ?? []).map((row: any) => ({ id: row.id, title: row.title, icon: row.icon ?? "sparkles", done: doneHabitIds.has(row.id), created_at: row.created_at })));
        setGoals(goalRes.data ?? []);
        setFinances(financeRes.data ?? []);
        setProjects(projectRes.data ?? []);
        setJournal(journalRes.data ?? []);
        setStudies(studyRes.data ?? []);
        setWorkouts(workoutRes.data ?? []);
        setNutritionLogs(nutritionRes.data ?? []);
        setMediaItems(mediaRes.data ?? []);
        if (!checkinRes.error && checkinRes.data) {
          setMoodCheckinDone(true);
          const storedMoodLabel = String(checkinRes.data.mood ?? "").toLocaleLowerCase("pt-BR");
          const storedMood = moodOptions.find((option) => option.label.toLocaleLowerCase("pt-BR") === storedMoodLabel);
          if (typeof checkinRes.data.mood_level === "number") setMood(checkinRes.data.mood_level);
          else if (storedMood) setMood(storedMood.value);
          else if (typeof checkinRes.data.stress_level === "number") setMood(6 - checkinRes.data.stress_level);
          if (typeof checkinRes.data.stress_level === "number") setStress(checkinRes.data.stress_level);
          if (typeof checkinRes.data.notes === "string") setCheckinNotes(checkinRes.data.notes);
        } else {
          setMoodCheckinDone(false);
        }
      } catch (error) {
        if (alive) pushToast(error instanceof Error ? error.message : "Não consegui carregar seus dados. Confira o schema do Supabase.", true);
      } finally {
        if (alive) setLoadingData(false);
      }
    };
    void load();
    return () => { alive = false; };
  }, [userId, demoMode, dataReloadKey]);

  // Atualiza automaticamente as telas abertas quando este usuário altera dados em outro dispositivo.
  useEffect(() => {
    if (demoMode || !isSupabaseConfigured || !supabase || !userId) return;
    const client = supabase;
    const tables = ["entries", "tasks", "events", "habits", "habit_logs", "goals", "finances", "projects", "journal_entries", "study_items", "daily_checkins", "workout_sessions", "nutrition_logs", "media_items"];
    let channel = client.channel("workspace-sync-" + userId);
    for (const table of tables) {
      channel = channel.on("postgres_changes", {
        event: "*", schema: "public", table, filter: "user_id=eq." + userId,
      }, () => setDataReloadKey((current) => current + 1));
    }
    channel.subscribe();
    return () => { void client.removeChannel(channel); };
  }, [userId, demoMode]);

  useEffect(() => {
    if (demoMode || !isSupabaseConfigured || !supabase || !userId) {
      setHomeGmail(null); setHomeGmailError("");
      setHomeSheet(null); setHomeSheetError("");
      setHomeAgenda(null); setHomeAgendaError("");
      setHomeGoogleLoading(false);
      return;
    }
    const client = supabase;
    let alive = true;
    const loadConnectedDashboard = async () => {
      setHomeGoogleLoading(true);
      setHomeGmailError(""); setHomeSheetError(""); setHomeAgendaError("");
      try {
        const { data, error } = await client.auth.getSession();
        const token = data.session?.access_token;
        if (error || !token) throw new Error("Sua sessão expirou. Entre novamente para carregar os dados conectados.");
        const headers = { Authorization: "Bearer " + token };
        const gmailQuery = "in:inbox newer_than:1d {is:unread is:important} -category:promotions -category:social -category:forums -in:spam -in:trash";
        const [gmailResponse, sheetResponse, agendaResponse] = await Promise.all([
          fetch("/api/integrations/google/gmail?query=" + encodeURIComponent(gmailQuery), { headers, cache: "no-store" }),
          fetch("/api/integrations/google/sheet", { headers, cache: "no-store" }),
          fetch("/api/integrations/google/calendar", { headers, cache: "no-store" }),
        ]);
        const [gmailData, sheetData, agendaData] = await Promise.all([
          gmailResponse.json().catch(() => ({})) as Promise<HomeGmailData>,
          sheetResponse.json().catch(() => ({})) as Promise<HomeSheetData>,
          agendaResponse.json().catch(() => ({})) as Promise<{ events?: HomeCalendarEvent[]; error?: string }>,
        ]);
        if (!alive) return;
        setHomeGmail(gmailResponse.ok ? gmailData : null);
        setHomeGmailError(gmailResponse.ok ? "" : (gmailData.error || "Não consegui consultar o Gmail."));
        setHomeSheet(sheetResponse.ok ? sheetData : null);
        setHomeSheetError(sheetResponse.ok ? "" : (sheetData.error || "Não consegui ler a planilha."));
        setHomeAgenda(agendaResponse.ok ? (agendaData.events || []) : null);
        setHomeAgendaError(agendaResponse.ok ? "" : (agendaData.error || "Não consegui consultar a Agenda."));
      } catch (error) {
        if (alive) {
          const message = error instanceof Error ? error.message : "Não consegui carregar as integrações.";
          setHomeGmailError(message); setHomeSheetError(message); setHomeAgendaError(message);
        }
      } finally {
        if (alive) setHomeGoogleLoading(false);
      }
    };
    void loadConnectedDashboard();
    return () => { alive = false; };
  }, [userId, homeDashboardReload, demoMode]);

  async function handleGoogleSignIn() {
    if (!supabase) {
      setAuthError("O login com Google ainda não está configurado no Supabase.");
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    setAuthMessage("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          scopes: "openid email profile",
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Não consegui iniciar o login com Google.";
      if (/unsupported provider|provider.*not enabled|google.*not enabled/i.test(message)) {
        setAuthError("O login Google está preparado no aplicativo, mas falta habilitar o provedor Google em Supabase → Authentication → Sign In / Providers.");
      } else {
        setAuthError(message);
      }
      setAuthBusy(false);
    }
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setAuthError("O Supabase ainda não está configurado."); return; }
    setAuthBusy(true); setAuthError(""); setAuthMessage("");
    try {
      if (authMode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
        if (error) throw error;
        setUser(data.user);
        setAuthMessage("Entrou. Carregando seus dados...");
      } else {
        const { data, error } = await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (data.session) {
          setUser(data.user);
          setAuthMessage("Conta criada. Bora organizar a casa.");
        } else {
          setAuthMessage("Conta criada! Confirme seu e-mail e depois entre por aqui.");
          setAuthMode("login");
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Não consegui autenticar agora.");
    } finally { setAuthBusy(false); }
  }

  function toggleSidebar() {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try { window.localStorage.setItem("mente-do-reolo-sidebar-collapsed", String(next)); } catch {}
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null); setActive("Início");
  }

  function moveHomeCard(groupKey: string, cardId: string, direction: -1 | 1) {
    const group = HOME_CARD_GROUPS.find((item) => item.key === groupKey);
    if (!group) return;
    setHomeCardOrder((current) => {
      const ids = [...(current[groupKey] ?? group.cards.map((card) => card.id))];
      const index = ids.indexOf(cardId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= ids.length) return current;
      [ids[index], ids[target]] = [ids[target], ids[index]];
      return { ...current, [groupKey]: ids };
    });
  }

  function toggleHomeCard(cardId: string) {
    setHiddenHomeCards((current) => current.includes(cardId) ? current.filter((id) => id !== cardId) : [...current, cardId]);
  }

  function restoreHomeLayout() {
    setHomeCardOrder({});
    // Prioriza foco, agenda, caixa de entrada e resumo PF; os gastos detalhados seguem disponíveis no editor.
    setHiddenHomeCards(["spending"]);
  }

  useEffect(() => {
    if (active !== "Início" || !homeLayoutReady) return;
    const attached: Array<{ element: HTMLElement; start: (event: DragEvent) => void; over: (event: DragEvent) => void; drop: (event: DragEvent) => void; end: () => void }> = [];
    HOME_CARD_GROUPS.forEach((group) => {
      const grid = document.querySelector<HTMLElement>("." + group.key);
      if (!grid) return;
      const elements = Array.from(grid.querySelectorAll<HTMLElement>("[data-home-card]"));
      const defaults = group.cards.map((card) => card.id);
      const saved = homeCardOrder[group.key] ?? defaults;
      const order = [...saved.filter((id) => defaults.includes(id)), ...defaults.filter((id) => !saved.includes(id))];
      elements.forEach((element) => {
        const id = element.dataset.homeCard;
        if (!id) return;
        const position = order.indexOf(id);
        const groupOffset: Record<string, number> = {
          "top-grid": 0,
          "middle-grid": 10,
          "home-highlights-grid": 20,
          "bottom-grid": 30,
          "lower-grid": 40,
        };
        element.style.order = String((groupOffset[group.key] ?? 100) + (position < 0 ? defaults.indexOf(id) : position));
        element.style.display = hiddenHomeCards.includes(id) || (id === "mood" && moodCheckinDone) ? "none" : "";
        element.draggable = homeEditMode;
        element.classList.toggle("home-card-editable", homeEditMode);
        const start = (event: DragEvent) => {
          if (!homeEditMode || !event.dataTransfer) return;
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", JSON.stringify({ group: group.key, id }));
          element.classList.add("home-card-dragging");
        };
        const over = (event: DragEvent) => {
          if (!homeEditMode) return;
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
          element.classList.add("home-card-drop-target");
        };
        const drop = (event: DragEvent) => {
          if (!homeEditMode) return;
          event.preventDefault();
          element.classList.remove("home-card-drop-target");
          try {
            const payload = JSON.parse(event.dataTransfer?.getData("text/plain") ?? "") as { group?: string; id?: string };
            if (!payload.id || payload.group !== group.key || payload.id === id) return;
            setHomeCardOrder((current) => {
              const ids = [...(current[group.key] ?? defaults)];
              const from = ids.indexOf(payload.id as string);
              const to = ids.indexOf(id);
              if (from < 0 || to < 0) return current;
              ids.splice(to, 0, ...ids.splice(from, 1));
              return { ...current, [group.key]: ids };
            });
          } catch {
            // Ignora um payload de arraste inválido.
          }
        };
        const end = () => {
          element.classList.remove("home-card-dragging", "home-card-drop-target");
        };
        element.addEventListener("dragstart", start);
        element.addEventListener("dragover", over);
        element.addEventListener("drop", drop);
        element.addEventListener("dragend", end);
        attached.push({ element, start, over, drop, end });
      });
    });
    return () => attached.forEach(({ element, start, over, drop, end }) => {
      element.removeEventListener("dragstart", start);
      element.removeEventListener("dragover", over);
      element.removeEventListener("drop", drop);
      element.removeEventListener("dragend", end);
      element.draggable = false;
      element.classList.remove("home-card-editable", "home-card-dragging", "home-card-drop-target");
    });
  }, [active, homeEditMode, homeCardOrder, hiddenHomeCards, homeLayoutReady, moodCheckinDone]);

  async function createPlannerEvent(entry: { title: string; category: string; starts_at: string; ends_at: string | null; notes: string | null }) {
    const title = entry.title.trim();
    if (!title) throw new Error("Dê um nome para o compromisso.");
    if (new Date(entry.ends_at ?? entry.starts_at).getTime() <= new Date(entry.starts_at).getTime()) {
      throw new Error("O término precisa ser depois do horário de início.");
    }
    if (demoMode) {
      setEvents((current) => [{ ...entry, id: "local-event-" + Date.now(), title }, ...current]);
      return;
    }
    if (!supabase || !user) throw new Error("Entre na sua conta para sincronizar o compromisso.");
    const { data, error } = await supabase.from("events").insert({
      user_id: user.id,
      title,
      category: entry.category || "Pessoal",
      starts_at: entry.starts_at,
      ends_at: entry.ends_at,
      notes: entry.notes,
    }).select("*").single();
    if (error) throw new Error(error.message);
    setEvents((current) => [{
      id: data.id, title: data.title, category: data.category, starts_at: data.starts_at,
      ends_at: data.ends_at, notes: data.notes,
    }, ...current]);
  }

  async function createPlannerTask(draft: PlannerTaskDraft) {
    const title = draft.title.trim();
    if (!title) throw new Error("Escreva um título para a tarefa.");
    const rule = draft.recurrence_rule === "daily" || draft.recurrence_rule === "weekdays" ? draft.recurrence_rule : null;
    const startDate = saoPauloDateKey(draft.due_at) || todayISO();
    const seriesId = rule ? crypto.randomUUID() : null;
    const dates = rule ? recurrenceDates(startDate, rule, 14) : [startDate];
    const now = new Date().toISOString();
    const rows = dates.map((date, index) => ({
      id: demoMode ? "local-task-" + Date.now() + "-" + index : undefined,
      title,
      category: draft.category || "Pessoal",
      priority: draft.tag,
      due_at: rule ? recurrenceDueAt(date, draft.due_at) : draft.due_at,
      project_id: draft.project_id || null,
      description: draft.description || "",
      status: index === 0 ? draft.status || "A fazer" : "A fazer",
      steps: (draft.steps || []).map((step) => ({ ...step, done: index === 0 ? Boolean(step.done) : false })),
      attachments: [],
      completed: index === 0 && draft.status === "Concluída",
      recurrence_rule: rule,
      recurrence_series_id: seriesId,
      recurrence_date: rule ? date : null,
      recurrence_start_date: rule ? startDate : null,
      created_at: now,
      updated_at: now,
    }));
    if (demoMode) {
      setTasks((current) => [...rows.map((row) => ({
        ...row,
        id: row.id as string,
        tag: row.priority,
        when: whenLabel(row.due_at),
        done: Boolean(row.completed),
      })) as Task[], ...current]);
      if (rule) pushToast("Rotina criada: " + (rule === "daily" ? "todos os dias" : "dias úteis") + ". Já preparei as próximas ocorrências.");
      return;
    }
    if (!supabase || !user) throw new Error("Entre na sua conta para sincronizar a tarefa.");
    const payload = rows.map(({ id: _id, created_at: _created, updated_at: _updated, ...row }) => ({
      user_id: user.id,
      ...row,
    }));
    const { data, error } = await supabase.from("tasks").insert(payload).select("*");
    if (error) throw new Error(error.message);
    const createdTasks = (data ?? []).map(mapTaskRow);
    setTasks((current) => [...createdTasks, ...current]);
    if (rule) pushToast("Rotina criada: " + (rule === "daily" ? "todos os dias" : "dias úteis") + ". Já preparei as próximas ocorrências.");
  }

  async function updatePlannerTask(task: Task, updates: PlannerTaskUpdates) {
    const nextDueAt = "due_at" in updates ? updates.due_at ?? null : task.due_at ?? null;
    if (demoMode) {
      setTasks((current) => current.map((item) => item.id === task.id ? {
        ...item,
        ...updates,
        due_at: nextDueAt,
        when: whenLabel(nextDueAt),
        status: updates.status ?? item.status ?? (item.done ? "Concluída" : "A fazer"),
        done: updates.status ? updates.status === "Concluída" : item.done,
        recurrence_rule: updates.recurrence_rule ?? item.recurrence_rule ?? null,
      } : item));
      return;
    }
    if (!supabase || !user) throw new Error("Entre na sua conta para atualizar a tarefa.");
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if ("title" in updates) payload.title = updates.title?.trim();
    if ("category" in updates) payload.category = updates.category;
    if ("tag" in updates) payload.priority = updates.tag;
    if ("due_at" in updates) payload.due_at = updates.due_at ?? null;
    if ("project_id" in updates) payload.project_id = updates.project_id ?? null;
    if ("description" in updates) payload.description = updates.description ?? "";
    if ("status" in updates) payload.status = updates.status ?? "A fazer";
    if ("steps" in updates) payload.steps = updates.steps ?? [];
    if ("attachments" in updates) payload.attachments = updates.attachments ?? [];
    if ("recurrence_rule" in updates) payload.recurrence_rule = updates.recurrence_rule ?? null;
    const { data, error } = await supabase.from("tasks").update(payload).eq("id", task.id).eq("user_id", user.id).select("*").single();
    if (error) throw new Error(error.message);
    setTasks((current) => current.map((item) => item.id === task.id ? mapTaskRow(data) : item));
  }

  async function toggleTask(task: Task) {
    if (demoMode) {
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: !item.done, status: !item.done ? "Concluída" : "A fazer", when: !item.done ? "Feita" : item.when } : item));
      pushToast(task.done ? "Tarefa reaberta." : "Boa! Tarefa concluída.");
      return;
    }
    if (!supabase || !user) return;
    setSaving(true);
    const { error } = await supabase.from("tasks").update({ completed: !task.done, status: !task.done ? "Concluída" : "A fazer" }).eq("id", task.id).eq("user_id", user.id);
    setSaving(false);
    if (error) { pushToast(error.message, true); return; }
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: !item.done, status: !item.done ? "Concluída" : "A fazer", when: !item.done ? "Feita" : whenLabel(item.due_at) } : item));
  }

  async function toggleHabit(habit: Habit) {
    const nextDone = !habit.done;
    const today = todayISO();
    const updateMonthlyHistory = () => setHabitLogs((current) => nextDone
      ? [...current.filter((log) => !(String(log.habit_id) === String(habit.id) && log.log_date === today)), { habit_id: habit.id, log_date: today, completed: true }]
      : current.filter((log) => !(String(log.habit_id) === String(habit.id) && log.log_date === today)));
    if (demoMode) {
      setHabits((current) => current.map((item) => item.id === habit.id ? { ...item, done: nextDone } : item));
      updateMonthlyHistory();
      pushToast(habit.done ? "Hábito desmarcado." : "Hábito marcado. Boa!");
      return;
    }
    if (!supabase || !user) return;
    setSaving(true);
    const result = habit.done
      ? await supabase.from("habit_logs").delete().eq("habit_id", habit.id).eq("user_id", user.id).eq("log_date", today)
      : await supabase.from("habit_logs").upsert({ habit_id: habit.id, user_id: user.id, log_date: today, completed: true }, { onConflict: "habit_id,log_date" });
    setSaving(false);
    if (result.error) { pushToast(result.error.message, true); return; }
    setHabits((current) => current.map((item) => item.id === habit.id ? { ...item, done: nextDone } : item));
    updateMonthlyHistory();
  }

  async function repairSpreadsheetFormulas(): Promise<void> {
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para atualizar a planilha.");
    const { data, error } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (error || !token) throw new Error("Sua sessão expirou. Entre novamente para atualizar a planilha.");
    const response = await fetch("/api/integrations/google/sheet", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "repairPersonalSheetFormulas" }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({})) as { error?: string; message?: string; updatedCells?: number };
    if (!response.ok) {
      const detail = result.error || "Não consegui atualizar a planilha.";
      if (/insufficient authentication scopes|insufficient permission|insufficient permissions|forbidden/i.test(detail)) {
        throw new Error("Para permitir a correção automática, reconecte o Google em Ajustes e aceite a permissão de edição da planilha.");
      }
      throw new Error(detail);
    }
    if (result.updatedCells) pushToast("Planilha PF atualizada: " + result.updatedCells + " fórmulas agora consideram lançamentos até a linha 1000.");
    else pushToast(result.message || "A planilha já estava atualizada.");
    setHomeDashboardReload((current) => current + 1);
  }

  function updateMood(level: number) {
    setMood(Math.min(5, Math.max(1, Math.round(level))));
  }

  async function saveMoodCheckin() {
    if (moodSaving) return;
    const safeMood = Math.min(5, Math.max(1, Math.round(mood)));
    const today = todayISO();
    setMoodSaving(true);
    try {
      if (demoMode) {
        try { window.localStorage.setItem(HOME_MOOD_CHECKIN_KEY, today); } catch {}
      } else {
        const client = supabase;
        if (!client || !user) throw new Error("Entre na sua conta para salvar o check-in.");
        const { error } = await client.from("daily_checkins").upsert({
          user_id: user.id,
          check_date: today,
          mood_level: safeMood,
          mood: moodOptions[safeMood - 1].label,
        }, { onConflict: "user_id,check_date" });
        if (error) throw error;
      }
      setCheckinHistory((current) => {
        const previous = current.find((item) => item.check_date === today);
        return [...current.filter((item) => item.check_date !== today), {
          check_date: today,
          mood_level: safeMood,
          stress_level: previous?.stress_level ?? null,
          notes: previous?.notes ?? null,
        }];
      });
      setMoodCheckinDone(true);
      pushToast("Check-in salvo. A Home foi reorganizada automaticamente.");
    } catch (error) {
      pushToast("Não consegui salvar o check-in: " + (error instanceof Error ? error.message : "tente novamente."), true);
    } finally {
      setMoodSaving(false);
    }
  }

  async function routeCapture() {
    const raw = composeDraft.trim();
    if (!raw || !cleanCaptureTitle(raw)) { pushToast("Escreve a tarefa, ideia ou compromisso depois do rótulo.", true); return; }
    const parsed = classifyEntry(raw);
    if (parsed.kind === "inespecifico") { pushToast(parsed.reason, true); return; }
    const title = cleanCaptureTitle(raw) || raw;
    const amount = parseAmount(raw);
    const dateTime = parseDateTime(raw);

    if (parsed.kind === "financa" && amount === null) {
      pushToast("Entendi que é financeiro. Qual foi o valor? Ex.: “Paguei R$ 80 no mercado”.", true); return;
    }
    if (parsed.kind === "agenda" && !dateTime) {
      pushToast("Entendi que é um compromisso. Me diga o dia e o horário, tipo “amanhã às 15h”.", true); return;
    }

    setSaving(true);
    try {
      if (demoMode) {
        const demoId = Date.now();
        if (parsed.kind === "tarefa") {
          const dueAt = dateTime?.toISOString() ?? null;
          const priority: Task["tag"] = /urgente|importante|hoje|prazo apertado/i.test(raw) ? "Alta" : /quando der|sem pressa/i.test(raw) ? "Baixa" : "Média";
          setTasks((current) => [{ id: demoId, title, tag: priority, when: whenLabel(dueAt), done: false, due_at: dueAt, created_at: new Date().toISOString(), category: /casa/i.test(raw) ? "Casa" : /estudo|curso|livro/i.test(raw) ? "Estudos" : /cliente|branding|identidade|reolo/i.test(raw) ? "Reolo Studio" : "Pessoal", description: "", status: "A fazer", steps: [], attachments: [] }, ...current]);
        } else if (parsed.kind === "agenda") {
          setEvents((current) => [{ id: demoId, title, category: /ministério|embaixada|igreja/i.test(raw) ? "Ministério" : "Pessoal", starts_at: dateTime!.toISOString() }, ...current]);
        } else if (parsed.kind === "financa") {
          const kind = /recebi|reembolso|entrou|entrada/i.test(raw) ? "entrada" : "saida";
          const category = /mercado|feira|supermercado/i.test(raw) ? "Mercado" : /aluguel|luz|água|internet|conta/i.test(raw) ? "Contas fixas" : /saúde|farmácia|médico/i.test(raw) ? "Saúde" : "Outros";
          setFinances((current) => [{ id: demoId, title, kind, category, amount: amount!, occurred_on: todayISO(), notes: raw }, ...current]);
        } else if (parsed.kind === "meta") {
          setGoals((current) => [{ id: demoId, title, area: /saúde|treino|correr/i.test(raw) ? "Saúde" : "Pessoal", progress: 0, next_action: "Definir o próximo passo." }, ...current]);
        } else if (parsed.kind === "habito") {
          setHabits((current) => [{ id: demoId, title, done: false, icon: "sparkles" }, ...current]);
        } else if (parsed.kind === "estudo") {
          setStudies((current) => [{ id: demoId, title, kind: /curso/i.test(raw) ? "Curso" : /livro|ler/i.test(raw) ? "Leitura" : "Estudo", status: "Pendente", progress: 0 }, ...current]);
        } else if (parsed.kind === "projeto") {
          const client = ["Casa Contra", "Bulb Hub", "Considere Feito"].find((name) => raw.toLowerCase().includes(name.toLowerCase())) ?? "Projeto pessoal";
          setProjects((current) => [{ id: demoId, title, client, status: "Em andamento" }, ...current]);
        } else {
          setJournal((current) => [{ id: demoId, title: title.slice(0, 90), body: raw, entry_date: todayISO(), kind: parsed.kind }, ...current]);
        }
      } else {
        if (!supabase || !user) throw new Error("Entre para salvar seus registros.");
        let table = "";
        let payload: Record<string, unknown> = { user_id: user.id };
        if (parsed.kind === "tarefa") {
          table = "tasks";
          payload = { ...payload, title, category: /casa/i.test(raw) ? "Casa" : /estudo|curso|livro/i.test(raw) ? "Estudos" : /cliente|branding|identidade|reolo/i.test(raw) ? "Reolo Studio" : "Pessoal", priority: /urgente|importante|prazo apertado/i.test(raw) ? "Alta" : /quando der|sem pressa/i.test(raw) ? "Baixa" : "Média", due_at: dateTime?.toISOString() ?? null };
        } else if (parsed.kind === "agenda") {
          table = "events";
          payload = { ...payload, title, category: /ministério|embaixada|igreja/i.test(raw) ? "Ministério" : "Pessoal", starts_at: dateTime!.toISOString(), notes: raw };
        } else if (parsed.kind === "financa") {
          table = "finances";
          payload = { ...payload, title, kind: /recebi|reembolso|entrou|entrada/i.test(raw) ? "entrada" : "saida", category: /mercado|feira|supermercado/i.test(raw) ? "Mercado" : /aluguel|luz|água|internet|conta/i.test(raw) ? "Contas fixas" : /saúde|farmácia|médico/i.test(raw) ? "Saúde" : "Outros", amount, occurred_on: todayISO(), notes: raw };
        } else if (parsed.kind === "meta") {
          table = "goals";
          payload = { ...payload, title, area: /saúde|treino|correr/i.test(raw) ? "Saúde" : "Pessoal", next_action: "Definir o próximo passo." };
        } else if (parsed.kind === "habito") {
          table = "habits";
          payload = { ...payload, title, icon: /água|agua/i.test(raw) ? "droplets" : /ler|livro|bíblia|biblia/i.test(raw) ? "book" : /treino|correr|movimento/i.test(raw) ? "fitness" : "sparkles", active: true };
        } else if (parsed.kind === "estudo") {
          table = "study_items";
          payload = { ...payload, title, kind: /curso/i.test(raw) ? "Curso" : /livro|ler/i.test(raw) ? "Leitura" : "Estudo", status: "Pendente", progress: 0 };
        } else if (parsed.kind === "projeto") {
          table = "projects";
          payload = { ...payload, title, client: ["Casa Contra", "Bulb Hub", "Considere Feito"].find((name) => raw.toLowerCase().includes(name.toLowerCase())) ?? null, status: "Em andamento", notes: raw };
        } else {
          table = "journal_entries";
          payload = { ...payload, title: title.slice(0, 120), body: raw, entry_date: todayISO() };
        }
        const { data: saved, error } = await supabase.from(table).insert(payload).select("*").single();
        if (error) throw error;
        const normalizedKind = parsed.kind;
        const { error: historyError } = await supabase.from("entries").insert({ user_id: user.id, kind: normalizedKind, title, body: raw, details: { destination: parsed.label, table, record_id: saved.id } });
        if (historyError) pushToast("Salvei em " + parsed.label + ", mas não consegui registrar o histórico de captura.", true);

        if (table === "tasks") setTasks((current) => [{ id: saved.id, title: saved.title, tag: saved.priority, when: whenLabel(saved.due_at), done: saved.completed, due_at: saved.due_at, category: saved.category, created_at: saved.created_at, description: saved.description ?? "", status: (saved.status || (saved.completed ? "Concluída" : "A fazer")) as PlannerTaskStatus, steps: Array.isArray(saved.steps) ? saved.steps : [], attachments: Array.isArray(saved.attachments) ? saved.attachments : [] }, ...current]);
        if (table === "events") setEvents((current) => [saved as EventRow, ...current]);
        if (table === "finances") setFinances((current) => [saved as FinanceRow, ...current]);
        if (table === "goals") setGoals((current) => [saved as GoalRow, ...current]);
        if (table === "habits") setHabits((current) => [{ id: saved.id, title: saved.title, icon: saved.icon, done: false }, ...current]);
        if (table === "study_items") setStudies((current) => [saved as StudyRow, ...current]);
        if (table === "projects") setProjects((current) => [saved as ProjectRow, ...current]);
        if (table === "journal_entries") setJournal((current) => [{ ...saved, kind: normalizedKind } as JournalRow, ...current]);
      }
      pushToast("Boa! Salvei em " + parsed.label + ".");
      setComposeDraft("");
      setShowComposer(false);
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Não consegui salvar. Confira a conexão com o Supabase.", true);
    } finally { setSaving(false); }
  }

  async function saveWellnessCheckin(values: { mood: number; stress: number; notes: string }): Promise<void> {
    const safeMood = Math.min(5, Math.max(1, Math.round(values.mood)));
    const safeStress = Math.min(5, Math.max(1, Math.round(values.stress)));
    const today = todayISO();
    if (demoMode) {
      setMood(safeMood); setStress(safeStress); setCheckinNotes(values.notes);
      try { window.localStorage.setItem(HOME_MOOD_CHECKIN_KEY, today); } catch {}
      setMoodCheckinDone(true);
      setCheckinHistory((current) => [...current.filter((item) => item.check_date !== today), { check_date: today, mood_level: safeMood, stress_level: safeStress, notes: values.notes }]);
      return;
    }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para salvar o check-in.");
    const { error } = await client.from("daily_checkins").upsert({
      user_id: user.id, check_date: todayISO(), mood_level: safeMood,
      mood: moodOptions[safeMood - 1].label, stress_level: safeStress, notes: values.notes.trim() || null,
    }, { onConflict: "user_id,check_date" });
    if (error) throw error;
    setMood(safeMood); setStress(safeStress); setCheckinNotes(values.notes);
    setMoodCheckinDone(true);
    setCheckinHistory((current) => [...current.filter((item) => item.check_date !== today), { check_date: today, mood_level: safeMood, stress_level: safeStress, notes: values.notes }]);
  }

  async function createWorkout(entry: { activity: string; workout_date: string; duration_minutes: number; intensity: WorkoutRow["intensity"]; notes: string | null }): Promise<void> {
    if (demoMode) { setWorkouts((current) => [{ ...entry, id: "local-workout-" + Date.now(), created_at: new Date().toISOString() }, ...current]); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para salvar o treino.");
    const { data, error } = await client.from("workout_sessions").insert({ ...entry, user_id: user.id }).select("*").single();
    if (error) throw error;
    setWorkouts((current) => [data as WorkoutRow, ...current]);
  }

  async function deleteWorkout(id: string | number): Promise<void> {
    if (demoMode) { setWorkouts((current) => current.filter((item) => item.id !== id)); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para remover o treino.");
    const { error } = await client.from("workout_sessions").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    setWorkouts((current) => current.filter((item) => item.id !== id));
  }

  async function createNutritionLog(entry: { log_date: string; entry_type: "meal" | "water"; meal_type: string; description: string; water_ml: number }): Promise<void> {
    if (demoMode) { setNutritionLogs((current) => [{ ...entry, id: "local-nutrition-" + Date.now(), created_at: new Date().toISOString() }, ...current]); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para salvar o registro alimentar.");
    const { data, error } = await client.from("nutrition_logs").insert({ ...entry, user_id: user.id }).select("*").single();
    if (error) throw error;
    setNutritionLogs((current) => [data as NutritionLogRow, ...current]);
  }

  async function createMediaItem(entry: { title: string; media_type: string; status: string; notes: string | null }): Promise<void> {
    if (demoMode) { setMediaItems((current) => [{ ...entry, id: "local-media-" + Date.now(), rating: null, created_at: new Date().toISOString() }, ...current]); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para salvar o item.");
    const { data, error } = await client.from("media_items").insert({ ...entry, user_id: user.id }).select("*").single();
    if (error) throw error;
    setMediaItems((current) => [data as MediaItemRow, ...current]);
  }

  async function updateMediaItem(id: string | number, updates: Partial<Pick<MediaItemRow, "status" | "rating" | "notes">>): Promise<void> {
    if (demoMode) { setMediaItems((current) => current.map((item) => item.id === id ? { ...item, ...updates } : item)); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para atualizar o item.");
    const { data, error } = await client.from("media_items").update(updates).eq("id", id).eq("user_id", user.id).select("*").single();
    if (error) throw error;
    setMediaItems((current) => current.map((item) => item.id === id ? data as MediaItemRow : item));
  }

  async function deleteMediaItem(id: string | number): Promise<void> {
    if (demoMode) { setMediaItems((current) => current.filter((item) => item.id !== id)); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para remover o item.");
    const { error } = await client.from("media_items").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    setMediaItems((current) => current.filter((item) => item.id !== id));
  }

  async function updateStudyItem(id: string | number, updates: Partial<Pick<StudyRow, "progress" | "status" | "notes">>): Promise<void> {
    if (demoMode) { setStudies((current) => current.map((item) => item.id === id ? { ...item, ...updates } : item)); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para atualizar o estudo.");
    const { data, error } = await client.from("study_items").update(updates).eq("id", id).eq("user_id", user.id).select("*").single();
    if (error) throw error;
    setStudies((current) => current.map((item) => item.id === id ? data as StudyRow : item));
  }

  async function updateProjectItem(id: string | number, updates: Partial<Pick<ProjectRow, "status" | "due_date" | "notes">>): Promise<void> {
    if (demoMode) { setProjects((current) => current.map((item) => item.id === id ? { ...item, ...updates } : item)); return; }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para atualizar o projeto.");
    const { data, error } = await client.from("projects").update(updates).eq("id", id).eq("user_id", user.id).select("*").single();
    if (error) throw error;
    setProjects((current) => current.map((item) => item.id === id ? data as ProjectRow : item));
  }

  async function createProjectItem(draft: {
    title: string;
    parent_project_id: string;
    client?: string | null;
    status: string;
    due_date?: string | null;
    notes?: string | null;
  }): Promise<void> {
    const title = draft.title.trim();
    if (!title) throw new Error("Dê um nome para o subprojeto.");
    const payload = {
      title,
      parent_project_id: draft.parent_project_id || null,
      client: draft.client?.trim() || null,
      status: draft.status || "Em andamento",
      due_date: draft.due_date || null,
      notes: draft.notes?.trim() || null,
    };
    if (demoMode) {
      const created: ProjectRow = {
        id: "local-project-" + Date.now().toString(36),
        ...payload,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setProjects((current) => [created, ...current]);
      return;
    }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para criar um subprojeto.");
    const { data, error } = await client.from("projects").insert({
      user_id: user.id,
      ...payload,
    }).select("*").single();
    if (error) throw new Error(error.message);
    setProjects((current) => [data as ProjectRow, ...current]);
  }

  async function resolveReminderTask(taskId: string | number): Promise<boolean> {
    const task = tasks.find((item) => String(item.id) === String(taskId));
    if (!task) return false;
    if (task.done) return true;
    if (demoMode) {
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: true, when: "Feita" } : item));
      return true;
    }
    if (!supabase || !user) return false;
    setSaving(true);
    const { error } = await supabase.from("tasks").update({ completed: true }).eq("id", task.id).eq("user_id", user.id);
    setSaving(false);
    if (error) {
      pushToast(error.message, true);
      return false;
    }
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: true, when: "Feita" } : item));
    return true;
  }

  async function resolveReminderProject(projectId: string | number): Promise<boolean> {
    const project = projects.find((item) => String(item.id) === String(projectId));
    if (!project) return false;
    if (/conclu[ií]d|finalizad|cancelad|done|complete/i.test(project.status)) return true;
    try {
      await updateProjectItem(project.id, { status: "Concluído" });
      return true;
    } catch (error) {
      pushToast(error instanceof Error ? error.message : "Não consegui concluir o projeto.", true);
      return false;
    }
  }

  async function createGoal(draft: GoalDraft): Promise<void> {
    const normalized = {
      title: draft.title.trim(),
      area: draft.area,
      period: draft.period,
      next_action: draft.next_action?.trim() || null,
      target_date: draft.target_date || null,
      progress: Math.max(0, Math.min(100, Math.round(draft.progress ?? 0))),
      active: true,
    };
    if (demoMode) {
      setGoals((current) => [{ ...normalized, id: "local-goal-" + Date.now() }, ...current]);
      return;
    }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para salvar essa meta.");
    const { data, error } = await client.from("goals").insert({ ...normalized, user_id: user.id }).select("*").single();
    if (error) throw error;
    setGoals((current) => [data as GoalRow, ...current]);
  }

  async function updateGoal(id: string | number, updates: GoalUpdate): Promise<void> {
    if (demoMode) {
      setGoals((current) => current.map((goal) => goal.id === id ? { ...goal, ...updates } : goal));
      return;
    }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para atualizar essa meta.");
    const { data, error } = await client.from("goals").update(updates).eq("id", id).eq("user_id", user.id).select("*").single();
    if (error) throw error;
    setGoals((current) => current.map((goal) => goal.id === id ? (data as GoalRow) : goal));
  }

  async function deleteGoal(id: string | number): Promise<void> {
    if (demoMode) {
      setGoals((current) => current.filter((goal) => goal.id !== id));
      return;
    }
    const client = supabase;
    if (!client || !user) throw new Error("Entre na sua conta para excluir essa meta.");
    const { error } = await client.from("goals").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    setGoals((current) => current.filter((goal) => goal.id !== id));
  }

  function addPrefillForPage() {
    const map: Record<string, string> = {
      Agenda: "Evento: ", Tarefas: "Tarefa: ", Metas: "Meta: ", Finanças: "Gasto: ",
      Saúde: "Hábito: ", Fitness: "Hábito: ", Nutrição: "Ideia: ", Casa: "Tarefa: ",
      Diário: "Ideia: ", Estudos: "Estudo: ", Carreira: "Projeto: ", Entretenimento: "Ideia: ",
    };
    openComposer(map[active] ?? "");
  }

  const filteredTasks = tasks.filter((task) => cleanTitle(task.title).toLowerCase().includes(searchQuery.toLowerCase()));
  const normalizedSearchQuery = normalizeSheetText(searchQuery.trim());
  const globalSearchResults = (() => {
    type Result = { id: string; title: string; detail: string; kind: string; destination: string; searchText: string };
    if (!normalizedSearchQuery) return [] as Result[];
    const records: Result[] = [
      ...tasks.map((x) => ({ id: `task-${x.id}`, title: cleanTitle(x.title), detail: x.category || x.when || "Sem categoria", kind: "Tarefa", destination: "Tarefas", searchText: `${x.tag} ${x.when} ${x.due_at || ""}` })),
      ...projects.map((x) => ({ id: `project-${x.id}`, title: cleanTitle(x.title), detail: [x.client, x.status].filter(Boolean).join(" · ") || "Projeto", kind: "Projeto", destination: "Projetos", searchText: `${x.client || ""} ${x.notes || ""} ${x.due_date || ""}` })),
      ...journal.map((x) => ({ id: `journal-${x.id}`, title: cleanTitle(x.title), detail: `${x.entry_date} · Diário`, kind: "Nota", destination: "Diário", searchText: `${x.body || ""} ${x.kind || ""}` })),
      ...goals.map((x) => ({ id: `goal-${x.id}`, title: cleanTitle(x.title), detail: `${x.area} · ${x.progress}% concluída`, kind: "Meta", destination: "Metas", searchText: `${x.next_action || ""} ${x.target_date || ""}` })),
      ...studies.map((x) => ({ id: `study-${x.id}`, title: cleanTitle(x.title), detail: `${x.kind} · ${x.status}`, kind: "Estudo", destination: "Estudos", searchText: x.notes || "" })),
      ...events.map((x) => ({ id: `event-${x.id}`, title: cleanTitle(x.title), detail: `${x.category} · ${x.starts_at}`, kind: "Compromisso", destination: "Agenda", searchText: x.notes || "" })),
      ...mediaItems.map((x) => ({ id: `media-${x.id}`, title: cleanTitle(x.title), detail: `${x.media_type} · ${x.status}`, kind: "Repertório", destination: "Entretenimento", searchText: x.notes || "" })),
    ];
    return records.filter((x) => normalizeSheetText(`${x.title} ${x.detail} ${x.kind} ${x.searchText}`).includes(normalizedSearchQuery)).slice(0, 40);
  })();
  const taskList = (items: Task[]) => items.map((task) => (
    <div key={task.id} className={`task-row ${task.done ? "done" : ""}`}>
      <button className={`check ${task.done ? "checked" : ""}`} onClick={() => void toggleTask(task)} aria-label={task.done ? "Reabrir tarefa" : "Concluir tarefa"} disabled={saving}>
        {task.done ? <Check size={12} /> : null}
      </button>
      <span className={`priority ${task.tag === "Alta" ? "high" : task.tag === "Média" ? "medium" : "low"}`}>{task.tag}</span>
      <button className="task-title" onClick={() => setActive("Tarefas")}>{cleanTitle(task.title)}</button>
      <span className="task-when">{task.done ? "Feita" : task.when}</span>
    </div>
  ));

  const globalSearchList = () => {
    if (!normalizedSearchQuery) return <div className="global-search-empty"><Search size={18}/><strong>Encontre qualquer coisa na sua central</strong><span>Busque tarefas, projetos, notas, metas, estudos, compromissos e repertório.</span></div>;
    if (globalSearchResults.length === 0) return <div className="global-search-empty"><Search size={18}/><strong>Nada encontrado para “{searchQuery.trim()}”</strong><span>Tente outro termo ou registre uma nova ideia pela captura rápida.</span><button type="button" className="secondary" onClick={() => openComposer(searchQuery.trim())}>Criar a partir da busca</button></div>;
    return <div className="global-search-results">{globalSearchResults.map((item) => <button type="button" className="global-search-result" key={item.id} onClick={() => setActive(item.destination)}><span className="global-search-result-kind">{item.kind}</span><span className="global-search-result-copy"><strong>{item.title}</strong><small>{item.detail}</small></span><ArrowUpRight size={15}/></button>)}</div>;
  };

  const moduleRows = () => {
    if (active === "Agenda") return <>{events.slice().sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).map((event) => <div className="module-row" key={event.id}><span className="module-icon"><CalendarDays size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(event.title)}</strong><small>{longDate(event.starts_at)} · {timeLabel(event.starts_at)} · {event.category}</small></div></div>)}{events.length===0&&<p className="empty-copy">Agenda vazia por enquanto. Adiciona um compromisso ou joga no chat.</p>}</>;
    if (active === "Tarefas") return <>{tasks.map((task) => <div key={task.id} className="module-row"><button className={`check ${task.done ? "checked" : ""}`} onClick={() => void toggleTask(task)}>{task.done&&<Check size={12}/>}</button><div className="module-row-copy"><strong className={task.done?"line-through":""}>{cleanTitle(task.title)}</strong><small>{task.category ?? "Pessoal"} · {task.done?"Concluída":task.when} · prioridade {task.tag.toLowerCase()}</small></div></div>)}{tasks.length===0&&<p className="empty-copy">Sem tarefas. Bora tirar a primeira da cabeça.</p>}</>;
    if (active === "Metas") return <>{goals.map((goal)=><div key={goal.id} className="module-row goal-module"><span className="module-icon"><Target size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(goal.title)}</strong><small>{goal.area} · {goal.progress}% · {goal.next_action??"Próxima ação pendente"}</small><div className="goal-progress"><span style={{width:goal.progress+"%"}}/></div></div></div>)}{goals.length===0&&<p className="empty-copy">Nenhuma meta registrada ainda.</p>}</>;
    if (active === "Finanças") return <><div className="finance-summary"><div><small>Entradas no mês</small><strong className="income-value">{money(income)}</strong></div><div><small>Saídas no mês</small><strong className="expense-value">{money(expenseTotal)}</strong></div><div><small>Saldo do período</small><strong>{money(income-expenseTotal)}</strong></div></div><section className="finance-detail-chart"><div className="finance-chart-heading"><div><span className="eyebrow">VISÃO DO MÊS</span><h3>Entradas e saídas</h3></div><span className="finance-chart-period">Mês atual</span></div><div className="finance-flow-bars"><div className="finance-flow-row"><span>Entradas</span><div className="finance-flow-track"><i className="finance-flow-income" style={{width:(Math.max(0,income,expenseTotal)?income/Math.max(1,income,expenseTotal)*100:0)+"%"}}/></div><strong>{money(income)}</strong></div><div className="finance-flow-row"><span>Saídas</span><div className="finance-flow-track"><i className="finance-flow-expense" style={{width:(Math.max(0,income,expenseTotal)?expenseTotal/Math.max(1,income,expenseTotal)*100:0)+"%"}}/></div><strong>{money(expenseTotal)}</strong></div></div><div className="finance-chart-heading finance-category-heading"><h3>Gastos por categoria</h3><span>{categories.length} categorias</span></div>{categories.length ? <div className="finance-category-bars">{categories.map(([category,value],index)=><div className="finance-category-row" key={category}><div className="finance-category-label"><span>{category||"Outros"}</span><strong>{money(value)}</strong></div><div className="finance-flow-track"><i style={{width:(value/maxCategory*100)+"%",background:expenseColors[index%expenseColors.length]}}/></div></div>)}</div> : <p className="empty-copy">Ainda não há saídas categorizadas neste mês.</p>}</section>{finances.map((item)=><div className="module-row" key={item.id}><span className="module-icon"><Wallet size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(item.title)}</strong><small>{item.category} · {shortDate(item.occurred_on)}</small></div><b className={item.kind==="entrada"?"income-value":"expense-value"}>{item.kind==="entrada"?"+":"−"}{money(item.amount)}</b></div>)}{finances.length===0&&<p className="empty-copy">Sem movimentações registradas neste mês.</p>}</>;
    if (active === "Diário") return <>{journal.map((entry)=><article key={entry.id} className="journal-module"><small>{shortDate(entry.entry_date)} {entry.mood?"· "+entry.mood:""}</small><h3>{cleanTitle(entry.title)}</h3><p>{entry.body}</p></article>)}{journal.length===0&&<p className="empty-copy">Guarda uma ideia aqui quando ela aparecer.</p>}</>;
    if (active === "Estudos") return <>{studies.map((study)=><div className="module-row" key={study.id}><span className="module-icon"><BookOpen size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(study.title)}</strong><small>{study.kind} · {study.status} · {study.progress}%</small><div className="goal-progress"><span style={{width:study.progress+"%"}}/></div></div></div>)}{studies.length===0&&<p className="empty-copy">Nenhum estudo ou leitura salvo ainda.</p>}</>;
    if (active === "Projetos") return <>{projects.map((project)=><div className="module-row" key={project.id}><span className="module-icon"><BriefcaseBusiness size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(project.title)}</strong><small>{project.client??"Projeto pessoal"} · {project.status} {project.due_date?"· "+shortDate(project.due_date):""}</small></div></div>)}{projects.length===0&&<p className="empty-copy">Ainda não tem projeto por aqui.</p>}</>;
    if (["Saúde","Fitness"].includes(active)) return <>{habits.map((habit)=><button key={habit.id} className="module-row module-row-button" onClick={()=>void toggleHabit(habit)}><span className="module-icon"><Heart size={17}/></span><div className="module-row-copy"><strong>{cleanTitle(habit.title)}</strong><small>{habit.done?"Feito hoje":"Pendente hoje"}</small></div><span className={habit.done?"habit-status-done":"habit-status"}>{habit.done?"Feito":"Marcar"}</span></button>)}{habits.length===0&&<p className="empty-copy">Começa com um hábito pequeno e possível de manter.</p>}</>;
    if (active === "Casa") {
      const houseTasks = tasks.filter((task)=>task.category==="Casa");
      return <>{houseTasks.map((task)=><div key={task.id} className="module-row"><div className="module-row-copy"><strong>{cleanTitle(task.title)}</strong><small>{task.done?"Feita":task.when}</small></div></div>)}{houseTasks.length===0&&<p className="empty-copy">Joga uma pendência de casa na captura rápida.</p>}</>;
    }
    if (active === "Nutrição") return <div className="module-empty"><Utensils size={24}/><h3>Comer bem sem complicar.</h3><p>Registra ideia de refeição, lista de mercado ou rotina alimentar pelo assistente. A área pode evoluir depois para planejamento semanal.</p><button className="primary" onClick={()=>openComposer("Ideia: refeição ou lista de mercado")}>Anotar ideia</button></div>;
    if (active === "Entretenimento") return <>{journal.filter((entry)=>/livro|filme|série|serie|música|musica|rolê|role|assistir|ver depois/i.test(entry.body+" "+entry.title)).map((entry)=><article key={entry.id} className="journal-module"><small>{shortDate(entry.entry_date)}</small><h3>{cleanTitle(entry.title)}</h3><p>{entry.body}</p></article>)}<div className="module-empty"><Film size={24}/><h3>Guardar pra depois.</h3><p>Filme, livro, música, rolê ou referência: joga aqui e a gente organiza.</p><button className="primary" onClick={()=>openComposer("Ideia: ") }>Guardar algo</button></div></>;
    return <IntegrationsPanel />;
  };

  if (isSupabaseConfigured && !authReady) {
    return <main className="auth-shell"><ThemeToggle /><div className="auth-panel"><div className="auth-mark"><Brain className="brand-brain-mark" size={24} strokeWidth={1.8} aria-hidden="true" /></div><h1>Preparando sua Mente</h1><p>Conferindo sua sessão com segurança.</p></div></main>;
  }
  if (isSupabaseConfigured && authReady && !user && !demoMode) {
    return <main className="auth-shell"><ThemeToggle /><form className="auth-panel" onSubmit={handleAuth}>
      <div className="auth-mark"><Brain className="brand-brain-mark" size={24} strokeWidth={1.8} aria-hidden="true" /></div><span className="eyebrow">MENTE DO REOLO</span>
      <h1>{authMode==="login"?"Bora voltar.":"Criar seu acesso."}</h1>
      <p>{authMode==="login"?"Entre com seu acesso pessoal. Cada conta tem seus próprios dados.":"Crie sua conta pessoal. Suas metas, tarefas, agenda, diário e registros ficam separados dos demais usuários."}</p>
      <button type="button" className="auth-google-button" onClick={() => void handleGoogleSignIn()} disabled={authBusy}>
        <span className="auth-google-mark" aria-hidden="true">G</span>
        {authBusy ? "Abrindo acesso seguro…" : "Continuar com Google"}
      </button>
      <div className="auth-divider"><span>ou use seu e-mail</span></div>
      <label>E-mail<input className="auth-input" type="email" autoComplete="email" value={authEmail} onChange={(e)=>setAuthEmail(e.target.value)} required placeholder="voce@exemplo.com"/></label>
      <label>Senha<input className="auth-input" type="password" autoComplete={authMode==="login"?"current-password":"new-password"} minLength={8} value={authPassword} onChange={(e)=>setAuthPassword(e.target.value)} required placeholder="Pelo menos 8 caracteres"/></label>
      {authError&&<div className="auth-error"><AlertCircle size={14}/>{authError}</div>}
      {authMessage&&<div className="auth-message">{authMessage}</div>}
      <button className="primary auth-submit" type="submit" disabled={authBusy}>{authBusy?"Só um instante…":authMode==="login"?"Entrar na minha central":"Criar conta pessoal"}</button>
      <button type="button" className="auth-switch" onClick={()=>{setAuthMode(authMode==="login"?"signup":"login");setAuthError("");setAuthMessage("");}}>{authMode==="login"?"Primeiro acesso? Criar conta":"Já tem conta? Entrar"}</button>
      <div className="auth-foot"><LockKeyhole size={13}/> Cada conta acessa apenas os próprios registros. Sua planilha Google não é compartilhada automaticamente; cada pessoa pode conectar a sua.</div>
    </form></main>;
  }

  const mainEvents = events.slice().sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
  const dayEvents = mainEvents.filter((event)=>new Date(event.starts_at).toDateString()===new Date().toDateString());
  const selectedEvents = mainEvents.filter((event)=>new Date(event.starts_at).toDateString()===selectedDate.toDateString());
  const expenseLegend = categories.slice(0,4);
  const bookFallbackTitle = book?.title ?? "Nenhuma leitura por enquanto";
  const monthBudget = demoMode ? 5450 : null;
  const sheetLedger = homeSheet?.ledgerRows?.length
    ? extractSheetLedger(homeSheet.ledgerRows)
    : { transactions: [] as SheetLedgerTransaction[], tableFound: false };
  const sheetLedgerTransactions = sheetLedger.transactions;
  const sheetLedgerTableFound = sheetLedger.tableFound;
  const currentMonth = todayISO().slice(0, 7);
  const monthLedgerTransactions = sheetLedgerTransactions.filter((item) => item.occurred_on.slice(0, 7) === currentMonth);
  const excludeFromExpenseTotals = (item: SheetLedgerTransaction) => {
    const category = normalizeSheetText(item.category);
    const type = normalizeSheetText(item.type);
    return /retirada|transferencia|reserva|investimento/.test(category) || /transferencia/.test(type);
  };
  const ledgerRevenue = monthLedgerTransactions
    .filter((item) => item.kind === "entrada" &&
      normalizeSheetText(item.nature) === "profissional" &&
      /^(entrada|receita|recebimento|credito)/.test(normalizeSheetText(item.type)) &&
      !/rendimento|estorno|reembolso/.test(normalizeSheetText(item.category)))
    .reduce((sum, item) => sum + item.amount, 0);
  const ledgerCashInflow = monthLedgerTransactions
    .filter((item) => item.kind === "entrada")
    .reduce((sum, item) => sum + item.amount, 0);
  const ledgerExpense = monthLedgerTransactions
    .filter((item) => item.kind === "saida" && !excludeFromExpenseTotals(item))
    .reduce((sum, item) => sum + item.amount, 0);
  const ledgerWithdrawals = monthLedgerTransactions
    .filter((item) => /retirada/.test(normalizeSheetText(item.category)))
    .reduce((sum, item) => sum + item.amount, 0);
  const weekStart = currentWeekStartISO();
  const today = todayISO();
  const ledgerWeeklyExpenses = sheetLedgerTransactions
    .filter((item) => item.kind === "saida" && item.occurred_on >= weekStart && item.occurred_on <= today && !excludeFromExpenseTotals(item))
    .map((item) => ({
      date: item.occurred_on,
      description: item.title,
      category: item.category,
      origin: item.origin,
      type: item.type,
      amount: item.amount,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const ledgerWeeklyExpenseTotal = ledgerWeeklyExpenses.reduce((sum, item) => sum + item.amount, 0);
  const sheetFinanceBase = homeSheet ? summarizeSheetFinance(homeSheet.dashboardRows ?? []) : null;
  const withdrawalTabSummary = summarizeWithdrawalRows(homeSheet?.withdrawalRows ?? []);
  const sheetFinance = sheetFinanceBase ? {
    ...sheetFinanceBase,
    revenue: sheetFinanceBase.revenue ?? (sheetLedgerTableFound ? ledgerRevenue : null),
    monthlyExpense: sheetFinanceBase.monthlyExpense ?? (sheetLedgerTableFound ? ledgerExpense : null),
    withdrawals: sheetFinanceBase.withdrawals ?? withdrawalTabSummary.withdrawals ?? (sheetLedgerTableFound ? ledgerWithdrawals : null),
    monthlyLimit: sheetFinanceBase.monthlyLimit ?? withdrawalTabSummary.monthlyLimit,
    availableToWithdraw: sheetFinanceBase.availableToWithdraw ??
      ((sheetFinanceBase.monthlyLimit ?? withdrawalTabSummary.monthlyLimit) !== null &&
       (sheetFinanceBase.withdrawals ?? withdrawalTabSummary.withdrawals ?? (sheetLedgerTableFound ? ledgerWithdrawals : null)) !== null
        ? Math.max(0,
            (sheetFinanceBase.monthlyLimit ?? withdrawalTabSummary.monthlyLimit ?? 0) -
            (sheetFinanceBase.withdrawals ?? withdrawalTabSummary.withdrawals ?? (sheetLedgerTableFound ? ledgerWithdrawals : null) ?? 0))
        : null),
    weeklyExpense: sheetLedgerTableFound ? ledgerWeeklyExpenseTotal : sheetFinanceBase.weeklyExpense,
    weeklyExpenses: sheetLedgerTableFound ? ledgerWeeklyExpenses : sheetFinanceBase.weeklyExpenses,
    weeklyExpenseTableFound: sheetLedgerTableFound || sheetFinanceBase.weeklyExpenseTableFound,
  } : null;
  
  const agendaSource: HomeCalendarEvent[] = homeAgenda ?? mainEvents;
  const nowForAgenda = Date.now();
  const nextWeekEnd = nowForAgenda + 7 * 24 * 60 * 60 * 1000;
  const upcomingHomeEvents = agendaSource
    .filter((event) => {
      const time = new Date(event.starts_at).getTime();
      return Number.isFinite(time) && time >= nowForAgenda && time <= nextWeekEnd;
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 4);
  const sheetFinanceMetrics = sheetFinance ? [
    ...(sheetFinance.pfAvailable !== null ? [{ key: "pfAvailable", label: "Saldo PF disponível", value: sheetFinance.pfAvailable }] : []),
    ...(sheetFinance.availableToWithdraw !== null ? [{ key: "availableToWithdraw", label: "Restante do teto planejado", value: sheetFinance.availableToWithdraw }] : []),
    ...(sheetFinance.monthlyLimit !== null ? [{ key: "monthlyLimit", label: "Teto planejado de retirada", value: sheetFinance.monthlyLimit }] : []),
    ...(sheetFinance.withdrawals !== null ? [{ key: "withdrawals", label: "Retiradas para CPF no mês", value: sheetFinance.withdrawals }] : []),
    ...(sheetFinance.weeklyExpense !== null ? [{ key: "weeklyExpense", label: "Gastos da semana", value: sheetFinance.weeklyExpense }] : []),
    ...(sheetFinance.monthlyExpense !== null ? [{ key: "monthlyExpense", label: "Saídas de caixa no mês", value: sheetFinance.monthlyExpense }] : []),
    ...(sheetFinance.revenue !== null ? [{ key: "revenue", label: "Faturamento profissional recebido", value: sheetFinance.revenue }] : []),
  ] : [];
  const homeFinanceMetrics = sheetFinance ? [
    ...(sheetFinance.pfAvailable !== null ? [{ key: "pfAvailable", label: "Saldo PF disponível", value: sheetFinance.pfAvailable }] : []),
    ...(sheetFinance.availableToWithdraw !== null ? [{ key: "availableToWithdraw", label: "Restante do teto", value: sheetFinance.availableToWithdraw }] : []),
    ...(sheetFinance.weeklyExpense !== null ? [{ key: "weeklyExpense", label: "Gastos da semana", value: sheetFinance.weeklyExpense }] : []),
  ] : [];
  const sheetWeeklyExpenses = sheetFinance?.weeklyExpenses ?? [];
  const sheetWeeklyExpenseTotal = sheetFinance?.weeklyExpense ?? null;
  const sheetWeeklyExpenseTableFound = sheetFinance?.weeklyExpenseTableFound ?? false;
  const sheetLedgerUnclassifiedCount = sheetLedgerTransactions.filter((item) => {
    const nature = normalizeSheetText(item.nature);
    return !["profissional", "pessoal", "mista"].includes(nature);
  }).length;
  const sheetDashboardAvailable = Boolean(homeSheet?.dashboardRows?.length);
  const sheetFinanceAdvice = (() => {
    if (!sheetFinance) return "Aguardo uma leitura válida da planilha para resumir os números. Nenhum saldo deve ser presumido.";
    const { pfAvailable, revenue, withdrawals, monthlyLimit, availableToWithdraw } = sheetFinance;
    if (withdrawals !== null && monthlyLimit !== null) {
      const remaining = monthlyLimit - withdrawals;
      if (remaining < 0) return "As retiradas registradas superam o teto planejado em " + moneyPrecise(Math.abs(remaining)) + ". O teto restante é R$ 0,00; isso não informa o saldo bancário.";
      return "Retiradas registradas: " + moneyPrecise(withdrawals) + " de um teto planejado de " + moneyPrecise(monthlyLimit) + ". Restam " + moneyPrecise(availableToWithdraw ?? remaining) + " dentro do plano. Confira o saldo real da conta antes de decidir uma nova retirada.";
    }
    if (availableToWithdraw !== null) return "Restam " + moneyPrecise(availableToWithdraw) + " dentro do teto planejado. Esse valor não é o saldo disponível na conta.";
    if (revenue !== null) return "Faturamento profissional recebido no período: " + moneyPrecise(revenue) + ". Faturamento não é lucro nem saldo bancário.";
    if (pfAvailable !== null) return "Saldo PF informado na planilha. Compare com o saldo atual do seu banco antes de tomar decisões.";
    return homeSheet?.dashboardError || "O saldo PF ainda não foi informado no Painel PF. Preencha o saldo bancário real; não calcule esse valor usando apenas receitas e despesas do mês.";
  })();

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="top-nav" aria-label="Navegação principal">
        <div className="sidebar-brand">
          <button type="button" className="brand-avatar" onClick={() => setActive("Início")} aria-label="Ir para o início" title="Mente do Reolo"><Brain className="brand-brain-mark" size={24} strokeWidth={1.8} aria-hidden="true" /></button>
          <div className="sidebar-brand-copy"><strong>Mente do Reolo</strong><span>Seu espaço, no seu ritmo</span></div>
          <button type="button" className="sidebar-collapse-toggle" onClick={toggleSidebar} aria-label={sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"} title={sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"} aria-expanded={!sidebarCollapsed} aria-controls="sidebar-navigation"><ChevronLeft size={15} /></button>
        </div>
        <div className="nav-track" id="sidebar-navigation">
          {navGroups.map((group, index) => (
            <div className="sidebar-nav-group" key={group.title || `repertorio-${index}`}>
              {group.title && <div className="sidebar-group-label">{group.title}</div>}
              {group.items.map(({label, value, icon: Icon}) => <button key={value} aria-current={active===value ? "page" : undefined} className={`nav-chip ${active===value ? "nav-chip-active" : ""}`} onClick={() => setActive(value)} title={label}><Icon size={16}/><span>{label}</span>{active===value && <span className="nav-active-indicator" />}</button>)}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button className="sidebar-capture" onClick={()=>openComposer()}><span className="sidebar-capture-icon"><Plus size={16}/></span><span><strong>Captura rápida</strong><small>Ctrl/⌘ N · Busca Ctrl/⌘ K</small></span><Search size={14}/></button>
          <div className="sidebar-footnote"><span className="sidebar-status-dot"/><span>Um passo de cada vez.</span><Sparkles size={13}/></div>
        </div>
      </aside>

      <main className={active === "Início" ? "dashboard dashboard-home" : "dashboard"}>
        <div className="dashboard-toolbar">
          <label className="global-command-search" htmlFor="global-toolbar-search">
            <Search size={17} aria-hidden="true" />
            <input
              id="global-toolbar-search"
              value={searchQuery}
              onFocus={() => setActive("Busca")}
              onChange={(event) => { setSearchQuery(event.target.value); if (active !== "Busca") setActive("Busca"); }}
              placeholder="Ir para qualquer lugar…"
              aria-label="Buscar em toda a central"
              autoComplete="off"
            />
            <kbd>Ctrl K</kbd>
          </label>
          <div className="dashboard-toolbar-actions">
            <span className="dashboard-toolbar-hint">Sua central, no seu ritmo</span>
            <ThemeToggle />
          </div>
        </div>
        {notice&&<div className={`toast-bar ${isError?"toast-error":""}`} role="status"><span>{notice}</span><button onClick={()=>setNotice("")} aria-label="Fechar aviso"><X size={13}/></button></div>}
        {demoMode&&<div className="demo-banner"><span className="demo-pill">MODO LOCAL</span><div><strong>Pronto pra usar neste aparelho.</strong><p>Suas alterações ficam salvas neste navegador. Para sincronizar celular e computador, conecte sua conta em Ajustes.</p></div><button onClick={()=>setActive("Ajustes")}>Configurar sincronização <ArrowRight size={13}/></button></div>}
        {!demoMode&&loadingData&&<div className="sync-line"><span/> Sincronizando seus dados…</div>}

        <NotificationsCenter
          tasks={tasks}
          events={events}
          projects={projects}
          googleEvents={homeAgenda ?? []}
          onNavigate={setActive}
          onResolveTask={resolveReminderTask}
          onResolveProject={resolveReminderProject}
        />

        {active==="Início" ? <>
          <section className="home-customize-bar">
            <div className="home-customize-copy"><span className="eyebrow">{todayLabel()}</span><strong>{greeting()}, Reolo.</strong><small>Qual é o próximo passo mais importante? Você não precisa resolver tudo de uma vez.</small></div>
            <div className="home-quick-actions">
              <button type="button" className="home-quick-action" onClick={() => openComposer()}><Plus size={16}/><span><strong>Nova tarefa</strong><small>Adicionar à lista</small></span></button>
              <button type="button" className="home-quick-action" onClick={() => { setActive("Hábitos"); }}><Check size={16}/><span><strong>Novo hábito</strong><small>Rotina e consistência</small></span></button>
              <button type="button" className="home-quick-action home-quick-action-quiet" onClick={() => openComposer("Ideia: ")}><Sparkles size={15}/><span><strong>Nova ideia</strong><small>Guardar um insight</small></span></button>
            </div>
          </section>
          <section className="top-grid">
            <article data-home-card="greeting" className="card greet-card">
              <div className="greet-head">
                <div className="greet-main-title"><span className="home-title-icon" aria-hidden="true"><House size={17}/></span><div><span className="eyebrow">VISÃO DE HOJE</span><h1>Seu dia<span>.</span></h1></div></div>
                <div className="greet-head-actions"><div className="date-box"><span>{todayLabel()}</span></div><button type="button" className="home-card-navigate" onClick={()=>setActive("Agenda")} aria-label="Abrir agenda do dia" title="Abrir agenda do dia"><ArrowUpRight size={14}/></button></div>
              </div>
              <div className="greet-intro">
                <p className="greet-text">Vamos com calma. <strong>Um passo de cada vez.</strong></p>
                <p className="greet-subtext">{taskCount === 0 ? "Sem pendências abertas. Aproveite o espaço para escolher com intenção." : `Você tem ${taskCount} ${taskCount === 1 ? "tarefa" : "tarefas"} em aberto. Escolha uma para começar.`}</p>
              </div>
              <div className="greet-stats" aria-label="Resumo de hoje">
                <div className="greet-stat"><strong>{taskCount}</strong><span>Em aberto</span></div>
                <div className="greet-stat"><strong>{dayEvents.length}</strong><span>Hoje na agenda</span></div>
                <div className="greet-stat"><strong>{habitCount}</strong><span>Hábitos feitos</span></div>
              </div>
              <div className="greet-focus-action">
                <div className="greet-focus-copy"><span>PRÓXIMA MELHOR AÇÃO</span><strong>{focusTask ? cleanTitle(focusTask.title) : "Você está livre para escolher o próximo passo."}</strong><small>{focusTask ? [focusTask.tag === "Alta" ? "Prioridade alta" : null, focusTask.due_at ? whenLabel(focusTask.due_at) : null].filter(Boolean).join(" · ") || "Tarefa em aberto" : "Nenhuma tarefa pendente"}</small></div>
                <button type="button" onClick={() => focusTask ? setActive("Tarefas") : openComposer("Tarefa: ")} aria-label={focusTask ? "Abrir tarefas" : "Criar tarefa"}>{focusTask ? <ArrowRight size={15}/> : <Plus size={15}/>}</button>
              </div>
              {(() => { const inspiration = getDailyInspiration(); return <div className="greet-inspiration">
                <span className="greet-inspiration-icon"><Sparkles size={16}/></span>
                <div className="greet-inspiration-copy">
                  <span className="greet-inspiration-label">Um lembrete para hoje</span>
                  <p>{inspiration.text}</p>
                  <small>{inspiration.source}</small>
                </div>
              </div>; })()}
            </article>

            <article data-home-card="habits" className="card habits-card">
              <div className="card-head">
                <div className="habit-card-title"><span className="home-title-icon" aria-hidden="true"><Activity size={17}/></span><div><strong>Hábitos</strong><span>{habitCount}/{habits.length} feitos hoje</span></div></div>
                <button type="button" className="home-card-navigate" onClick={()=>setActive("Saúde")} aria-label="Abrir saúde e hábitos" title="Abrir saúde e hábitos"><ArrowUpRight size={14}/></button>
              </div>
              <div className="habits-list">
                {habits.slice(-4).reverse().map((habit)=>{const Icon=iconForHabit(habit.icon);return <button type="button" key={habit.id} className={`habit-row ${habit.done ? "done" : ""}`} title={cleanTitle(habit.title)} aria-label={cleanTitle(habit.title)} onClick={()=>void toggleHabit(habit)} disabled={saving}>
                  <span className="habit-row-icon"><Icon size={16}/></span>
                  <span className="habit-row-label">{cleanTitle(habit.title)}</span>
                  <span className="habit-row-state" aria-label={habit.done ? "Feito hoje" : "Pendente"}>{habit.done ? <Check size={14}/> : <span aria-hidden="true"/>}</span>
                </button>;})}
                {habits.length===0&&<div className="habit-empty"><p>Nenhum hábito cadastrado ainda. Comece por algo pequeno.</p></div>}
              </div>
              <div className="habit-actions">
                <button type="button" className="habit-add-action" onClick={()=>openComposer("Hábito: ")}><Plus size={14}/>Novo hábito</button>
                {habits.length>4&&<button type="button" className="habit-more" onClick={()=>setActive("Saúde")}>Ver todos os {habits.length} hábitos <ArrowRight size={13}/></button>}
              </div>
            </article>

            <article data-home-card="mood" className="mood-card">
              <div className="mood-head">
                <div className="mood-title-group"><span className="home-title-icon" aria-hidden="true"><Heart size={17}/></span><div><strong>Mood</strong><p>Como você está hoje?</p></div></div>
                <div className="mood-head-actions"><span>{shortDate(new Date())}</span><button type="button" className="home-card-navigate" onClick={()=>setActive("Saúde")} aria-label="Abrir saúde" title="Abrir saúde"><ArrowUpRight size={14}/></button></div>
              </div>
              <div className="mood-current" aria-live="polite">
                <span className="mood-current-emoji" aria-hidden="true">{moodOptions[mood - 1].emoji}</span>
                <div><strong>{moodOptions[mood - 1].label}</strong><small>{mood}/5 · {mood <= 2 ? "Vá com calma hoje" : mood === 3 ? "Um dia de cada vez" : "Que bom!"}</small></div>
              </div>
              <div className="mood-slider-wrap">
                <input
                  className="mood-range"
                  aria-label="Seu humor hoje"
                  aria-valuetext={moodOptions[mood - 1].label}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={mood}
                  onChange={(event) => updateMood(Number(event.target.value))}
                />
                <div className="mood-scale-labels"><span>Pra baixo</span><span>Pra cima</span></div>
              </div>
              <div className="mood-options" role="group" aria-label="Escolher humor">
                {moodOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`mood-option ${mood === option.value ? "selected" : ""}`}
                    aria-pressed={mood === option.value}
                    onClick={() => updateMood(option.value)}
                    title={option.label}
                  >
                    <span aria-hidden="true">{option.emoji}</span><small>{option.label}</small>
                  </button>
                ))}
              </div>
              <div className="mood-foot"><span className="mood-save-dot" />Escolha uma opção e confirme para registrar seu dia.<span className="mood-foot-date">Hoje</span></div>
              <div className="mood-checkin-actions"><span>Depois de salvar, este card sai da Home por hoje.</span><button type="button" className="primary mood-checkin-save" onClick={() => void saveMoodCheckin()} disabled={moodSaving}><Check size={14}/>{moodSaving ? "Salvando…" : "Salvar check-in"}</button></div>
            </article>
          </section>

          <DailyBriefing
            tasks={tasks}
            projects={projects}
            events={events}
            googleEvents={homeAgenda ?? []}
            gmail={homeGmail}
            onNavigate={setActive}
          />

          <section className="home-highlights-grid" aria-label="Resumo conectado do dia">
            <article data-home-card="inbox" className="card home-panel home-mail-panel">
              <div className="home-panel-head">
                <div className="home-panel-title"><span className="home-panel-icon mail-icon"><Mail size={17}/></span><div><strong>Caixa de entrada</strong><small>Não lidos ou importantes · 24h</small></div></div>
                <div className="home-panel-head-actions"><button type="button" className="home-card-navigate" onClick={()=>setActive("Ajustes")} aria-label="Abrir integração do Gmail" title="Abrir integração do Gmail"><ArrowUpRight size={14}/></button><button className="home-panel-refresh" onClick={()=>setHomeDashboardReload((value)=>value+1)} aria-label="Atualizar e-mails, finanças e agenda" title="Atualizar resumo"><RefreshCw size={13}/></button></div>
              </div>
              {homeGoogleLoading&&!homeGmail&&!homeGmailError&&<p className="home-panel-muted">Buscando e-mails prioritários…</p>}
              {!homeGmail&&homeGmailError&&<div className="home-panel-empty"><p>{/conecte|conexão|connect|409/i.test(homeGmailError)?"Conecte sua conta Google em Ajustes para ver o resumo real da caixa de entrada.":homeGmailError}</p><button onClick={()=>setActive("Ajustes")}>Ver conexão do Gmail <ArrowRight size={12}/></button></div>}
              {!homeGmail&&!homeGmailError&&!homeGoogleLoading&&<div className="home-panel-empty"><p>Entre na central conectada ao Google para carregar os e-mails do dia.</p><button onClick={()=>setActive("Ajustes")}>Configurar Gmail <ArrowRight size={12}/></button></div>}
              {homeGmail&&<>
                <div className="home-mail-count"><strong>{homeGmail.totalEstimate ?? homeGmail.count ?? homeGmail.messages?.length ?? 0}</strong><span>e-mails prioritários nas últimas 24h</span></div>
                {(homeGmail.messages||[]).slice(0,3).map((message)=>(
                  <a className="home-mail-item" href={message.url} target="_blank" rel="noreferrer" key={message.id}>
                    <span className="home-mail-dot">{message.important?"!":message.unread?"●":"·"}</span>
                    <span className="home-mail-copy"><strong>{message.subject||"(sem assunto)"}</strong><small>{message.from}</small><p>{message.snippet||"Sem prévia disponível."}</p></span>
                    <span className="home-mail-time">{message.date?new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"}).format(new Date(message.date)):""}</span>
                  </a>
                ))}
                {(homeGmail.messages||[]).length===0&&<p className="home-panel-muted">Nenhum e-mail marcado como importante ou não lido nas últimas 24 horas. Promoções, redes sociais e spam ficam de fora.</p>}
                <div className="home-panel-foot"><span>Triagem do Gmail · somente consulta</span><button onClick={()=>setActive("Ajustes")}>Integração <ArrowRight size={12}/></button></div>
              </>}
            </article>

            <article data-home-card="finance" className="card home-panel home-finance-panel">
              <div className="home-panel-head">
                <div className="home-panel-title"><span className="home-panel-icon finance-icon"><Wallet size={17}/></span><div><strong>Resumo financeiro PF</strong><small>Saldo disponível, teto de retirada e gastos da semana</small></div></div>
                <div className="home-finance-actions">
                <button type="button" className="home-card-navigate" onClick={()=>setActive("Finanças")} aria-label="Abrir finanças" title="Abrir finanças"><ArrowUpRight size={14}/></button>
                <button className="home-panel-refresh" onClick={()=>{const next=!hideHomeFinanceValue;setHideHomeFinanceValue(next);try{window.localStorage.setItem("mente-do-reolo-hide-home-finance-value",String(next));}catch{}}} aria-label={hideHomeFinanceValue ? "Mostrar valores financeiros" : "Ocultar valores financeiros"} aria-pressed={hideHomeFinanceValue} title={hideHomeFinanceValue ? "Mostrar valores" : "Ocultar valores"}>{hideHomeFinanceValue ? <Eye size={14}/> : <EyeOff size={14}/>}</button>
                <button className="home-panel-refresh" onClick={()=>setHomeDashboardReload((value)=>value+1)} aria-label="Atualizar resumo financeiro" title="Atualizar resumo"><RefreshCw size={13}/></button>
                </div>
              </div>
              {homeGoogleLoading&&!homeSheet&&!homeSheetError&&<p className="home-panel-muted">Lendo os indicadores da planilha…</p>}
              {!homeSheet&&homeSheetError&&<div className="home-panel-empty"><p>{/conecte|conexão|connect|409/i.test(homeSheetError)?"Conecte o Google e salve a planilha financeira em Ajustes para ver seus números aqui.":homeSheetError}</p><button onClick={()=>setActive("Ajustes")}>Abrir ajustes financeiros <ArrowRight size={12}/></button></div>}
              {!homeSheet&&!homeSheetError&&!homeGoogleLoading&&<div className="home-panel-empty"><p>Ainda não há uma planilha financeira conectada nesta sessão.</p><button onClick={()=>setActive("Ajustes")}>Conectar planilha <ArrowRight size={12}/></button></div>}
              {homeSheet&&<>
                <div className="home-finance-metrics home-finance-overview-metrics">
                  {homeFinanceMetrics.map((metric)=><div className="home-finance-metric" key={metric.key}><span>{metric.label}</span><strong>{hideHomeFinanceValue ? "R$ ••••••" : moneyPrecise(metric.value)}</strong></div>)}
                </div>
                {!sheetLedgerTableFound && <p className="home-panel-muted">Não consegui identificar os cabeçalhos da aba Lançamentos. Por enquanto, os números manuais não representam a planilha completa.</p>}
                {sheetLedgerTableFound && sheetLedgerTransactions.length < 2 && <p className="home-panel-muted">A planilha foi lida, mas só encontrei {sheetLedgerTransactions.length} lançamento(s). Os totais ficam incompletos até importar/conferir o extrato.</p>}
                {sheetLedgerTableFound && sheetLedgerUnclassifiedCount > 0 && <p className="home-panel-muted">{sheetLedgerUnclassifiedCount} lançamento(s) sem natureza definida. Classifique como Profissional, Pessoal ou Mista.</p>}
                {sheetFinance?.pfAvailable === null && <p className="home-panel-muted">O saldo PF real ainda não foi informado. O restante do teto de retirada não representa dinheiro disponível na conta.</p>}
                {homeFinanceMetrics.length===0 && !sheetLedgerTableFound && <p className="home-panel-muted">{homeSheet?.dashboardError || "Confira a estrutura da planilha conectada em Ajustes."}</p>}
              </>}
            </article>

            <article data-home-card="upcoming" className="card home-panel home-agenda-panel">
              <div className="home-panel-head">
                <div className="home-panel-title"><span className="home-panel-icon agenda-icon"><CalendarDays size={17}/></span><div><strong>Próximos compromissos</strong><small>O que vem pela frente · 7 dias</small></div></div>
                <div className="home-panel-head-actions"><button type="button" className="home-card-navigate" onClick={()=>setActive("Agenda")} aria-label="Abrir agenda" title="Abrir agenda"><ArrowUpRight size={14}/></button><button className="home-panel-refresh" onClick={()=>setHomeDashboardReload((value)=>value+1)} aria-label="Atualizar agenda" title="Atualizar resumo"><RefreshCw size={13}/></button></div>
              </div>
              {homeGoogleLoading&&homeAgenda===null&&!homeAgendaError&&<p className="home-panel-muted">Conferindo os próximos dias…</p>}
              {homeAgendaError&&homeAgenda===null&&<p className="home-panel-note">{homeAgendaError} Vou mostrar os compromissos que já estão salvos na central.</p>}
              {upcomingHomeEvents.length>0&&<div className="home-agenda-list">
                {upcomingHomeEvents.map((event,index)=><div className="home-agenda-item" key={String(event.id)}>
                  <span className={"home-agenda-index "+(index===0?"next":"")}>{index===0?"→":String(index+1).padStart(2,"0")}</span>
                  <div className="home-agenda-copy"><strong>{event.title}</strong><small><Clock3 size={11}/>{homeEventDateLabel(event.starts_at)}</small>{(event.location||event.category)&&<small className="home-agenda-location">{event.location||event.category}</small>}</div>
                  {event.url&&<a className="home-agenda-open" href={event.url} target="_blank" rel="noreferrer" aria-label={"Abrir "+event.title}><ArrowUpRight size={13}/></a>}
                </div>)}
              </div>}
              {upcomingHomeEvents.length===0&&!homeGoogleLoading&&<div className="home-panel-empty"><p>Não encontrei compromissos nos próximos 7 dias. Bom espaço para planejar com calma.</p><button onClick={()=>setActive("Agenda")}>Abrir agenda <ArrowRight size={12}/></button></div>}
              {upcomingHomeEvents.length>0&&<div className="home-panel-foot"><span>{homeAgenda?"Google Agenda atualizado ao abrir":"Compromissos já salvos na central"}</span><button onClick={()=>setActive("Agenda")}>Abrir agenda <ArrowRight size={12}/></button></div>}
            </article>
          </section>

          <section className="middle-grid">
            <article data-home-card="spending" className="card expense-card">
              <div className="card-head compact"><div className="home-card-title"><span className="home-title-icon" aria-hidden="true"><WalletCards size={17}/></span><strong>Gastos do mês</strong></div><div className="expense-card-actions"><button type="button" className="home-card-navigate" onClick={()=>setActive("Finanças")} aria-label="Abrir finanças" title="Abrir finanças"><ArrowUpRight size={14}/></button><button onClick={()=>openComposer("Gasto: ")}><Plus size={11}/> Gasto</button></div></div>
              <div className="money-big">{moneyShort(expenseTotal)} <small>{monthBudget ? "/ "+monthBudget.toLocaleString("pt-BR") : ""}</small></div>
              <div className="expense-bar">{expenseLegend.map(([category,value],index)=><span key={category} style={{width:Math.max(2,value/Math.max(expenseTotal,1)*100)+"%",background:expenseColors[index%expenseColors.length]}} title={category}/>)}</div>
              <div className="expense-legend">{expenseLegend.map(([category,value],index)=><div key={category}><i style={{background:expenseColors[index%expenseColors.length]}}/><span>{category}<small>{moneyShort(value)}</small></span></div>)}</div>
              {expenses.length===0&&<p className="muted-small">Registra um gasto e esse bloco começa a fazer sentido.</p>}
              {!demoMode&&<p className="muted-small">Entradas registradas: {money(income)} · saldo do mês: {money(income-expenseTotal)}</p>}
            </article>

            <article data-home-card="tasks" className="card tasks-card">
              <div className="tasks-card-head">
                <div className="tasks-card-title">
                  <button type="button" className="task-circle" onClick={()=>setActive("Tarefas")} aria-label="Abrir tarefas"><ListTodo size={18}/></button>
                  <div><strong>Tarefas</strong><small>Seu próximo passo começa aqui</small></div>
                </div>
                <div className="tasks-card-head-actions">
                  <span className="tasks-open-count"><span className="tasks-open-dot" aria-hidden="true"/>{taskCount} {taskCount===1?"tarefa em aberto":"tarefas em aberto"}</span>
                  <div className="task-summary-tools">
                    <button type="button" onClick={()=>openComposer("Tarefa: ")} aria-label="Nova tarefa" title="Nova tarefa"><Plus size={14}/></button>
                    <button type="button" className="home-card-navigate" onClick={()=>setActive("Tarefas")} aria-label="Ver todas as tarefas" title="Ver todas as tarefas"><ArrowUpRight size={14}/></button>
                  </div>
                </div>
              </div>
              <div className="tasks-summary">
                <div className="task-tabs" role="group" aria-label="Filtrar tarefas">
                  <button type="button" className={!showAllTasks?"selected":""} aria-pressed={!showAllTasks} onClick={()=>setShowAllTasks(false)}>Em aberto</button>
                  <button type="button" className={showAllTasks?"selected":""} aria-pressed={showAllTasks} onClick={()=>setShowAllTasks(true)}>Todas</button>
                </div>
              </div>
              <div className="task-list">{taskList((showAllTasks?tasks:openTasks).slice(0,4))}{(showAllTasks?tasks:openTasks).length===0&&<p className="empty-inline">Tudo em dia por aqui. <button onClick={()=>openComposer("Tarefa: ")}>Adicionar tarefa</button></p>}</div>
              {(showAllTasks?tasks:openTasks).length>4&&<button className="view-more" onClick={()=>setActive("Tarefas")}>Ver todas as tarefas <ArrowRight size={13}/></button>}
            </article>
          </section>

          <section className="bottom-grid">
            <article data-home-card="reading" className="card reading-card">
              <div className="reading-card-header"><div className="home-card-title reading-card-heading"><span className="home-title-icon" aria-hidden="true"><BookOpen size={17}/></span><strong>Leitura e repertório</strong></div><button type="button" className="home-card-navigate" onClick={()=>setActive("Estudos")} aria-label="Abrir estudos" title="Abrir estudos"><ArrowUpRight size={14}/></button></div>
              <div className="segmented">{(["Livro","Série","Filme"] as const).map((tab)=><button key={tab} className={bookTab===tab?"active":""} onClick={()=>setBookTab(tab)}>{tab}</button>)}</div>
              <div className="reading-swap"><button aria-label="Anterior" onClick={()=>setBooksIndex((index)=>index-1)}><ChevronLeft size={13}/></button><span>•</span><button aria-label="Próximo" onClick={()=>setBooksIndex((index)=>index+1)}><ChevronRight size={13}/></button></div>
              <h3>{bookTab==="Livro"?bookFallbackTitle:bookTab==="Série"?"The Bear": "Perfect Days"}</h3>
              <p>{bookTab==="Livro"?(book?.author??"Adicione um item em Estudos"):bookTab==="Série"?"Comédia dramática":"Cinema · cotidiano"}</p>
              <div className="reading-details"><div className="reading-bar"><span style={{width:(book?.progress??0)+"%"}}/></div><div className="book-card"><span>{bookTab==="Livro"?(book?.title?.[0]??"＋"):bookTab==="Série"?"B":"日"}</span><small>{bookTab==="Livro"?(book?.title?.toUpperCase()??"SEM LEITURA"):bookTab.toUpperCase()}</small></div></div>
              <div className="reading-stats"><strong>{book?.pages??"—"}</strong><span>{book?.progress??0}%</span><span>{book?"em andamento":"sem registro"}</span></div><small className="genre">{book?.genre??"Registre sua próxima leitura nos Estudos"}</small>
            </article>

            <article data-home-card="goals" className="card goal-card">
              <div className="goal-head"><div className="goal-title-group"><span className="home-title-icon" aria-hidden="true"><Target size={17}/></span><div><span className="eyebrow">Foco do mês</span><h2>Metas de <em>{monthName}</em></h2></div></div><div className="goal-meta-top"><span>{goals.filter((goal)=>goal.progress>=100).length}/{goals.length} concluídas</span><button type="button" className="home-card-navigate" onClick={()=>setActive("Metas")} aria-label="Abrir metas" title="Abrir metas"><ArrowUpRight size={14}/></button></div></div>
              {goals[0]?<div className="featured-goal"><div className="goal-art"><span>✦</span><small>PLANO<br/>DO MÊS</small></div><div className="goal-detail"><div className="goal-meta"><span>◇ {goals[0].area}</span><small>{goals[0].target_date? "até "+shortDate(goals[0].target_date):"sem prazo"}</small></div><strong>{cleanTitle(goals[0].title)}</strong><div className="goal-progress"><span style={{width:goals[0].progress+"%"}}/></div><div className="goal-bottom"><span>➤ Próxima ação:</span><strong>{goals[0].next_action??"Escolher o próximo passo."}</strong></div></div></div>:<div className="empty-inline">Ainda não tem meta por aqui. <button onClick={()=>openComposer("Meta: ")}>Criar meta</button></div>}
              <button className="goal-add" onClick={()=>openComposer("Meta: ")}><Plus size={12}/> Nova meta</button>
            </article>

            <article data-home-card="calendar" className="card calendar-card">
              <div className="calendar-card-head"><div className="calendar-card-title"><span className="home-title-icon" aria-hidden="true"><CalendarDays size={17}/></span><strong>Calendário da semana</strong></div><div className="calendar-arrows"><button onClick={()=>{const prev=new Date(selectedDate);prev.setDate(prev.getDate()-7);setSelectedDate(prev);}} aria-label="Semana anterior"><ChevronLeft size={15}/></button><button onClick={()=>{const next=new Date(selectedDate);next.setDate(next.getDate()+7);setSelectedDate(next);}} aria-label="Próxima semana"><ChevronRight size={15}/></button><button type="button" className="home-card-navigate" onClick={()=>setActive("Agenda")} aria-label="Abrir agenda" title="Abrir agenda"><ArrowUpRight size={14}/></button></div></div>
              <div className="week-days">{week.map((date,index)=><button key={date.toISOString()} className={date.toDateString()===selectedDate.toDateString()?"selected":""} onClick={()=>setSelectedDate(date)}><small>{new Intl.DateTimeFormat("pt-BR",{month:"short",timeZone:"America/Sao_Paulo"}).format(date).replace(".","").toUpperCase()}</small><strong>{date.getDate()}</strong><span>{weekdays[date.getDay()]}</span><i className={events.some((event)=>new Date(event.starts_at).toDateString()===date.toDateString())?"event":""}/></button>)}</div>
              <div className="calendar-today"><div><strong>{selectedDate.toDateString()===new Date().toDateString()?"Hoje":longDate(selectedDate).split(" de ")[0]}</strong><span>{selectedEvents.length} compromissos</span></div><button className="add-block" onClick={()=>openComposer("Evento: ")}>+ Bloco</button><button className="agenda-link" onClick={()=>setActive("Agenda")}>Agenda <ArrowRight size={12}/></button></div>
              <div className="calendar-events">{selectedEvents.slice(0,2).map((event)=><div key={event.id}><Clock3 size={12}/><span>{timeLabel(event.starts_at)} · {cleanTitle(event.title)}</span></div>)}{selectedEvents.length===0&&<p className="muted-small">Sem compromisso neste dia.</p>}</div>
            </article>
          </section>

          <section className="lower-grid" aria-label="Notas recentes">
            <article data-home-card="recent-notes" className="card info-card"><div className="card-head"><div className="home-card-title"><span className="home-title-icon" aria-hidden="true"><NotebookPen size={17}/></span><strong>Notas recentes</strong></div><button type="button" className="home-card-navigate" onClick={()=>setActive("Diário")} aria-label="Abrir diário" title="Abrir diário"><ArrowUpRight size={14}/></button></div>{journal.slice(0,3).map((entry)=><div key={entry.id} className="recent-note"><small>{shortDate(entry.entry_date)}</small><strong>{cleanTitle(entry.title)}</strong></div>)}{journal.length===0&&<p className="muted-small">Suas ideias salvas aparecem aqui.</p>}</article>
          </section>
        </> : active==="Rotinas" ? (
          <RoutineTemplates onCreateTask={createPlannerTask} />
        ) : active==="Agenda" ? (
          <AgendaView localEvents={events} googleEvents={homeAgenda ?? []} tasks={tasks} onToggleTask={(taskId) => { const task = tasks.find((item) => String(item.id) === String(taskId)); if (task) return toggleTask(task); }} googleConnected={homeAgenda !== null} selectedDate={selectedDate} onSelectDate={setSelectedDate} onCreateEvent={createPlannerEvent} />
        ) : active==="Metas" ? (
          <GoalsView goals={goals} loading={loadingData} onCreate={createGoal} onUpdate={updateGoal} onDelete={deleteGoal} onCreateTask={createPlannerTask} />
        ) : ["Tarefas","Saúde","Fitness","Nutrição","Finanças","Casa","Diário","Estudos","Projetos","Entretenimento","Ajustes"].includes(active) ? (
          <WorkspacePages
            active={active}
            tasks={tasks}
            habits={habits}
            finances={finances}
            journal={journal}
            studies={studies}
            projects={projects}
            workouts={workouts}
            nutritionLogs={nutritionLogs}
            mediaItems={mediaItems}
            mood={mood}
            stress={stress}
            checkinNotes={checkinNotes}
            loading={loadingData}
            sheetFinanceMetrics={sheetFinanceMetrics}
            sheetFinanceAdvice={sheetFinanceAdvice}
            sheetWeeklyExpenses={sheetWeeklyExpenses}
            sheetWeeklyExpenseTotal={sheetWeeklyExpenseTotal}
            sheetWeeklyExpenseTableFound={sheetWeeklyExpenseTableFound}
            sheetLedgerTransactions={sheetLedgerTransactions}
            sheetLedgerTableFound={sheetLedgerTableFound}
            sheetLedgerUnclassifiedCount={sheetLedgerUnclassifiedCount}
            sheetDashboardAvailable={sheetDashboardAvailable}
            sheetDashboardError={homeSheet?.dashboardError ?? ""}
            sheetPersonalExpenseRows={homeSheet?.personalExpenseRows ?? []}
            sheetPersonalExpenseError={homeSheet?.personalExpenseError ?? ""}
            sheetConnected={Boolean(homeSheet)}
            onRepairSheet={repairSpreadsheetFormulas}
            onOpenIntegrations={() => setActive("Ajustes")}
            integrations={<IntegrationsPanel />}
            settingsContent={<>
              <article className="workspace-card workspace-settings-preferences">
                <div className="workspace-settings-preferences-copy"><span className="eyebrow">APARÊNCIA</span><h3>Deixe a central com a sua cara.</h3><p>Escolha como prefere visualizar o app. A opção fica salva neste navegador.</p></div>
                <ThemeToggle />
              </article>
              <article className="workspace-card workspace-settings-preferences">
                <div className="workspace-settings-preferences-copy"><span className="eyebrow">INÍCIO</span><h3>Personalizar cards</h3><p>Escolha o que aparece na página inicial e organize a ordem dos blocos.</p></div>
                <div className="home-card-manager">
                  <div className="home-card-manager-head"><div><strong>Monte sua tela</strong><p>Arraste os cards para reorganizar no computador ou use as setas. As preferências ficam salvas neste navegador.</p></div><button type="button" className="secondary" onClick={restoreHomeLayout}>Restaurar padrão</button></div>
                  <div className="home-card-manager-groups">
                    {HOME_CARD_GROUPS.map((group) => <div className="home-card-manager-group" key={group.key}><span className="home-card-manager-group-title">{group.title}</span>
                      {group.cards.map((card) => { const isHidden = hiddenHomeCards.includes(card.id); const order = homeCardOrder[group.key] ?? group.cards.map((item) => item.id); const position = order.indexOf(card.id); return <div className={"home-card-manager-row" + (isHidden ? " hidden" : "")} key={card.id}>
                        <button type="button" className="home-card-visibility" onClick={() => toggleHomeCard(card.id)} aria-label={(isHidden ? "Mostrar " : "Ocultar ") + card.label} title={isHidden ? "Mostrar card" : "Ocultar card"}>{isHidden ? <EyeOff size={14}/> : <Eye size={14}/>}</button>
                        <span>{card.label}</span>
                        <div><button type="button" onClick={() => moveHomeCard(group.key, card.id, -1)} disabled={position <= 0} aria-label={"Mover " + card.label + " para cima"}>↑</button><button type="button" onClick={() => moveHomeCard(group.key, card.id, 1)} disabled={position < 0 || position >= group.cards.length - 1} aria-label={"Mover " + card.label + " para baixo"}>↓</button></div>
                      </div>; })}
                    </div>)}
                  </div>
                </div>
              </article>
            </>}
            accountEmail={demoMode ? "" : user?.email ?? ""}
            onSignOut={() => void signOut()}
            onAddCapture={openComposer}
            onCreateTask={createPlannerTask}
            onUpdateTask={updatePlannerTask}
            onToggleTask={toggleTask}
            onToggleHabit={toggleHabit}
            onSaveCheckin={saveWellnessCheckin}
            onUpdateStudy={updateStudyItem}
            onUpdateProject={updateProjectItem}
            onCreateProject={createProjectItem}
            onCreateWorkout={createWorkout}
            onDeleteWorkout={deleteWorkout}
            onCreateNutrition={createNutritionLog}
            onCreateMedia={createMediaItem}
            onUpdateMedia={updateMediaItem}
            onDeleteMedia={deleteMediaItem}
          />
        ) : (
          <section className="module-panel">
            <div className="module-header"><div><span className="eyebrow">MENTE DO REOLO / SUA CENTRAL</span><h1>{active}<span>.</span></h1><p>Seu espaço, do seu jeito. Sem precisar complicar.</p></div><button className="primary" onClick={addPrefillForPage}><Plus size={14}/> Adicionar</button></div>
            {active==="Ajustes"&&<div className="settings-connection"><div className="connection-icon"><Settings size={20}/></div><div><strong>{demoMode?"Banco ainda não conectado":"Supabase conectado"}</strong><p>{demoMode?"Crie o projeto Supabase, execute o schema e configure as duas variáveis na Vercel para que seus registros sejam sincronizados.":"Seus registros são filtrados pela sessão e protegidos por políticas RLS."}</p><a href="https://github.com/reolodesigner/propostacomercial/tree/main/mente-do-reolo/supabase" target="_blank" rel="noreferrer">Abrir schema SQL no GitHub ↗</a></div>{!demoMode&&<button className="secondary" onClick={()=>void signOut()}><LogOut size={14}/> Sair</button>}</div>}
            <div className="module-card">
              {active==="Ajustes"?moduleRows():active==="Busca"?globalSearchList():moduleRows()}
            </div>
            <div className="module-bottom-actions"><button className="secondary" onClick={()=>openComposer()}>Captura rápida</button><span>{loadingData?"Atualizando…":demoMode?"modo demonstração":user?.email??"local"}</span></div>
          </section>
        )}

        {active !== "Início" && (
          <MonthlyRecap
            key={active}
            active={active}
            tasks={tasks}
            habits={habits}
            habitLogs={habitLogs}
            finances={finances}
            journal={journal}
            studies={studies}
            projects={projects}
            workouts={workouts}
            nutritionLogs={nutritionLogs}
            mediaItems={mediaItems}
            events={events}
            googleEvents={homeAgenda ?? []}
            goals={goals}
            checkins={checkinHistory}
            loading={loadingData}
            onNavigate={setActive}
          />
        )}
      </main>

      {showComposer&&<div className="modal-backdrop" onClick={()=>setShowComposer(false)}><form className="modal" onSubmit={(event)=>{event.preventDefault();void routeCapture();}} onClick={(event)=>event.stopPropagation()}>
        <div className="modal-head"><div><span className="eyebrow">CAPTURA RÁPIDA</span><h2>Joga tudo aqui.</h2><p className="modal-subtitle">Tarefa, compromisso, gasto, ideia — eu tento encaixar na área certa.</p></div><button type="button" onClick={()=>setShowComposer(false)} aria-label="Fechar"><X size={16}/></button></div>
        <textarea value={composeDraft} onChange={(event)=>setComposeDraft(event.target.value)} placeholder="Ex.: amanhã às 15h revisar a identidade da Casa Contra" rows={5} autoFocus/>
        <div className="classification-box"><span className="class-dot" style={{background:classified.kind==="inespecifico"?"#c4c8cc":classified.kind==="financa"?"#c85d80":classified.kind==="agenda"?"#9a68cb":classified.kind==="tarefa"?"#3978d8":"#e66c58"}}/><div><strong>{classified.label}</strong><span>{classified.reason}</span></div></div>
        {!demoMode&&user&&<p className="modal-subtitle">Salvando na sua conta: {user.email}</p>}
        <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setShowComposer(false)}>Cancelar</button><button type="submit" className="primary" disabled={saving||!composeDraft.trim()}>{saving?"Salvando…":"Salvar na área certa"}</button></div>
      </form></div>}
    </div>
  );
}
