"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Footprints,
  Heart,
  House,
  ListTodo,
  Moon,
  NotebookPen,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wallet,
  WalletCards,
  Zap,
  Droplets,
  Dumbbell,
  BookOpen,
  GraduationCap,
  BriefcaseBusiness,
  Film,
  Leaf,
  Utensils,
  X,
} from "lucide-react";
import { classifyEntry } from "@/lib/classify";

const nav = [
  { label: "Início", icon: House },
  { label: "Agenda", icon: CalendarDays },
  { label: "Metas", icon: Target },
  { label: "Tarefas", icon: ListTodo },
  { label: "Saúde", icon: Heart },
  { label: "Fitness", icon: Dumbbell },
  { label: "Nutrição", icon: Utensils },
  { label: "Finanças", icon: WalletCards },
  { label: "Casa", icon: House },
  { label: "Diário", icon: NotebookPen },
  { label: "Estudos", icon: GraduationCap },
  { label: "Carreira", icon: BriefcaseBusiness },
  { label: "Entretenimento", icon: Film },
  { label: "Ajustes", icon: Settings },
];

const habitSeed = [
  { title: "Beber água", done: true, icon: Droplets },
  { title: "Ler", done: true, icon: BookOpen },
  { title: "Movimento", done: true, icon: Dumbbell },
  { title: "Cuidar da mente", done: false, icon: Heart },
  { title: "Planejar o dia", done: true, icon: Zap },
  { title: "Treino curto", done: false, icon: Sparkles },
  { title: "Biblia / reflexão", done: false, icon: NotebookPen },
];

const taskSeed = [
  { id: 1, title: "Revisar esboço do estudo de caso editorial", tag: "Alta", when: "Hoje", done: false },
  { id: 2, title: "Enviar artigo de revisão para orientadora", tag: "Alta", when: "Hoje", done: false },
  { id: 3, title: "Separar receitas e lista de feira da semana", tag: "Média", when: "Hoje", done: false },
  { id: 4, title: "Preparar plano de rodagem leve de 6 km", tag: "Média", when: "Hoje", done: false },
];

const expenseSeed = [
  { label: "Contas fixas", value: 2139, color: "#e66c58" },
  { label: "Mercado", value: 557, color: "#3978d8" },
  { label: "Saúde", value: 240, color: "#e2c45d" },
  { label: "Outros", value: 623, color: "#b8b8b8" },
];

const week = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

function money(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);
}

