"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus,
  RefreshCw, ExternalLink, CircleDot, X, Check,
} from "lucide-react";

type LocalEvent = {
  id: string | number;
  title: string;
  category: string;
  starts_at: string;
  ends_at?: string | null;
  notes?: string | null;
  location?: string | null;
};

type AgendaTaskDeadline = {
  id: string | number;
  title: string;
  category?: string;
  due_at?: string | null;
  done: boolean;
  status?: string;
  recurrence_rule?: "daily" | "weekdays" | null;
};

type GoogleEvent = {
  id: string | number;
  title: string;
  starts_at: string;
  ends_at?: string | null;
  location?: string | null;
  url?: string;
  category?: string;
};

type AgendaEvent = {
  id: string;
  title: string;
  category: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  url: string | null;
  source: "central" | "google" | "task";
  taskId?: string | number;
  taskDone?: boolean;
};

type PlacedEvent = AgendaEvent & {
  startMinute: number;
  endMinute: number;
  lane: number;
  laneCount: number;
};

type AgendaViewProps = {
  localEvents: LocalEvent[];
  googleEvents: GoogleEvent[];
  tasks: AgendaTaskDeadline[];
  onToggleTask?: (taskId: string | number) => void | Promise<void>;
  googleConnected: boolean;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onCreateEvent: (draft: { title: string; category: string; starts_at: string; ends_at: string | null; notes: string | null }) => void | Promise<void>;
};

const START_HOUR = 6;
const END_HOUR = 22;
const HOUR_HEIGHT = 70;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => START_HOUR + index);
const FILTERS = ["Todas", "Trabalho", "Ministério", "Estudos", "Saúde", "Finanças", "Pessoal"];

function dateKey(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function formatDateForAria(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(date);
}

function localNoon(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

function getClock(value: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(value)).split(":").map(Number);
  return { hour: parts[0] ?? 0, minute: parts[1] ?? 0 };
}

function timeLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

function categoryFor(category: string | null | undefined, title: string) {
  const value = ((category ?? "") + " " + title).toLocaleLowerCase("pt-BR");
  if (/igreja|embaixad|minist[eé]rio|adolescente|juventude|culto|conex[aã]o|er\b|discipulado/.test(value)) return "Ministério";
  if (/corrida|treino|academia|sa[uú]de|m[eé]dico|boxe|caminhada|fisioterapia/.test(value)) return "Saúde";
  if (/curso|estudo|livro|leitura|faculdade|aula|prova|pesquisa/.test(value)) return "Estudos";
  if (/finan|das\b|imposto|banco|pagamento|nota fiscal|contabilidade/.test(value)) return "Finanças";
  if (/cliente|casa contra|bulb hub|considere feito|trabalho|projeto|design|reuni[aã]o|entrega|briefing|portf[oó]lio|freelancer/.test(value)) return "Trabalho";
  const normalized = (category ?? "").toLocaleLowerCase("pt-BR");
  if (normalized.includes("minist")) return "Ministério";
  if (normalized.includes("estud") || normalized.includes("curso")) return "Estudos";
  if (normalized.includes("saúde") || normalized.includes("saude")) return "Saúde";
  if (normalized.includes("finan")) return "Finanças";
  if (normalized.includes("trabal") || normalized.includes("profiss")) return "Trabalho";
  return "Pessoal";
}

function categoryClass(category: string) {
  const classes: Record<string, string> = {
    "Trabalho": "work",
    "Ministério": "ministry",
    "Estudos": "study",
    "Saúde": "health",
    "Finanças": "finance",
    "Pessoal": "personal",
  };
  return classes[category] ?? "personal";
}

function formatRange(days: Date[]) {
  if (days.length < 7) return "";
  const first = days[0];
  const last = days[6];
  const firstMonth = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).format(first);
  const lastMonth = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" }).format(last);
  const firstYear = first.getFullYear();
  const lastYear = last.getFullYear();
  if (firstMonth === lastMonth && firstYear === lastYear) {
    return first.getDate() + " a " + last.getDate() + " de " + lastMonth + " de " + lastYear;
  }
  const firstLabel = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).format(first).replace(".", "");
  const lastLabel = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).format(last).replace(".", "");
  return firstLabel + " – " + lastLabel + (firstYear === lastYear ? " de " + lastYear : " de " + firstYear + " / " + lastYear);
}

