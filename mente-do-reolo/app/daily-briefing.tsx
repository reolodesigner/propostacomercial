"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight, CalendarDays, Check, ChevronRight, CircleAlert,
  Clock3, Mail, RotateCcw, Sparkles,
} from "lucide-react";

type BriefingTask = {
  id: string | number;
  title: string;
  done: boolean;
  tag?: string;
  due_at?: string | null;
};
type BriefingProject = {
  id: string | number;
  title: string;
  client?: string | null;
  status: string;
  due_date?: string | null;
};
type BriefingEvent = {
  id: string | number;
  title: string;
  starts_at: string;
  location?: string | null;
};
type BriefingEmail = {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  url: string;
  unread?: boolean;
  important?: boolean;
};
type BriefingGmail = {
  count?: number;
  totalEstimate?: number;
  messages?: BriefingEmail[];
} | null;
type Props = {
  tasks: BriefingTask[];
  projects: BriefingProject[];
  events: BriefingEvent[];
  googleEvents?: BriefingEvent[];
  gmail: BriefingGmail;
  onNavigate: (page: string) => void;
};
type AttentionItem = {
  key: string;
  kind: "task" | "project" | "event" | "email";
  title: string;
  detail: string;
  href?: string;
  destination?: string;
  action: string;
};

const ZONE = "America/Sao_Paulo";

function localDayKey(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = (kind: string) => parts.find((part) => part.type === kind)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function displayDate(value?: string | null): string {
  if (!value) return "sem prazo definido";
  const day = localDayKey(value);
  if (!day) return "data a confirmar";
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: ZONE })
    .format(new Date(Date.UTC(year, month - 1, date, 12)));
}

function displayTime(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "horário a confirmar";
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: ZONE }).format(date);
}

function isFinishedStatus(status: string): boolean {
  return /(conclu|finaliz|complete|completed|\bdone\b|cancelad)/i.test(status || "");
}