function todayLabel() {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", day: "numeric", year: "numeric" }).format(new Date());
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function classifyTag(kind: string) {
  return kind === "Agenda" ? "agenda" : kind === "Tarefa" ? "tarefa" : kind === "Gasto" ? "finança" : kind === "Diário" ? "diário" : "ideia";
}

export default function Page() {
  const [active, setActive] = useState("Início");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [stress, setStress] = useState(3);
  const [notes, setNotes] = useState<string[]>([]);
  const [habits, setHabits] = useState(habitSeed);
  const [tasks, setTasks] = useState(taskSeed);
  const [query, setQuery] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [composeDraft, setComposeDraft] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [booksIndex, setBooksIndex] = useState(0);

  const classified = useMemo(() => classifyEntry(composeDraft), [composeDraft]);
  const openTasks = tasks.filter((t) => !t.done);
  const completedTasks = tasks.filter((t) => t.done);
  const taskCount = openTasks.length;
  const habitCount = habits.filter((h) => h.done).length;
  const totalExpenses = expenseSeed.reduce((acc, item) => acc + item.value, 0);
  const books = [
    { title: "Pachinko", author: "Min Jin Lee", progress: 38, pages: "200/528", genre: "Ficção" },
    { title: "Criativamente", author: "365 ações para confiança criativa", progress: 24, pages: "88/365", genre: "Repertório" },
    { title: "Vivendo Compromisso", author: "Tony Zamba", progress: 70, pages: "105/150", genre: "Fé" },
  ];
  const book = books[booksIndex % books.length];
  const dayIndex = new Date().getDate() % 7;

  function pushToast(text: string) {
    setToast(text);
    window.setTimeout(() => setToast(""), 2600);
  }

  function routeCapture() {
    const kind = classified.kind;
    if (kind === "inespecífico") {
      pushToast("Ainda não ficou claro onde isso entra. Dá mais um detalhe e eu salvo certo.");
      setMessage("Preciso de um detalhe a mais antes de registrar.");
      return;
    }

    const clean = composeDraft.trim();
    if (!clean) return;

    if (kind === "tarefa") {
      setTasks((current) => [{ id: Date.now(), title: clean, tag: "Média", when: "Hoje", done: false }, ...current]);
    }
    if (kind === "agenda") {
      setNotes((current) => [`Agenda: ${clean}`, ...current]);
    }
    if (kind === "financa") {
      setNotes((current) => [`Finanças: ${clean}`, ...current]);
    }
    if (kind === "meta") {
      setNotes((current) => [`Meta: ${clean}`, ...current]);
    }
    if (kind === "habito") {
      setHabits((current) => [{ title: clean, done: false, icon: Sparkles }, ...current]);
    }
    if (kind === "diario") {
      setNotes((current) => [`Diário: ${clean}`, ...current]);
    }
    if (kind === "estudo") {
      setNotes((current) => [`Estudo: ${clean}`, ...current]);
    }
    if (kind === "projeto") {
      setNotes((current) => [`Projeto: ${clean}`, ...current]);
    }

    pushToast(`Salvo em ${classified.label}.`);
    setMessage(`Direcionei para ${classified.label}.`);
    setComposeDraft("");
    setShowComposer(false);
  }

  return (
    <div className="app-shell">
      <header className="top-nav">
        <div className="nav-track">
          {nav.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-chip ${active === label ? "nav-chip-active" : ""}`} onClick={() => setActive(label)}>
              <Icon size={13} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <button className="round-icon" onClick={() => setShowComposer(true)} aria-label="Abrir captura rápida">
          <Search size={15} />
        </button>
      </header>

      <main className="dashboard">
        {toast ? (
          <div className="toast-bar">
            <span>{toast}</span>
            <button onClick={() => setToast("")}>Fechar</button>
          </div>
        ) : null}

        <section className="top-grid">
          <article className="card greet-card">
            <div className="greet-head">
              <h1>Ter<span>•</span></h1>
              <div className="date-box">
                <span>{todayLabel()}</span>
              </div>
            </div>
            <p className="greet-text">
              {greeting()}, <strong>Reolo</strong>. Você tem<br />
              <strong>{"0 reuniões, "}{taskCount} tarefas e {habitCount} hábitos</strong>
              <br />hoje. Você está com o dia livre hoje.
            </p>
            <div className="meta-line">
              <span><Footprints size={13} /> 4,6k passos</span>
              <span><Moon size={13} /> 7,5 horas</span>
              <button onClick={() => pushToast("Resumo atualizado.")}> <SlidersHorizontal size={13} /> </button>
            </div>
          </article>

          <article className="card habits-card">
            <div className="card-head">
              <strong>Hábitos</strong>
              <button onClick={() => pushToast("Ver todos os hábitos.")}>Ver tudo <ArrowRight size={12} /></button>
            </div>
            <div className="habits-grid">
              {habits.map((habit, index) => {
                const Icon = habit.icon;
                return (
                  <button key={`${habit.title}-${index}`} className="habit-ring" onClick={() => setHabits((current) => current.map((h, i) => (i === index ? { ...h, done: !h.done } : h)))}>
                    <span className="habit-ring-core" style={{ borderColor: index % 2 === 0 ? "#d6ebe6" : "#f0d7df" }}>
                      <Icon size={19} />
                    </span>
                    {habit.done ? <i><Check size={9} /></i> : null}
                  </button>
                );
              })}
              <button className="add-circle" onClick={() => setShowComposer(true)}>
                <Plus size={17} />
              </button>
            </div>
            <div className="quick-chips">
              <button onClick={() => { setShowComposer(true); setMessage("Novo Tarefa"); }}>Tarefa</button>
              <button onClick={() => { setShowComposer(true); setMessage("Novo Evento"); }}>Evento</button>
              <button onClick={() => { setShowComposer(true); setMessage("Novo Gasto"); }}>Gasto</button>
              <button onClick={() => { setShowComposer(true); setMessage("Novo Diário"); }}>Diário</button>
            </div>
          </article>

          <article className="stress-card">
            <div className="stress-head">
              <strong>Estresse</strong>
              <span>{new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" }).format(new Date())}</span>
            </div>
            <div className="stress-bar">
              <span className="stress-face" style={{ left: `${Math.max(0, Math.min(100, ((stress - 1) / 4) * 100))}%` }}>🙂</span>
              <input type="range" min={1} max={5} value={stress} onChange={(e) => setStress(Number(e.target.value))} />
            </div>
            <div className="stress-grid">
              {Array.from({ length: 15 }, (_, i) => (
                <button key={i} className={`stress-dot ${i === dayIndex ? "today" : ""}`} onClick={() => setStress(i % 5 + 1)}>
                  {i === dayIndex ? String(new Date().getDate()) : i % 5 === 0 ? "😌" : ""}
                </button>
              ))}
            </div>
            <div className="stress-foot">
              <button onClick={() => pushToast("Ver tudo do stress.")}>Ver tudo</button>
              <span>4 dias</span>
            </div>
          </article>
        </section>

        <section className="middle-grid">
          <article className="card expense-card">
            <div className="card-head compact">
              <strong>Gastos do mês</strong>
              <button onClick={() => pushToast("Abrir financeiro.")}>+ Gasto</button>
            </div>
            <div className="money-big">{money(totalExpenses)} <small>/ 5.450</small></div>
            <div className="expense-bar">
              {expenseSeed.map((item) => (
                <span key={item.label} style={{ width: `${(item.value / totalExpenses) * 100}%`, background: item.color }} />
              ))}
            </div>
            <div className="expense-legend">
              {expenseSeed.map((item) => (
                <div key={item.label}><i style={{ background: item.color }} /><span>{item.label}<small>{money(item.value)}</small></span></div>
              ))}
            </div>
          </article>

          <article className="card tasks-card">
            <div className="tasks-summary">
              <button className="task-circle" onClick={() => pushToast("Abrir tarefas.")}> <ListTodo size={20} /> </button>
              <div className="tasks-number">{taskCount}<strong>Tarefas</strong></div>
              <div className="task-tabs">
                <button onClick={() => pushToast("Visão de hoje.")}>Hoje</button>
                <button onClick={() => pushToast("Todas as tarefas.")}>Todas</button>
              </div>
            </div>
            <div className="task-list">
              {tasks.slice(0, 4).map((task) => (
                <div key={task.id} className={`task-row ${task.done ? "done" : ""}`}>
                  <button className={`check ${task.done ? "checked" : ""}`} onClick={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))}>
                    {task.done ? <Check size={12} /> : null}
                  </button>
                  <span className={`priority ${task.tag === "Alta" ? "high" : task.tag === "Média" ? "medium" : "low"}`}>{task.tag}</span>
                  <button className="task-title" onClick={() => pushToast(task.title)}>{task.title}</button>
                  <span className="task-when">{task.done ? "Feita" : task.when}</span>
                </div>
              ))}
            </div>
            <button className="view-more" onClick={() => setActive("Tarefas")}>Ver todas as tarefas <ArrowRight size={13} /></button>
          </article>
        </section>

        <section className="bottom-grid">
          <article className="card reading-card">
            <div className="segmented">
              {["Livro", "Série", "Filme"].map((item, index) => (
                <button key={item} className={index === 0 ? "active" : ""} onClick={() => pushToast(item)}>{item}</button>
              ))}
            </div>
            <div className="reading-swap">
              <button onClick={() => setBooksIndex((v) => v - 1)}><ChevronLeft size={13} /></button>
              <span>•</span>
              <button onClick={() => setBooksIndex((v) => v + 1)}><ChevronRight size={13} /></button>
            </div>
            <h3>{book.title}</h3>
            <p>Por {book.author}</p>
            <div className="reading-details">
              <div className="reading-bar"><span style={{ width: `${book.progress}%` }} /></div>
              <div className="book-card">
                <span>{book.title[0]}</span>
                <small>{book.title.toUpperCase()}</small>
              </div>
            </div>
            <div className="reading-stats">
              <strong>{book.pages}</strong>
              <span>{book.progress}%</span>
              <span>8h 45m</span>
            </div>
            <small className="genre">{book.genre}</small>
          </article>

          <article className="card goal-card">
            <div className="goal-head">
              <div>
                <span className="eyebrow">Foco do mês</span>
                <h2>Metas de <em>{new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date())}</em></h2>
              </div>
              <div className="goal-meta-top">
                <span>0/1 concluída</span>
                <button onClick={() => setActive("Metas")}>Ver metas <ArrowRight size={12} /></button>
              </div>
            </div>
            <div className="featured-goal">
              <div className="goal-art">
                <span>✦</span>
                <small>PLANO<br />DO MÊS</small>
              </div>
              <div className="goal-detail">
                <div className="goal-meta">
                  <span>◇ Crescimento</span>
                  <small>Faltam 11 dias</small>
                </div>
                <strong>Ler 24 livros de literatura e ensaio</strong>
                <div className="goal-progress"><span style={{ width: "50%" }} /></div>
                <div className="goal-bottom"><span>➤ Próxima ação:</span><strong>Escolher luminária de leitura.</strong></div>
              </div>
            </div>
          </article>

          <article className="card calendar-card">
            <div className="calendar-arrows">
              <button onClick={() => pushToast("Mês anterior.")}><ChevronLeft size={15} /></button>
              <button onClick={() => pushToast("Próximo mês.")}><ChevronRight size={15} /></button>
            </div>
            <div className="week-days">
              {week.map((day, index) => (
                <button key={day} className={index === 2 ? "selected" : ""} onClick={() => setSelectedDate(new Date())}>
                  <small>DEZ</small>
                  <strong>{13 + index}</strong>
                  <span>{day}</span>
                  <i className={index === 2 ? "event" : ""} />
                </button>
              ))}
            </div>
            <div className="calendar-today">
              <div>
                <strong>Hoje</strong>
                <span>0 blocos</span>
              </div>
              <button onClick={() => pushToast("Adicionar bloco.")}>+ Bloco</button>
              <a href="#">Agenda →</a>
            </div>
            <div className="calendar-events">
              <div><Clock3 size={12} /> <span>14:00 · reunião com cliente</span></div>
              <div><Clock3 size={12} /> <span>19:30 · tempo para você</span></div>
            </div>
          </article>
        </section>

        <section className="lower-grid">
          <article className="card info-card">
            <span className="eyebrow">Seu espaço</span>
            <h2>Feito pra sua rotina.</h2>
            <p>Aqui você pode centralizar seus registros. A versão usa dados de demonstração para você sentir o layout antes de trazer informações definitivas.</p>
            <button onClick={() => pushToast("Limpar demo.")}>Limpar dados de demonstração</button>
          </article>
          <article className="card info-card">
            <span className="eyebrow">Atalhos</span>
            <h2>Resolver rapidinho.</h2>
            <p>Escreve uma tarefa, ideia, evento ou gasto e o assistente identifica a área certa.</p>
            <button onClick={() => setShowComposer(true)}>Abrir chat</button>
          </article>
          <article className="card info-card">
            <span className="eyebrow">Rascunhos</span>
            <h2>Notas recentes.</h2>
            <ul>
              {notes.slice(0, 3).map((note, index) => <li key={`${note}-${index}`}>{note}</li>)}
            </ul>
          </article>
        </section>
      </main>

      {showComposer ? (
        <div className="modal-backdrop" onClick={() => setShowComposer(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">Captura rápida</span>
                <h2>Joga a ideia aqui</h2>
              </div>
              <button onClick={() => setShowComposer(false)}><X size={16} /></button>
            </div>
            <textarea value={composeDraft} onChange={(e) => setComposeDraft(e.target.value)} placeholder="Ex.: amanhã às 15h revisar o layout da Casa Contra" rows={5} />
            <div className="classification-box">
              <strong>{classified.label}</strong>
              <span>{classified.reason}</span>
            </div>
            {message ? <p className="helper-text">{message}</p> : null}
            <div className="modal-actions">
              <button className="secondary" onClick={() => setShowComposer(false)}>Cancelar</button>
              <button className="primary" onClick={routeCapture}>Salvar na área certa</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
