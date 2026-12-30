"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { PlannerTaskDraft } from "./task-planner";
import {
  ArrowRight, BookOpen, BriefcaseBusiness, CalendarDays, Check, ListTodo,
  CircleCheck, Clock3, Compass, Heart, Lightbulb, Plus, Trash2,
  Pencil, RefreshCw, Save, Sparkles, Target, TrendingUp, Trophy, Wallet, X,
} from "lucide-react";

export type GoalPeriod = "weekly" | "monthly" | "semiannual" | "annual";

export type GoalRow = {
  id: string | number;
  title: string;
  area: string;
  progress: number;
  next_action?: string | null;
  target_date?: string | null;
  period?: GoalPeriod;
  active?: boolean;
};

export type GoalDraft = {
  title: string;
  area: string;
  period: GoalPeriod;
  next_action: string | null;
  target_date: string | null;
  progress?: number;
};

export type GoalUpdate = Partial<GoalDraft & { progress: number }>;

type GoalsViewProps = {
  goals: GoalRow[];
  loading?: boolean;
  onCreate: (draft: GoalDraft) => Promise<void>;
  onUpdate: (id: string | number, updates: GoalUpdate) => Promise<void>;
  onDelete: (id: string | number) => Promise<void>;
  onCreateTask?: (draft: PlannerTaskDraft) => Promise<void>;
};

const PERIODS: { id: GoalPeriod; label: string; short: string; eyebrow: string; description: string; icon: typeof CalendarDays }[] = [
  { id: "weekly", label: "Semanais", short: "Semana", eyebrow: "PRÓXIMOS 7 DIAS", description: "Passos pequenos, avanço visível.", icon: CalendarDays },
  { id: "monthly", label: "Mensais", short: "Mês", eyebrow: "ESTE MÊS", description: "O que você quer tirar do papel agora.", icon: Target },
  { id: "semiannual", label: "Semestrais", short: "Semestre", eyebrow: "PRÓXIMOS 6 MESES", description: "Projetos maiores, divididos em etapas.", icon: Compass },
  { id: "annual", label: "Anuais", short: "Ano", eyebrow: "VISÃO DO ANO", description: "A direção que guia suas escolhas.", icon: Trophy },
];

const AREAS = ["Trabalho", "Saúde", "Estudos", "Finanças", "Ministério", "Pessoal", "Criatividade", "Relacionamentos"];

