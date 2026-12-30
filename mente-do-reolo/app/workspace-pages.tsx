"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { TaskPlanner, type PlannerTaskAttachment, type PlannerTaskDraft, type PlannerTaskStatus, type PlannerTaskStep, type PlannerTaskUpdates } from "./task-planner";
import { FitnessView } from "./fitness-view";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness,
  CalendarDays, Check, ChevronDown, ChevronRight, CircleCheck, CirclePlus, Clock3, Coffee, Dumbbell,
  Film, Heart, Home, Lightbulb, ListFilter, Mail, MapPin, Music, Plus,
  Search, Sparkles, Star, Target, TrendingDown, TrendingUp, Utensils, Wallet,
  Droplets, X, Zap,
} from "lucide-react";

type Id = string | number;
type Task = { id: Id; title: string; tag: "Alta" | "Média" | "Baixa"; when: string; done: boolean; due_at?: string | null; category?: string; project_id?: string | null; description?: string | null; status?: PlannerTaskStatus; steps?: PlannerTaskStep[]; attachments?: PlannerTaskAttachment[] };
type Habit = { id: Id; title: string; done: boolean; icon: string };
type Finance = { id: Id; title: string; kind: "entrada" | "saida"; category: string; amount: number | string; occurred_on: string; notes?: string | null };
type Journal = { id: Id; title: string; body: string; mood?: string | null; entry_date: string; kind?: string };
type Study = { id: Id; title: string; kind: string; status: string; progress: number; notes?: string | null };
type Project = { id: Id; title: string; client?: string | null; status: string; due_date?: string | null; notes?: string | null; parent_project_id?: string | null };
type Workout = { id: Id; workout_date: string; activity: string; duration_minutes: number; intensity: "Leve" | "Moderada" | "Intensa"; notes?: string | null; created_at?: string };
type NutritionLog = { id: Id; log_date: string; entry_type: "meal" | "water"; meal_type: string; description: string; water_ml: number; created_at: string };
type MediaItem = { id: Id; title: string; media_type: string; status: string; notes?: string | null; rating?: number | null; created_at: string };

type Props = {
  active: string;
  tasks: Task[];
  habits: Habit[];
  finances: Finance[];
  journal: Journal[];
  studies: Study[];
  projects: Project[];
  workouts: Workout[];
  nutritionLogs: NutritionLog[];
  mediaItems: MediaItem[];
  mood: number;
  stress: number;
  checkinNotes: string;
  loading?: boolean;
  sheetFinanceMetrics?: { key: string; label: string; value: number }[];
  sheetFinanceAdvice?: string;
  sheetWeeklyExpenses?: { date: string; description: string; category: string; origin: string; type: string; amount: number }[];
  sheetWeeklyExpenseTotal?: number | null;
  sheetWeeklyExpenseTableFound?: boolean;
  sheetLedgerTransactions?: { id: string; title: string; kind: "entrada" | "saida"; category: string; amount: number; occurred_on: string; origin: string; destination?: string; type: string; nature?: string }[];
  sheetLedgerTableFound?: boolean;
  sheetLedgerUnclassifiedCount?: number;
  sheetDashboardAvailable?: boolean;
  sheetDashboardError?: string;
  sheetPersonalExpenseRows?: string[][];
  sheetPersonalExpenseError?: string;
  sheetConnected?: boolean;
  onRepairSheet?: () => void | Promise<void>;
  onOpenIntegrations?: () => void;
  integrations?: ReactNode;
  settingsContent?: ReactNode;
  accountEmail?: string;
  onSignOut?: () => void;
  onAddCapture: (prefill: string) => void;
  onCreateTask: (draft: PlannerTaskDraft) => void | Promise<void>;
  onUpdateTask: (task: Task, updates: PlannerTaskUpdates) => void | Promise<void>;
  onToggleTask: (task: Task) => void | Promise<void>;
  onToggleHabit: (habit: Habit) => void | Promise<void>;
  onSaveCheckin: (values: { mood: number; stress: number; notes: string }) => void | Promise<void>;
  onUpdateStudy: (id: Id, updates: Partial<Pick<Study, "progress" | "status" | "notes">>) => void | Promise<void>;
  onUpdateProject: (id: Id, updates: Partial<Pick<Project, "status" | "due_date" | "notes">>) => void | Promise<void>;
  onCreateProject: (draft: { title: string; parent_project_id: string; client?: string | null; status: string; due_date?: string | null; notes?: string | null }) => void | Promise<void>;
  onCreateWorkout: (entry: { activity: string; workout_date: string; duration_minutes: number; intensity: Workout["intensity"]; notes: string | null }) => void | Promise<void>;
  onDeleteWorkout: (id: Id) => void | Promise<void>;
  onCreateNutrition: (entry: { log_date: string; entry_type: "meal" | "water"; meal_type: string; description: string; water_ml: number }) => void | Promise<void>;
  onCreateMedia: (entry: { title: string; media_type: string; status: string; notes: string | null }) => void | Promise<void>;
  onUpdateMedia: (id: Id, updates: Partial<Pick<MediaItem, "status" | "rating" | "notes">>) => void | Promise<void>;
  onDeleteMedia: (id: Id) => void | Promise<void>;
};

const fmtMoney = (value: number | string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 }).format(Number(value) || 0);
const fmtDate = (value?: string | null) => value ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(value + (value.length === 10 ? "T12:00:00" : ""))).replace(".", "") : "Sem prazo";
const normalizeFinanceText = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
function sheetDateMonth(value: unknown): string {
  const raw = String(value ?? "").trim();
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return iso[1] + "-" + String(Number(iso[2])).padStart(2, "0");
  const br = raw.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})/);
  if (br) return br[3] + "-" + String(Number(br[2])).padStart(2, "0");
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial >= 30000 && serial <= 80000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
      return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
    }
  }
  return "";
}
function sheetAmount(value: unknown): number {
  if (typeof value === "number") return value;
  const raw = String(value ?? "").trim().replace(/[^0-9,.-]/g, "");
  if (!raw) return 0;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}
type PersonalExpenseRow = { month: string; kind: string; category: string; amount: number };
function parsePersonalExpenseRows(rows: string[][]): PersonalExpenseRow[] {
  const headerIndex = rows.findIndex((row) => normalizeFinanceText(row[1]) === "data" && normalizeFinanceText(row[3]).includes("descricao"));
  if (headerIndex < 0) return [];
  return rows.slice(headerIndex + 1).flatMap((row) => {
    const month = sheetDateMonth(row[1]);
    const kind = normalizeFinanceText(row[4]);
    if (!month || (kind !== "saida" && kind !== "entrada")) return [];
    return [{ month, kind, category: String(row[5] ?? ""), amount: sheetAmount(row[7]) }];
  });
}
function titleForMonth(key: string): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(Date.UTC(year, month - 1, 15, 12)));
}
const todayIso = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (x: string) => parts.find((part) => part.type === x)?.value ?? "00";
  return get("year") + "-" + get("month") + "-" + get("day");
};
const dateAtNoon = (value: string) => new Date(value + "T12:00:00");
const dayDiff = (value?: string | null) => {
  if (!value) return null;
  return Math.round((dateAtNoon(value).getTime() - dateAtNoon(todayIso()).getTime()) / 86400000);
};
const PRIORITY_RANK: Record<string, number> = { Alta: 0, Média: 1, Baixa: 2 };
const MOODS = [
  { value: 1, label: "Bem difícil", emoji: "😞", copy: "Hoje vale baixar a expectativa e cuidar do básico." },
  { value: 2, label: "Pesado", emoji: "🙁", copy: "Dê espaço ao que está sentindo, sem se cobrar resolver tudo." },
  { value: 3, label: "Neutro", emoji: "😐", copy: "Um passo consciente já é um bom começo." },
  { value: 4, label: "Bem", emoji: "🙂", copy: "Aproveite a energia sem encher demais a agenda." },
  { value: 5, label: "Muito bem", emoji: "😄", copy: "Boa hora para avançar em algo que importa." },
] as const;
const AREAS = ["Trabalho", "Saúde", "Estudos", "Finanças", "Ministério", "Pessoal", "Criatividade", "Relacionamentos"];
const MEAL_TYPES = ["Café da manhã", "Almoço", "Jantar", "Lanche", "Pré/pós-treino"];
const MEDIA_TYPES = ["Livro", "Filme", "Série", "Música", "Lugar", "Outro"];
const MEDIA_STATUSES = ["Quero conferir", "Em andamento", "Concluído", "Abandonado"];

function MiniStat({ label, value, detail, tone = "neutral", icon }: { label: string; value: string; detail: string; tone?: string; icon: ReactNode }) {
  return <article className={"workspace-stat " + tone}><span className="workspace-stat-icon">{icon}</span><small>{label}</small><strong>{value}</strong><p>{detail}</p></article>;
}

function SectionHead({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="workspace-section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{action}</div>;
}

function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="workspace-empty"><span>{icon}</span><strong>{title}</strong><p>{text}</p>{action}</div>;
}