function assignLanes(dayEvents: AgendaEvent[]): PlacedEvent[] {
  const visible = dayEvents.map((event) => {
    const clock = getClock(event.starts_at);
    const startMinute = clock.hour * 60 + clock.minute;
    const endParsed = event.ends_at ? new Date(event.ends_at).getTime() : NaN;
    const duration = Number.isFinite(endParsed)
      ? Math.max(30, Math.round((endParsed - new Date(event.starts_at).getTime()) / 60000))
      : 60;
    return { ...event, startMinute, endMinute: startMinute + duration };
  }).filter((event) => event.startMinute < END_HOUR * 60 && event.endMinute > START_HOUR * 60)
    .sort((a, b) => a.startMinute - b.startMinute);

  const clusters: typeof visible[] = [];
  let current: typeof visible = [];
  let clusterEnd = -Infinity;
  for (const event of visible) {
    if (current.length === 0 || event.startMinute < clusterEnd) {
      current.push(event);
      clusterEnd = Math.max(clusterEnd, event.endMinute);
    } else {
      clusters.push(current);
      current = [event];
      clusterEnd = event.endMinute;
    }
  }
  if (current.length) clusters.push(current);

  const placed: PlacedEvent[] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const laneRows = cluster.map((event) => {
      let lane = laneEnds.findIndex((end) => end <= event.startMinute);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = event.endMinute;
      return { ...event, lane };
    });
    laneRows.forEach((event) => placed.push({ ...event, laneCount: laneEnds.length }));
  }
  return placed;
}