type GoalSuggestion = { title: string; area: string; next_action: string };
const GOAL_SUGGESTIONS: Record<GoalPeriod, GoalSuggestion[]> = {
  weekly: [
    { title: "Definir as 3 prioridades da semana", area: "Pessoal", next_action: "Escolher as três entregas mais importantes e reservar horários na agenda." },
    { title: "Fazer 3 blocos de foco no portfólio", area: "Criatividade", next_action: "Escolher um projeto e separar três blocos sem distrações." },
    { title: "Treinar 3 vezes nesta semana", area: "Saúde", next_action: "Escolher os dias e deixar o treino preparado." },
    { title: "Revisar gastos e pagamentos", area: "Finanças", next_action: "Conferir a planilha e anotar o que vence nos próximos sete dias." },
    { title: "Avançar 2 horas em um estudo", area: "Estudos", next_action: "Escolher um material e dividir o tempo em sessões curtas." },
    { title: "Retomar contato com 2 clientes", area: "Trabalho", next_action: "Selecionar dois contatos e enviar uma mensagem personalizada." },
  ],
  monthly: [
    { title: "Finalizar um projeto para o portfólio", area: "Criatividade", next_action: "Definir o projeto, concluir as peças e publicar o case." },
    { title: "Conversar com 5 potenciais clientes", area: "Trabalho", next_action: "Montar uma lista curta e fazer contatos ao longo do mês." },
    { title: "Guardar um valor definido no mês", area: "Finanças", next_action: "Definir um valor realista e separar assim que entrar receita." },
    { title: "Concluir um curso ou módulo de estudo", area: "Estudos", next_action: "Escolher o curso e reservar dois horários por semana." },
    { title: "Completar 12 sessões de movimento", area: "Saúde", next_action: "Planejar três sessões por semana e registrar cada uma." },
    { title: "Reservar 4 momentos de qualidade", area: "Relacionamentos", next_action: "Combinar um momento por semana sem outras distrações." },
  ],
  semiannual: [
    { title: "Publicar 3 cases no portfólio", area: "Criatividade", next_action: "Escolher os três projetos e publicar um a cada dois meses." },
    { title: "Conquistar 2 clientes recorrentes", area: "Trabalho", next_action: "Organizar uma lista de contatos e montar uma oferta de continuidade." },
    { title: "Construir uma reserva financeira", area: "Finanças", next_action: "Definir o valor-alvo e a contribuição mensal possível." },
    { title: "Concluir uma formação relevante", area: "Estudos", next_action: "Selecionar a formação e distribuir as aulas no calendário." },
    { title: "Estabelecer uma rotina de treino sustentável", area: "Saúde", next_action: "Começar com três sessões semanais e revisar a rotina todo mês." },
    { title: "Realizar uma viagem ou experiência planejada", area: "Pessoal", next_action: "Definir a experiência, estimar custos e organizar as etapas." },
  ],
  annual: [
    { title: "Alcançar a média mensal de receita desejada", area: "Trabalho", next_action: "Definir a meta financeira e revisar receitas, propostas e clientes todo mês." },
    { title: "Construir um portfólio com 6 cases fortes", area: "Criatividade", next_action: "Selecionar os projetos prioritários e programar uma publicação a cada dois meses." },
    { title: "Construir uma reserva financeira de 3 meses", area: "Finanças", next_action: "Calcular o custo mensal essencial e definir aportes realistas." },
    { title: "Completar uma trilha de aprendizagem", area: "Estudos", next_action: "Escolher uma competência e um percurso com entregas práticas." },
    { title: "Consolidar uma rotina de saúde consistente", area: "Saúde", next_action: "Estabelecer hábitos mínimos de movimento, sono e alimentação e revisá-los mensalmente." },
    { title: "Planejar uma experiência pessoal importante", area: "Pessoal", next_action: "Escolher a experiência, estimar o orçamento e dividir o planejamento em etapas." },
  ],
};

function normalizeGoalTitle(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, " ").trim();
}
const TODAY = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
};

function isoDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function parseLocalDate(value: string) {
  return new Date(value + "T12:00:00");
}

function datePlusPeriod(value: string, period: GoalPeriod) {
  const date = parseLocalDate(value);
  if (period === "weekly") {
    date.setDate(date.getDate() + 7);
    return isoDate(date);
  }
  const day = date.getDate();
  date.setDate(1);
  if (period === "monthly") date.setMonth(date.getMonth() + 1);
  if (period === "semiannual") date.setMonth(date.getMonth() + 6);
  if (period === "annual") date.setFullYear(date.getFullYear() + 1);
  const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, monthEnd));
  return isoDate(date);
}

function defaultTarget(period: GoalPeriod) {
  return datePlusPeriod(TODAY(), period);
}

function periodName(period?: GoalPeriod) {
  return PERIODS.find((item) => item.id === (period ?? "monthly"))?.label ?? "Mensais";
}

function formatDate(value?: string | null) {
  if (!value) return "Sem prazo definido";
  const date = parseLocalDate(value);
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" }).format(date).replace(".", "");
}

