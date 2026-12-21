"use client";

import { useState } from "react";
import {
  ArrowRight, CalendarDays, Check, Clock3, Coffee, Heart, ListChecks,
  Moon, Plus, RotateCcw, Sparkles, Target, X, Zap,
} from "lucide-react";
import type { PlannerTaskDraft } from "./task-planner";

type RoutineStep = { title: string; category: string; priority?: "Alta" | "Média" | "Baixa" };
type Routine = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  duration: string;
  icon: typeof Coffee;
  accent: "terra" | "sage" | "blue" | "plum";
  steps: RoutineStep[];
};

const ROUTINES: Routine[] = [
  {
    id: "start-day", title: "Começo do dia", eyebrow: "TODO DIA", description: "Abrir espaço mental e escolher o que realmente importa.", duration: "10–15 min", icon: Coffee, accent: "terra",
    steps: [
      { title: "Conferir a agenda e os compromissos de hoje", category: "Pessoal" },
      { title: "Escolher as três prioridades reais do dia", category: "Trabalho", priority: "Alta" },
      { title: "Fazer um check-in rápido de como estou", category: "Saúde" },
    ],
  },
  {
    id: "deep-work", title: "Bloco de foco", eyebrow: "TRABALHO", description: "Um pequeno ritual para começar, produzir e fechar com clareza.", duration: "60–75 min", icon: Zap, accent: "blue",
    steps: [
      { title: "Definir o resultado esperado deste bloco", category: "Trabalho", priority: "Alta" },
      { title: "Separar as referências e os arquivos necessários", category: "Reolo Studio" },
      { title: "Executar um bloco de foco de 50 minutos", category: "Trabalho", priority: "Alta" },
      { title: "Registrar o próximo passo antes de encerrar", category: "Trabalho" },
    ],
  },
  {
    id: "shutdown", title: "Fechamento do dia", eyebrow: "FIM DO DIA", description: "Encerrar o expediente sem precisar carregar tudo para amanhã.", duration: "10 min", icon: Moon, accent: "plum",
    steps: [
      { title: "Concluir ou reagendar as tarefas que ficaram", category: "Trabalho" },
      { title: "Escolher a primeira prioridade de amanhã", category: "Pessoal" },
      { title: "Registrar uma nota rápida sobre o dia", category: "Pessoal" },
    ],
  },
  {
    id: "weekly-reset", title: "Reset semanal", eyebrow: "1X POR SEMANA", description: "Uma revisão leve para recuperar perspectiva e ajustar a rota.", duration: "25–30 min", icon: RotateCcw, accent: "sage",
    steps: [
      { title: "Revisar tarefas abertas e tirar o que perdeu sentido", category: "Trabalho" },
      { title: "Organizar os compromissos da próxima semana", category: "Pessoal" },
      { title: "Revisar metas e escolher um próximo passo", category: "Pessoal" },
      { title: "Conferir entradas, gastos e contas próximas", category: "Finanças" },
    ],
  },
  {
    id: "care-basics", title: "Básico de autocuidado", eyebrow: "SAÚDE", description: "Pequenas ações possíveis para não deixar você por último.", duration: "15–20 min", icon: Heart, accent: "terra",
    steps: [
      { title: "Beber água e preparar uma garrafa para o dia", category: "Nutrição" },
      { title: "Fazer uma caminhada ou pausa de movimento", category: "Fitness" },
      { title: "Planejar uma refeição simples para hoje", category: "Nutrição" },
    ],
  },
];

function todayDateKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return get("year") + "-" + get("month") + "-" + get("day");
}
function dueTodayAtMidnight() {
  return new Date(todayDateKey() + "T00:00:00-03:00").toISOString();
}

type Props = {
  onCreateTask: (draft: PlannerTaskDraft) => void | Promise<void>;
};

export function RoutineTemplates({ onCreateTask }: Props) {
  const [schedule, setSchedule] = useState<"inbox" | "today">("inbox");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function useRoutine(routine: Routine) {
    if (busyId) return;
    setBusyId(routine.id);
    setNotice("");
    setError("");
    let created = 0;
    try {
      for (const step of routine.steps) {
        await onCreateTask({
          title: step.title,
          category: step.category,
          tag: step.priority ?? "Média",
          due_at: schedule === "today" ? dueTodayAtMidnight() : null,
        });
        created += 1;
      }
      setNotice(`“${routine.title}” entrou na ${schedule === "today" ? "sua lista de hoje" : "caixa de entrada"} com ${created} tarefas.`);
    } catch (caught) {
      setError(`Consegui adicionar ${created} de ${routine.steps.length} tarefas. ${caught instanceof Error ? caught.message : "Confira a conexão e tente novamente."}`);
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="workspace-screen routine-screen">
      <header className="workspace-page-heading">
        <div>
          <span className="eyebrow">MENTE DO REOLO / SISTEMAS PESSOAIS</span>
          <h1>Rotinas<span>.</span></h1>
          <p>Modelos simples para sair do zero. Use como estão ou adapte as tarefas depois.</p>
        </div>
      </header>

      <section className="routine-setup-card">
        <div className="routine-setup-icon"><ListChecks size={17}/></div>
        <div className="routine-setup-copy">
          <strong>Onde você quer colocar as tarefas?</strong>
          <p>Escolha antes de usar um modelo. Nada fica agendado sem você decidir.</p>
        </div>
        <div className="routine-destination-toggle" role="group" aria-label="Destino das tarefas da rotina">
          <button className={schedule === "inbox" ? "active" : ""} onClick={() => setSchedule("inbox")} aria-pressed={schedule === "inbox"}><Sparkles size={13}/> Caixa de entrada</button>
          <button className={schedule === "today" ? "active" : ""} onClick={() => setSchedule("today")} aria-pressed={schedule === "today"}><CalendarDays size={13}/> Hoje</button>
        </div>
      </section>

      {notice && <div className="workspace-notice routine-notice"><Check size={14}/><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Fechar aviso"><X size={13}/></button></div>}
      {error && <div className="workspace-notice task-planner-error"><X size={14}/><span>{error}</span><button onClick={() => setError("")} aria-label="Fechar erro"><X size={13}/></button></div>}

      <div className="routine-grid">
        {ROUTINES.map((routine) => {
          const Icon = routine.icon;
          const busy = busyId === routine.id;
          return (
            <article key={routine.id} className={"routine-card routine-" + routine.accent}>
              <div className="routine-card-head">
                <span className="routine-card-icon"><Icon size={17}/></span>
                <span className="routine-eyebrow">{routine.eyebrow}</span>
                <span className="routine-duration"><Clock3 size={11}/>{routine.duration}</span>
              </div>
              <h2>{routine.title}</h2>
              <p>{routine.description}</p>
              <div className="routine-step-list">
                {routine.steps.map((step, index) => <div className="routine-step" key={step.title}><span>{String(index + 1).padStart(2, "0")}</span><div><strong>{step.title}</strong><small>{step.category}{step.priority === "Alta" ? " · Prioridade alta" : ""}</small></div></div>)}
              </div>
              <button className="primary routine-use-button" onClick={() => void useRoutine(routine)} disabled={Boolean(busyId)}>
                <Plus size={14}/>{busy ? "Adicionando…" : `Usar esta rotina · ${routine.steps.length} tarefas`}<ArrowRight size={14}/>
              </button>
            </article>
          );
        })}
      </div>
      <div className="routine-footnote"><Target size={14}/><span>Rotina é ponto de partida, não obrigação. Depois de adicionar, você pode mudar o prazo, a prioridade e a área de cada tarefa em <strong>Tarefas</strong>.</span></div>
    </section>
  );
}
