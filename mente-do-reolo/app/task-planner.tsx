"use client";

import { useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, Download, FileText, Inbox, RefreshCw,
  ListChecks, ListTodo, Paperclip, Pencil, Plus, Search, Sparkles, Target, Trash2, Upload, X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Priority = "Alta" | "Média" | "Baixa";
export type PlannerTaskStatus = "A fazer" | "Em andamento" | "Pausada" | "Aguardando" | "Bloqueada" | "Concluída";
export type PlannerTaskStep = { id: string; title: string; done: boolean };
export type PlannerTaskAttachment = { id: string; name: string; path: string; mime_type: string; size: number; uploaded_at: string };
const TASK_STATUSES: PlannerTaskStatus[] = ["A fazer", "Em andamento", "Pausada", "Aguardando", "Bloqueada", "Concluída"];
export type PlannerTask = {
  id: string | number;
  title: string;
  tag: Priority;
  when: string;
  done: boolean;
  due_at?: string | null;
  category?: string;
  project_id?: string | null;
  description?: string | null;
  status?: PlannerTaskStatus;
  steps?: PlannerTaskStep[];
  attachments?: PlannerTaskAttachment[];
  recurrence_rule?: "daily" | "weekdays" | null;
  recurrence_series_id?: string | null;
  recurrence_date?: string | null;
  recurrence_start_date?: string | null;
};
export type PlannerProjectOption = { id: string | number; title: string; client?: string | null; status?: string; parent_project_id?: string | null };
export type PlannerTaskDraft = {
  title: string;
  category: string;
  tag: Priority;
  due_at: string | null;
  project_id?: string | null;
  description?: string;
  status?: PlannerTaskStatus;
  steps?: PlannerTaskStep[];
  recurrence_rule?: "daily" | "weekdays" | null;
};
export type PlannerTaskUpdates = Partial<PlannerTaskDraft> & { attachments?: PlannerTaskAttachment[] };

type View = "Entrada" | "Hoje" | "Semana" | "Mês" | "Atrasadas" | "Concluídas" | "Todas";
type Props = {
  tasks: PlannerTask[];
  loading?: boolean;
  onToggleTask: (task: PlannerTask) => void | Promise<void>;
  onCreateTask: (draft: PlannerTaskDraft) => void | Promise<void>;
  onUpdateTask: (task: PlannerTask, updates: PlannerTaskUpdates) => void | Promise<void>;
  projects?: PlannerProjectOption[];
};

const VIEWS: { key: View; label: string; icon: typeof Inbox }[] = [
  { key: "Hoje", label: "Hoje", icon: Target },
  { key: "Entrada", label: "Caixa de entrada", icon: Inbox },
  { key: "Semana", label: "Semana", icon: CalendarDays },
  { key: "Mês", label: "Mês", icon: CalendarDays },
  { key: "Atrasadas", label: "Atrasadas", icon: Clock3 },
  { key: "Concluídas", label: "Concluídas", icon: CircleCheck },
  { key: "Todas", label: "Todas", icon: ListTodo },
];
const PRIORITIES: Priority[] = ["Alta", "Média", "Baixa"];
const BASE_AREAS = ["Pessoal", "Trabalho", "Reolo Studio", "Saúde", "Fitness", "Nutrição", "Estudos", "Finanças", "Ministério", "Casa", "Criatividade", "Relacionamentos"];
const RANK: Record<Priority, number> = { Alta: 0, Média: 1, Baixa: 2 };

function todayKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}
function dateKey(value: Date) {
  const y = value.getFullYear();
  const m = String(value.getMonth() + 1).padStart(2, "0");
  const d = String(value.getDate()).padStart(2, "0");
  return [y, m, d].join("-");
}
function localDateKey(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value.slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return part("year") + "-" + part("month") + "-" + part("day");
}
function dateFromKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year || 2000, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}
function dayOffset(target: string, base = todayKey()) {
  return Math.round((Date.UTC(Number(target.slice(0, 4)), Number(target.slice(5, 7)) - 1, Number(target.slice(8, 10))) -
    Date.UTC(Number(base.slice(0, 4)), Number(base.slice(5, 7)) - 1, Number(base.slice(8, 10)))) / 86400000);
}
function formatDay(value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "America/Sao_Paulo" }).format(dateFromKey(value)).replace(".", "");
}
function formatDue(value?: string | null) {
  if (!value) return "Sem data";
  const key = localDateKey(value);
  const offset = dayOffset(key);
  const clock = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  const hasTime = clock !== "00:00";
  if (offset === 0) return "Hoje" + (hasTime ? " · " + clock : "");
  if (offset === 1) return "Amanhã" + (hasTime ? " · " + clock : "");
  if (offset < 0) return "Atrasada · " + formatDay(key);
  return formatDay(key) + (hasTime ? " · " + clock : "");
}
function dueIso(date: string, time: string) {
  if (!date) return null;
  return new Date(date + "T" + (time || "00:00") + ":00-03:00").toISOString();
}
function monthLabel(key: string) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(dateFromKey(key));
}
function startOfWeek(key: string) {
  const start = dateFromKey(key);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}