export function WorkspacePages(props: Props) {
  const {
    active, tasks, habits, finances, journal, studies, projects, workouts, nutritionLogs, mediaItems,
    mood, stress, checkinNotes, loading = false,
    sheetFinanceMetrics = [], sheetFinanceAdvice = "", sheetWeeklyExpenses = [], sheetWeeklyExpenseTotal = null,
    sheetWeeklyExpenseTableFound = false, sheetLedgerTransactions = [], sheetLedgerTableFound = false,
    sheetLedgerUnclassifiedCount = 0, sheetDashboardAvailable = false, sheetDashboardError = "",
    sheetPersonalExpenseRows = [], sheetPersonalExpenseError = "",
    sheetConnected = false, onRepairSheet, onOpenIntegrations,
    integrations, settingsContent, accountEmail, onSignOut,
    onAddCapture, onCreateTask, onUpdateTask, onToggleTask, onToggleHabit, onSaveCheckin, onUpdateStudy, onUpdateProject,
    onCreateProject, onCreateWorkout, onDeleteWorkout, onCreateNutrition, onCreateMedia, onUpdateMedia, onDeleteMedia,
  } = props;
  const [financeView, setFinanceView] = useState<"Tudo" | "Entradas" | "Saídas">("Tudo");
  const [journalSearch, setJournalSearch] = useState("");
  const [studyFilter, setStudyFilter] = useState("Todos");
  const [projectFilter, setProjectFilter] = useState("Todos");
  const [projectNavigation, setProjectNavigation] = useState<Id[]>([]);
  const [showSubprojectForm, setShowSubprojectForm] = useState(false);
  const [showProjectTaskForm, setShowProjectTaskForm] = useState(false);
  const [subprojectDraft, setSubprojectDraft] = useState({ title: "", client: "", status: "Em andamento", due_date: "", notes: "" });
  const [projectTaskDraft, setProjectTaskDraft] = useState({ title: "", due_date: "", tag: "Média" as Task["tag"], recurrence_rule: null as "daily" | "weekdays" | null });
  const [healthMood, setHealthMood] = useState(mood);
  const [healthStress, setHealthStress] = useState(stress);
  const [healthNotes, setHealthNotes] = useState(checkinNotes);
  const [checkinSaved, setCheckinSaved] = useState(false);
  const [workoutForm, setWorkoutForm] = useState(false);
  const [workoutDraft, setWorkoutDraft] = useState({ activity: "Musculação", workout_date: todayIso(), duration_minutes: 35, intensity: "Moderada" as Workout["intensity"], notes: "" });
  const [nutritionForm, setNutritionForm] = useState(false);
  const [nutritionDraft, setNutritionDraft] = useState({ meal_type: "Almoço", description: "" });
  const [mediaForm, setMediaForm] = useState(false);
  const [mediaDraft, setMediaDraft] = useState({ title: "", media_type: "Filme", status: "Quero conferir", notes: "" });
  const [mediaFilter, setMediaFilter] = useState("Todos");
  const [localNotice, setLocalNotice] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const month = todayIso().slice(0, 7);
  const [monthYear, monthNumber] = month.split("-").map(Number);
  const previousMonthDate = new Date(Date.UTC(monthYear, monthNumber - 2, 1));
  const previousMonth = previousMonthDate.getUTCFullYear() + "-" + String(previousMonthDate.getUTCMonth() + 1).padStart(2, "0");
  const monthFinances = finances.filter((item) => item.occurred_on.slice(0, 7) === month);
  const previousMonthFinances = finances.filter((item) => item.occurred_on.slice(0, 7) === previousMonth);
  const monthLedgerTransactions = sheetLedgerTransactions.filter((item) => item.occurred_on.slice(0, 7) === month);
  const previousMonthLedgerTransactions = sheetLedgerTransactions.filter((item) => item.occurred_on.slice(0, 7) === previousMonth);
  const personalExpenseTransactions = parsePersonalExpenseRows(sheetPersonalExpenseRows);
  const personalSpendingForMonth = (targetMonth: string) => personalExpenseTransactions.filter((item) => item.month === targetMonth && item.kind === "saida" && !/reserva\s*\/\s*investimento|caixinha/i.test(normalizeFinanceText(item.category))).reduce((sum, item) => sum + item.amount, 0);
  const currentPersonalSpending = personalSpendingForMonth(month);
  const previousPersonalSpending = personalSpendingForMonth(previousMonth);
  const currentPersonalExpenseCount = personalExpenseTransactions.filter((item) => item.month === month && item.kind === "saida" && !/reserva\s*\/\s*investimento|caixinha/i.test(normalizeFinanceText(item.category))).length;
  const previousPersonalExpenseCount = personalExpenseTransactions.filter((item) => item.month === previousMonth && item.kind === "saida" && !/reserva\s*\/\s*investimento|caixinha/i.test(normalizeFinanceText(item.category))).length;
  const displayedTransactions = sheetLedgerTableFound ? monthLedgerTransactions : monthFinances;
  const income = monthFinances.filter((item) => item.kind === "entrada").reduce((sum, item) => sum + Number(item.amount), 0);
  const expense = monthFinances.filter((item) => item.kind === "saida").reduce((sum, item) => sum + Number(item.amount), 0);
  const sheetMetric = (key: string): number | null => sheetFinanceMetrics.find((metric) => metric.key === key)?.value ?? null;
  const sheetPfAvailable = sheetMetric("pfAvailable");
  const sheetRevenue = sheetMetric("revenue");
  const sheetMonthlyExpense = sheetMetric("monthlyExpense");
  const sheetAvailableToWithdraw = sheetMetric("availableToWithdraw");
  const normalizeFinanceLabel = (value: string) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const isInternalOrPlannedMovement = (item: typeof monthLedgerTransactions[number]) => {
    const category = normalizeFinanceLabel(item.category);
    const type = normalizeFinanceLabel(item.type);
    return /retirada|transferencia|reserva|investimento|equipamento/.test(category) || /transferencia/.test(type);
  };
  const isRevenueTransaction = (item: typeof monthLedgerTransactions[number]) => {
    const nature = normalizeFinanceLabel(item.nature ?? "");
    const type = normalizeFinanceLabel(item.type);
    const category = normalizeFinanceLabel(item.category);
    return item.kind === "entrada" && nature === "profissional" &&
      /^(entrada|receita|recebimento|credito)/.test(type) &&
      !/rendimento|estorno|reembolso|transferencia|retirada/.test(category);
  };
  const isSpendingTransaction = (item: typeof monthLedgerTransactions[number]) =>
    item.kind === "saida" && !isInternalOrPlannedMovement(item);
  const ledgerRevenue = monthLedgerTransactions.filter(isRevenueTransaction).reduce((sum, item) => sum + item.amount, 0);
  const ledgerSpending = monthLedgerTransactions.filter(isSpendingTransaction).reduce((sum, item) => sum + item.amount, 0);
  const previousLedgerRevenue = previousMonthLedgerTransactions.filter(isRevenueTransaction).reduce((sum, item) => sum + item.amount, 0);
  const previousLedgerSpending = previousMonthLedgerTransactions.filter(isSpendingTransaction).reduce((sum, item) => sum + item.amount, 0);
  const previousManualIncome = previousMonthFinances.filter((item) => item.kind === "entrada").reduce((sum, item) => sum + Number(item.amount), 0);
  const previousManualExpense = previousMonthFinances.filter((item) => item.kind === "saida").reduce((sum, item) => sum + Number(item.amount), 0);
  const comparisonIncome = sheetLedgerTableFound ? ledgerRevenue : income;
  const comparisonExpense = sheetLedgerTableFound ? ledgerSpending : expense;
  const comparisonPreviousIncome = sheetLedgerTableFound ? previousLedgerRevenue : previousManualIncome;
  const comparisonPreviousExpense = sheetLedgerTableFound ? previousLedgerSpending : previousManualExpense;
  const comparisonSource = sheetLedgerTableFound ? "livro-caixa da planilha" : "registros manuais da central";
  const comparisonHasData = sheetLedgerTableFound || monthFinances.length > 0 || previousMonthFinances.length > 0;
  const comparisonTrend = (current: number, previous: number) => ({
    delta: current - previous,
    percent: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
    noBase: previous <= 0 && current > 0,
  });
  const displayedIncome = sheetRevenue ?? (sheetLedgerTableFound ? ledgerRevenue : income);
  const displayedExpense = sheetMonthlyExpense ?? (sheetLedgerTableFound ? ledgerSpending : expense);
  const localExpenseByCategory = Object.entries(monthFinances.filter((item) => item.kind === "saida").reduce<Record<string, number>>((acc, item) => {
    acc[item.category || "Outros"] = (acc[item.category || "Outros"] ?? 0) + Number(item.amount);
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  const ledgerExpenseByCategory = Object.entries(monthLedgerTransactions.filter(isSpendingTransaction).reduce<Record<string, number>>((acc, item) => {
    acc[item.category || "A classificar"] = (acc[item.category || "A classificar"] ?? 0) + item.amount;
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  const weeklyExpenseByCategory = Object.entries(sheetWeeklyExpenses.reduce<Record<string, number>>((acc, item) => {
    if (!/retirada|transferencia|reserva|investimento|equipamento/i.test(normalizeFinanceLabel(item.category))) {
      acc[item.category || "A classificar"] = (acc[item.category || "A classificar"] ?? 0) + item.amount;
    }
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]);
  const expenseByCategory = sheetLedgerTableFound ? ledgerExpenseByCategory : sheetWeeklyExpenseTableFound ? weeklyExpenseByCategory : localExpenseByCategory;
  const largestExpense = expenseByCategory[0];
  const categoryExpenseTotal = sheetLedgerTableFound
    ? ledgerSpending
    : sheetWeeklyExpenseTableFound
      ? (sheetWeeklyExpenseTotal ?? expenseByCategory.reduce((sum, [, amount]) => sum + amount, 0))
      : expense;
  const expenseChartPalette = ["#D98465", "#7FA58A", "#7E9EC3", "#C3A15B", "#A092C7"];
  const remainingExpense = expenseByCategory.slice(4).reduce((sum, [, amount]) => sum + amount, 0);
  const expenseDistribution: Array<[string, number]> = [
    ...expenseByCategory.slice(0, 4),
    ...(remainingExpense > 0 ? [["Demais categorias", remainingExpense] as [string, number]] : []),
  ];
  const expenseGradient = expenseDistribution.length
    ? (() => {
        let cursor = 0;
        const stops = expenseDistribution.map(([, amount], index) => {
          const start = cursor;
          cursor += (amount / Math.max(categoryExpenseTotal, 1)) * 100;
          return expenseChartPalette[index % expenseChartPalette.length] + " " + start.toFixed(2) + "% " + cursor.toFixed(2) + "%";
        });
        return "conic-gradient(" + stops.join(", ") + ")";
      })()
    : "conic-gradient(#e8ece4 0% 100%)";
  const openTasks = tasks.filter((task) => !task.done);
  const overdueTasks = openTasks.filter((task) => task.due_at && (dayDiff(task.due_at.slice(0, 10)) ?? 0) < 0);
  const todayTasks = openTasks.filter((task) => task.due_at && task.due_at.slice(0, 10) === todayIso());
  const householdTasks = tasks.filter((task) => task.category === "Casa" || /limpar|lavar|roupa|louça|louca|mercado|compras|manutenção|manutencao|consert|organizar a casa/i.test(task.title));
  const healthHabits = habits.filter((habit) => /água|agua|mente|sa[uú]de|descanso|sono|medit|terapia|along|respira|pausa|autocuidado/i.test(habit.title + " " + habit.icon));
  const fitnessHabits = habits.filter((habit) => /treino|corrida|correr|caminhada|caminhar|academia|muscula|boxe|exerc[ií]cio|fitness|dumbbell|atividade\s*f[ií]sica|bike|pedal|along/i.test(habit.title + " " + habit.icon));
  const nutritionHabits = habits.filter((habit) => /água|agua|fruta|verdura|legume|refeiç|refeic|prote[ií]na|nutri|comer|café|cafe|almoço|almoco|jantar/i.test(habit.title + " " + habit.icon));
  const weekWorkouts = workouts.filter((item) => (dayDiff(item.workout_date) ?? -999) <= 0 && (dayDiff(item.workout_date) ?? -999) >= -6);
  const weekMinutes = weekWorkouts.reduce((sum, item) => sum + item.duration_minutes, 0);
  const todayWater = nutritionLogs.filter((entry) => entry.entry_type === "water" && entry.log_date === todayIso()).reduce((sum, entry) => sum + entry.water_ml, 0);
  const todayMeals = nutritionLogs.filter((entry) => entry.entry_type === "meal" && entry.log_date === todayIso());
  const weekMeals = nutritionLogs.filter((entry) => entry.entry_type === "meal" && (dayDiff(entry.log_date) ?? -999) <= 0 && (dayDiff(entry.log_date) ?? -999) >= -6);
  const foodHabits = nutritionHabits.length ? nutritionHabits : habits.filter((habit) => /água|agua|fruta|aliment|refeiç|refeic/i.test(habit.title + " " + habit.icon));
  const todayMoods = MOODS.find((item) => item.value === mood) ?? MOODS[2];
  const studyActive = studies.filter((item) => !/conclu/i.test(item.status) && item.progress < 100);
  const studyDone = studies.filter((item) => /conclu/i.test(item.status) || item.progress >= 100).length;
  const projectStatuses = ["Em andamento", "Em espera", "Aguardando cliente", "Planejamento", "Parcialmente concluído", "Concluído", "Pausado", "A confirmar"];
  const activeProjects = projects.filter((item) => !/conclu/i.test(item.status));
  const matchesProjectFilter = (item: Project) =>
    projectFilter === "Todos" ||
    (projectFilter === "Ativos" ? !/conclu/i.test(item.status) : item.status === projectFilter);
  const projectChildren = (projectId: Id) =>
    projects.filter((item) => String(item.parent_project_id || "") === String(projectId));
  const projectVisible = (item: Project): boolean =>
    matchesProjectFilter(item) || projectChildren(item.id).some((child) => projectVisible(child));
  const filteredProjects = projects.filter((item) => projectVisible(item));
  const rootProjects = projects.filter((item) => !item.parent_project_id && projectVisible(item));
  const filteredStudies = studies.filter((item) => studyFilter === "Todos" || (studyFilter === "Em andamento" ? item.progress > 0 && item.progress < 100 && !/conclu/i.test(item.status) : studyFilter === "Para começar" ? item.progress === 0 && !/conclu/i.test(item.status) : /conclu/i.test(item.status) || item.progress >= 100));
  const filteredJournal = journal.filter((entry) => (entry.title + " " + entry.body + " " + (entry.mood ?? "")).toLocaleLowerCase("pt-BR").includes(journalSearch.toLocaleLowerCase("pt-BR")));
  const filteredMedia = mediaItems.filter((item) => mediaFilter === "Todos" || item.status === mediaFilter);
  const mediaInProgress = mediaItems.filter((item) => item.status === "Em andamento").length;
  const mediaDone = mediaItems.filter((item) => item.status === "Concluído").length;

  async function safely(action: () => void | Promise<void>, success?: string) {
    setBusyAction(true);
    try {
      await action();
      if (success) setLocalNotice(success);
    } catch (error) {
      setLocalNotice(error instanceof Error ? error.message : "Não consegui concluir essa ação.");
    } finally {
      setBusyAction(false);
    }
  }

  const topHeader = (subtitle: string, action: ReactNode) => (
    <header className="workspace-page-heading">
      <div><span className="eyebrow">MENTE DO REOLO / SUA CENTRAL</span><h1>{active}<span>.</span></h1><p>{subtitle}</p></div>
      {action}
    </header>
  );
  const primaryAdd = (prefill: string, label = "Adicionar") => <button className="primary workspace-main-add" onClick={() => onAddCapture(prefill)}><Plus size={15}/>{label}</button>;

  if (active === "Tarefas") {
    return <TaskPlanner tasks={tasks} projects={projects} loading={loading} onToggleTask={onToggleTask} onCreateTask={onCreateTask} onUpdateTask={onUpdateTask} />;
  }

  if (active === "Saúde") {
    const moodOption = MOODS.find((item) => item.value === healthMood) ?? MOODS[2];
    return <section className="workspace-screen">
      {topHeader("Cuidar de você também faz parte do planejamento.", <button className="secondary workspace-main-add" onClick={() => onAddCapture("Hábito: autocuidado diário")}><Plus size={14}/> Novo hábito</button>)}
      {localNotice && <div className="workspace-notice"><CircleCheck size={14}/>{localNotice}<button onClick={() => setLocalNotice("")}><X size={13}/></button></div>}
      <div className="workspace-health-overview">
        <article className="workspace-health-card"><span className="eyebrow">CHECK-IN DE HOJE</span><h2>Como você está de verdade?</h2><p>Não existe resposta certa. É só um jeito de se perceber.</p>
          <div className="workspace-mood-options">{MOODS.map((item) => <button key={item.value} className={healthMood === item.value ? "selected" : ""} onClick={() => { setHealthMood(item.value); setCheckinSaved(false); }}><span>{item.emoji}</span><small>{item.label}</small></button>)}</div>
          <div className="workspace-mood-reflection"><span>{moodOption.emoji}</span><p>{moodOption.copy}</p></div>
          <label className="workspace-field">O que vale registrar hoje? <textarea value={healthNotes} onChange={(event) => { setHealthNotes(event.target.value); setCheckinSaved(false); }} placeholder="Ex.: dormi pouco, estou ansioso com uma entrega…" rows={3}/></label>
          <button className="primary workspace-save-checkin" disabled={busyAction} onClick={() => void safely(async () => { await onSaveCheckin({ mood: healthMood, stress: healthStress, notes: healthNotes }); setCheckinSaved(true); }, "Check-in de hoje salvo.")}><SaveIcon/> Salvar check-in</button>
          {checkinSaved && <small className="workspace-saved-label">Registro atualizado nesta sessão.</small>}
        </article>
        <article className="workspace-stress-card"><div className="workspace-stress-head"><span className="workspace-stress-icon"><Activity size={18}/></span><div><span className="eyebrow">NÍVEL DE ESTRESSE</span><h3>Como está a carga?</h3></div></div><div className="workspace-stress-value"><strong>{healthStress}<small>/5</small></strong><span>{["","Bem leve","Leve","Moderado","Alto","Muito alto"][healthStress]}</span></div><input aria-label="Nível de estresse de 1 a 5" type="range" min="1" max="5" step="1" value={healthStress} onChange={(event) => { setHealthStress(Number(event.target.value)); setCheckinSaved(false); }} className="workspace-range"/><div className="workspace-range-labels"><span>Tranquilo</span><span>Sobrecarregado</span></div><div className="workspace-care-reminder"><Heart size={15}/><p>{healthStress >= 4 ? "Seu nível de carga está alto. Se puder, diminua o número de prioridades e faça uma pausa real." : "Faça um intervalo curto entre blocos intensos. Descansar também ajuda a sustentar o ritmo."}</p></div></article>
      </div>
      <div className="workspace-stat-grid three"><MiniStat label="Hábitos de cuidado" value={String(healthHabits.length)} detail={healthHabits.filter((item) => item.done).length + " feitos hoje"} tone="mint" icon={<Heart size={16}/>} /><MiniStat label="Ritual de autocuidado" value={healthHabits.length ? Math.round(healthHabits.filter((item) => item.done).length / healthHabits.length * 100) + "%" : "—"} detail="Consistência, não perfeição" tone="lavender" icon={<Sparkles size={16}/>} /><MiniStat label="Check-in" value={healthMood + "/5"} detail={moodOption.label} tone="coral" icon={<Activity size={16}/>} /></div>
      <article className="workspace-card"><SectionHead eyebrow="PEQUENOS CUIDADOS" title="Hábitos que te apoiam" description="Marque o que conseguiu fazer hoje. Não precisa acertar todos." action={primaryAdd("Hábito: ", "Adicionar hábito")}/>{healthHabits.length ? <div className="workspace-habit-grid">{healthHabits.map((habit) => <button key={habit.id} className={"workspace-habit-chip " + (habit.done ? "done" : "")} onClick={() => void safely(() => onToggleHabit(habit), habit.done ? "Hábito desmarcado." : "Hábito marcado.")} disabled={busyAction}><span>{habit.done ? <Check size={14}/> : <CirclePlus size={14}/>}</span><strong>{habit.title}</strong><small>{habit.done ? "Feito hoje" : "Marcar como feito"}</small></button>)}</div> : <EmptyState icon={<Heart size={22}/>} title="Seu cuidado começa pequeno." text="Adicione hábitos como beber água, fazer uma pausa ou dormir em um horário consistente." action={primaryAdd("Hábito: beber água", "Criar primeiro hábito")}/>}</article>
    </section>;
  }

  if (active === "Fitness") {
    return <FitnessView workouts={workouts} onCreateWorkout={onCreateWorkout} />;
  }

  if (active === "Nutrição") {
    return <section className="workspace-screen">
      {topHeader("Alimentação e hidratação sem culpa, com espaço para escolhas realistas.", <button className="primary workspace-main-add" onClick={() => { setNutritionDraft({ meal_type: "Almoço", description: "" }); setNutritionForm(true); }}><Plus size={14}/> Registrar refeição</button>)}
      {localNotice && <div className="workspace-notice"><CircleCheck size={14}/>{localNotice}<button onClick={() => setLocalNotice("")}><X size={13}/></button></div>}
      <div className="workspace-nutrition-overview">
        <article className="workspace-water-card"><div className="workspace-water-title"><span><Droplets size={18}/></span><div><span className="eyebrow">HIDRATAÇÃO DE HOJE</span><h2>Um copo de cada vez.</h2></div></div><div className="workspace-water-total"><strong>{(todayWater / 1000).toLocaleString("pt-BR",{maximumFractionDigits:2})}<small> L</small></strong><span>registrados hoje</span></div><div className="workspace-water-track"><span style={{width:Math.min(100,todayWater/2000*100)+"%"}}/></div><div className="workspace-water-foot"><span>{todayWater.toLocaleString("pt-BR")} ml</span><span>Referência visual: 2.000 ml</span></div><div className="workspace-water-actions">{[150,250,350].map((ml) => <button key={ml} disabled={busyAction} onClick={() => void safely(() => onCreateNutrition({ log_date: todayIso(), entry_type: "water", meal_type: "Hidratação", description: ml + " ml de água", water_ml: ml }), ml + " ml registrados.")}><Plus size={13}/>{ml} ml</button>)}</div><small className="workspace-water-disclaimer">Referência geral, não prescrição: sua necessidade varia com corpo, clima, atividade e orientação profissional.</small></article>
        <article className="workspace-nutrition-note"><span className="workspace-nutrition-note-icon"><Utensils size={20}/></span><span className="eyebrow">ROTINA SEM COMPLICAÇÃO</span><h3>O que importa é a consistência, não a perfeição.</h3><p>Registre o que comeu de forma simples, perceba padrões e evite transformar alimentação em cobrança.</p><div className="workspace-nutrition-tips"><span><Check size={12}/> Planeje uma opção fácil para dias corridos.</span><span><Check size={12}/> Tenha água visível na mesa.</span><span><Check size={12}/> Priorize variedade ao longo do tempo.</span></div></article>
      </div>
      <div className="workspace-stat-grid three"><MiniStat label="Refeições registradas hoje" value={String(todayMeals.length)} detail="Só o que você registrou aqui" tone="coral" icon={<Utensils size={16}/>} /><MiniStat label="Hidratação registrada" value={(todayWater/1000).toLocaleString("pt-BR",{maximumFractionDigits:2})+" L"} detail="Adicione água conforme beber" tone="blue" icon={<Droplets size={16}/>} /><MiniStat label="Refeições na semana" value={String(weekMeals.length)} detail="Últimos 7 dias, contando hoje" tone="lavender" icon={<CalendarDays size={16}/>} /></div>
      <article className="workspace-card"><SectionHead eyebrow="DIÁRIO ALIMENTAR" title="O que você comeu" description="Anotações simples, sem contar calorias ou julgar escolhas." action={<button className="secondary workspace-small-action" onClick={() => setNutritionForm(true)}><Plus size={13}/> Adicionar refeição</button>}/>{todayMeals.length ? <div className="workspace-log-list">{todayMeals.slice().sort((a,b) => b.created_at.localeCompare(a.created_at)).map((entry) => <article className="workspace-log-row" key={entry.id}><span className="workspace-log-icon nutrition"><Utensils size={15}/></span><div><strong>{entry.meal_type}</strong><small>{new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"}).format(new Date(entry.created_at))}</small><p>{entry.description}</p></div></article>)}</div> : <EmptyState icon={<Coffee size={22}/>} title="Sem refeições registradas ainda." text="Você pode anotar em uma linha o que comeu, sem precisar pesar ou calcular tudo." action={<button className="primary" onClick={() => setNutritionForm(true)}><Plus size={13}/> Registrar refeição</button>}/>}</article>
      <article className="workspace-card workspace-water-log"><SectionHead eyebrow="HIDRATAÇÃO" title="Copos registrados" description="Confira os registros de água que você adicionou hoje."/><div className="workspace-water-cups">{nutritionLogs.filter((entry) => entry.entry_type === "water" && entry.log_date === todayIso()).map((entry) => <div key={entry.id} className="workspace-water-cup"><Droplets size={16}/><strong>{entry.water_ml} ml</strong><small>{new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"}).format(new Date(entry.created_at))}</small></div>)}{todayWater===0&&<p className="workspace-muted">Quando registrar seu primeiro copo, ele aparece aqui.</p>}</div></article>
      {nutritionForm && <div className="workspace-modal-backdrop" onClick={() => setNutritionForm(false)}><form className="workspace-modal" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void safely(async () => { const entry = { log_date: todayIso(), entry_type: "meal" as const, meal_type: nutritionDraft.meal_type, description: nutritionDraft.description.trim(), water_ml: 0 }; if (!entry.description) throw new Error("Escreva uma breve descrição da refeição."); await onCreateNutrition(entry); setNutritionForm(false); setNutritionDraft({ meal_type: "Almoço", description: "" }); }, "Refeição registrada."); }} onClick={(event) => event.stopPropagation()}><div className="workspace-modal-head"><div><span className="eyebrow">DIÁRIO ALIMENTAR</span><h2>Registrar refeição.</h2><p>Anote o que comeu em poucas palavras.</p></div><button type="button" onClick={() => setNutritionForm(false)}><X size={15}/></button></div><label className="workspace-field">Refeição<select value={nutritionDraft.meal_type} onChange={(event) => setNutritionDraft((value) => ({ ...value, meal_type: event.target.value }))}>{MEAL_TYPES.map((item) => <option key={item}>{item}</option>)}</select></label><label className="workspace-field">Descrição<input required maxLength={240} value={nutritionDraft.description} onChange={(event) => setNutritionDraft((value) => ({ ...value, description: event.target.value }))} placeholder="Ex.: arroz, feijão, frango e salada"/></label><div className="workspace-modal-actions"><button type="button" className="secondary" onClick={() => setNutritionForm(false)}>Cancelar</button><button type="submit" className="primary" disabled={busyAction}>Salvar refeição</button></div></form></div>}
    </section>;
  }

  if (active === "Finanças") {
    const maxBar = Math.max(displayedExpense, displayedIncome, 1);
    return <section className="workspace-screen">
      {topHeader("Um resumo simples com fontes identificadas. Saldo bancário, faturamento, gastos e retiradas são coisas diferentes.", primaryAdd("Gasto: ", "Nova movimentação"))}
      {sheetConnected && !sheetLedgerTableFound && <article className="workspace-finance-source-warning"><strong>Não consegui ler o livro-caixa completo.</strong><p>Os números manuais não representam a planilha inteira. Confira se a aba Lançamentos tem Data, Descrição, Valor, Tipo, Natureza e Categoria no intervalo salvo.</p><button className="secondary workspace-small-action" onClick={() => onOpenIntegrations?.()}>Revisar conexão <ArrowRight size={12}/></button></article>}
      {sheetLedgerTableFound && sheetLedgerTransactions.length < 2 && <article className="workspace-finance-source-warning"><strong>A planilha foi lida, mas parece incompleta.</strong><p>Encontrei {sheetLedgerTransactions.length} lançamento(s) classificáveis. Os totais refletem somente esses registros; isso não confirma o saldo bancário nem um mês completo.</p></article>}
      {sheetLedgerTableFound && sheetLedgerUnclassifiedCount > 0 && <article className="workspace-finance-source-warning"><strong>{sheetLedgerUnclassifiedCount} lançamento(s) precisam de classificação.</strong><p>Classifique a natureza como Profissional, Pessoal ou Mista. Enquanto isso, não conto esses valores como faturamento profissional confirmado.</p></article>}
      <div className="workspace-finance-hero"><div><span className="eyebrow">{sheetPfAvailable !== null ? "SALDO PF DISPONÍVEL" : "SALDO PF NÃO INFORMADO"}</span><h2 className={sheetPfAvailable !== null ? (sheetPfAvailable < 0 ? "negative" : "") : "workspace-finance-unknown"}>{sheetPfAvailable !== null ? fmtMoney(sheetPfAvailable) : "—"}</h2><p>{sheetPfAvailable !== null ? "Saldo bancário pessoal informado no painel. Confira se está atualizado." : "Não vou substituir o saldo bancário por faturamento menos gastos. Preencha o saldo PF real na planilha para exibir esse número."}</p><div className="workspace-finance-hero-foot"><span><ArrowDownRight size={13}/> {sheetLedgerTableFound ? monthLedgerTransactions.length + " lançamentos da planilha no mês" : monthFinances.length + " lançamentos manuais"}</span><span><CalendarDays size={13}/> {new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric"}).format(new Date())}</span></div></div><div className="workspace-finance-chart"><div><small>{sheetRevenue !== null || sheetLedgerTableFound ? "Faturamento profissional recebido" : "Entradas manuais"}</small><strong>{fmtMoney(displayedIncome)}</strong><span className="workspace-finance-bar income" style={{width:Math.max(5,displayedIncome/maxBar*100)+"%"}}/></div><div><small>{sheetMonthlyExpense !== null || sheetLedgerTableFound ? "Gastos classificados" : "Saídas manuais"}</small><strong>{fmtMoney(displayedExpense)}</strong><span className="workspace-finance-bar expense" style={{width:Math.max(5,displayedExpense/maxBar*100)+"%"}}/></div></div></div>
      <div className="workspace-stat-grid three"><MiniStat label={sheetRevenue !== null || sheetLedgerTableFound ? "Faturamento profissional recebido" : "Entradas manuais"} value={fmtMoney(displayedIncome)} detail={sheetRevenue !== null ? "Indicador do painel financeiro" : sheetLedgerTableFound ? "Entradas com natureza profissional confirmada" : "Soma dos lançamentos manuais deste mês"} tone="mint" icon={<TrendingUp size={16}/>} /><MiniStat label={sheetMonthlyExpense !== null || sheetLedgerTableFound ? "Gastos classificados no mês" : "Saídas manuais"} value={fmtMoney(displayedExpense)} detail={sheetMonthlyExpense !== null ? "Indicador do painel financeiro" : sheetLedgerTableFound ? "Sem transferências, retiradas, reservas ou equipamentos" : "Soma das saídas manuais deste mês"} tone="rose" icon={<TrendingDown size={16}/>} /><MiniStat label={sheetAvailableToWithdraw !== null ? "Restante do teto planejado" : sheetWeeklyExpenseTableFound ? "Maior categoria da semana" : "Maior categoria de gasto"} value={sheetAvailableToWithdraw !== null ? fmtMoney(sheetAvailableToWithdraw) : largestExpense?.[0] ?? "—"} detail={sheetAvailableToWithdraw !== null ? "Limite de planejamento; não é saldo bancário" : largestExpense ? fmtMoney(largestExpense[1]) : "Sem gastos categorizados ainda"} tone="gold" icon={<Wallet size={16}/>} /></div>
      {comparisonHasData && (() => {
        const incomeTrend = comparisonTrend(comparisonIncome, comparisonPreviousIncome);
        const expenseTrend = comparisonTrend(comparisonExpense, comparisonPreviousExpense);
        const trendText = (trend: ReturnType<typeof comparisonTrend>) => trend.percent === null
          ? trend.noBase ? "Sem base do mês anterior" : "Sem movimento nos dois meses"
          : (trend.delta > 0 ? "+" : "") + trend.percent + "% vs. mês passado";
        return <article className="workspace-card workspace-finance-comparison">
          <div className="workspace-finance-comparison-head"><div><span className="eyebrow">VISÃO DE TENDÊNCIA</span><h3>Comparativo mensal</h3><p>Mesmo critério de classificação nos dois períodos.</p></div><div className="workspace-finance-comparison-head-actions"><span className="workspace-finance-comparison-source">{comparisonSource}</span>{sheetConnected && <button className="secondary workspace-small-action" onClick={() => void safely(async () => { if (!onRepairSheet) throw new Error("A correção de fórmulas não está disponível."); await onRepairSheet(); }, "Recalculei o painel PF para incluir o histórico até a linha 1000.")} disabled={busyAction} title="Corrigir fórmulas que ainda limitam a leitura à linha 60">Corrigir fórmulas</button>}</div></div>
          <div className="workspace-finance-comparison-grid">
            <div><span>{sheetLedgerTableFound ? "Faturamento profissional" : "Entradas registradas"}</span><strong>{fmtMoney(comparisonIncome)}</strong><small className={"workspace-finance-trend " + (incomeTrend.percent === null ? "neutral" : incomeTrend.delta > 0 ? "good" : incomeTrend.delta < 0 ? "caution" : "neutral")}>{incomeTrend.delta > 0 ? "↑" : incomeTrend.delta < 0 ? "↓" : "→"} {trendText(incomeTrend)}</small></div>
            <div><span>Gastos classificados</span><strong>{fmtMoney(comparisonExpense)}</strong><small className={"workspace-finance-trend " + (expenseTrend.percent === null ? "neutral" : expenseTrend.delta < 0 ? "good" : expenseTrend.delta > 0 ? "caution" : "neutral")}>{expenseTrend.delta > 0 ? "↑" : expenseTrend.delta < 0 ? "↓" : "→"} {trendText(expenseTrend)}</small></div>
          </div>
          {(incomeTrend.noBase || expenseTrend.noBase) && <p className="workspace-finance-comparison-note">Não encontrei lançamentos do mês anterior para todos os indicadores. A tendência só fica confiável quando os dois períodos estiverem registrados por completo.</p>}
        </article>;
      })()}
      {personalExpenseTransactions.length > 0 && <article className="workspace-card workspace-finance-pf-comparison">
        <div className="workspace-finance-comparison-head"><div><span className="eyebrow">PESSOA FÍSICA · PF</span><h3>Gastos pessoais por mês</h3><p>Calculado a partir dos lançamentos detalhados da aba “Gastos Pessoais (PF)”. Aporte para reserva não entra como consumo.</p></div><span className="workspace-finance-comparison-source">{personalExpenseTransactions.length} lançamentos lidos</span></div>
        {(() => {
          const trend = comparisonTrend(currentPersonalSpending, previousPersonalSpending);
          const trendText = trend.percent === null
            ? trend.noBase ? "Sem base do mês anterior" : "Sem movimento nos dois meses"
            : (trend.delta > 0 ? "+" : "") + trend.percent + "% vs. mês passado";
          return <div className="workspace-finance-comparison-grid">
            <div><span>{titleForMonth(month)}</span><strong>{fmtMoney(currentPersonalSpending)}</strong><small>{currentPersonalExpenseCount} saídas pessoais classificadas</small></div>
            <div><span>{titleForMonth(previousMonth)}</span><strong>{fmtMoney(previousPersonalSpending)}</strong><small className={"workspace-finance-trend " + (trend.percent === null ? "neutral" : trend.delta < 0 ? "good" : trend.delta > 0 ? "caution" : "neutral")}>{trend.delta > 0 ? "↑" : trend.delta < 0 ? "↓" : "→"} {trendText} · {previousPersonalExpenseCount} saídas</small></div>
          </div>;
        })()}
        {sheetPersonalExpenseError && <p className="workspace-finance-comparison-note">{sheetPersonalExpenseError}</p>}
      </article>}
      <article className="workspace-card workspace-sheet-finance"><div className="workspace-sheet-finance-head"><span><span className="workspace-sheet-symbol"><TrendingUp size={17}/></span><span><span className="eyebrow">PLANEJAMENTO DE RETIRADAS</span><strong>Teto e retiradas para CPF</strong><small>O teto é um limite planejado, não dinheiro disponível na conta.</small></span></span><button className="secondary workspace-small-action" onClick={() => onOpenIntegrations?.()}>{sheetConnected ? "Ver conexão" : "Conectar planilha"} <ArrowUpRight size={12}/></button></div>
        {sheetFinanceMetrics.some((metric) => metric.key === "monthlyLimit" || metric.key === "withdrawals") ? <div className="workspace-sheet-metrics workspace-sheet-withdrawal-metrics">{sheetFinanceMetrics.filter((metric) => metric.key === "monthlyLimit" || metric.key === "withdrawals").map((metric) => <div key={metric.key}><small>{metric.label}</small><strong>{fmtMoney(metric.value)}</strong></div>)}</div> : <div className="workspace-sheet-empty"><p>{sheetConnected ? "Ainda não encontrei o teto planejado nem as retiradas registradas no mês. Confira a aba Retirada PJ → CPF." : "Conecte a planilha em Ajustes para acompanhar teto e retiradas do mês."}</p><button onClick={() => onOpenIntegrations?.()}>{sheetConnected ? "Revisar conexão" : "Configurar integração"} <ArrowRight size={12}/></button></div>}
        <div className="workspace-sheet-advice"><Sparkles size={14}/><p>{sheetFinanceAdvice || "O app mostrará aqui apenas os limites e retiradas que conseguir confirmar na planilha."}</p></div>
      </article>
      <article className="workspace-card workspace-weekly-spending">
        <SectionHead
          eyebrow="SEMANA ATUAL"
          title="No que gastei nesta semana"
          description="Despesas do livro-caixa de segunda-feira até hoje. Retiradas, transferências e reservas ficam fora dos gastos."
          action={<div className="workspace-weekly-total"><small>Total da semana</small><strong>{sheetWeeklyExpenseTotal !== null ? fmtMoney(sheetWeeklyExpenseTotal) : "—"}</strong></div>}
        />
        {!sheetLedgerTableFound ? (
          <div className="workspace-sheet-empty">
            <p>{sheetDashboardError || "Ainda não consegui reconhecer o livro-caixa na aba Lançamentos. Revise o intervalo e os cabeçalhos em Ajustes."}</p>
            <button onClick={() => onOpenIntegrations?.()}>Ver conexão da planilha <ArrowRight size={12}/></button>
          </div>
        ) : !sheetWeeklyExpenseTableFound ? (
          <EmptyState
            icon={<CalendarDays size={22}/>}
            title="Sem tabela semanal reconhecida"
            text="O app tenta montar esta lista a partir da aba Lançamentos. Precisa encontrar Data, Descrição, Valor, Tipo, Natureza e Categoria."
          />
        ) : sheetWeeklyExpenses.length ? (
          <div className="workspace-weekly-expense-list">
            {sheetWeeklyExpenses.map((item, index) => (
              <div className="workspace-weekly-expense-row" key={item.date + "-" + item.description + "-" + item.amount + "-" + index}>
                <span className="workspace-weekly-expense-icon"><ArrowDownRight size={15}/></span>
                <div className="workspace-weekly-expense-copy">
                  <strong>{item.description}</strong>
                  <small>{fmtDate(item.date)} · {item.category}{item.origin ? " · " + item.origin : ""}</small>
                </div>
                {item.type && <span className="workspace-weekly-expense-type">{item.type}</span>}
                <b>{fmtMoney(item.amount)}</b>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<CalendarDays size={22}/>} title="Nenhum gasto registrado nesta semana" text="Quando a tabela semanal tiver despesas de segunda-feira até hoje, elas aparecem aqui."/>
        )}
      </article>
      <section className="workspace-content-two"><article className="workspace-card workspace-expense-card"><SectionHead eyebrow={sheetLedgerTableFound ? "MÊS ATUAL · PLANILHA" : sheetWeeklyExpenseTableFound ? "SEMANA ATUAL" : "REGISTROS MANUAIS"} title={sheetLedgerTableFound ? "Onde estão os gastos classificados" : sheetWeeklyExpenseTableFound ? "Categorias dos gastos da semana" : "Distribuição das saídas manuais"} description={sheetLedgerTableFound ? "Não inclui transferências, retiradas pessoais, reservas ou investimentos pontuais." : sheetWeeklyExpenseTableFound ? "Distribuição dos gastos da semana a partir da planilha." : "Este gráfico representa somente os lançamentos feitos diretamente na central."}/>
        {expenseDistribution.length ? <div className="workspace-expense-composition">
          <div className="workspace-expense-donut-wrap">
            <div className="workspace-expense-donut" role="img" aria-label={"Distribuição de " + fmtMoney(categoryExpenseTotal) + " em " + expenseByCategory.length + " categorias"} style={{background:expenseGradient}}>
              <div><small>{sheetLedgerTableFound ? "Total do mês" : sheetWeeklyExpenseTableFound ? "Total da semana" : "Total manual"}</small><strong>{fmtMoney(categoryExpenseTotal)}</strong></div>
            </div>
            <p>{expenseByCategory.length} {expenseByCategory.length===1?"categoria":"categorias"} {sheetLedgerTableFound ? "no mês" : sheetWeeklyExpenseTableFound ? "na semana" : "nos registros manuais"}</p>
          </div>
          <div className="workspace-expense-legend">
            {expenseDistribution.map(([category, amount], index) => <div className="workspace-expense-legend-item" key={category}>
              <div className="workspace-expense-legend-top">
                <span className="workspace-expense-legend-name"><i style={{background:expenseChartPalette[index%expenseChartPalette.length]}}/><strong>{category}</strong></span>
                <b>{Math.round(amount/Math.max(categoryExpenseTotal,1)*100)}%</b>
              </div>
              <div className="workspace-expense-legend-track"><i style={{width:Math.max(2,amount/Math.max(categoryExpenseTotal,1)*100)+"%",background:expenseChartPalette[index%expenseChartPalette.length]}}/></div>
              <small>{fmtMoney(amount)}</small>
            </div>)}
          </div>
        </div> : <EmptyState icon={<Wallet size={22}/>} title={sheetLedgerTableFound ? "Sem despesas na planilha neste mês" : sheetWeeklyExpenseTableFound ? "Sem gastos por categoria nesta semana" : "Nenhum registro manual categorizado"} text={sheetLedgerTableFound ? "O livro-caixa foi lido, mas não há saídas classificadas no mês atual." : sheetWeeklyExpenseTableFound ? "Quando houver despesas na tabela semanal do Painel PF, as categorias aparecem aqui." : "Os totais consolidados vêm da planilha; este gráfico local só muda quando você adiciona saídas manualmente na central."} action={primaryAdd("Gasto: ", "Registrar gasto")}/>}
      </article>
      <article className="workspace-card workspace-finance-advice"><span className="workspace-finance-advice-icon"><Sparkles size={17}/></span><span className="eyebrow">LEMBRETE FINANCEIRO</span><h3>Caixa PJ não é o mesmo que dinheiro livre.</h3><p>Como freelancer/MEI, considere reservar o DAS, ferramentas de trabalho e custos já comprometidos antes de definir suas retiradas pessoais.</p><div className="workspace-finance-rule"><span>01</span><p><strong>Separe os custos fixos</strong><small>Adobe, armazenamento, tributos e despesas do projeto.</small></p></div><div className="workspace-finance-rule"><span>02</span><p><strong>Revise antes de retirar</strong><small>Olhe o saldo real e as contas que vencem até o próximo recebimento.</small></p></div><button className="secondary workspace-full-button" onClick={() => onAddCapture("Gasto: ") }><Plus size={13}/> Registrar movimentação</button></article></section>
      <article className="workspace-card"><SectionHead eyebrow="HISTÓRICO DO MÊS" title={sheetLedgerTableFound ? "Lançamentos da planilha" : "Lançamentos manuais"} description={sheetLedgerTableFound ? "Este é o livro-caixa usado nos totais principais. Transferências entre contas não entram como receita ou gasto." : "Enquanto a planilha não for reconhecida, esta lista contém apenas registros manuais da central."} action={<div className="workspace-filter-pills compact">{(["Tudo","Entradas","Saídas"] as const).map((item) => <button key={item} className={financeView === item ? "active" : ""} onClick={() => setFinanceView(item)}>{item}</button>)}</div>}/><div className="workspace-transaction-list">{displayedTransactions.filter((item) => financeView === "Tudo" || (financeView === "Entradas" ? item.kind === "entrada" : item.kind === "saida")).slice().sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)).map((item) => <div className="workspace-transaction" key={item.id}><span className={"workspace-transaction-icon " + (item.kind==="entrada"?"income":"expense")}>{item.kind==="entrada"?<TrendingUp size={15}/>:<ArrowDownRight size={15}/>}</span><div><strong>{item.title}</strong><small>{item.category} · {fmtDate(item.occurred_on)}{sheetLedgerTableFound && "origin" in item && item.origin ? " · " + item.origin : ""}</small></div><b className={item.kind==="entrada"?"positive":"negative"}>{item.kind==="entrada"?"+":"−"}{fmtMoney(item.amount)}</b></div>)}{displayedTransactions.length===0&&<EmptyState icon={<Wallet size={22}/>} title={sheetLedgerTableFound ? "Nenhum lançamento da planilha neste mês" : "Nenhuma movimentação manual neste mês"} text={sheetLedgerTableFound ? "A planilha não tem entradas ou saídas classificáveis para o mês atual. Isso não significa saldo bancário zero." : "Você pode começar registrando uma entrada ou uma despesa."} action={primaryAdd("Gasto: ", "Adicionar registro")}/>}</div>
        {sheetLedgerTableFound && monthFinances.length > 0 && <div className="workspace-manual-history"><SectionHead eyebrow="FORA DOS TOTAIS DA PLANILHA" title="Registros manuais da central" description="Mantidos separados para não duplicar movimentações já lançadas no livro-caixa."/><div className="workspace-transaction-list">{monthFinances.filter((item) => financeView === "Tudo" || (financeView === "Entradas" ? item.kind === "entrada" : item.kind === "saida")).slice().sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)).map((item)=><div className="workspace-transaction" key={"manual-"+item.id}><span className={"workspace-transaction-icon "+(item.kind==="entrada"?"income":"expense")}>{item.kind==="entrada"?<TrendingUp size={15}/>:<ArrowDownRight size={15}/>}</span><div><strong>{item.title}</strong><small>{item.category} · {fmtDate(item.occurred_on)}</small></div><b className={item.kind==="entrada"?"positive":"negative"}>{item.kind==="entrada"?"+":"−"}{fmtMoney(item.amount)}</b></div>)}</div></div>}
      </article>
    </section>;
  }

  if (active === "Casa") {
    const done = householdTasks.filter((task) => task.done).length;
    const open = householdTasks.length - done;
    return <section className="workspace-screen">
      {topHeader("Uma casa mais leve começa com pequenas tarefas visíveis e bem distribuídas.", primaryAdd("Tarefa: Casa - ", "Nova tarefa da casa"))}
      <div className="workspace-house-hero"><span><Home size={24}/></span><div><span className="eyebrow">ROTINA DA CASA</span><h2>Organizar também é abrir espaço.</h2><p>Use a lista para separar o que precisa ser feito agora do que pode esperar.</p></div><div className="workspace-house-progress"><strong>{open}</strong><small>pendentes</small></div></div>
      <div className="workspace-stat-grid three"><MiniStat label="Pendentes" value={String(open)} detail="Tarefas domésticas abertas" tone="coral" icon={<Clock3 size={16}/>} /><MiniStat label="Concluídas" value={String(done)} detail="Pequenas coisas resolvidas" tone="mint" icon={<Check size={16}/>} /><MiniStat label="Prazo vencido" value={String(householdTasks.filter((task) => !task.done && task.due_at && (dayDiff(task.due_at.slice(0,10)) ?? 0)<0).length)} detail="Precisam de uma revisão" tone="rose" icon={<CalendarDays size={16}/>} /></div>
      <article className="workspace-card"><SectionHead eyebrow="LISTA DA CASA" title="Pendências domésticas" description="Conclua uma tarefa com um toque. A lista é alimentada pelos itens categorizados como Casa." action={primaryAdd("Tarefa: Casa - ", "Adicionar")}/>{householdTasks.length ? <div className="workspace-task-list">{householdTasks.slice().sort((a,b)=>(a.done?1:0)-(b.done?1:0) || PRIORITY_RANK[a.tag]-PRIORITY_RANK[b.tag]).map((task)=><div className={"workspace-task-row "+(task.done?"complete":"")} key={task.id}><button className={"workspace-check "+(task.done?"checked":"")} onClick={()=>void safely(()=>onToggleTask(task))} disabled={busyAction}>{task.done&&<Check size={13}/>}</button><div className="workspace-task-copy"><strong>{task.title}</strong><div><span>{task.category||"Casa"}</span><i/><span className={"workspace-priority "+task.tag.toLowerCase()}>{task.tag}</span></div></div><small className="workspace-task-due">{task.done?"Concluída":task.due_at?fmtDate(task.due_at.slice(0,10)):"Sem prazo"}</small></div>)}</div> : <EmptyState icon={<Home size={22}/>} title="Sua casa está sem pendências cadastradas." text="Adicione tarefas de limpeza, compras, organização ou manutenção quando surgirem." action={primaryAdd("Tarefa: Casa - ", "Criar tarefa doméstica")}/>}</article>
      <div className="workspace-tip"><Sparkles size={14}/><span><strong>Atalho:</strong> escreva “Tarefa: Casa - lavar roupa” na captura rápida para manter tudo nesta área.</span></div>
    </section>;
  }

  if (active === "Diário") {
    return <section className="workspace-screen">
      {topHeader("Um lugar privado para tirar ideias da cabeça, registrar o dia e perceber padrões.", primaryAdd("Ideia: ", "Nova anotação"))}
      <div className="workspace-journal-banner"><span><BookOpen size={22}/></span><div><span className="eyebrow">SEU ESPAÇO DE REFLEXÃO</span><h2>Não precisa escrever bonito. Só precisa ser seu.</h2><p>Uma frase sobre o dia também vale. Escreva livremente e volte quando quiser.</p></div><div className="workspace-journal-count"><strong>{journal.length}</strong><small>registros</small></div></div>
      <div className="workspace-journal-tools"><div className="workspace-search wide"><Search size={14}/><input value={journalSearch} onChange={(event)=>setJournalSearch(event.target.value)} placeholder="Buscar por palavra, ideia ou sentimento"/></div><span>{filteredJournal.length} encontrados</span></div>
      <section className="workspace-journal-grid">{filteredJournal.map((entry,index)=><article className={"workspace-journal-card note-tone-"+(index%4)} key={entry.id}><div className="workspace-journal-card-top"><span>{entry.mood ? "Mood · "+entry.mood : "Registro pessoal"}</span><small>{fmtDate(entry.entry_date)}</small></div><h3>{entry.title}</h3><p>{entry.body}</p><div className="workspace-journal-foot"><span>{entry.body.trim().split(/\s+/).filter(Boolean).length} palavras</span><button onClick={()=>onAddCapture("Ideia: Continuação de "+entry.title+" — ")}><Plus size={12}/> Continuar ideia</button></div></article>)}{filteredJournal.length===0&&<EmptyState icon={<BookOpen size={22}/>} title="Sua próxima ideia ainda não chegou." text="Use a captura para guardar reflexão, ideia criativa, gratidão ou algo que você não quer esquecer." action={primaryAdd("Ideia: ", "Escrever primeira nota")}/>}</section>
      <div className="workspace-tip"><Sparkles size={14}/><span><strong>Sem pressão:</strong> não precisa virar hábito perfeito. Volte para escrever quando isso te ajudar.</span></div>
    </section>;
  }

  if (active === "Estudos") {
    return <section className="workspace-screen">
      {topHeader("Acompanhe leituras, cursos e assuntos que vão ampliar seu repertório.", primaryAdd("Estudo: ", "Adicionar estudo"))}
      <div className="workspace-study-hero"><div><span className="eyebrow">SUA BIBLIOTECA DE APRENDIZADO</span><h2>Aprender também merece espaço.</h2><p>Divida o aprendizado em etapas pequenas e volte sempre de onde parou.</p></div><div className="workspace-study-summary"><strong>{studies.length}</strong><small>itens salvos</small><span>{studyDone} concluídos</span></div></div>
      <div className="workspace-stat-grid three"><MiniStat label="Em andamento" value={String(studyActive.length)} detail="Cursos e leituras ativos" tone="lavender" icon={<BookOpen size={16}/>} /><MiniStat label="Concluídos" value={String(studyDone)} detail="Conhecimento acumulado" tone="mint" icon={<Check size={16}/>} /><MiniStat label="Progresso médio" value={studies.length?Math.round(studies.reduce((sum,item)=>sum+item.progress,0)/studies.length)+"%":"—"} detail="Entre os itens cadastrados" tone="coral" icon={<TrendingUp size={16}/>} /></div>
      <article className="workspace-card"><SectionHead eyebrow="TRILHA DE APRENDIZADO" title="O que você está estudando" description="Atualize o progresso quando terminar uma aula, capítulo ou etapa." action={<div className="workspace-filter-pills compact">{["Todos","Para começar","Em andamento","Concluídos"].map((item)=><button key={item} className={studyFilter===item?"active":""} onClick={()=>setStudyFilter(item)}>{item}</button>)}</div>}/>{filteredStudies.length ? <div className="workspace-study-list">{filteredStudies.map((item)=> <article className="workspace-study-row" key={item.id}><span className="workspace-study-icon">{/livro|leitura/i.test(item.kind)?<BookOpen size={17}/>:<Lightbulb size={17}/>}</span><div className="workspace-study-copy"><div className="workspace-study-title"><strong>{item.title}</strong><span>{item.kind}</span></div><small>{item.status}</small><div className="workspace-category-track"><i style={{width:Math.min(100,Math.max(0,item.progress))+"%"}}/></div></div><div className="workspace-study-progress"><strong>{item.progress}%</strong><button disabled={busyAction||item.progress>=100} onClick={()=>void safely(()=>onUpdateStudy(item.id,{progress:Math.min(100,item.progress+10),status:item.progress>=90?"Concluído":"Em andamento"}),item.progress>=90?"Estudo concluído!":"Progresso atualizado.")}>{item.progress>=100?"Concluído":"+10%"}</button></div></article>)}</div> : <EmptyState icon={<BookOpen size={23}/>} title="Sua próxima trilha começa com um item." text="Salve um livro, curso, pesquisa ou habilidade que queira desenvolver." action={primaryAdd("Estudo: ", "Adicionar primeiro estudo")}/>}</article>
      <div className="workspace-tip"><Sparkles size={14}/><span><strong>Para aprender sem travar:</strong> defina uma próxima ação pequena, como “ler 10 páginas” ou “ver uma aula”.</span></div>
    </section>;
  }

  if (active === "Projetos") {
    const statusTone = (status: string) =>
      /conclu/i.test(status) ? "done"
      : /parcial/i.test(status) ? "partial"
      : /espera|aguard|confirm|pausad/i.test(status) ? "waiting"
      : /planej/i.test(status) ? "planning"
      : "active";

    const renderStatusSelect = (project: Project) => (
      <label className="workspace-project-status-control">
        <span>Status do projeto</span>
        <select
          value={project.status}
          onChange={(event) => void safely(() => onUpdateProject(project.id, { status: event.target.value }), "Status do projeto atualizado.")}
          aria-label={"Status de " + project.title}
        >
          {projectStatuses.map((status) => <option key={status}>{status}</option>)}
        </select>
      </label>
    );

    const selectedProject = projectNavigation.length
      ? projects.find((item) => String(item.id) === String(projectNavigation[projectNavigation.length - 1]))
      : undefined;
    const navigationItems = projectNavigation
      .map((id) => projects.find((item) => String(item.id) === String(id)))
      .filter((item): item is Project => Boolean(item));
    const selectedChildren = selectedProject
      ? projectChildren(selectedProject.id).filter((child) => projectVisible(child))
      : [];
    const selectedTasks = selectedProject
      ? tasks.filter((task) => String(task.project_id || "") === String(selectedProject.id))
      : [];
    const selectedTasksDone = selectedTasks.filter((task) => task.done).length;
    const selectedTasksProgress = selectedTasks.length ? Math.round(selectedTasksDone / selectedTasks.length * 100) : 0;

    const submitSubproject = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!selectedProject || !subprojectDraft.title.trim()) return;
      await safely(async () => {
        await onCreateProject({
          title: subprojectDraft.title.trim(),
          parent_project_id: String(selectedProject.id),
          client: subprojectDraft.client.trim() || selectedProject.client || null,
          status: subprojectDraft.status,
          due_date: subprojectDraft.due_date || null,
          notes: subprojectDraft.notes.trim() || null,
        });
        setShowSubprojectForm(false);
        setSubprojectDraft({ title: "", client: "", status: "Em andamento", due_date: "", notes: "" });
      }, "Subprojeto criado e vinculado ao projeto.");
    };

    const submitProjectTask = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!selectedProject || !projectTaskDraft.title.trim()) return;
      const dueAt = projectTaskDraft.due_date
        ? new Date(projectTaskDraft.due_date + "T00:00:00-03:00").toISOString()
        : null;
      await safely(async () => {
        await onCreateTask({
          title: projectTaskDraft.title.trim(),
          category: "Trabalho",
          tag: projectTaskDraft.tag,
          due_at: dueAt,
          project_id: String(selectedProject.id),
          description: "",
          status: "A fazer",
          steps: [],
          recurrence_rule: projectTaskDraft.recurrence_rule,
        });
        setShowProjectTaskForm(false);
        setProjectTaskDraft({ title: "", due_date: "", tag: "Média", recurrence_rule: null });
      }, "Tarefa criada e vinculada ao projeto.");
    };

    const renderProjectCard = (project: Project, isRoot = false) => {
      const children = projectChildren(project.id).filter((child) => projectVisible(child));
      const projectTasks = tasks.filter((task) => String(task.project_id || "") === String(project.id));
      const completedTasks = projectTasks.filter((task) => task.done).length;
      const progress = projectTasks.length ? Math.round(completedTasks / projectTasks.length * 100) : 0;
      const tone = statusTone(project.status);
      return (
        <button
          type="button"
          className={`workspace-project-overview-card ${isRoot ? "is-root" : "is-subproject"}`}
          key={project.id}
          onClick={() => { setProjectNavigation((current) => isRoot ? [project.id] : [...current, project.id]); setShowSubprojectForm(false); setShowProjectTaskForm(false); }}
          aria-label={`Abrir projeto ${project.title}`}
        >
          <span className="workspace-project-overview-top">
            <span className="workspace-project-icon"><BriefcaseBusiness size={18}/></span>
            <span className={`workspace-project-status ${tone}`}>{project.status}</span>
          </span>
          <span className="workspace-project-overview-title">{project.title}</span>
          {project.client && <span className="workspace-project-overview-client">{project.client}</span>}
          <span className="workspace-project-overview-notes">{project.notes || (children.length ? "Organize e acompanhe os subprojetos desta frente." : "Abra para ver detalhes e informações do projeto.")}</span>
          <span className="workspace-project-overview-footer">
            <span className="workspace-project-overview-meta">
              {children.length > 0
                ? <><BriefcaseBusiness size={13}/>{children.length} {children.length === 1 ? "subprojeto" : "subprojetos"}</>
                : projectTasks.length > 0
                  ? <><Check size={13}/>{completedTasks}/{projectTasks.length} tarefas</>
                  : project.due_date
                    ? <><CalendarDays size={13}/>{fmtDate(project.due_date)}</>
                    : <><Clock3 size={13}/>Sem prazo definido</>}
            </span>
            {projectTasks.length > 0 && <span className="workspace-project-overview-progress">{progress}%</span>}
            <span className="workspace-project-overview-open">Abrir <ChevronRight size={15}/></span>
          </span>
        </button>
      );
    };

    return <section className="workspace-screen workspace-career-screen">
      {localNotice && <div className="workspace-notice"><CircleCheck size={14}/>{localNotice}<button onClick={() => setLocalNotice("")} aria-label="Fechar aviso"><X size={13}/></button></div>}

      {selectedProject ? (
        <div className="workspace-project-detail-page">
          <div className="workspace-project-detail-navigation">
            <button type="button" className="workspace-project-back" onClick={() => setProjectNavigation([])}>
              <ChevronRight size={16}/> Todos os projetos
            </button>
            <nav className="workspace-project-breadcrumbs" aria-label="Caminho do projeto">
              {navigationItems.map((item, index) => (
                <span className="workspace-project-breadcrumb-part" key={item.id}>
                  {index > 0 && <ChevronRight size={13}/>}
                  <button
                    type="button"
                    className={index === navigationItems.length - 1 ? "is-current" : ""}
                    onClick={() => setProjectNavigation((current) => current.slice(0, index + 1))}
                  >{item.title}</button>
                </span>
              ))}
            </nav>
          </div>

          <div className="workspace-project-detail-hero">
            <div className="workspace-project-detail-main">
              <span className="eyebrow">{selectedProject.parent_project_id ? "SUBPROJETO" : "PROJETO PRINCIPAL"}</span>
              <span className="workspace-project-detail-icon"><BriefcaseBusiness size={22}/></span>
              <h1>{selectedProject.title}<span>.</span></h1>
              {selectedProject.client && <p className="workspace-project-detail-client">{selectedProject.client}</p>}
              <p className="workspace-project-detail-notes">{selectedProject.notes || "Este é o espaço central para organizar os detalhes, o andamento e os subprojetos desta frente."}</p>
              <div className="workspace-project-detail-facts">
                <span><BriefcaseBusiness size={15}/>{selectedChildren.length} {selectedChildren.length === 1 ? "subprojeto direto" : "subprojetos diretos"}</span>
                <span><Check size={15}/>{selectedTasksDone}/{selectedTasks.length} tarefas concluídas</span>
                {selectedProject.due_date && <span><CalendarDays size={15}/>Prazo: {fmtDate(selectedProject.due_date)}</span>}
              </div>
            </div>
            <aside className="workspace-project-detail-side">
              <span className={`workspace-project-status ${statusTone(selectedProject.status)}`}>{selectedProject.status}</span>
              {renderStatusSelect(selectedProject)}
              {selectedTasks.length > 0 ? (
                <div className="workspace-project-detail-progress">
                  <div><span>Progresso das tarefas</span><strong>{selectedTasksProgress}%</strong></div>
                  <span className="workspace-project-task-track"><i style={{ width: selectedTasksProgress + "%" }}/></span>
                </div>
              ) : (
                <div className="workspace-project-detail-no-tasks"><Sparkles size={15}/>Nenhuma tarefa vinculada diretamente.</div>
              )}
            </aside>
          </div>

          <section className="workspace-project-detail-section">
            <div className="workspace-project-detail-section-head">
              <div><span className="eyebrow">ACOMPANHAMENTO</span><h2>Tarefas deste projeto</h2></div>
              <div className="workspace-project-section-actions">
                <span>{selectedTasksDone} de {selectedTasks.length} concluídas</span>
                <button type="button" className="workspace-project-inline-action" onClick={() => { setShowProjectTaskForm((current) => !current); setShowSubprojectForm(false); }}>
                  <Plus size={14}/>{showProjectTaskForm ? "Cancelar" : "Nova tarefa"}
                </button>
              </div>
            </div>
            {showProjectTaskForm && (
              <form className="workspace-project-create-form workspace-project-task-form" onSubmit={submitProjectTask}>
                <div className="workspace-project-form-intro">
                  <strong>Adicionar tarefa a {selectedProject.title}</strong>
                  <p>A tarefa será vinculada a este projeto e também aparecerá na página Tarefas.</p>
                </div>
                <label className="workspace-project-form-field workspace-project-form-field-wide">
                  <span>O que precisa ser feito?</span>
                  <input autoFocus maxLength={160} required value={projectTaskDraft.title} onChange={(event) => setProjectTaskDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: finalizar a apresentação do brandbook"/>
                </label>
                <label className="workspace-project-form-field">
                  <span>Prazo (opcional)</span>
                  <input type="date" value={projectTaskDraft.due_date} onChange={(event) => setProjectTaskDraft((current) => ({ ...current, due_date: event.target.value }))}/>
                </label>
                <label className="workspace-project-form-field">
                  <span>Prioridade</span>
                  <select value={projectTaskDraft.tag} onChange={(event) => setProjectTaskDraft((current) => ({ ...current, tag: event.target.value as Task["tag"] }))}>
                    <option>Baixa</option><option>Média</option><option>Alta</option>
                  </select>
                </label>
                <label className="workspace-project-form-field">
                  <span>Repetição</span>
                  <select value={projectTaskDraft.recurrence_rule ?? "none"} onChange={(event) => setProjectTaskDraft((current) => ({ ...current, recurrence_rule: event.target.value === "none" ? null : event.target.value as "daily" | "weekdays" }))}>
                    <option value="none">Não se repete</option>
                    <option value="daily">Todos os dias</option>
                    <option value="weekdays">Dias úteis (seg. a sex.)</option>
                  </select>
                </label>
                {projectTaskDraft.recurrence_rule && <p className="workspace-project-form-recurrence-note"><Clock3 size={12}/>As ocorrências serão criadas com o mesmo projeto vinculado e aparecerão na Agenda.</p>}
                <div className="workspace-project-form-actions">
                  <button type="button" className="secondary" onClick={() => setShowProjectTaskForm(false)}>Cancelar</button>
                  <button type="submit" className="primary"><Plus size={14}/>Criar tarefa</button>
                </div>
              </form>
            )}
            {selectedTasks.length > 0 ? (
              <div className="workspace-project-detail-task-list">
                {selectedTasks.map((task) => (
                  <div className={`workspace-project-detail-task ${task.done ? "is-done" : ""}`} key={task.id}>
                    <button type="button" className="workspace-project-detail-task-check" onClick={() => void safely(() => onToggleTask(task), task.done ? "Tarefa reaberta." : "Tarefa concluída.")} aria-label={task.done ? "Reabrir tarefa " + task.title : "Concluir tarefa " + task.title}>
                      {task.done ? <Check size={14}/> : null}
                    </button>
                    <span className="workspace-project-detail-task-title">{task.title}</span>
                    <span className="workspace-project-detail-task-status">{task.done ? "Concluída" : task.status || "A fazer"}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="workspace-project-detail-empty workspace-project-task-empty">
                <span className="workspace-project-detail-empty-icon"><Check size={19}/></span>
                <h3>Nenhuma tarefa vinculada ainda</h3>
                <p>Crie tarefas aqui para que elas já nasçam associadas a este projeto ou subprojeto.</p>
              </div>
            )}
          </section>

          <section className="workspace-project-detail-section">
            <div className="workspace-project-detail-section-head">
              <div><span className="eyebrow">ESTRUTURA DO PROJETO</span><h2>Subprojetos</h2></div>
              <div className="workspace-project-section-actions">
                <span>{selectedChildren.length} {selectedChildren.length === 1 ? "item" : "itens"}</span>
                <button type="button" className="workspace-project-inline-action" onClick={() => { setShowSubprojectForm((current) => !current); setShowProjectTaskForm(false); }}>
                  <Plus size={14}/>{showSubprojectForm ? "Cancelar" : "Novo subprojeto"}
                </button>
              </div>
            </div>
            {showSubprojectForm && (
              <form className="workspace-project-create-form" onSubmit={submitSubproject}>
                <div className="workspace-project-form-intro">
                  <strong>Novo subprojeto em {selectedProject.title}</strong>
                  <p>Ele ficará organizado dentro deste projeto e poderá ter seus próprios subprojetos e tarefas.</p>
                </div>
                <label className="workspace-project-form-field workspace-project-form-field-wide">
                  <span>Nome do subprojeto</span>
                  <input autoFocus maxLength={120} required value={subprojectDraft.title} onChange={(event) => setSubprojectDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: Identidade visual, Brandbook, Lançamento..."/>
                </label>
                <label className="workspace-project-form-field">
                  <span>Cliente (opcional)</span>
                  <input maxLength={120} value={subprojectDraft.client} onChange={(event) => setSubprojectDraft((current) => ({ ...current, client: event.target.value }))} placeholder={selectedProject.client || "Cliente ou frente"}/>
                </label>
                <label className="workspace-project-form-field">
                  <span>Status inicial</span>
                  <select value={subprojectDraft.status} onChange={(event) => setSubprojectDraft((current) => ({ ...current, status: event.target.value }))}>
                    {projectStatuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label className="workspace-project-form-field">
                  <span>Prazo (opcional)</span>
                  <input type="date" value={subprojectDraft.due_date} onChange={(event) => setSubprojectDraft((current) => ({ ...current, due_date: event.target.value }))}/>
                </label>
                <label className="workspace-project-form-field workspace-project-form-field-wide">
                  <span>Notas (opcional)</span>
                  <textarea rows={3} value={subprojectDraft.notes} onChange={(event) => setSubprojectDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Contexto, entregáveis ou próxima etapa..."/>
                </label>
                <div className="workspace-project-form-actions">
                  <button type="button" className="secondary" onClick={() => setShowSubprojectForm(false)}>Cancelar</button>
                  <button type="submit" className="primary"><Plus size={14}/>Criar subprojeto</button>
                </div>
              </form>
            )}
            {selectedChildren.length > 0 ? (
              <div className="workspace-project-detail-grid">
                {selectedChildren.map((child) => renderProjectCard(child))}
              </div>
            ) : (
              <div className="workspace-project-detail-empty">
                <span className="workspace-project-detail-empty-icon"><BriefcaseBusiness size={20}/></span>
                <h3>Este projeto não tem subprojetos</h3>
                <p>Esta página reúne status, informações e tarefas vinculadas a este item.</p>
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {topHeader("Uma visão limpa de cada frente. Abra um card para entrar nos detalhes e navegar pelos subprojetos.", primaryAdd("Projeto: ", "Novo projeto"))}
          <div className="workspace-stat-grid four">
            <MiniStat label="Projetos ativos" value={String(activeProjects.length)} detail="Não marcados como concluídos" tone="coral" icon={<BriefcaseBusiness size={16}/>} />
            <MiniStat label="Em andamento" value={String(projects.filter((item) => /andamento/i.test(item.status)).length)} detail="Trabalho em execução" tone="lavender" icon={<Activity size={16}/>} />
            <MiniStat label="Em espera" value={String(projects.filter((item) => /espera|aguard/i.test(item.status)).length)} detail="Dependem de retorno ou decisão" tone="gold" icon={<Clock3 size={16}/>} />
            <MiniStat label="Concluídos" value={String(projects.filter((item) => /conclu/i.test(item.status)).length)} detail="Projetos encerrados" tone="mint" icon={<Check size={16}/>} />
          </div>
          <article className="workspace-card workspace-career-projects">
            <SectionHead
              eyebrow="PIPELINE DE TRABALHO"
              title="Seus projetos"
              description="Todos os projetos no mesmo formato. Abra um card para visualizar sua estrutura sem empilhar subprojetos na grade."
              action={<label className="workspace-project-filter"><span>Filtrar projetos</span><select value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)}>{["Todos", "Ativos", "Em andamento", "Planejamento", "Em espera", "Aguardando cliente", "Parcialmente concluído", "Concluído", "Pausado", "A confirmar"].map((item) => <option key={item}>{item}</option>)}</select></label>}
            />
            {rootProjects.length ? (
              <div className="workspace-project-overview-grid">
                {rootProjects.map((project) => renderProjectCard(project, true))}
              </div>
            ) : <EmptyState icon={<BriefcaseBusiness size={22}/>} title="Nenhum projeto nessa seleção." text="Troque o filtro ou adicione um projeto novo." action={primaryAdd("Projeto: ", "Criar projeto")}/>}
          </article>
          <div className="workspace-tip"><Sparkles size={14}/><span><strong>Fluxo leve:</strong> mantenha “Em andamento” para o que está realmente em execução e “Em espera” para o que depende de alguém.</span></div>
        </>
      )}
    </section>;
  }

  if (active === "Entretenimento") {
    return <section className="workspace-screen">
      {topHeader("Sua lista pessoal de livros, filmes, séries, músicas e lugares para conhecer.", <button className="primary workspace-main-add" onClick={()=>{setMediaDraft({title:"",media_type:"Filme",status:"Quero conferir",notes:""});setMediaForm(true);}}><Plus size={14}/> Adicionar à lista</button>)}
      {localNotice && <div className="workspace-notice"><CircleCheck size={14}/>{localNotice}<button onClick={()=>setLocalNotice("")}><X size={13}/></button></div>}
      <div className="workspace-stat-grid three"><MiniStat label="Na lista" value={String(mediaItems.filter((item)=>item.status==="Quero conferir").length)} detail="Para quando pintar tempo" tone="coral" icon={<Film size={16}/>} /><MiniStat label="Em andamento" value={String(mediaInProgress)} detail="O que você começou" tone="lavender" icon={<BookOpen size={16}/>} /><MiniStat label="Concluídos" value={String(mediaDone)} detail="Experiências aproveitadas" tone="mint" icon={<Check size={16}/>} /></div>
      <div className="workspace-media-header"><div><span className="eyebrow">CURADORIA PESSOAL</span><h2>O que ver, ler ou ouvir depois.</h2></div><div className="workspace-filter-pills">{["Todos",...MEDIA_STATUSES].map((item)=> <button key={item} className={mediaFilter===item?"active":""} onClick={()=>setMediaFilter(item)}>{item}</button>)}</div></div>
      {filteredMedia.length ? <div className="workspace-media-grid">{filteredMedia.map((item,index)=> <article className={"workspace-media-card media-tone-"+(index%4)} key={item.id}><div className="workspace-media-cover"><span>{item.media_type==="Livro"?<BookOpen size={28}/>:item.media_type==="Música"?<Music size={28}/>:item.media_type==="Lugar"?<MapPin size={28}/>:<Film size={28}/>}</span><small>{item.media_type}</small></div><div className="workspace-media-copy"><h3>{item.title}</h3>{item.notes&&<p>{item.notes}</p>}<label>Status<select value={item.status} onChange={(event)=>void safely(()=>onUpdateMedia(item.id,{status:event.target.value}),"Lista atualizada.")}>{MEDIA_STATUSES.map((status)=> <option key={status}>{status}</option>)}</select></label><div className="workspace-media-rating"><span>Avaliação</span><div>{[1,2,3,4,5].map((star)=> <button key={star} title={star+" estrelas"} aria-label={star+" estrelas"} onClick={()=>void safely(()=>onUpdateMedia(item.id,{rating:star}),"Avaliação salva.")}><Star size={13} fill={(item.rating??0)>=star?"currentColor":"none"}/></button>)}</div><button className="workspace-icon-button danger" onClick={()=>void safely(()=>onDeleteMedia(item.id),"Item removido da lista.")} aria-label={"Excluir "+item.title}><X size={13}/></button></div></div></article>)}</div> : <EmptyState icon={<Film size={23}/>} title="Sua próxima descoberta ainda não está salva." text="Guarde títulos para parar de perder recomendações no meio das mensagens." action={<button className="primary" onClick={()=>setMediaForm(true)}><Plus size={13}/> Salvar uma recomendação</button>}/>}
      {mediaForm && <div className="workspace-modal-backdrop" onClick={()=>setMediaForm(false)}><form className="workspace-modal" onSubmit={(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();void safely(async()=>{if(!mediaDraft.title.trim())throw new Error("Adicione um título para salvar.");await onCreateMedia({title:mediaDraft.title.trim(),media_type:mediaDraft.media_type,status:mediaDraft.status,notes:mediaDraft.notes.trim()||null});setMediaForm(false);setMediaDraft({title:"",media_type:"Filme",status:"Quero conferir",notes:""});},"Adicionado à sua lista.");}} onClick={(event)=>event.stopPropagation()}><div className="workspace-modal-head"><div><span className="eyebrow">SUA CURADORIA</span><h2>Guardar para depois.</h2><p>Salve uma recomendação e atualize o status quando quiser.</p></div><button type="button" onClick={()=>setMediaForm(false)}><X size={15}/></button></div><label className="workspace-field">Título<input required maxLength={120} autoFocus value={mediaDraft.title} onChange={(event)=>setMediaDraft((value)=>({...value,title:event.target.value}))} placeholder="Ex.: Perfect Days"/></label><div className="workspace-form-two"><label className="workspace-field">Tipo<select value={mediaDraft.media_type} onChange={(event)=>setMediaDraft((value)=>({...value,media_type:event.target.value}))}>{MEDIA_TYPES.map((item)=><option key={item}>{item}</option>)}</select></label><label className="workspace-field">Status<select value={mediaDraft.status} onChange={(event)=>setMediaDraft((value)=>({...value,status:event.target.value}))}>{MEDIA_STATUSES.map((item)=><option key={item}>{item}</option>)}</select></label></div><label className="workspace-field">Por que guardar? (opcional)<textarea rows={2} maxLength={240} value={mediaDraft.notes} onChange={(event)=>setMediaDraft((value)=>({...value,notes:event.target.value}))} placeholder="Quem indicou, por que chamou atenção…"/></label><div className="workspace-modal-actions"><button type="button" className="secondary" onClick={()=>setMediaForm(false)}>Cancelar</button><button type="submit" className="primary" disabled={busyAction}>Salvar item</button></div></form></div>}
    </section>;
  }

  if (active === "Ajustes") {
    return <section className="workspace-screen">
      {topHeader("Conexões, privacidade e acesso — sem misturar configurações com suas listas do dia a dia.", null)}
      <div className="workspace-settings-intro"><span><Zap size={19}/></span><div><span className="eyebrow">CONEXÕES DA CENTRAL</span><h2>Suas ferramentas, no mesmo lugar.</h2><p>As integrações são opcionais. Os dados só aparecem quando a conexão e a sessão estão válidas.</p></div></div>
      <div className="workspace-settings-account"><span><LockIcon/></span><div><small>CONTA ATIVA</small><strong>{accountEmail || "Modo local neste navegador"}</strong><p>Os registros sincronizados ficam associados à sua conta e protegidos pelas políticas do banco.</p></div>{onSignOut && accountEmail && <button className="secondary" onClick={onSignOut}>Sair da conta</button>}</div>
      {settingsContent}
      <div className="workspace-integrations">{integrations}</div>
      <article className="workspace-card workspace-settings-note"><span><Sparkles size={15}/></span><div><strong>Dica de organização</strong><p>Conecte só as ferramentas que realmente ajudam sua rotina. Revise as permissões sempre que deixar de usar uma integração.</p></div></article>
    </section>;
  }
  return <section className="workspace-screen">{topHeader("Suas páginas, com informação clara e ações úteis.", null)}<EmptyState icon={<ListFilter size={24}/>} title="Página não encontrada." text="Escolha uma área na navegação principal."/></section>;
}

function SaveIcon() { return <Check size={14}/>; }
function LockIcon() { return <span className="workspace-lock-emoji">🔒</span>; }
