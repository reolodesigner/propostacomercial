"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Bell, BellRing, CalendarClock, CheckCheck, CheckCircle2, Clock3, ListTodo, X } from "lucide-react";
import styles from "./notifications-center.module.css";

type TaskReminderSource = {
  id: string | number;
  title: string;
  done: boolean;
  due_at?: string | null;
};

type EventReminderSource = {
  id: string | number;
  title: string;
  starts_at: string;
  category?: string;
  location?: string | null;
};

type ProjectReminderSource = {
  id: string | number;
  title: string;
  status: string;
  due_date?: string | null;
};

type Reminder = {
  key: string;
  sourceId?: string | number;
  kind: "task" | "event" | "project";
  title: string;
  detail: string;
  at: string;
  timestamp: number;
  dateOnly?: string;
  urgency: "overdue" | "today" | "soon" | "upcoming";
  destination: "Tarefas" | "Agenda" | "Carreira";
};

type Props = {
  tasks: TaskReminderSource[];
  events: EventReminderSource[];
  projects: ProjectReminderSource[];
  googleEvents?: EventReminderSource[];
  onNavigate: (destination: string) => void;
  onResolveTask?: (taskId: string | number) => Promise<boolean>;
  onResolveProject?: (projectId: string | number) => Promise<boolean>;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const ZONE = "America/Sao_Paulo";
const READ_STORAGE_KEY = "mente-do-reolo-read-notifications-v1";

function localDayKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function dayNumber(dayKey: string) {
  const parts = dayKey.split("-").map(Number);
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / DAY_MS);
}

function dateLabel(value: string, time = true) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Data a confirmar";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: ZONE,
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

function urgencyFor(timestamp: number, now: number): Reminder["urgency"] {
  if (timestamp < now) return "overdue";
  if (localDayKey(new Date(timestamp)) === localDayKey(new Date(now))) return "today";
  if (timestamp - now <= DAY_MS) return "soon";
  return "upcoming";
}

function priorityLabel(urgency: Reminder["urgency"]) {
  if (urgency === "overdue") return "Atrasado";
  if (urgency === "today") return "Hoje";
  if (urgency === "soon") return "Em breve";
  return "Próximo";
}

function destinationLabel(reminder: Reminder) {
  if (reminder.kind === "task") return "Abrir tarefa";
  if (reminder.kind === "project") return "Abrir projeto";
  return "Abrir agenda";
}