export function DailyBriefing({ tasks, projects, events, googleEvents = [], gmail, onNavigate }: Props) {
  const today = localDayKey(new Date()) ?? "";
  const storageKey = "mente-do-reolo-daily-review:" + today;
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    try { setReviewed(window.localStorage.getItem(storageKey) === "true"); }
    catch { setReviewed(false); }
  }, [storageKey]);

  const openTasks = tasks.filter((task) => !task.done);
  const lateTasks = openTasks
    .filter((task) => {
      const due = localDayKey(task.due_at);
      return Boolean(due && due < today);
    })
    .sort((a, b) => (a.due_at || "").localeCompare(b.due_at || ""));
  const dueTodayTasks = openTasks.filter((task) => localDayKey(task.due_at) === today);
  const highPriorityTasks = openTasks.filter((task) => task.tag === "Alta");
  const lateProjects = projects
    .filter((project) => !isFinishedStatus(project.status) && Boolean(project.due_date && localDayKey(project.due_date)! < today))
    .sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));

  const mergedEvents = [...events, ...googleEvents]
    .filter((event) => localDayKey(event.starts_at) === today)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .filter((event, index, list) => {
      const key = (event.title || "").trim().toLocaleLowerCase("pt-BR") + "|" + String(Date.parse(event.starts_at));
      return list.findIndex((candidate) =>
        (candidate.title || "").trim().toLocaleLowerCase("pt-BR") + "|" + String(Date.parse(candidate.starts_at)) === key
      ) === index;
    });

  const emails = [...(gmail?.messages ?? [])].sort((a, b) =>
    Number(Boolean(b.important)) - Number(Boolean(a.important)) ||
    Number(Boolean(b.unread)) - Number(Boolean(a.unread)) ||
    (Date.parse(b.date || "") || 0) - (Date.parse(a.date || "") || 0)
  );

  const items: AttentionItem[] = [];
  if (lateTasks[0]) {
    const task = lateTasks[0];
    items.push({
      key: "task-late:" + task.id, kind: "task", title: task.title,
      detail: "Prazo vencido em " + displayDate(task.due_at) + (task.tag ? " · prioridade " + task.tag.toLowerCase() : ""),
      destination: "Tarefas", action: "Resolver tarefa",
    });
  }
  if (lateProjects[0]) {
    const project = lateProjects[0];
    items.push({
      key: "project-late:" + project.id, kind: "project", title: project.title,
      detail: "Prazo do projeto passou em " + displayDate(project.due_date) + (project.client ? " · " + project.client : ""),
      destination: "Carreira", action: "Revisar projeto",
    });
  }
  if (!lateTasks[0] && dueTodayTasks[0]) {
    const task = dueTodayTasks[0];
    items.push({
      key: "task-today:" + task.id, kind: "task", title: task.title,
      detail: "Vence hoje" + (task.tag ? " · prioridade " + task.tag.toLowerCase() : ""),
      destination: "Tarefas", action: "Abrir tarefa",
    });
  } else if (!lateTasks[0] && !dueTodayTasks[0] && !lateProjects[0] && highPriorityTasks[0]) {
    const task = highPriorityTasks[0];
    items.push({
      key: "task-high:" + task.id, kind: "task", title: task.title,
      detail: "Sua próxima tarefa de prioridade alta",
      destination: "Tarefas", action: "Abrir tarefa",
    });
  }
  if (mergedEvents[0]) {
    const event = mergedEvents[0];
    items.push({
      key: "event:" + event.id, kind: "event", title: event.title,
      detail: "Hoje às " + displayTime(event.starts_at) + (event.location ? " · " + event.location : ""),
      destination: "Agenda", action: "Ver agenda",
    });
  }
  if (emails[0]) {
    const email = emails[0];
    items.push({
      key: "email:" + email.id, kind: "email", title: email.subject || "(sem assunto)",
      detail: (email.important ? "Importante" : "Caixa prioritária") + (email.from ? " · " + email.from : ""),
      href: email.url, action: "Abrir e-mail",
    });
  }

  const criticalCount = lateTasks.length + lateProjects.length;
  const nextItem = items[0];
  const emailCount = gmail === null ? null : (gmail.totalEstimate ?? gmail.count ?? emails.length);
  const secondaryItems = items.slice(1, 4);

  function toggleReviewed() {
    const next = !reviewed;
    setReviewed(next);
    try { window.localStorage.setItem(storageKey, String(next)); } catch {}
  }

  return (
    <section className={"daily-briefing card" + (reviewed ? " daily-briefing-reviewed" : "")} aria-label="Revisão do dia">
      <div className="daily-briefing-header">
        <div className="daily-briefing-heading">
          <span className="daily-briefing-icon"><Sparkles size={17} /></span>
          <div>
            <span className="eyebrow">REVISÃO DO DIA</span>
            <h2>{reviewed ? "Revisão concluída." : "O que merece sua atenção?"}</h2>
            <p>{reviewed ? "Seu resumo continua disponível aqui." : "Um panorama rápido das pendências, agenda e mensagens prioritárias."}</p>
          </div>
        </div>
        <button className="daily-briefing-review-button" type="button" onClick={toggleReviewed} aria-pressed={reviewed}>
          {reviewed ? <><RefreshIcon /> Revisar novamente</> : <><Check size={14} /> Marcar como revisado</>}
        </button>
      </div>

      <div className="daily-briefing-stats">
        <div className={"daily-briefing-stat" + (criticalCount ? " is-alert" : "")}>
          <span><CircleAlert size={14} /> Atrasos</span>
          <strong>{criticalCount}</strong>
          <small>{lateTasks.length} {lateTasks.length === 1 ? "tarefa" : "tarefas"} · {lateProjects.length} {lateProjects.length === 1 ? "projeto" : "projetos"}</small>
        </div>
        <div className="daily-briefing-stat">
          <span><CalendarDays size={14} /> Agenda de hoje</span>
          <strong>{mergedEvents.length}</strong>
          <small>{dueTodayTasks.length} {dueTodayTasks.length === 1 ? "tarefa vence" : "tarefas vencem"} hoje</small>
        </div>
        <div className="daily-briefing-stat">
          <span><Mail size={14} /> E-mails prioritários</span>
          <strong>{emailCount === null ? "—" : emailCount}</strong>
          <small>{emailCount === null ? "Gmail não carregado" : "Não lidos ou importantes"}</small>
        </div>
      </div>

      {!reviewed && <div className="daily-briefing-content">
        <div className="daily-briefing-focus">
          <span className="daily-briefing-focus-label"><Sparkles size={13} /> PRÓXIMO PASSO SUGERIDO</span>
          {nextItem ? <>
            <strong>{nextItem.title}</strong>
            <p>{nextItem.detail}</p>
            {nextItem.href
              ? <a href={nextItem.href} target="_blank" rel="noreferrer">{nextItem.action} <ArrowUpRight size={13} /></a>
              : <button type="button" onClick={() => onNavigate(nextItem.destination || "Tarefas")}>{nextItem.action} <ChevronRight size={13} /></button>}
          </> : <>
            <strong>Escolha uma coisa importante e avance nela.</strong>
            <p>{gmail === null
              ? "Não encontrei urgências nas tarefas e na agenda carregadas. O Gmail ainda não está disponível neste resumo."
              : "Nenhum atraso identificado. Aproveite para avançar em uma tarefa importante sem acumular novas pendências."}</p>
            <button type="button" onClick={() => onNavigate(gmail === null ? "Ajustes" : "Tarefas")}>{gmail === null ? "Ver integração do Gmail" : "Escolher tarefa"} <ChevronRight size={13} /></button>
          </>}
        </div>

        <div className="daily-briefing-attention">
          <strong className="daily-briefing-attention-title">Para não passar batido</strong>
          {secondaryItems.length ? secondaryItems.map((item) => (
            <div className="daily-briefing-item" key={item.key}>
              <span className={"daily-briefing-item-icon daily-briefing-item-" + item.kind}>
                {item.kind === "task" || item.kind === "project" ? <CircleAlert size={15} /> : item.kind === "event" ? <Clock3 size={15} /> : <Mail size={15} />}
              </span>
              <div className="daily-briefing-item-copy"><strong>{item.title}</strong><small>{item.detail}</small></div>
              {item.href
                ? <a href={item.href} target="_blank" rel="noreferrer" aria-label={item.action} title={item.action}><ArrowUpRight size={15} /></a>
                : <button type="button" onClick={() => onNavigate(item.destination || "Tarefas")} aria-label={item.action} title={item.action}><ChevronRight size={15} /></button>}
            </div>
          )) : <p className="daily-briefing-empty">Sem outros itens que precisem de atenção agora.</p>}
          {gmail === null && <button className="daily-briefing-connect" type="button" onClick={() => onNavigate("Ajustes")}>Conectar ou atualizar Gmail <ChevronRight size={13} /></button>}
        </div>
      </div>}
    </section>
  );
}

function RefreshIcon() {
  return <RotateCcw size={14} />;
}