export function AgendaView({
  localEvents, googleEvents, tasks, onToggleTask, googleConnected, selectedDate, onSelectDate, onCreateEvent,
}: AgendaViewProps) {
  const [filter, setFilter] = useState("Todas");
  const [viewMode, setViewMode] = useState<"Semana" | "Mês">("Semana");
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventSaving, setEventSaving] = useState(false);
  const [eventError, setEventError] = useState("");
  const [eventSuccess, setEventSuccess] = useState("");
  const [eventDraft, setEventDraft] = useState({ title: "", category: "Pessoal", date: dateKey(selectedDate), start: "09:00", end: "10:00", notes: "" });
  const week = useMemo(() => {
    const selected = localNoon(selectedDate);
    const mondayOffset = (selected.getDay() + 6) % 7;
    selected.setDate(selected.getDate() - mondayOffset);
    return Array.from({ length: 7 }, (_, index) => {
      const date = localNoon(selected);
      date.setDate(selected.getDate() + index);
      return date;
    });
  }, [selectedDate]);

  const allEvents = useMemo(() => {
    const normalizeLocal: AgendaEvent[] = localEvents.map((event) => ({
      id: String(event.id),
      title: event.title,
      category: categoryFor(event.category, event.title),
      starts_at: event.starts_at,
      ends_at: event.ends_at ?? null,
      location: event.location ?? null,
      url: null,
      source: "central" as const,
    }));
    const normalizeGoogle: AgendaEvent[] = googleEvents.map((event) => ({
      id: String(event.id),
      title: event.title,
      category: categoryFor(event.category, event.title),
      starts_at: event.starts_at,
      ends_at: event.ends_at ?? null,
      location: event.location ?? null,
      url: event.url ?? null,
      source: "google" as const,
    }));
    const normalizeTaskDeadlines: AgendaEvent[] = tasks.filter((task) => Boolean(task.due_at) && Number.isFinite(new Date(task.due_at as string).getTime())).map((task) => ({
      id: "task-deadline-" + String(task.id),
      taskId: task.id,
      taskDone: task.done,
      title: task.title,
      category: categoryFor(task.category || "Trabalho", task.title),
      starts_at: task.due_at as string,
      ends_at: null,
      location: null,
      url: null,
      source: "task" as const,
    }));
    const seen = new Set<string>();
    return [...normalizeLocal, ...normalizeGoogle, ...normalizeTaskDeadlines].filter((event) => {
      if (!Number.isFinite(new Date(event.starts_at).getTime())) return false;
      const key = event.source === "task"
        ? "task|" + event.id
        : event.title.trim().toLocaleLowerCase("pt-BR") + "|" + dateKey(event.starts_at) + "|" + timeLabel(event.starts_at);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }, [localEvents, googleEvents, tasks]);

  const filteredEvents = useMemo(
    () => allEvents.filter((event) => filter === "Todas" || event.category === filter),
    [allEvents, filter],
  );
  const selectedKey = dateKey(selectedDate);
  const selectedEvents = filteredEvents.filter((event) => dateKey(event.starts_at) === selectedKey);
  const todayKey = dateKey(new Date());
  const weekdayNames = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
  const monthLabel = formatRange(week);
  const selectedMonthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(selectedDate);
  const monthDays = useMemo(() => {
    const first = localNoon(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12));
    first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => {
      const day = localNoon(first);
      day.setDate(first.getDate() + index);
      return day;
    });
  }, [selectedDate]);
  const firstDate = week[0];
  const lastDate = week[6];

  function openEventForm() {
    setEventDraft({ title: "", category: filter !== "Todas" ? filter : "Pessoal", date: dateKey(selectedDate), start: "09:00", end: "10:00", notes: "" });
    setEventError("");
    setEventSuccess("");
    setShowEventForm(true);
  }

  async function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = eventDraft.title.trim();
    if (!title) { setEventError("Dê um nome para o compromisso."); return; }
    if (!eventDraft.date || !eventDraft.start || !eventDraft.end) { setEventError("Escolha a data, o início e o término."); return; }
    if (eventDraft.end <= eventDraft.start) { setEventError("O término precisa ser depois do horário de início."); return; }
    const startsAt = new Date(eventDraft.date + "T" + eventDraft.start + ":00-03:00");
    const endsAt = new Date(eventDraft.date + "T" + eventDraft.end + ":00-03:00");
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime())) { setEventError("Confira a data e os horários."); return; }
    setEventSaving(true);
    setEventError("");
    try {
      await onCreateEvent({
        title,
        category: eventDraft.category,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        notes: eventDraft.notes.trim() || null,
      });
      setEventSuccess("Compromisso adicionado à sua agenda.");
      setShowEventForm(false);
    } catch (caught) {
      setEventError(caught instanceof Error ? caught.message : "Não consegui salvar o compromisso.");
    } finally {
      setEventSaving(false);
    }
  }

  const moveWeek = (days: number) => {
    const next = localNoon(selectedDate);
    if (viewMode === "Mês") next.setMonth(next.getMonth() + (days < 0 ? -1 : 1));
    else next.setDate(next.getDate() + days);
    onSelectDate(next);
  };

  return (
    <section className="agenda-screen">
      <header className="agenda-page-heading">
        <div>
          <span className="eyebrow">MENTE DO REOLO / PLANEJAMENTO</span>
          <h1>Agenda<span>.</span></h1>
          <p>Seu tempo, organizado de um jeito que faz sentido pra sua rotina.</p>
        </div>
        <div className="agenda-page-actions">
          <button className="secondary agenda-refresh" onClick={() => onSelectDate(localNoon(selectedDate))} title="Atualizar visualização">
            <RefreshCw size={14}/> Atualizar
          </button>
          <button className="primary agenda-new-button" onClick={openEventForm}><Plus size={14}/> Novo compromisso</button>
        </div>
      </header>

      <section className="agenda-calendar-card">
        <div className="agenda-toolbar">
          <div className="agenda-date-controls">
            <button className="agenda-icon-button" onClick={() => moveWeek(-7)} aria-label="Semana anterior"><ChevronLeft size={16}/></button>
            <button className="agenda-today-button" onClick={() => onSelectDate(localNoon(new Date()))}>Hoje</button>
            <button className="agenda-icon-button" onClick={() => moveWeek(7)} aria-label="Próxima semana"><ChevronRight size={16}/></button>
            <strong className="agenda-range-label">{viewMode === "Mês" ? selectedMonthLabel : monthLabel}</strong>
          </div>
          <div className="agenda-view-toggle" role="group" aria-label="Visualização do calendário">
            <button type="button" className={viewMode === "Semana" ? "active" : ""} onClick={() => setViewMode("Semana")} aria-pressed={viewMode === "Semana"}>Semana</button>
            <button type="button" className={viewMode === "Mês" ? "active" : ""} onClick={() => setViewMode("Mês")} aria-pressed={viewMode === "Mês"}>Mês</button>
          </div>
          <div className="agenda-count-pill"><CalendarDays size={14}/>{filteredEvents.length} {filteredEvents.length === 1 ? "item na agenda" : "itens na agenda"}{filteredEvents.some((event) => event.source === "task") ? " · inclui prazos de tarefas" : ""}</div>
        </div>

        <div className="agenda-filter-row" role="group" aria-label="Filtrar compromissos por categoria">
          {FILTERS.map((item) => (
            <button key={item} className={"agenda-filter-chip" + (filter === item ? " is-active" : "")} onClick={() => setFilter(item)}>
              {item !== "Todas" && <span className={"agenda-filter-dot " + categoryClass(item)}/>}
              {item}
            </button>
          ))}
        </div>

        <div className="agenda-source-note">
          <span className="agenda-live-dot"/>
          {googleConnected ? "Compromissos da central + consulta ao Google Agenda" : "Compromissos salvos na central"}
          <span className="agenda-source-separator">·</span>
          {viewMode === "Semana" ? <>Semana de {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).format(firstDate).replace(".", "")} a {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" }).format(lastDate).replace(".", "")}</> : <>Mês de {selectedMonthLabel}</>}
        </div>

        {viewMode === "Semana" ? (
          <>
        <div className="agenda-week-scroll">
          <div className="agenda-week-header">
            <div className="agenda-time-spacer"/>
            {week.map((day, index) => {
              const isToday = dateKey(day) === todayKey;
              const isSelected = dateKey(day) === selectedKey;
              const count = filteredEvents.filter((event) => dateKey(event.starts_at) === dateKey(day)).length;
              return (
                <button key={dateKey(day)} className={"agenda-day-heading" + (isToday ? " is-today" : "") + (isSelected ? " is-selected" : "")} onClick={() => onSelectDate(localNoon(day))}>
                  <span>{weekdayNames[index]}</span>
                  <strong>{day.getDate()}</strong>
                  <small>{new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" }).format(day).replace(".", "")}</small>
                  {count > 0 && <i aria-label={count + " compromissos"}>{count}</i>}
                </button>
              );
            })}
          </div>

          <div className="agenda-all-day-row">
            <div className="agenda-all-day-label">DIA<br/>TODO</div>
            {week.map((day) => {
              const dayEvents = filteredEvents.filter((event) => dateKey(event.starts_at) === dateKey(day));
              const allDay = dayEvents.filter((event) => {
                const clock = getClock(event.starts_at);
                return clock.hour === 0 && clock.minute === 0;
              });
              return (
                <div className={"agenda-all-day-cell" + (dateKey(day) === todayKey ? " is-today" : "")} key={dateKey(day)}>
                  {allDay.slice(0, 3).map((event) => <button key={event.id} onClick={() => onSelectDate(localNoon(day))} className={"agenda-all-day-event " + categoryClass(event.category) + (event.source === "task" ? " is-task-deadline" : "") + (event.taskDone ? " is-done" : "")} title={event.source === "task" ? "Prazo da tarefa: " + event.title : event.title}>{event.source === "task" ? "Prazo · " : ""}{event.title}</button>)}
                  {allDay.length > 3 && <span className="agenda-more-count">+{allDay.length - 3}</span>}
                </div>
              );
            })}
          </div>

          <div className="agenda-grid-body">
            <div className="agenda-time-rail">
              {HOURS.map((hour) => (
                <div key={hour} className="agenda-hour-label" style={{ top: (hour - START_HOUR) * HOUR_HEIGHT - 8 }}>
                  {String(hour).padStart(2, "0")}:00
                </div>
              ))}
            </div>
            {week.map((day) => {
              const dayKeyValue = dateKey(day);
              const dayEvents = filteredEvents.filter((event) => dateKey(event.starts_at) === dayKeyValue);
              const placed = assignLanes(dayEvents);
              return (
                <div key={dayKeyValue} className={"agenda-day-column" + (dayKeyValue === todayKey ? " is-today" : "") + (dayKeyValue === selectedKey ? " is-selected" : "")}>
                  {placed.map((event) => {
                    const start = Math.max(START_HOUR * 60, event.startMinute);
                    const end = Math.min(END_HOUR * 60, event.endMinute);
                    const top = ((start - START_HOUR * 60) / 60) * HOUR_HEIGHT + 3;
                    const height = Math.max(43, ((end - start) / 60) * HOUR_HEIGHT - 6);
                    const left = (event.lane / event.laneCount) * 100;
                    const width = 100 / event.laneCount;
                    const allDay = event.startMinute < START_HOUR * 60 && event.startMinute === 0;
                    if (allDay) return null;
                    return (
                      <button
                        key={event.id}
                        className={"agenda-event-card " + categoryClass(event.category)}
                        style={{
                          top: top + "px",
                          height: height + "px",
                          left: "calc(" + left + "% + 3px)",
                          width: "calc(" + width + "% - 6px)",
                        }}
                        onClick={(clickEvent) => { clickEvent.stopPropagation(); onSelectDate(localNoon(day)); }}
                        title={event.title + " · " + timeLabel(event.starts_at)}
                        aria-label={event.title + " às " + timeLabel(event.starts_at)}
                      >
                        <span className="agenda-event-title"><CircleDot size={10}/>{event.title}</span>
                        <span className="agenda-event-meta">{timeLabel(event.starts_at)}{event.category ? " · " + event.category : ""}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        <div className="agenda-footer-note">
          <span><span className="agenda-live-dot"/>{googleConnected ? "Google Agenda consultado" : "Agenda da Mente do Reolo"}</span>
          <span>Escolha um dia para ver os detalhes abaixo.</span>
        </div>

          </>
        ) : (
          <div className="agenda-month-view">
            <div className="agenda-month-weekdays">{weekdayNames.map((day) => <span key={day}>{day}</span>)}</div>
            <div className="agenda-month-grid">
              {monthDays.map((day) => {
                const key = dateKey(day);
                const dayEvents = filteredEvents.filter((event) => dateKey(event.starts_at) === key);
                const inMonth = day.getMonth() === selectedDate.getMonth();
                const isToday = key === todayKey;
                const isSelected = key === selectedKey;
                return (
                  <button
                    type="button"
                    key={key}
                    className={"agenda-month-day" + (!inMonth ? " outside" : "") + (isToday ? " is-today" : "") + (isSelected ? " is-selected" : "")}
                    onClick={() => onSelectDate(localNoon(day))}
                    aria-pressed={isSelected}
                    aria-label={formatDateForAria(day) + (dayEvents.length ? ", " + dayEvents.length + " compromissos" : "")}
                  >
                    <span className="agenda-month-day-number">{day.getDate()}</span>
                    <span className="agenda-month-events">
                      {dayEvents.slice(0, 2).map((event) => <i key={event.id} className={categoryClass(event.category) + (event.source === "task" ? " is-task-deadline" : "") + (event.taskDone ? " is-done" : "")} title={event.source === "task" ? "Prazo da tarefa: " + event.title : event.title}>{event.source === "task" ? "Prazo · " : ""}{event.title}</i>)}
                      {dayEvents.length > 2 && <small>+{dayEvents.length - 2} mais</small>}
                    </span>
                    {dayEvents.length > 0 && <span className="agenda-month-count">{dayEvents.length}</span>}
                  </button>
                );
              })}
            </div>
            <div className="agenda-footer-note">
              <span><span className="agenda-live-dot"/>{googleConnected ? "Google Agenda consultado" : "Agenda da Mente do Reolo"}</span>
              <span>Selecione um dia para ver os compromissos e detalhes abaixo.</span>
            </div>
          </div>
        )}
      </section>

      {eventSuccess && <div className="workspace-notice agenda-created-notice"><Check size={14}/><span>{eventSuccess}</span><button onClick={() => setEventSuccess("")} aria-label="Fechar aviso"><X size={13}/></button></div>}

      {showEventForm && <div className="workspace-modal-backdrop agenda-event-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !eventSaving) setShowEventForm(false); }}>
        <form className="workspace-modal agenda-event-modal" onSubmit={submitEvent}>
          <div className="workspace-modal-head"><div><span className="eyebrow">AGENDA / NOVO COMPROMISSO</span><h2>Vamos marcar.</h2><p>Defina quando acontece e guarde um contexto rápido se precisar.</p></div><button type="button" onClick={() => { if (!eventSaving) setShowEventForm(false); }} aria-label="Fechar"><X size={16}/></button></div>
          <label className="agenda-event-field agenda-event-title-field">Nome do compromisso<input autoFocus maxLength={160} value={eventDraft.title} onChange={(event) => setEventDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex.: reunião de briefing, treino, estudo..." required/></label>
          <div className="agenda-event-form-grid">
            <label className="agenda-event-field">Categoria<select value={eventDraft.category} onChange={(event) => setEventDraft((current) => ({ ...current, category: event.target.value }))}>{["Pessoal","Trabalho","Ministério","Estudos","Saúde","Finanças"].map((category) => <option key={category}>{category}</option>)}</select></label>
            <label className="agenda-event-field">Data<input type="date" value={eventDraft.date} onChange={(event) => setEventDraft((current) => ({ ...current, date: event.target.value }))} required/></label>
            <label className="agenda-event-field">Começa às<input type="time" value={eventDraft.start} onChange={(event) => setEventDraft((current) => ({ ...current, start: event.target.value }))} required/></label>
            <label className="agenda-event-field">Termina às<input type="time" value={eventDraft.end} onChange={(event) => setEventDraft((current) => ({ ...current, end: event.target.value }))} required/></label>
          </div>
          <label className="agenda-event-field agenda-event-notes-field">Notas <span>(opcional)</span><textarea maxLength={600} rows={3} value={eventDraft.notes} onChange={(event) => setEventDraft((current) => ({ ...current, notes: event.target.value }))} placeholder="Local, materiais, preparação ou contexto..."/></label>
          <div className="agenda-event-note"><CalendarDays size={14}/><span>O compromisso será salvo na Mente do Reolo e aparecerá no calendário na data escolhida.</span></div>
          {eventError && <div className="task-planner-error">{eventError}</div>}
          <div className="workspace-modal-actions"><button type="button" className="secondary" onClick={() => setShowEventForm(false)} disabled={eventSaving}>Cancelar</button><button type="submit" className="primary" disabled={eventSaving || !eventDraft.title.trim()}>{eventSaving ? "Salvando…" : "Salvar compromisso"}</button></div>
        </form>
      </div>}

      <section className="agenda-selected-day card">
        <div className="agenda-selected-heading">
          <div className="agenda-selected-icon"><CalendarDays size={17}/></div>
          <div><span className="eyebrow">{selectedKey === todayKey ? "HOJE" : "DIA SELECIONADO"}</span><h2>{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(selectedDate)}</h2></div>
          <strong>{selectedEvents.length} {selectedEvents.length === 1 ? "item" : "itens"} na agenda</strong>
        </div>
        {selectedEvents.length > 0 ? (
          <div className="agenda-selected-list">
            {selectedEvents.map((event) => (
              <article key={event.id} className="agenda-selected-item">
                <span className={"agenda-selected-mark " + categoryClass(event.category)}/>
                <div className={"agenda-selected-time" + (event.source === "task" ? " is-task-deadline" : "")}>{event.source === "task" ? (getClock(event.starts_at).hour === 0 && getClock(event.starts_at).minute === 0 ? "Prazo · Dia todo" : "Prazo · " + timeLabel(event.starts_at)) : <><Clock3 size={13}/>{timeLabel(event.starts_at)}{event.ends_at ? " – " + timeLabel(event.ends_at) : ""}</>}</div>
                <div className="agenda-selected-copy"><strong>{event.title}</strong><small>{event.source === "task" ? (event.taskDone ? "Tarefa concluída" : "Prazo de tarefa") + " · " + event.category + (event.category === "Trabalho" || event.category === "Reolo Studio" ? " · Trabalho planejado" : "") : event.category + (event.location ? " · " + event.location : "") + (event.source === "google" ? " · Google Agenda" : " · Mente do Reolo")}</small></div>
                {event.source === "task" && onToggleTask && <button type="button" className="agenda-task-toggle" onClick={() => void onToggleTask(event.taskId as string | number)}>{event.taskDone ? "Reabrir" : "Concluir"}</button>}
                {event.url && <a className="agenda-selected-link" href={event.url} target="_blank" rel="noreferrer" aria-label={"Abrir " + event.title}><ExternalLink size={14}/></a>}
              </article>
            ))}
          </div>
        ) : (
          <div className="agenda-selected-empty"><CalendarDays size={22}/><div><strong>Nenhum compromisso neste dia.</strong><p>Esse espaço está livre por enquanto. Pode ser descanso, foco ou uma boa hora para planejar.</p></div><button className="secondary" onClick={openEventForm}><Plus size={13}/> Adicionar compromisso</button></div>
        )}
      </section>
    </section>
  );
}