export function NotificationsCenter({
  tasks,
  events,
  projects,
  googleEvents = [],
  onNavigate,
  onResolveTask,
  onResolveProject,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [feedback, setFeedback] = useState("");
  const [readKeys, setReadKeys] = useState<Set<string>>(new Set());
  const [readStateReady, setReadStateReady] = useState(false);
  const [resolvingKeys, setResolvingKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(READ_STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setReadKeys(new Set(saved.filter((key): key is string => typeof key === "string")));
      setNotificationsEnabled(window.localStorage.getItem("mente-do-reolo-browser-notifications") === "true");
    } catch {}
    setReadStateReady(true);
    if (!( "Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    setPermission(Notification.permission);
  }, []);

  function saveReadKeys(next: Set<string>) {
    setReadKeys(next);
    try {
      window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-3000)));
    } catch {}
  }

  function markAsRead(key: string) {
    if (readKeys.has(key)) return;
    const next = new Set(readKeys);
    next.add(key);
    saveReadKeys(next);
  }

  function markAllAsRead() {
    if (!reminders.length) return;
    const next = new Set(readKeys);
    reminders.forEach((reminder) => next.add(reminder.key));
    saveReadKeys(next);
    setFeedback("Todas as notificações atuais foram marcadas como lidas.");
  }

  function openReminder(reminder: Reminder) {
    markAsRead(reminder.key);
    onNavigate(reminder.destination);
    setIsOpen(false);
  }

  const reminders = useMemo(() => {
    const now = Date.now();
    const horizon = now + 7 * DAY_MS;
    const list: Reminder[] = [];

    tasks.forEach((task) => {
      if (task.done || !task.due_at) return;
      const timestamp = Date.parse(task.due_at);
      if (!Number.isFinite(timestamp) || timestamp < now - 14 * DAY_MS || timestamp > horizon) return;
      list.push({
        key: "task:" + String(task.id),
        sourceId: task.id,
        kind: "task",
        title: task.title,
        detail: timestamp < now ? "O prazo já passou" : "Prazo · " + dateLabel(task.due_at),
        at: task.due_at,
        timestamp,
        urgency: urgencyFor(timestamp, now),
        destination: "Tarefas",
      });
    });

    projects.forEach((project) => {
      if (!project.due_date || /conclu[ií]d|finalizad|cancelad|done|complete/i.test(project.status)) return;
      const dateOnly = project.due_date.slice(0, 10);
      const timestamp = Date.parse(dateOnly + "T23:59:59-03:00");
      const difference = dayNumber(dateOnly) - dayNumber(localDayKey(new Date(now)));
      if (!Number.isFinite(timestamp) || difference < -14 || difference > 7) return;
      list.push({
        key: "project:" + String(project.id) + ":" + dateOnly,
        sourceId: project.id,
        kind: "project",
        title: project.title,
        detail: difference < 0 ? "Prazo de projeto vencido" : difference === 0 ? "Prazo do projeto · hoje" : "Prazo do projeto · " + dateLabel(dateOnly + "T12:00:00-03:00", false),
        at: dateOnly + "T09:00:00-03:00",
        timestamp,
        dateOnly,
        urgency: difference < 0 ? "overdue" : difference === 0 ? "today" : difference === 1 ? "soon" : "upcoming",
        destination: "Carreira",
      });
    });

    const seenEvents = new Set<string>();
    [...events, ...googleEvents].forEach((event) => {
      const timestamp = Date.parse(event.starts_at);
      if (!Number.isFinite(timestamp) || timestamp < now || timestamp > horizon) return;
      const duplicateKey = event.title.trim().toLocaleLowerCase("pt-BR") + "|" + event.starts_at.slice(0, 16);
      if (seenEvents.has(duplicateKey)) return;
      seenEvents.add(duplicateKey);
      list.push({
        key: "event:" + String(event.id) + ":" + event.starts_at,
        sourceId: event.id,
        kind: "event",
        title: event.title,
        detail: (event.location || event.category || "Compromisso") + " · " + dateLabel(event.starts_at),
        at: event.starts_at,
        timestamp,
        urgency: urgencyFor(timestamp, now),
        destination: "Agenda",
      });
    });

    return list.sort((a, b) => {
      const order = { overdue: 0, today: 1, soon: 2, upcoming: 3 };
      return order[a.urgency] - order[b.urgency] || a.timestamp - b.timestamp;
    }).slice(0, 16);
  }, [tasks, events, projects, googleEvents]);

  async function handleResolve(reminder: Reminder) {
    setFeedback("");
    if (reminder.kind === "event") {
      openReminder(reminder);
      return;
    }

    setResolvingKeys((current) => new Set(current).add(reminder.key));
    try {
      const resolver = reminder.kind === "task" ? onResolveTask : onResolveProject;
      if (!resolver || reminder.sourceId === undefined) {
        openReminder(reminder);
        return;
      }
      const resolved = await resolver(reminder.sourceId);
      if (!resolved) {
        setFeedback("Não consegui resolver esse item. Confira a conexão e tente novamente.");
        return;
      }
      markAsRead(reminder.key);
      setFeedback(reminder.kind === "task" ? "Tarefa concluída; a notificação foi atualizada." : "Projeto concluído; a notificação foi atualizada.");
    } catch {
      setFeedback("Não consegui resolver esse item. Confira a conexão e tente novamente.");
    } finally {
      setResolvingKeys((current) => {
        const next = new Set(current);
        next.delete(reminder.key);
        return next;
      });
    }
  }

  useEffect(() => {
    if (!notificationsEnabled || !( "Notification" in window) || Notification.permission !== "granted") return;

    const checkUpcoming = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const today = localDayKey(now);
      const todayHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "2-digit", hour12: false }).format(now));
      let sent: Record<string, number> = {};
      try {
        sent = JSON.parse(window.localStorage.getItem("mente-do-reolo-notification-history") || "{}");
      } catch {}

      reminders.forEach((reminder) => {
        let stage = "";
        let message = "";
        if (reminder.dateOnly) {
          const daysAway = dayNumber(reminder.dateOnly) - dayNumber(today);
          if (daysAway === 1 && todayHour >= 9) {
            stage = "tomorrow";
            message = "Prazo amanhã · " + dateLabel(reminder.dateOnly + "T12:00:00-03:00", false);
          } else if (daysAway === 0 && todayHour >= 9 && todayHour < 19) {
            stage = "today";
            message = "O prazo deste projeto é hoje.";
          }
        } else {
          const minutes = (reminder.timestamp - nowMs) / 60000;
          if (minutes >= 0 && minutes <= 60) {
            stage = "one-hour";
            message = reminder.kind === "event" ? "Começa em até 1 hora · " + dateLabel(reminder.at) : "Prazo em até 1 hora.";
          } else if (minutes > 60 && minutes <= 24 * 60) {
            stage = "one-day";
            message = reminder.kind === "event" ? "Compromisso nas próximas 24 horas · " + dateLabel(reminder.at) : "Prazo nas próximas 24 horas.";
          }
        }

        if (!stage) return;
        const storageKey = reminder.key + ":" + stage;
        if (sent[storageKey]) return;
        try {
          const notification = new Notification(reminder.kind === "event" ? "Compromisso próximo" : reminder.kind === "project" ? "Prazo de projeto" : "Prazo de tarefa", {
            body: reminder.title + " — " + message,
            icon: "/icon.svg",
            tag: storageKey,
          });
          notification.onclick = () => {
            window.focus();
            onNavigate(reminder.destination);
            setIsOpen(false);
            notification.close();
          };
          sent[storageKey] = Date.now();
        } catch {
          setFeedback("O navegador não conseguiu exibir a notificação. Confira as permissões do site.");
        }
      });

      try {
        const cutoff = Date.now() - 30 * DAY_MS;
        const recent = Object.fromEntries(Object.entries(sent).filter(([, timestamp]) => Number(timestamp) >= cutoff));
        window.localStorage.setItem("mente-do-reolo-notification-history", JSON.stringify(recent));
      } catch {}
    };

    checkUpcoming();
    const interval = window.setInterval(checkUpcoming, 60 * 1000);
    return () => window.clearInterval(interval);
  }, [notificationsEnabled, reminders, onNavigate]);

  async function toggleNotifications() {
    setFeedback("");
    if (!( "Notification" in window)) {
      setPermission("unsupported");
      setFeedback("Este navegador não oferece notificações. Use um navegador compatível no computador.");
      return;
    }

    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      try { window.localStorage.setItem("mente-do-reolo-browser-notifications", "false"); } catch {}
      setFeedback("Alertas do navegador pausados.");
      return;
    }

    let nextPermission = Notification.permission;
    if (nextPermission === "default") nextPermission = await Notification.requestPermission();
    setPermission(nextPermission);
    if (nextPermission === "granted") {
      setNotificationsEnabled(true);
      try { window.localStorage.setItem("mente-do-reolo-browser-notifications", "true"); } catch {}
      setFeedback("Alertas ativados neste navegador.");
    } else if (nextPermission === "denied") {
      setFeedback("As notificações estão bloqueadas nas permissões do navegador. Libere-as para este site e tente novamente.");
    } else {
      setFeedback("A permissão não foi concedida. Você pode ativá-la nas configurações do navegador.");
    }
  }

  const urgentCount = reminders.filter((item) => item.urgency !== "upcoming").length;
  const unreadCount = reminders.filter((item) => !readKeys.has(item.key)).length;
  const supported = permission !== "unsupported";
  const statusText = permission === "denied"
    ? "Bloqueadas no navegador"
    : permission === "unsupported"
      ? "Não disponível neste navegador"
      : notificationsEnabled
        ? "Alertas do navegador ativados"
        : "Alertas do navegador desativados";

  return (
    <div className={styles.root}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setIsOpen((open) => !open)}
        aria-label="Abrir notificações de prazos e eventos"
        aria-expanded={isOpen}
        aria-controls="mente-notifications-panel"
        title="Prazos e eventos próximos"
      >
        {notificationsEnabled ? <BellRing size={18} /> : <Bell size={18} />}
        {unreadCount > 0 && <span className={styles.count}>{unreadCount > 9 ? "9+" : unreadCount}</span>}
      </button>

      {isOpen && (
        <section className={styles.panel} id="mente-notifications-panel" aria-label="Notificações de prazos e eventos">
          <header className={styles.header}>
            <div className={styles.headerIcon}><CalendarClock size={18} /></div>
            <div className={styles.headerCopy}>
              <strong>Seu radar</strong>
              <span>Prazos e compromissos próximos</span>
            </div>
            <button className={styles.close} type="button" onClick={() => setIsOpen(false)} aria-label="Fechar notificações"><X size={16} /></button>
          </header>

          <div className={styles.permissionRow}>
            <div className={styles.permissionCopy}>
              <strong>{notificationsEnabled ? "Alertas ativados" : "Receber alertas"}</strong>
              <span>{statusText}</span>
            </div>
            <button
              type="button"
              className={notificationsEnabled ? styles.permissionOn : styles.permissionButton}
              onClick={() => void toggleNotifications()}
              disabled={permission === "unsupported"}
            >
              {notificationsEnabled ? "Pausar" : "Ativar"}
            </button>
          </div>
          {feedback && <p className={styles.feedback} role="status">{feedback}</p>}

          <div className={styles.listHeading}>
            <div className={styles.listHeadingCopy}>
              <strong>Próximos 7 dias</strong>
              <span>{reminders.length} {reminders.length === 1 ? "item" : "itens"} · {unreadCount} não lidas</span>
            </div>
            {unreadCount > 0 && (
              <button type="button" className={styles.markAllRead} onClick={markAllAsRead} disabled={!readStateReady}>
                <CheckCheck size={13} /> Marcar todas como lidas
              </button>
            )}
          </div>

          <div className={styles.list}>
            {reminders.map((reminder) => {
              const Icon = reminder.kind === "task" ? ListTodo : reminder.kind === "event" ? CalendarClock : CheckCircle2;
              const isRead = readKeys.has(reminder.key);
              const isResolving = resolvingKeys.has(reminder.key);
              const actionLabel = reminder.kind === "task" && onResolveTask
                ? "Concluir tarefa"
                : reminder.kind === "project" && onResolveProject
                  ? "Concluir projeto"
                  : destinationLabel(reminder);
              return (
                <article className={`${styles.item} ${isRead ? styles.read : styles.unread}`} key={reminder.key}>
                  <button
                    type="button"
                    className={styles.itemMain}
                    onClick={() => openReminder(reminder)}
                    aria-label={(isRead ? "Lida: " : "Não lida: ") + reminder.title + ". " + destinationLabel(reminder)}
                  >
                    <span className={styles.itemIcon}><Icon size={16} /></span>
                    <span className={styles.itemCopy}>
                      <span className={styles.titleLine}>
                        <strong>{reminder.title}</strong>
                        {!isRead && <i className={styles.unreadDot} aria-label="Não lida" />}
                      </span>
                      <small><Clock3 size={11} /> {reminder.detail}</small>
                    </span>
                    <span className={styles.status + " " + styles[reminder.urgency]}>{priorityLabel(reminder.urgency)}</span>
                  </button>
                  <div className={styles.itemActions}>
                    <button
                      type="button"
                      className={styles.itemAction}
                      onClick={() => void handleResolve(reminder)}
                      disabled={isResolving}
                    >
                      {reminder.kind !== "event" && (onResolveTask || onResolveProject) && <CheckCircle2 size={12} />}
                      {isResolving ? "Resolvendo..." : actionLabel}
                      {(!onResolveTask && reminder.kind === "task") || (!onResolveProject && reminder.kind === "project") || reminder.kind === "event" ? <ArrowUpRight size={12} /> : null}
                    </button>
                  </div>
                </article>
              );
            })}
            {reminders.length === 0 && (
              <div className={styles.empty}>
                <CheckCircle2 size={22} />
                <strong>Sem pendências próximas.</strong>
                <span>Quando houver tarefas, projetos ou eventos chegando, eles aparecem aqui.</span>
              </div>
            )}
            {reminders.length > 0 && unreadCount === 0 && (
              <div className={styles.allRead}>
                <CheckCheck size={15} />
                <span>Tudo lido. As tarefas e os projetos continuam aqui até serem resolvidos.</span>
              </div>
            )}
          </div>

          <footer className={styles.footer}>
            {urgentCount > 0 ? urgentCount + (urgentCount === 1 ? " item exige atenção." : " itens exigem atenção.") : "Tudo tranquilo por enquanto."}
            <span>Concluir uma tarefa ou projeto remove o prazo desta lista. Alertas do navegador funcionam enquanto a Mente do Reolo estiver aberta.</span>
          </footer>
        </section>
      )}
    </div>
  );
}