function taskMatchesDate(task: PlannerTask, key: string) {
  return !task.done && localDateKey(task.due_at) === key;
}
function blankDraft(date = ""): { title: string; category: string; tag: Priority; date: string; time: string; project_id: string; description: string; status: PlannerTaskStatus; steps: PlannerTaskStep[]; recurrence_rule: "daily" | "weekdays" | null } {
  return { title: "", category: "Pessoal", tag: "Média", date, time: "", project_id: "", description: "", status: "A fazer", steps: [], recurrence_rule: null };
}
function recurrenceLabel(rule?: "daily" | "weekdays" | null) {
  return rule === "daily" ? "Todos os dias" : rule === "weekdays" ? "Dias úteis (seg. a sex.)" : "Não se repete";
}
function taskStatus(task: PlannerTask): PlannerTaskStatus { return task.status || (task.done ? "Concluída" : "A fazer"); }
function statusClass(status: PlannerTaskStatus) { const classes: Record<PlannerTaskStatus, string> = { "A fazer": "todo", "Em andamento": "in-progress", "Pausada": "paused", "Aguardando": "waiting", "Bloqueada": "blocked", "Concluída": "done" }; return classes[status]; }
function formatFileSize(size: number) { if (size < 1024) return size + " B"; if (size < 1048576) return Math.round(size / 1024) + " KB"; return (size / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB"; }
function safeFileName(name: string) { return name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-100) || "anexo"; }

export function TaskPlanner({ tasks, projects = [], loading = false, onToggleTask, onCreateTask, onUpdateTask }: Props) {
  const projectById = useMemo(() => new Map<string, PlannerProjectOption>(projects.map((project) => [String(project.id), project] as const)), [projects]);
  const projectPath = useMemo(() => (projectId?: string | null) => {
    if (!projectId) return "";
    const path: string[] = [];
    const seen = new Set<string>();
    let current = projectById.get(String(projectId));
    while (current && !seen.has(String(current.id))) {
      seen.add(String(current.id));
      path.unshift(current.title);
      current = current.parent_project_id ? projectById.get(String(current.parent_project_id)) : undefined;
    }
    return path.join(" / ");
  }, [projectById]);
  const [view, setView] = useState<View>("Hoje");
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("Todas");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [calendarDate, setCalendarDate] = useState(todayKey());
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PlannerTask | null>(null);
  const [draft, setDraft] = useState(blankDraft(todayKey()));
  const [newStepTitle, setNewStepTitle] = useState("");
  const [attachments, setAttachments] = useState<PlannerTaskAttachment[]>([]);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentError, setAttachmentError] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const today = todayKey();

  const areas = useMemo(() => ["Todas", ...new Set([...BASE_AREAS, ...tasks.map((task) => task.category || "Pessoal")])], [tasks]);
  const counts = useMemo(() => {
    const open = tasks.filter((task) => !task.done);
    return {
      open: open.length,
      inbox: open.filter((task) => !task.due_at).length,
      today: open.filter((task) => localDateKey(task.due_at) === today).length,
      overdue: open.filter((task) => task.due_at && dayOffset(localDateKey(task.due_at)) < 0).length,
      done: tasks.filter((task) => task.done).length,
    };
  }, [tasks, today]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(calendarDate);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return dateKey(date);
    });
  }, [calendarDate]);

  const monthDays = useMemo(() => {
    const selected = dateFromKey(calendarDate);
    const first = new Date(selected.getFullYear(), selected.getMonth(), 1, 12, 0, 0, 0);
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(first);
      date.setDate(first.getDate() + index);
      return { key: dateKey(date), inMonth: date.getMonth() === selected.getMonth() };
    });
  }, [calendarDate]);

  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const due = localDateKey(task.due_at);
    const offset = due ? dayOffset(due) : null;
    const matchesView =
      view === "Todas" ||
      (view === "Concluídas" && task.done) ||
      (view === "Entrada" && !task.done && !task.due_at) ||
      (view === "Hoje" && !task.done && due === today) ||
      (view === "Semana" && !task.done && due !== "" && dayOffset(due, weekDays[0]) >= 0 && dayOffset(due, weekDays[0]) <= 6) ||
      (view === "Mês" && !task.done && due !== "" && due.slice(0, 7) === calendarDate.slice(0, 7) && due === calendarDate) ||
      (view === "Atrasadas" && !task.done && offset !== null && offset < 0);
    const matchesArea = areaFilter === "Todas" || (task.category || "Pessoal") === areaFilter;
    const matchesStatus = statusFilter === "Todos" || taskStatus(task) === statusFilter;
    const linkedProject = task.project_id ? projectById.get(String(task.project_id)) : undefined;
    const matchesText = (task.title + " " + (task.category ?? "") + " " + (task.description ?? "") + " " + taskStatus(task) + " " + (task.steps ?? []).map((step) => step.title).join(" ") + " " + projectPath(task.project_id ? String(task.project_id) : null) + " " + (linkedProject?.client ?? "")).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));
    return matchesView && matchesArea && matchesStatus && matchesText;
  }).sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const priority = RANK[a.tag] - RANK[b.tag];
    if (priority) return priority;
    return localDateKey(a.due_at || "9999-12-31").localeCompare(localDateKey(b.due_at || "9999-12-31"));
  }), [tasks, projectById, projectPath, view, areaFilter, statusFilter, query, today, weekDays, calendarDate]);

  function openCreate() {
    setEditing(null);
    setError("");
    setMessage("");
    setDraft(blankDraft(view === "Hoje" ? today : view === "Mês" ? calendarDate : ""));
    setNewStepTitle(""); setAttachments([]); setAttachmentError("");
    setShowForm(true);
  }
  function openEdit(task: PlannerTask) {
    setEditing(task);
    setError("");
    setMessage("");
    const date = localDateKey(task.due_at);
    const time = task.due_at ? new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(task.due_at)) : "";
    setDraft({ title: task.title, category: task.category || "Pessoal", tag: task.tag, date, time: date ? time : "", project_id: task.project_id ? String(task.project_id) : "", description: task.description ?? "", status: taskStatus(task), steps: Array.isArray(task.steps) ? task.steps.map((step) => ({ ...step })) : [], recurrence_rule: task.recurrence_rule ?? null });
    setAttachments(Array.isArray(task.attachments) ? task.attachments.map((item) => ({ ...item })) : []);
    setNewStepTitle(""); setAttachmentError("");
    setShowForm(true);
  }
  function closeForm() {
    if (busy || attachmentBusy) return;
    setShowForm(false);
    setEditing(null);
    setError("");
  }
  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title) { setError("Escreva um título para a tarefa."); return; }
    setBusy(true);
    setError("");
    try {
      const updates: PlannerTaskDraft = {
        title, category: draft.category, tag: draft.tag,
        due_at: dueIso(draft.date, draft.time), project_id: draft.project_id || null,
        description: draft.description.trim(), status: draft.status,
        steps: draft.steps.map((step) => ({ ...step, title: step.title.trim() })).filter((step) => step.title),
        recurrence_rule: draft.recurrence_rule ?? null,
      };
      if (editing) {
        await onUpdateTask(editing, updates);
        setMessage("Tarefa atualizada.");
      } else {
        await onCreateTask(updates);
        setMessage("Tarefa adicionada ao seu plano.");
      }
      setShowForm(false);
      setEditing(null);
      setDraft(blankDraft()); setAttachments([]); setNewStepTitle("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui salvar a tarefa.");
    } finally {
      setBusy(false);
    }
  }

  function addStep() {
    const title = newStepTitle.trim(); if (!title) return;
    setDraft((current) => ({ ...current, steps: [...current.steps, { id: "step-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7), title, done: false }] }));
    setNewStepTitle("");
  }
  function updateStep(stepId: string, updates: Partial<PlannerTaskStep>) {
    setDraft((current) => ({ ...current, steps: current.steps.map((step) => step.id === stepId ? { ...step, ...updates } : step) }));
  }
  function removeStep(stepId: string) { setDraft((current) => ({ ...current, steps: current.steps.filter((step) => step.id !== stepId) })); }

  async function uploadFiles(files: File[]) {
    if (!files.length) return;
    if (!editing) { setAttachmentError("Salve a tarefa primeiro; depois abra a edição para anexar arquivos."); return; }
    const client = supabase;
    if (!client) { setAttachmentError("Anexos precisam de uma conta conectada. O modo local salva detalhes e etapas."); return; }
    setAttachmentBusy(true); setAttachmentError("");
    try {
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError || !authData.user) throw new Error("Entre na sua conta para anexar arquivos.");
      let nextAttachments = [...attachments];
      for (const file of files) {
        if (file.size > 15 * 1024 * 1024) throw new Error(file.name + " ultrapassa o limite de 15 MB.");
        const attachmentId = crypto.randomUUID();
        const path = authData.user.id + "/" + String(editing.id) + "/" + attachmentId + "-" + safeFileName(file.name);
        const { error: uploadError } = await client.storage.from("task-attachments").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type || "application/octet-stream" });
        if (uploadError) throw new Error("Não consegui enviar " + file.name + ": " + uploadError.message);
        const attachment: PlannerTaskAttachment = { id: attachmentId, name: file.name, path, mime_type: file.type || "application/octet-stream", size: file.size, uploaded_at: new Date().toISOString() };
        const next = [...nextAttachments, attachment];
        try {
          await onUpdateTask(editing, { attachments: next });
          nextAttachments = next;
          setAttachments(next);
          setEditing((current) => current ? { ...current, attachments: next } : current);
        } catch (error) { await client.storage.from("task-attachments").remove([path]); throw error; }
      }
      setMessage(files.length === 1 ? "Anexo adicionado." : "Anexos adicionados.");
    } catch (caught) { setAttachmentError(caught instanceof Error ? caught.message : "Não consegui anexar o arquivo."); }
    finally { setAttachmentBusy(false); }
  }

  async function openAttachment(attachment: PlannerTaskAttachment) {
    const client = supabase;
    if (!client) { setAttachmentError("Conecte sua conta para abrir anexos."); return; }
    setAttachmentError("");
    const { data, error } = await client.storage.from("task-attachments").createSignedUrl(attachment.path, 60);
    if (error || !data?.signedUrl) { setAttachmentError(error?.message || "Não consegui abrir o anexo."); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function deleteAttachment(attachment: PlannerTaskAttachment) {
    const task = editing; const client = supabase;
    if (!task || !client) { setAttachmentError("Conecte sua conta para remover anexos."); return; }
    setAttachmentBusy(true); setAttachmentError("");
    const next = attachments.filter((item) => item.id !== attachment.id);
    try {
      await onUpdateTask(task, { attachments: next });
      setAttachments(next); setEditing((current) => current ? { ...current, attachments: next } : current);
      const { error } = await client.storage.from("task-attachments").remove([attachment.path]);
      if (error) setAttachmentError("A referência foi removida, mas não consegui apagar o arquivo: " + error.message);
      else setMessage("Anexo removido.");
    } catch (caught) { setAttachmentError(caught instanceof Error ? caught.message : "Não consegui remover o anexo."); }
    finally { setAttachmentBusy(false); }
  }

  const displayTasks = visibleTasks.filter((task) => view !== "Semana" || localDateKey(task.due_at) === calendarDate);
  const daySelectedCount = tasks.filter((task) => taskMatchesDate(task, calendarDate)).length;
  const isMonday = dateFromKey(today).getDay() === 1;
  const showWeeklyPlan = view === "Semana" || (view === "Hoje" && isMonday);
  const weeklyRecommendations = useMemo(() => {
    const relevant = tasks.filter((task) => !task.done).filter((task) => {
      const due = localDateKey(task.due_at);
      const offset = due ? dayOffset(due) : null;
      const withinWeek = due && dayOffset(due, weekDays[0]) >= 0 && dayOffset(due, weekDays[0]) <= 6;
      return (offset !== null && offset < 0) || withinWeek || (!due && task.tag === "Alta");
    });
    const bySeries = new Map<string, PlannerTask[]>();
    for (const task of relevant) {
      const key = task.recurrence_series_id ? "series:" + task.recurrence_series_id : "task:" + task.id;
      bySeries.set(key, [...(bySeries.get(key) ?? []), task]);
    }
    return [...bySeries.values()].map((items) => {
      const recurring = Boolean(items[0]?.recurrence_series_id);
      const upcoming = items.filter((task) => {
        const due = localDateKey(task.due_at);
        return due && dayOffset(due) >= 0;
      }).sort((a, b) => localDateKey(a.due_at).localeCompare(localDateKey(b.due_at)));
      const task = (recurring && upcoming.length ? upcoming[0] : items.slice().sort((a, b) => {
        const da = localDateKey(a.due_at);
        const db = localDateKey(b.due_at);
        if (!da && db) return 1;
        if (da && !db) return -1;
        return da.localeCompare(db);
      })[0])!;
      const due = localDateKey(task.due_at);
      const offset = due ? dayOffset(due) : null;
      const occurrences = recurring ? items.filter((item) => {
        const day = localDateKey(item.due_at);
        return day && dayOffset(day, weekDays[0]) >= 0 && dayOffset(day, weekDays[0]) <= 6;
      }).length : 1;
      const reason = offset !== null && offset < 0 ? "Prazo vencido"
        : offset !== null && offset <= 2 ? "Prazo próximo"
        : task.tag === "Alta" ? "Prioridade alta"
        : recurring ? "Rotina recorrente"
        : "Reservar um bloco de foco";
      const score = (offset !== null && offset < 0 ? -1000 + offset
        : offset !== null && offset <= 2 ? -600 + offset
        : task.tag === "Alta" ? -400
        : recurring ? -250
        : -100) + (task.tag === "Alta" ? -40 : task.tag === "Média" ? -20 : 0);
      return { task, reason, occurrences, score, recurring };
    }).sort((a, b) => a.score - b.score || localDateKey(a.task.due_at || "9999-12-31").localeCompare(localDateKey(b.task.due_at || "9999-12-31"))).slice(0, 5);
  }, [tasks, weekDays, today]);

  return (
    <section className="workspace-screen task-planner-screen">
      <header className="workspace-page-heading task-planner-heading">
        <div>
          <span className="eyebrow">MENTE DO REOLO / PLANEJAMENTO</span>
          <h1>Suas tarefas<span>.</span></h1>
          <p>Um lugar para capturar tudo, escolher o próximo passo e planejar sem lotar a cabeça.</p>
        </div>
        <button className="primary workspace-main-add" onClick={openCreate}><Plus size={15}/> Nova tarefa</button>
      </header>

      {message && <div className="workspace-notice"><CircleCheck size={14}/><span>{message}</span><button onClick={() => setMessage("")} aria-label="Fechar aviso"><X size={13}/></button></div>}
      {error && !showForm && <div className="workspace-notice task-planner-error"><X size={14}/><span>{error}</span><button onClick={() => setError("")} aria-label="Fechar erro"><X size={13}/></button></div>}

      {showWeeklyPlan && (
        <section className="task-weekly-recommendations">
          <div className="task-weekly-head">
            <span className="task-weekly-icon"><Sparkles size={18}/></span>
            <div><span className="eyebrow">PLANEJAMENTO INTELIGENTE</span><h2>Seu plano recomendado da semana<span>.</span></h2><p>Priorizei prazos vencidos, entregas próximas e tarefas de alta prioridade. Rotinas diárias aparecem uma vez neste resumo.</p></div>
          </div>
          {weeklyRecommendations.length > 0 ? (
            <div className="task-weekly-list">
              {weeklyRecommendations.map(({ task, reason, occurrences, recurring }) => (
                <button type="button" className="task-weekly-item" key={String(task.recurrence_series_id || task.id)} onClick={() => openEdit(task)}>
                  <span className={"task-weekly-priority-dot priority-" + task.tag.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}/>
                  <span className="task-weekly-copy"><strong>{task.title}</strong><small>{reason}{recurring && occurrences > 1 ? " · aparece " + occurrences + "x nesta semana" : ""}{task.project_id && projectById.get(String(task.project_id)) ? " · " + projectPath(String(task.project_id)) : ""}</small></span>
                  <span className={"task-weekly-due" + (localDateKey(task.due_at) && dayOffset(localDateKey(task.due_at)) < 0 ? " is-overdue" : "")}>{formatDue(task.due_at)}</span>
                  <ChevronRight size={15}/>
                </button>
              ))}
            </div>
          ) : (
            <div className="task-weekly-empty"><Check size={16}/><span>Sem urgências identificadas. Use este espaço para planejar uma entrega importante ou adiantar uma rotina.</span></div>
          )}
        </section>
      )}

      <div className="task-planner-stats">
        <button className="task-planner-stat" onClick={() => setView("Hoje")}><span>HOJE</span><strong>{counts.today}</strong><small>Tarefas no dia</small></button>
        <button className="task-planner-stat" onClick={() => setView("Entrada")}><span>ENTRADA</span><strong>{counts.inbox}</strong><small>Sem data definida</small></button>
        <button className="task-planner-stat" onClick={() => setView("Atrasadas")}><span>EM ATRASO</span><strong>{counts.overdue}</strong><small>Para reagendar</small></button>
        <button className="task-planner-stat" onClick={() => setView("Concluídas")}><span>CONCLUÍDAS</span><strong>{counts.done}</strong><small>Feito também conta</small></button>
      </div>

      <nav className="task-planner-tabs" aria-label="Visualizações de tarefas">
        {VIEWS.map(({ key, label, icon: Icon }) => <button key={key} className={view === key ? "active" : ""} onClick={() => setView(key)} aria-pressed={view === key}><Icon size={14}/><span>{label}</span></button>)}
      </nav>

      {(view === "Semana" || view === "Mês") && <section className="task-planner-calendar">
        <div className="task-planner-calendar-head">
          <div><span className="eyebrow">{view === "Semana" ? "PLANEJAMENTO SEMANAL" : "PLANEJAMENTO MENSAL"}</span><h2>{view === "Semana" ? formatDay(weekDays[0], { day: "numeric", month: "short" }) + " – " + formatDay(weekDays[6], { day: "numeric", month: "short" }) : monthLabel(calendarDate)}</h2></div>
          <div className="task-planner-calendar-actions"><button className="secondary" onClick={() => setCalendarDate(today)}><Target size={13}/> Hoje</button><button className="task-planner-arrow" onClick={() => { const d=dateFromKey(calendarDate); view === "Semana" ? d.setDate(d.getDate()-7) : d.setMonth(d.getMonth()-1); setCalendarDate(dateKey(d)); }} aria-label="Período anterior"><ChevronLeft size={15}/></button><button className="task-planner-arrow" onClick={() => { const d=dateFromKey(calendarDate); view === "Semana" ? d.setDate(d.getDate()+7) : d.setMonth(d.getMonth()+1); setCalendarDate(dateKey(d)); }} aria-label="Próximo período"><ChevronRight size={15}/></button></div>
        </div>
        {view === "Semana" ? <div className="task-week-strip">{weekDays.map((key) => {
          const d = dateFromKey(key);
          const n = tasks.filter((task) => taskMatchesDate(task, key)).length;
          return <button key={key} className={calendarDate === key ? "selected" : ""} onClick={() => setCalendarDate(key)}><small>{new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(d).replace(".", "")}</small><strong>{d.getDate()}</strong><i>{n > 0 ? n : ""}</i></button>;
        })}</div> : <div className="task-month-grid">
          {["SEG","TER","QUA","QUI","SEX","SÁB","DOM"].map((day) => <span className="task-month-weekday" key={day}>{day}</span>)}
          {monthDays.map(({ key, inMonth }) => {
            const n = tasks.filter((task) => taskMatchesDate(task, key)).length;
            return <button key={key} className={(calendarDate === key ? "selected " : "") + (!inMonth ? "out-month" : "")} onClick={() => setCalendarDate(key)}><span>{Number(key.slice(8,10))}</span><i>{n > 0 ? n : ""}</i></button>;
          })}
        </div>}
        <div className="task-planner-calendar-foot"><strong>{formatDay(calendarDate, { weekday: "long", day: "numeric", month: "long" })}</strong><span>{daySelectedCount} {daySelectedCount === 1 ? "tarefa aberta" : "tarefas abertas"} neste dia</span><button onClick={openCreate}><Plus size={13}/> Planejar neste dia</button></div>
      </section>}

      <section className="workspace-card task-planner-list-card">
        <div className="workspace-card-top task-planner-list-head"><div><span className="eyebrow">{view === "Entrada" ? "AINDA SEM DATA" : view === "Hoje" ? "FOCO DO DIA" : view === "Semana" || view === "Mês" ? "DIA SELECIONADO" : "SUA LISTA"}</span><h2>{view === "Entrada" ? "Caixa de entrada" : view === "Hoje" ? "O que importa hoje" : view === "Semana" || view === "Mês" ? formatDay(calendarDate, { weekday: "long", day: "numeric", month: "long" }) : view === "Atrasadas" ? "Vamos reorganizar" : view === "Concluídas" ? "O que você já fez" : "Todas as tarefas"}</h2><p>{view === "Entrada" ? "Deixe aqui o que você ainda não decidiu quando fazer." : view === "Hoje" ? "Priorize o essencial. O resto pode ser planejado depois." : view === "Semana" || view === "Mês" ? "Selecione uma tarefa para editar, concluir ou ajustar o prazo." : "Filtre por área e encontre o que precisa de atenção."}</p></div><span className="workspace-count">{displayTasks.length} itens</span></div>
        <div className="workspace-toolbar task-planner-toolbar"><div className="workspace-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar tarefa, detalhe ou projeto"/></div><label className="task-area-filter">Área <select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}>{areas.map((item) => <option key={item}>{item}</option>)}</select></label><label className="task-area-filter">Status <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Todos</option>{TASK_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        {loading && <p className="workspace-muted">Sincronizando suas tarefas…</p>}
        <div className="workspace-task-list task-planner-list">
          {displayTasks.map((task) => <article key={task.id} className={"workspace-task-row task-planner-row" + (task.done ? " complete" : "")}>
            <button className={"workspace-check" + (task.done ? " checked" : "")} onClick={() => void onToggleTask(task)} aria-label={task.done ? "Reabrir tarefa" : "Concluir tarefa"}>{task.done && <Check size={13}/>}</button>
            <button className="task-planner-taskcopy" onClick={() => openEdit(task)}><strong>{task.title.replace(/^DEMO\s*·\s*/i, "")}</strong><span><small>{task.category || "Pessoal"}</small><em className={"task-status-chip task-status-" + statusClass(taskStatus(task))}>{taskStatus(task)}</em>{task.project_id && projectById.get(String(task.project_id)) && <><i/><small className="task-project-label">{projectPath(String(task.project_id)) || projectById.get(String(task.project_id))?.title}</small></>}<i/><small className={"workspace-priority " + task.tag.toLowerCase().replace("é","e")}>{task.tag}</small>{task.recurrence_rule && <small className="task-planner-mini-meta task-recurrence-chip"><RefreshCw size={11}/>{task.recurrence_rule === "daily" ? "Diária" : "Dias úteis"}</small>}{(task.steps?.length ?? 0) > 0 && <small className="task-planner-mini-meta"><ListChecks size={11}/>{task.steps?.filter((step) => step.done).length}/{task.steps?.length} etapas</small>}{(task.attachments?.length ?? 0) > 0 && <small className="task-planner-mini-meta"><Paperclip size={11}/>{task.attachments?.length}</small>}</span>{task.description?.trim() && <small className="task-planner-description-preview">{task.description}</small>}</button>
            <span className={"task-planner-due" + (task.due_at && dayOffset(localDateKey(task.due_at)) < 0 && !task.done ? " overdue" : "")}><CalendarDays size={12}/>{task.done ? "Concluída" : formatDue(task.due_at)}</span>
            <button className="task-planner-edit" onClick={() => openEdit(task)} aria-label={"Editar " + task.title}><Pencil size={13}/></button>
          </article>)}
          {displayTasks.length === 0 && <div className="task-planner-empty"><span><Sparkles size={19}/></span><strong>{view === "Entrada" ? "Sua caixa de entrada está vazia." : view === "Hoje" ? "Nada marcado para hoje." : view === "Atrasadas" ? "Sem tarefas atrasadas." : view === "Concluídas" ? "As tarefas concluídas aparecem aqui." : "Nenhuma tarefa encontrada."}</strong><p>{view === "Entrada" ? "Capture uma ideia agora e escolha a data quando fizer sentido." : "Você pode adicionar uma nova tarefa ou ajustar os filtros."}</p><button className="secondary" onClick={openCreate}><Plus size={13}/> Criar tarefa</button></div>}
        </div>
      </section>
      <p className="task-planner-footer"><Sparkles size={13}/> A sua caixa de entrada é para capturar. O calendário é para decidir quando fazer.</p>

      {showForm && createPortal(<div className="workspace-modal-backdrop task-planner-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <form className="workspace-modal task-planner-modal" onSubmit={submitTask}>
          <div className="workspace-modal-head"><div><span className="eyebrow">{editing ? "AJUSTAR PLANEJAMENTO" : "NOVA TAREFA"}</span><h2>{editing ? "Editar tarefa" : "Tirar da cabeça"}</h2><p>Uma tarefa clara, com contexto e um prazo realista.</p></div><button type="button" onClick={closeForm} aria-label="Fechar"><X size={16}/></button></div>
          <label className="task-form-field task-form-title">O que precisa ser feito?<input autoFocus maxLength={160} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: enviar proposta para a Casa Contra" required/></label>
          <label className="task-form-field task-project-field">Projeto vinculado <span>(opcional)</span><select value={draft.project_id || ""} onChange={(event) => setDraft((current) => ({ ...current, project_id: event.target.value }))}><option value="">Sem projeto</option>{projects.map((project) => <option key={project.id} value={String(project.id)}>{projectPath(String(project.id)) || project.title}{project.client ? " · " + project.client : ""}</option>)}</select></label>
          <div className="task-form-grid task-form-grid-status">
            <label className="task-form-field">Área<select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{areas.filter((item) => item !== "Todas").map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="task-form-field">Prioridade<select value={draft.tag} onChange={(event) => setDraft((current) => ({ ...current, tag: event.target.value as Priority }))}>{PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="task-form-field">Status<select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value as PlannerTaskStatus }))}>{TASK_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <div className="task-form-grid task-form-grid-dates">
            <label className="task-form-field">Data limite<input type="date" value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}/></label>
            <label className="task-form-field">Horário <span>(opcional)</span><input type="time" value={draft.time} disabled={!draft.date} onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}/></label>
            {!editing ? (
              <label className="task-form-field task-recurrence-field">Repetição
                <select value={draft.recurrence_rule ?? "none"} onChange={(event) => setDraft((current) => ({ ...current, recurrence_rule: event.target.value === "none" ? null : event.target.value as "daily" | "weekdays" }))}>
                  <option value="none">Não se repete</option>
                  <option value="daily">Todos os dias</option>
                  <option value="weekdays">Dias úteis (seg. a sex.)</option>
                </select>
              </label>
            ) : (
              <div className="task-form-field task-recurrence-readonly"><span>Repetição</span><div><RefreshCw size={13}/>{recurrenceLabel(editing.recurrence_rule)}{editing.recurrence_series_id ? " · série recorrente" : " · tarefa única"}</div></div>
            )}
          </div>
          {draft.recurrence_rule && !editing && <p className="task-recurrence-hint"><RefreshCw size={12}/>Vou criar uma ocorrência por dia no período planejado e manter a rotina abastecida conforme você usa o app.</p>}
          <label className="task-form-field task-description-field">Detalhes e contexto <span>(opcional)</span><textarea rows={4} maxLength={6000} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Descreva o resultado esperado, referências, links, instruções ou informações importantes."/></label>
          <div className="task-steps-section">
            <div className="task-detail-section-heading"><span className="task-detail-heading-icon"><ListChecks size={15}/></span><div><strong>Etapas</strong><small>Quebre a tarefa em ações menores.</small></div><span className="task-steps-count">{draft.steps.filter((step) => step.done).length}/{draft.steps.length}</span></div>
            {draft.steps.length > 0 && <div className="task-steps-list">{draft.steps.map((step, index) => <div className={"task-step-row" + (step.done ? " is-done" : "")} key={step.id}><button type="button" className={"task-step-check" + (step.done ? " checked" : "")} onClick={() => updateStep(step.id, { done: !step.done })} aria-label={step.done ? "Reabrir etapa" : "Concluir etapa"}>{step.done && <Check size={12}/>}</button><span className="task-step-number">{String(index + 1).padStart(2, "0")}</span><input value={step.title} maxLength={240} onChange={(event) => updateStep(step.id, { title: event.target.value })} aria-label={"Nome da etapa " + (index + 1)}/><button type="button" className="task-step-remove" onClick={() => removeStep(step.id)} aria-label="Remover etapa"><X size={13}/></button></div>)}</div>}
            <div className="task-add-step-row"><input value={newStepTitle} maxLength={240} onChange={(event) => setNewStepTitle(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addStep(); } }} placeholder="Adicionar uma etapa…"/><button type="button" onClick={addStep} disabled={!newStepTitle.trim()}><Plus size={13}/> Adicionar</button></div>
          </div>
          <div className="task-attachment-section">
            <div className="task-detail-section-heading"><span className="task-detail-heading-icon"><Paperclip size={15}/></span><div><strong>Anexos</strong><small>Referências, briefing, imagens e documentos.</small></div><span className="task-steps-count">{attachments.length}</span></div>
            {!editing && <p className="task-attachment-hint">Crie a tarefa e depois abra <strong>Editar</strong> para enviar arquivos. Os detalhes e as etapas já podem ser preenchidos agora.</p>}
            <label className={"task-attachment-upload" + ((!editing || attachmentBusy) ? " is-disabled" : "")}><Upload size={15}/><span>{attachmentBusy ? "Enviando arquivo…" : "Escolher arquivos"}</span><small>Até 15 MB por arquivo</small><input type="file" multiple accept="image/*,.pdf,.txt,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip" disabled={!editing || attachmentBusy} onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ""; void uploadFiles(files); }}/></label>
            {attachments.length > 0 && <div className="task-attachment-list">{attachments.map((attachment) => <div className="task-attachment-item" key={attachment.id}><span className="task-attachment-file-icon"><FileText size={15}/></span><div className="task-attachment-file-copy"><strong title={attachment.name}>{attachment.name}</strong><small>{formatFileSize(attachment.size)} · {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(attachment.uploaded_at))}</small></div><button type="button" onClick={() => void openAttachment(attachment)} title="Abrir anexo" aria-label={"Abrir " + attachment.name}><Download size={14}/></button><button type="button" disabled={attachmentBusy} onClick={() => void deleteAttachment(attachment)} title="Remover anexo" aria-label={"Remover " + attachment.name}><Trash2 size={14}/></button></div>)}</div>}
            {attachmentError && <div className="task-planner-error">{attachmentError}</div>}
          </div>
          <div className="task-planner-modal-note"><Inbox size={14}/><span>{draft.date ? "A tarefa aparecerá no calendário na data escolhida." : "Sem data? Sem problema. Ela fica na Caixa de entrada para você planejar depois."}</span>{draft.date && <button type="button" onClick={() => setDraft((current) => ({ ...current, date: "", time: "" }))}>Tirar data</button>}</div>
          {error && <div className="task-planner-error">{error}</div>}
          <div className="workspace-modal-actions"><button type="button" className="secondary" onClick={closeForm} disabled={busy || attachmentBusy}>Cancelar</button><button type="submit" className="primary" disabled={busy || attachmentBusy || !draft.title.trim()}>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Adicionar tarefa"}</button></div>
        </form>
      </div>, document.body)}
    </section>
  );
}
