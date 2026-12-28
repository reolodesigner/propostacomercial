"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, Inbox, ListTodo,
  Pencil, Plus, Search, Sparkles, Target, X,
} from "lucide-react";

type Priority = "Alta" | "Média" | "Baixa";
export type PlannerTask = {
  id: string | number;
  title: string;
  tag: Priority;
  when: string;
  done: boolean;
  due_at?: string | null;
  category?: string;
  project_id?: string | null;
};
export type PlannerProjectOption = { id: string | number; title: string; client?: string | null; status?: string };
export type PlannerTaskDraft = {
  title: string;
  category: string;
  tag: Priority;
  due_at: string | null;
  project_id?: string | null;
};
export type PlannerTaskUpdates = Partial<PlannerTaskDraft>;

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
function blankDraft(date = "") {
  return { title: "", category: "Pessoal", tag: "Média" as Priority, date, time: "", project_id: "" };
}

export function TaskPlanner({ tasks, projects = [], loading = false, onToggleTask, onCreateTask, onUpdateTask }: Props) {
  const projectById = useMemo(() => new Map<string, PlannerProjectOption>(projects.map((project) => [String(project.id), project] as const)), [projects]);
  const [view, setView] = useState<View>("Hoje");
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("Todas");
  const [calendarDate, setCalendarDate] = useState(todayKey());
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PlannerTask | null>(null);
  const [draft, setDraft] = useState(blankDraft(todayKey()));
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
    const linkedProject = task.project_id ? projectById.get(String(task.project_id)) : undefined;
    const matchesText = (task.title + " " + (task.category ?? "") + " " + (linkedProject?.title ?? "") + " " + (linkedProject?.client ?? "")).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"));
    return matchesView && matchesArea && matchesText;
  }).sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const priority = RANK[a.tag] - RANK[b.tag];
    if (priority) return priority;
    return localDateKey(a.due_at || "9999-12-31").localeCompare(localDateKey(b.due_at || "9999-12-31"));
  }), [tasks, projectById, view, areaFilter, query, today, weekDays, calendarDate]);

  function openCreate() {
    setEditing(null);
    setError("");
    setMessage("");
    setDraft(blankDraft(view === "Hoje" ? today : view === "Mês" ? calendarDate : ""));
    setShowForm(true);
  }
  function openEdit(task: PlannerTask) {
    setEditing(task);
    setError("");
    setMessage("");
    const date = localDateKey(task.due_at);
    const time = task.due_at ? new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(task.due_at)) : "";
    setDraft({ title: task.title, category: task.category || "Pessoal", tag: task.tag, date, time: date ? time : "", project_id: task.project_id ? String(task.project_id) : "" });
    setShowForm(true);
  }
  function closeForm() {
    if (busy) return;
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
        due_at: dueIso(draft.date, draft.time),
        project_id: draft.project_id || null,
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
      setDraft(blankDraft());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui salvar a tarefa.");
    } finally {
      setBusy(false);
    }
  }

  const displayTasks = visibleTasks.filter((task) => view !== "Semana" || localDateKey(task.due_at) === calendarDate);
  const daySelectedCount = tasks.filter((task) => taskMatchesDate(task, calendarDate)).length;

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
        <div className="workspace-toolbar task-planner-toolbar"><div className="workspace-search"><Search size={13}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar tarefa ou área"/></div><label className="task-area-filter">Área <select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}>{areas.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        {loading && <p className="workspace-muted">Sincronizando suas tarefas…</p>}
        <div className="workspace-task-list task-planner-list">
          {displayTasks.map((task) => <article key={task.id} className={"workspace-task-row task-planner-row" + (task.done ? " complete" : "")}>
            <button className={"workspace-check" + (task.done ? " checked" : "")} onClick={() => void onToggleTask(task)} aria-label={task.done ? "Reabrir tarefa" : "Concluir tarefa"}>{task.done && <Check size={13}/>}</button>
            <button className="task-planner-taskcopy" onClick={() => openEdit(task)}><strong>{task.title.replace(/^DEMO\s*·\s*/i, "")}</strong><span><small>{task.category || "Pessoal"}</small>{task.project_id && projectById.get(String(task.project_id)) && <><i/><small className="task-project-label">{projectById.get(String(task.project_id))?.title}</small></>}<i/><small className={"workspace-priority " + task.tag.toLowerCase().replace("é","e")}>{task.tag}</small></span></button>
            <span className={"task-planner-due" + (task.due_at && dayOffset(localDateKey(task.due_at)) < 0 && !task.done ? " overdue" : "")}><CalendarDays size={12}/>{task.done ? "Concluída" : formatDue(task.due_at)}</span>
            <button className="task-planner-edit" onClick={() => openEdit(task)} aria-label={"Editar " + task.title}><Pencil size={13}/></button>
          </article>)}
          {displayTasks.length === 0 && <div className="task-planner-empty"><span><Sparkles size={19}/></span><strong>{view === "Entrada" ? "Sua caixa de entrada está vazia." : view === "Hoje" ? "Nada marcado para hoje." : view === "Atrasadas" ? "Sem tarefas atrasadas." : view === "Concluídas" ? "As tarefas concluídas aparecem aqui." : "Nenhuma tarefa encontrada."}</strong><p>{view === "Entrada" ? "Capture uma ideia agora e escolha a data quando fizer sentido." : "Você pode adicionar uma nova tarefa ou ajustar os filtros."}</p><button className="secondary" onClick={openCreate}><Plus size={13}/> Criar tarefa</button></div>}
        </div>
      </section>
      <p className="task-planner-footer"><Sparkles size={13}/> A sua caixa de entrada é para capturar. O calendário é para decidir quando fazer.</p>

      {showForm && <div className="workspace-modal-backdrop task-planner-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
        <form className="workspace-modal task-planner-modal" onSubmit={submitTask}>
          <div className="workspace-modal-head"><div><span className="eyebrow">{editing ? "AJUSTAR PLANEJAMENTO" : "NOVA TAREFA"}</span><h2>{editing ? "Editar tarefa" : "Tirar da cabeça"}</h2><p>Uma tarefa clara, com contexto e um prazo realista.</p></div><button type="button" onClick={closeForm} aria-label="Fechar"><X size={16}/></button></div>
          <label className="task-form-field task-form-title">O que precisa ser feito?<input autoFocus maxLength={160} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: enviar proposta para a Casa Contra" required/></label>
          <label className="task-form-field task-project-field">Projeto vinculado <span>(opcional)</span><select value={draft.project_id || ""} onChange={(event) => setDraft((current) => ({ ...current, project_id: event.target.value }))}><option value="">Sem projeto</option>{projects.map((project) => <option key={project.id} value={String(project.id)}>{project.title}{project.client ? " · " + project.client : ""}</option>)}</select></label>
          <div className="task-form-grid">
            <label className="task-form-field">Área<select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{areas.filter((item) => item !== "Todas").map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="task-form-field">Prioridade<select value={draft.tag} onChange={(event) => setDraft((current) => ({ ...current, tag: event.target.value as Priority }))}>{PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className="task-form-field">Data<input type="date" value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}/></label>
            <label className="task-form-field">Horário <span>(opcional)</span><input type="time" value={draft.time} disabled={!draft.date} onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))}/></label>
          </div>
          <div className="task-planner-modal-note"><Inbox size={14}/><span>{draft.date ? "A tarefa aparecerá no calendário na data escolhida." : "Sem data? Sem problema. Ela fica na Caixa de entrada para você planejar depois."}</span>{draft.date && <button type="button" onClick={() => setDraft((current) => ({ ...current, date: "", time: "" }))}>Tirar data</button>}</div>
          {error && <div className="task-planner-error">{error}</div>}
          <div className="workspace-modal-actions"><button type="button" className="secondary" onClick={closeForm} disabled={busy}>Cancelar</button><button type="submit" className="primary" disabled={busy || !draft.title.trim()}>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Adicionar tarefa"}</button></div>
        </form>
      </div>}
    </section>
  );
}