function daysUntil(value?: string | null) {
  if (!value) return null;
  const due = parseLocalDate(value);
  const today = parseLocalDate(TODAY());
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

function areaVisual(area: string) {
  const value = area.toLocaleLowerCase("pt-BR");
  if (/trabalho|carreira|cliente|projeto/.test(value)) return { Icon: BriefcaseBusiness, color: "coral" };
  if (/sa[uú]de|fitness|treino/.test(value)) return { Icon: Heart, color: "rose" };
  if (/estudo|leitura|livro/.test(value)) return { Icon: BookOpen, color: "lavender" };
  if (/finan|dinheiro/.test(value)) return { Icon: Wallet, color: "gold" };
  if (/minist[eé]rio|igreja|f[eé]/.test(value)) return { Icon: Sparkles, color: "mint" };
  if (/criativ|design/.test(value)) return { Icon: Lightbulb, color: "gold" };
  if (/relacion/.test(value)) return { Icon: Heart, color: "rose" };
  return { Icon: Compass, color: "blue" };
}

function ProgressRing({ value, size = 86 }: { value: number; size?: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="goal-ring" style={{ width: size, height: size }} role="img" aria-label={safe + "% de progresso médio"}>
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={radius} className="goal-ring-track"/>
        <circle cx="42" cy="42" r={radius} className="goal-ring-value" style={{ strokeDasharray: circumference, strokeDashoffset: circumference * (1 - safe / 100) }}/>
      </svg>
      <strong>{safe}%</strong>
    </div>
  );
}

const initialDraft = (period: GoalPeriod): GoalDraft => ({
  title: "",
  area: "Pessoal",
  period,
  next_action: "",
  target_date: defaultTarget(period),
  progress: 0,
});

export function GoalsView({ goals, loading = false, onCreate, onUpdate, onDelete, onCreateTask }: GoalsViewProps) {
  const [period, setPeriod] = useState<GoalPeriod>("monthly");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<GoalRow | null>(null);
  const [draft, setDraft] = useState<GoalDraft>(() => initialDraft("monthly"));
  const [busy, setBusy] = useState(false);
  const [addingSuggestion, setAddingSuggestion] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const activeGoals = useMemo(() => goals.filter((goal) => goal.active !== false), [goals]);
  const periodGoals = useMemo(
    () => activeGoals.filter((goal) => (goal.period ?? "monthly") === period),
    [activeGoals, period],
  );
  const completed = periodGoals.filter((goal) => goal.progress >= 100).length;
  const average = periodGoals.length
    ? Math.round(periodGoals.reduce((sum, goal) => sum + Math.max(0, Math.min(100, goal.progress)), 0) / periodGoals.length)
    : 0;
  const dueSoon = periodGoals.filter((goal) => {
    const days = daysUntil(goal.target_date);
    return days !== null && days >= 0 && days <= 7 && goal.progress < 100;
  }).length;
  const overdue = periodGoals.filter((goal) => {
    const days = daysUntil(goal.target_date);
    return days !== null && days < 0 && goal.progress < 100;
  }).length;
  const currentPeriod = PERIODS.find((item) => item.id === period)!;
  const barAreas = ["Trabalho", "Saúde", "Estudos", "Finanças", "Ministério", "Criatividade", "Relacionamentos", "Pessoal"];
  const areaStats = AREAS.map((area) => {
    const list = periodGoals.filter((goal) => goal.area.toLocaleLowerCase("pt-BR") === area.toLocaleLowerCase("pt-BR"));
    return { area, count: list.length, progress: list.length ? Math.round(list.reduce((sum, item) => sum + item.progress, 0) / list.length) : 0 };
  }).filter((item) => item.count > 0).sort((a, b) => b.progress - a.progress);

  function openCreate(chosenPeriod = period) {
    setEditing(null);
    setDraft(initialDraft(chosenPeriod));
    setError("");
    setNotice("");
    setShowForm(true);
  }

  function openEdit(goal: GoalRow) {
    setEditing(goal);
    setDraft({
      title: goal.title,
      area: goal.area || "Pessoal",
      period: goal.period ?? "monthly",
      next_action: goal.next_action ?? "",
      target_date: goal.target_date ?? "",
      progress: Math.max(0, Math.min(100, Math.round(goal.progress ?? 0))),
    });
    setError("");
    setNotice("");
    setShowForm(true);
  }

  async function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const value: GoalDraft = {
        title: draft.title.trim(),
        area: draft.area,
        period: draft.period,
        next_action: draft.next_action?.trim() || null,
        target_date: draft.target_date || null,
        progress: Math.max(0, Math.min(100, Math.round(draft.progress ?? 0))),
      };
      if (!value.title) throw new Error("Dê um nome para sua meta.");
      if (editing) {
        await onUpdate(editing.id, value);
        setNotice("Meta atualizada. Um passo de cada vez. ✨");
      } else {
        await onCreate(value);
        setNotice("Meta criada. Bora transformar intenção em prática. ✨");
        setPeriod(value.period);
      }
      setShowForm(false);
      setEditing(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui salvar essa meta.");
    } finally {
      setBusy(false);
    }
  }

  async function addSuggestedGoal(suggestion: GoalSuggestion) {
    const alreadyExists = activeGoals.some((item) =>
      (item.period ?? "monthly") === period &&
      normalizeGoalTitle(item.title) === normalizeGoalTitle(suggestion.title)
    );
    if (alreadyExists) {
      setNotice("Essa sugestão já está na sua lista para este período.");
      return;
    }
    setAddingSuggestion(suggestion.title);
    setError("");
    setNotice("");
    try {
      await onCreate({
        title: suggestion.title,
        area: suggestion.area,
        period,
        next_action: suggestion.next_action,
        target_date: defaultTarget(period),
        progress: 0,
      });
      setNotice("Meta adicionada à sua lista. Você pode personalizar o prazo e o próximo passo quando quiser.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui adicionar essa sugestão.");
    } finally {
      setAddingSuggestion(null);
    }
  }

  async function deleteGoal(goal: GoalRow) {
    const confirmed = window.confirm('Excluir a meta "' + goal.title + '"? Essa ação não pode ser desfeita.');
    if (!confirmed) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await onDelete(goal.id);
      if (editing?.id === goal.id) {
        setEditing(null);
        setShowForm(false);
      }
      setNotice("Meta excluída.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui excluir essa meta.");
    } finally {
      setBusy(false);
    }
  }

  async function updateGoal(goal: GoalRow, updates: GoalUpdate, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await onUpdate(goal.id, updates);
      setNotice(success);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui atualizar essa meta.");
    } finally {
      setBusy(false);
    }
  }

  async function createNextActionTask(goal: GoalRow) {
    const action = goal.next_action?.trim();
    if (!onCreateTask || !action) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await onCreateTask({
        title: action,
        category: goal.area || "Pessoal",
        tag: "Média",
        due_at: goal.target_date ? parseLocalDate(goal.target_date).toISOString() : null,
        description: "Próximo passo da meta: " + goal.title,
        status: "A fazer",
        steps: [],
      });
      setNotice("Próxima ação adicionada à sua lista de tarefas.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui transformar essa ação em tarefa.");
    } finally {
      setBusy(false);
    }
  }

  async function startNextCycle(goal: GoalRow) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await onCreate({
        title: goal.title,
        area: goal.area,
        period: goal.period ?? "monthly",
        next_action: goal.next_action ?? null,
        target_date: datePlusPeriod(goal.target_date && (daysUntil(goal.target_date) ?? -1) >= 0 ? goal.target_date : TODAY(), goal.period ?? "monthly"),
        progress: 0,
      });
      setNotice("Meta duplicada para o próximo ciclo, começando do zero. ✅");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não consegui preparar o próximo ciclo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="goals-screen">
      <header className="goals-page-heading">
        <div>
          <span className="eyebrow">MENTE DO REOLO / PLANEJAMENTO</span>
          <h1>Metas<span>.</span></h1>
          <p>Menos cobrança, mais clareza sobre o que importa e qual é o próximo passo.</p>
        </div>
        <button className="primary goals-new-button" onClick={() => openCreate()}><Plus size={15}/> Nova meta</button>
      </header>

      {notice && <div className="goals-notice"><CircleCheck size={15}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Fechar aviso"><X size={13}/></button></div>}
      {error && <div className="goals-error"><X size={14}/><span>{error}</span><button onClick={() => setError("")} aria-label="Fechar erro"><X size={13}/></button></div>}

      <nav className="goals-period-tabs" aria-label="Período das metas">
        {PERIODS.map((item) => {
          const Icon = item.icon;
          const count = activeGoals.filter((goal) => (goal.period ?? "monthly") === item.id).length;
          return (
            <button key={item.id} className={"goals-period-tab" + (period === item.id ? " active" : "")} onClick={() => setPeriod(item.id)}>
              <Icon size={16}/><span>{item.label}</span><small>{count}</small>
            </button>
          );
        })}
      </nav>

      <section className="goals-suggestions-section" aria-labelledby="goals-suggestions-title">
        <div className="goals-suggestions-heading">
          <div>
            <span className="eyebrow">IDEIAS PARA COMEÇAR</span>
            <h2 id="goals-suggestions-title">Sugestões de metas <span>· {currentPeriod.short.toLocaleLowerCase("pt-BR")}</span></h2>
            <p>Escolha uma ideia e ela entra direto na sua lista, já com prazo sugerido e próximo passo.</p>
          </div>
          <span className="goals-suggestions-count">{GOAL_SUGGESTIONS[period].length} ideias</span>
        </div>
        <div className="goals-suggestions-grid">
          {GOAL_SUGGESTIONS[period].map((suggestion) => {
            const alreadyAdded = activeGoals.some((item) =>
              (item.period ?? "monthly") === period &&
              normalizeGoalTitle(item.title) === normalizeGoalTitle(suggestion.title)
            );
            const visual = areaVisual(suggestion.area);
            const Icon = visual.Icon;
            const isAdding = addingSuggestion === suggestion.title;
            return (
              <article className="goals-suggestion-card" key={suggestion.title}>
                <div className={"goals-suggestion-icon " + visual.color}><Icon size={16}/></div>
                <span className="goals-suggestion-area">{suggestion.area}</span>
                <h3>{suggestion.title}</h3>
                <p>{suggestion.next_action}</p>
                <button
                  type="button"
                  className={alreadyAdded ? "goals-suggestion-add is-added" : "goals-suggestion-add"}
                  disabled={alreadyAdded || addingSuggestion !== null}
                  onClick={() => void addSuggestedGoal(suggestion)}
                >
                  {alreadyAdded ? <><Check size={13}/> Já adicionada</> : isAdding ? <><RefreshCw size={13} className="goals-suggestion-spin"/> Adicionando…</> : <><Plus size={13}/> Adicionar meta</>}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="goals-overview">
        <article className="goals-focus-card">
          <div className="goals-focus-top">
            <span className="goals-focus-kicker"><Sparkles size={13}/>{currentPeriod.eyebrow}</span>
            <span className="goals-focus-pill">{periodGoals.length} {periodGoals.length === 1 ? "meta ativa" : "metas ativas"}</span>
          </div>
          <div className="goals-focus-main">
            <div className="goals-focus-copy">
              <h2>{period === "weekly" ? "Uma semana com intenção." : period === "monthly" ? "Seu mês, no seu ritmo." : period === "semiannual" ? "Pense grande. Caminhe por etapas." : "Uma direção para o seu ano."}</h2>
              <p>{currentPeriod.description} Não precisa resolver tudo hoje — só saber o próximo passo.</p>
              <button className="goals-focus-action" onClick={() => openCreate()}><Plus size={14}/> Planejar {period === "weekly" ? "a semana" : period === "monthly" ? "o mês" : period === "semiannual" ? "o semestre" : "o ano"} <ArrowRight size={13}/></button>
            </div>
            <div className="goals-focus-progress">
              <ProgressRing value={average} size={94}/>
              <span>progresso médio</span>
            </div>
          </div>
          <div className="goals-focus-footer">
            <div><span className="goals-focus-spark"><TrendingUp size={14}/></span><span><strong>{completed} de {periodGoals.length}</strong><small>{completed === 1 ? "meta concluída" : "metas concluídas"}</small></span></div>
            <div><span className="goals-focus-spark due"><Clock3 size={14}/></span><span><strong>{dueSoon}</strong><small>{dueSoon === 1 ? "prazo nesta semana" : "prazos nesta semana"}</small></span></div>
          </div>
        </article>

        <article className="goals-insight-card">
          <div className="goals-insight-head"><div><span className="eyebrow">VISÃO GERAL</span><h3>Seu ritmo</h3></div><span className="goals-insight-icon"><TrendingUp size={17}/></span></div>
          <div className="goals-stat-grid">
            <div className="goals-stat"><span>Metas no período</span><strong>{periodGoals.length}</strong><small>organizadas para você</small></div>
            <div className="goals-stat"><span>Em andamento</span><strong>{periodGoals.filter((goal) => goal.progress > 0 && goal.progress < 100).length}</strong><small>cada avanço conta</small></div>
            <div className={"goals-stat" + (overdue > 0 ? " is-overdue" : "")}><span>Prazo vencido</span><strong>{overdue}</strong><small>{overdue > 0 ? "revisar ou ajustar" : "tudo em dia"}</small></div>
          </div>
          <div className="goals-micro-chart" aria-label="Progresso de cada período">
            {PERIODS.map((item) => {
              const list = activeGoals.filter((goal) => (goal.period ?? "monthly") === item.id);
              const progress = list.length ? Math.round(list.reduce((sum, goal) => sum + goal.progress, 0) / list.length) : 0;
              return (
                <button type="button" key={item.id} className={"goals-micro-bar" + (period === item.id ? " selected" : "")} onClick={() => setPeriod(item.id)} title={item.label + ": " + progress + "% de progresso médio"}>
                  <span className="goals-micro-track"><i style={{ height: Math.max(progress, list.length ? 6 : 2) + "%" }}/></span>
                  <strong>{progress}%</strong><small>{item.short}</small>
                </button>
              );
            })}
          </div>
          <p className="goals-insight-caption"><Sparkles size={13}/> O progresso não precisa ser perfeito. Precisa ser acompanhado.</p>
        </article>
      </section>

      <section className="goals-content-grid">
        <article className="goals-chart-card">
          <div className="goals-section-heading"><div><span className="eyebrow">ONDE VOCÊ ESTÁ AVANÇANDO</span><h3>Progresso por área</h3></div><span className="goals-section-icon"><TrendingUp size={16}/></span></div>
          {areaStats.length ? (
            <div className="goals-area-chart">
              {areaStats.map((item) => {
                const visual = areaVisual(item.area);
                return (
                  <div key={item.area} className="goals-area-row">
                    <div className={"goals-area-icon " + visual.color}><visual.Icon size={14}/></div>
                    <div className="goals-area-copy"><div><strong>{item.area}</strong><small>{item.count} {item.count === 1 ? "meta" : "metas"}</small></div><div className="goals-area-track"><span style={{ width: item.progress + "%" }}/></div></div>
                    <b>{item.progress}%</b>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="goals-chart-empty"><div className="goals-chart-empty-art"><Target size={26}/></div><strong>Seu gráfico começa com uma meta.</strong><p>Quando você registrar seus objetivos, este espaço mostra onde está avançando.</p><button onClick={() => openCreate()}><Plus size={13}/> Criar primeira meta</button></div>
          )}
        </article>

        <article className="goals-coach-card">
          <div className="goals-coach-decoration"><span/><span/><span/></div>
          <span className="goals-coach-label"><Sparkles size={13}/> UM LEMBRETE</span>
          <h3>Meta boa é meta que cabe na vida real.</h3>
          <p>Escolha um resultado claro e uma próxima ação pequena. Você pode revisar o plano quando a rotina mudar.</p>
          <div className="goals-coach-tip"><span>01</span><div><strong>Defina o que significa concluir</strong><small>Deixe o resultado concreto no título ou na próxima ação.</small></div></div>
          <div className="goals-coach-tip"><span>02</span><div><strong>Registre o avanço, mesmo pequeno</strong><small>Use o botão “+10%” para acompanhar o ritmo.</small></div></div>
        </article>
      </section>

      <section className="goals-list-section">
        <div className="goals-list-heading">
          <div><span className="eyebrow">{currentPeriod.eyebrow}</span><h2>Suas metas <span>({periodGoals.length})</span></h2><p>Abra uma meta, escolha o próximo passo e celebre o que avançou.</p></div>
          <div className="goals-list-actions"><button className="secondary goals-refresh" onClick={() => { setPeriod("weekly"); setNotice("Foco semanal selecionado. Veja o que merece sua atenção primeiro."); }}><CalendarDays size={13}/> Foco semanal</button><button className="primary" onClick={() => openCreate()}><Plus size={14}/> Nova meta</button></div>
        </div>

        {loading && <div className="goals-loading"><RefreshCw size={15}/> Carregando suas metas salvas…</div>}

        {!loading && periodGoals.length > 0 && <div className="goals-card-grid">
          {periodGoals.slice().sort((a, b) => {
            if (a.progress >= 100 && b.progress < 100) return 1;
            if (b.progress >= 100 && a.progress < 100) return -1;
            if (!a.target_date) return 1;
            if (!b.target_date) return -1;
            return a.target_date.localeCompare(b.target_date);
          }).map((goal) => {
            const visual = areaVisual(goal.area);
            const Icon = visual.Icon;
            const remainingDays = daysUntil(goal.target_date);
            const status = goal.progress >= 100 ? "Concluída" : goal.progress <= 0 ? "Começando" : "Em andamento";
            return (
              <article key={goal.id} className={"goal-item-card" + (goal.progress >= 100 ? " is-complete" : "")}>
                <div className="goal-item-top"><div className={"goal-item-icon " + visual.color}><Icon size={18}/></div><div className="goal-item-tags"><span className={"goal-item-status " + (goal.progress >= 100 ? "complete" : "")}>{goal.progress >= 100 && <Check size={10}/>}{status}</span><span className="goal-item-period">{periodName(goal.period)}</span></div><button className="goal-item-menu" onClick={() => openEdit(goal)} aria-label={"Editar " + goal.title} title="Editar meta e progresso"><Pencil size={14}/></button></div>
                <h3>{goal.title}</h3>
                <div className="goal-item-meta"><span>{goal.area}</span><i/> <span>{goal.target_date ? "Até " + formatDate(goal.target_date) : "Sem prazo definido"}</span></div>
                {goal.next_action && <div className="goal-next-action"><span>PRÓXIMO PASSO</span><p>{goal.next_action}</p></div>}
                <div className="goal-item-progress-head"><span>Seu progresso</span><strong>{goal.progress}%</strong></div>
                <div className="goal-item-progress-track"><span style={{ width: Math.max(0, Math.min(100, goal.progress)) + "%" }}/></div>
                <div className="goal-item-due-note">{remainingDays === null ? <><Clock3 size={12}/> Defina uma data para acompanhar o ritmo.</> : remainingDays < 0 && goal.progress < 100 ? <><Clock3 size={12}/> Prazo passou há {Math.abs(remainingDays)} {Math.abs(remainingDays) === 1 ? "dia" : "dias"} — vale ajustar o plano.</> : remainingDays === 0 ? <><Clock3 size={12}/> O prazo é hoje. Foque no próximo passo.</> : <><Clock3 size={12}/> {remainingDays} {remainingDays === 1 ? "dia restante" : "dias restantes"}</>}</div>
                <div className="goal-item-actions">
                  {onCreateTask && goal.next_action?.trim() && <button className="goal-task-link" disabled={busy} onClick={() => void createNextActionTask(goal)} title="Criar uma tarefa a partir do próximo passo"><ListTodo size={13}/> Criar tarefa</button>}
                  {goal.progress < 100 ? <button className="goal-advance" disabled={busy} onClick={() => void updateGoal(goal, { progress: Math.min(100, goal.progress + 10) }, goal.progress >= 90 ? "Meta concluída! Parabéns pelo caminho. 🎉" : "Progresso registrado. Pequenos passos, de verdade.")}><Plus size={13}/> +10%</button> : <span className="goal-celebration"><Trophy size={13}/> Mandou bem!</span>}
                  {goal.progress < 100 && <button className="goal-complete" disabled={busy} onClick={() => void updateGoal(goal, { progress: 100 }, "Meta concluída! Celebre essa conquista. 🎉")}><Check size={13}/> Concluir</button>}
                  <button className="goal-cycle" disabled={busy} onClick={() => void startNextCycle(goal)} title="Criar uma nova cópia para o próximo período"><RefreshCw size={13}/> Próximo ciclo</button>
                  <button type="button" className="goal-delete" disabled={busy} onClick={() => void deleteGoal(goal)} title="Excluir meta"><Trash2 size={13}/> Excluir</button>
                </div>
              </article>
            );
          })}
        </div>}

        {!loading && periodGoals.length === 0 && (
          <div className="goals-empty-state">
            <div className="goals-empty-art"><Target size={27}/><Sparkles size={14}/></div>
            <span className="eyebrow">UM ESPAÇO EM ABERTO</span>
            <h3>{period === "weekly" ? "Qual é a prioridade desta semana?" : period === "monthly" ? "O que faria este mês valer a pena?" : period === "semiannual" ? "O que você quer construir nos próximos seis meses?" : "Que direção você quer dar a este ano?"}</h3>
            <p>Comece com uma meta simples. Depois, divida em passos que cabem na rotina — sem transformar a vida numa planilha.</p>
            <button className="primary" onClick={() => openCreate()}><Plus size={14}/> Criar meta para {currentPeriod.short.toLocaleLowerCase("pt-BR")}</button>
            <div className="goals-empty-shortcuts"><span>Algumas áreas pra pensar:</span>{["Trabalho", "Saúde", "Estudos", "Finanças", "Pessoal"].map((area) => <button key={area} onClick={() => { openCreate(); setDraft((value) => ({ ...value, area })); }}>{area}</button>)}</div>
          </div>
        )}
      </section>

      {showForm && <div className="modal-backdrop" onClick={() => { if (!busy) setShowForm(false); }}>
        <form className="modal goals-form-modal" onSubmit={(event) => void saveGoal(event)} onClick={(event) => event.stopPropagation()}>
          <div className="modal-head"><div><span className="eyebrow">{editing ? "REVISAR OBJETIVO" : "PLANEJAR COM INTENÇÃO"}</span><h2>{editing ? "Editar meta." : "Nova meta."}</h2><p className="modal-subtitle">Uma meta clara, um prazo possível e um próximo passo.</p></div><button type="button" onClick={() => { if (!busy) setShowForm(false); }} aria-label="Fechar"><X size={16}/></button></div>
          <label className="goals-form-field">O que você quer alcançar?<input value={draft.title} onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))} placeholder="Ex.: fechar 2 projetos de identidade visual" autoFocus required maxLength={120}/></label>
          <div className="goals-form-two">
            <label className="goals-form-field">Área<select value={draft.area} onChange={(event) => setDraft((value) => ({ ...value, area: event.target.value }))}>{AREAS.map((area) => <option key={area} value={area}>{area}</option>)}</select></label>
            <label className="goals-form-field">Período<select value={draft.period} onChange={(event) => setDraft((value) => ({ ...value, period: event.target.value as GoalPeriod, target_date: defaultTarget(event.target.value as GoalPeriod) }))}>{PERIODS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
          </div>
          <label className="goals-form-field">Prazo final<input type="date" value={draft.target_date ?? ""} onChange={(event) => setDraft((value) => ({ ...value, target_date: event.target.value }))}/><small className="goals-form-hint">Sugestão automática conforme o período escolhido; você pode alterar.</small></label>
          <div className="goals-progress-control">
            <div className="goals-progress-control-head"><label htmlFor="goal-current-progress">Progresso atual</label><strong>{Math.round(draft.progress ?? 0)}%</strong></div>
            <input id="goal-current-progress" type="range" min="0" max="100" step="5" value={draft.progress ?? 0} onChange={(event) => setDraft((value) => ({ ...value, progress: Number(event.target.value) }))} aria-label="Progresso atual da meta"/>
            <div className="goals-progress-scale"><span>Começando</span><span>Concluída</span></div>
            <small className="goals-form-hint">Registre o avanço real. Se ainda não começou, deixe em 0%.</small>
          </div>
          <label className="goals-form-field">Próxima ação <span className="goals-optional">(opcional)</span><textarea value={draft.next_action ?? ""} onChange={(event) => setDraft((value) => ({ ...value, next_action: event.target.value }))} placeholder="Ex.: separar referências e mandar a proposta até sexta" rows={3} maxLength={240}/></label>
          {error && <div className="goals-form-error">{error}</div>}
          <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" className="primary" disabled={busy || !draft.title.trim()}><Save size={13}/>{busy ? "Salvando…" : editing ? "Salvar alterações" : "Criar meta"}</button></div>
        </form>
      </div>}
    </section>
  );
}
