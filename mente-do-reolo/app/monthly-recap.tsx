"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, BookOpen, CalendarDays, ChevronDown, Compass,
  Dumbbell, Film, Heart, House, Lightbulb, ListTodo, NotebookPen, Sparkles, Target, Utensils, Wallet,
} from "lucide-react";
import styles from "./monthly-recap.module.css";

type Id = string | number;
type Task = { id: Id; title: string; tag: string; when: string; done: boolean; due_at?: string | null; category?: string; created_at?: string | null };
type Habit = { id: Id; title: string; done: boolean; icon: string; created_at?: string | null };
type HabitLog = { id?: Id; habit_id: Id; log_date: string; completed: boolean };
type Finance = { id: Id; title: string; kind: "entrada" | "saida"; category: string; amount: number | string; occurred_on: string };
type Journal = { id: Id; title: string; body: string; mood?: string | null; entry_date: string; kind?: string };
type Study = { id: Id; title: string; kind: string; status: string; progress: number; created_at?: string | null; updated_at?: string | null };
type Project = { id: Id; title: string; client?: string | null; status: string; due_date?: string | null; created_at?: string | null; updated_at?: string | null };
type Workout = { id: Id; workout_date: string; activity: string; duration_minutes: number; intensity: string };
type NutritionLog = { id: Id; log_date: string; entry_type: "meal" | "water"; meal_type: string; description: string; water_ml: number };
type MediaItem = { id: Id; title: string; media_type: string; status: string; rating?: number | null; created_at?: string | null };
type Event = { id: Id; title: string; starts_at: string; category?: string; ends_at?: string | null };
type Goal = { id: Id; title: string; area: string; progress: number; next_action?: string | null; target_date?: string | null; period?: string };
type Checkin = { check_date: string; mood_level?: number | null; stress_level?: number | null; notes?: string | null };

type Props = {
  active: string;
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  finances: Finance[];
  journal: Journal[];
  studies: Study[];
  projects: Project[];
  workouts: Workout[];
  nutritionLogs: NutritionLog[];
  mediaItems: MediaItem[];
  events: Event[];
  googleEvents?: Event[];
  goals: Goal[];
  checkins: Checkin[];
  loading?: boolean;
  onNavigate: (destination: string) => void;
};

type Metric = { label: string; value: string; detail: string };
type Focus = { title: string; detail: string };

const ZONE = "America/Sao_Paulo";
const money = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(value);
const monthPart = (value: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, year: "numeric", month: "2-digit" }).formatToParts(value);
  return (parts.find((part) => part.type === "year")?.value ?? "2026") + "-" + (parts.find((part) => part.type === "month")?.value ?? "01");
};
const dateMonth = (value?: string | null) => {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.slice(0, 7);
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? monthPart(date) : "";
};
const monthTitle = (key: string) => {
  const date = new Date(key + "-01T12:00:00-03:00");
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: ZONE }).format(date);
};
const monthOptions = () => {
  const current = monthPart(new Date()).split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(current[0], current[1] - 1 - index, 1));
    const value = date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
    return { value, label: new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: ZONE }).format(new Date(value + "-01T12:00:00-03:00")).replace(".", "") };
  });
};
const daysInMonth = (month: string) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};
const recordsInMonth = <T,>(items: T[], getDate: (item: T) => string | null | undefined, month: string) => items.filter((item) => dateMonth(getDate(item)) === month);
const roundAverage = (values: number[]) => values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1).replace(".", ",") : "—";
const isComplete = (value: string) => /conclu|finaliz|complete|done/i.test(value);
const householdTask = (task: Task) => task.category === "Casa" || /limpar|lavar|roupa|louça|louca|mercado|compras|manutenção|manutencao|consert|organizar a casa/i.test(task.title);

const scopeCopy: Record<string, { title: string; description: string; icon: typeof Sparkles }> = {
  "Início": { title: "Visão geral", description: "Um panorama leve do que você registrou no mês.", icon: Sparkles },
  "Tarefas": { title: "Tarefas", description: "Prazos, pendências e como organizar o próximo ciclo.", icon: ListTodo },
  "Rotinas": { title: "Rotinas", description: "Consistência possível, sem transformar hábito em cobrança.", icon: CalendarDays },
  "Agenda": { title: "Agenda", description: "Como o mês foi distribuído entre compromissos e espaço livre.", icon: CalendarDays },
  "Metas": { title: "Metas", description: "Progresso, próximos passos e objetivos que precisam de ajuste.", icon: Target },
  "Saúde": { title: "Saúde e bem-estar", description: "Registros de check-in e sinais da sua rotina de cuidado.", icon: Heart },
  "Fitness": { title: "Fitness", description: "Treinos registrados e consistência ao longo do mês.", icon: Dumbbell },
  "Nutrição": { title: "Nutrição", description: "Hábitos de registro alimentar e hidratação, sem julgamento.", icon: Utensils },
  "Finanças": { title: "Finanças", description: "Entradas, saídas e onde vale olhar com mais atenção.", icon: Wallet },
  "Casa": { title: "Casa", description: "Pequenas tarefas, pendências e organização do ambiente.", icon: House },
  "Diário": { title: "Caderno e reflexão", description: "Espaço para registrar ideias e perceber o que tem ocupado a mente.", icon: NotebookPen },
  "Estudos": { title: "Estudos", description: "Evolução registrada em leituras, cursos e repertório.", icon: BookOpen },
  "Carreira": { title: "Carreira e projetos", description: "Entregas, projetos ativos e pontos de bloqueio.", icon: Compass },
  "Entretenimento": { title: "Repertório e lazer", description: "O que você adicionou, começou ou concluiu na sua curadoria.", icon: Film },
};

function buildRecap(active: string, month: string, data: Omit<Props, "active" | "onNavigate">): { metrics: Metric[]; focuses: Focus[]; note: string } {
  const focuses: Focus[] = [];
  const addFocus = (title: string, detail: string) => {
    if (focuses.length < 3) focuses.push({ title, detail });
  };
  const monthTasks = recordsInMonth(data.tasks, (item) => item.due_at ?? item.created_at, month);
  const openTasks = monthTasks.filter((item) => !item.done);
  const monthFinances = recordsInMonth(data.finances, (item) => item.occurred_on, month);
  const income = monthFinances.filter((item) => item.kind === "entrada").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = monthFinances.filter((item) => item.kind === "saida").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const monthWorkouts = recordsInMonth(data.workouts, (item) => item.workout_date, month);
  const workoutMinutes = monthWorkouts.reduce((sum, item) => sum + Number(item.duration_minutes || 0), 0);
  const monthHabits = recordsInMonth(data.habitLogs, (item) => item.log_date, month).filter((item) => item.completed);
  const habitDays = new Set(monthHabits.map((item) => item.log_date)).size;
  const monthCheckins = recordsInMonth(data.checkins, (item) => item.check_date, month);
  const monthNutrition = recordsInMonth(data.nutritionLogs, (item) => item.log_date, month);
  const meals = monthNutrition.filter((item) => item.entry_type === "meal");
  const water = monthNutrition.filter((item) => item.entry_type === "water").reduce((sum, item) => sum + Number(item.water_ml || 0), 0);
  const monthJournal = recordsInMonth(data.journal, (item) => item.entry_date, month);
  const monthStudies = recordsInMonth(data.studies, (item) => item.updated_at ?? item.created_at, month);
  const monthMedia = recordsInMonth(data.mediaItems, (item) => item.created_at, month);
  const monthGoals = data.goals.filter((item) => dateMonth(item.target_date) === month);
  const monthEvents = [...data.events, ...(data.googleEvents ?? [])].filter((item, index, all) => {
    if (dateMonth(item.starts_at) !== month) return false;
    const key = item.title.trim().toLocaleLowerCase("pt-BR") + "|" + item.starts_at.slice(0, 16);
    return all.findIndex((candidate) => candidate.title.trim().toLocaleLowerCase("pt-BR") + "|" + candidate.starts_at.slice(0, 16) === key) === index;
  });
  const activeGoals = data.goals.filter((item) => item.progress < 100);
  const activeProjects = data.projects.filter((item) => !isComplete(item.status));
  const metrics: Metric[] = [];

  switch (active) {
    case "Tarefas": {
      const done = monthTasks.filter((item) => item.done).length;
      const overdue = data.tasks.filter((item) => !item.done && item.due_at && dateMonth(item.due_at) <= monthPart(new Date()) && dateMonth(item.due_at) !== "" && dateMonth(item.due_at) < monthPart(new Date())).length;
      metrics.push(
        { label: "Com prazo/criação no mês", value: String(monthTasks.length), detail: "Tarefas associadas ao período" },
        { label: "Abertas", value: String(openTasks.length), detail: "Ainda pedem uma decisão" },
        { label: "Concluídas", value: String(done), detail: "Status atual das tarefas do mês" },
      );
      if (overdue > 0) addFocus("Destrave atrasos antigos", overdue + " tarefa(s) com prazo anterior ainda constam em aberto. Reavalie, reagende ou descarte o que perdeu prioridade.");
      if (openTasks.length > 5) addFocus("Reduza a lista ativa", "Escolha até três entregas para priorizar e transforme o restante em próximos passos menores.");
      if (monthTasks.some((item) => !item.due_at)) addFocus("Dê data ao que importa", "Defina prazo apenas para tarefas que realmente precisam de um limite.");
      break;
    }
    case "Rotinas": {
      const activeHabits = data.habits.length;
      metrics.push(
        { label: "Rotinas ativas", value: String(activeHabits), detail: "Hábitos disponíveis hoje" },
        { label: "Marcações no mês", value: String(monthHabits.length), detail: "Conclusões registradas no histórico" },
        { label: "Dias com registro", value: String(habitDays), detail: "Dias em que ao menos um hábito foi marcado" },
      );
      if (!monthHabits.length) addFocus("Registre antes de cobrar consistência", "O app ainda não tem marcações históricas suficientes para avaliar este mês. Comece marcando os hábitos no dia a dia.");
      else if (habitDays < Math.min(8, daysInMonth(month))) addFocus("Crie um gatilho simples", "Vincule um hábito a algo que já acontece, como tomar água ao acordar ou revisar a agenda após o café.");
      if (activeHabits > 6) addFocus("Deixe a rotina enxuta", "Priorize poucos hábitos essenciais; uma rotina curta costuma ser mais fácil de sustentar.");
      break;
    }
    case "Agenda": {
      const upcoming = monthEvents.filter((item) => new Date(item.starts_at).getTime() >= Date.now()).length;
      metrics.push(
        { label: "Compromissos", value: String(monthEvents.length), detail: "Eventos encontrados neste mês" },
        { label: "Futuros", value: String(upcoming), detail: "Ainda vão acontecer" },
        { label: "Dias ocupados", value: String(new Set(monthEvents.map((item) => item.starts_at.slice(0, 10))).size), detail: "Datas com compromisso registrado" },
      );
      if (!monthEvents.length) addFocus("Proteja espaço na agenda", "Não há eventos registrados no período selecionado. Confira se seus compromissos foram sincronizados antes de tirar conclusões.");
      else if (monthEvents.length > 40) addFocus("Deixe margem entre blocos", "Confira se os compromissos recorrentes ainda são necessários e proteja intervalos para descanso e imprevistos.");
      addFocus("Revise a próxima semana", "Escolha antecipadamente uma prioridade principal por dia e evite preencher todos os espaços livres.");
      break;
    }
    case "Metas": {
      const average = data.goals.length ? Math.round(data.goals.reduce((sum, item) => sum + Number(item.progress || 0), 0) / data.goals.length) : null;
      metrics.push(
        { label: "Metas com prazo no mês", value: String(monthGoals.length), detail: "Objetivos ligados ao período" },
        { label: "Metas ativas", value: String(activeGoals.length), detail: "Ainda não chegaram a 100%" },
        { label: "Progresso médio", value: average === null ? "—" : average + "%", detail: "Entre as metas cadastradas" },
      );
      const stalled = activeGoals.filter((item) => item.progress < 50);
      if (!data.goals.length) addFocus("Defina uma meta realista", "Escolha um resultado importante e escreva a próxima ação que cabe na sua semana.");
      else if (stalled.length) addFocus("Transforme metas em ações", stalled.length + " meta(s) estão abaixo de 50%. Revise o escopo e defina um próximo passo pequeno e concreto.");
      if (monthGoals.length === 0 && activeGoals.length > 0) addFocus("Revise as datas", "Defina datas-alvo para saber quais objetivos precisam de atenção neste mês.");
      break;
    }
    case "Saúde": {
      const avgMood = roundAverage(monthCheckins.map((item) => Number(item.mood_level)).filter((value) => value >= 1 && value <= 5));
      const avgStress = roundAverage(monthCheckins.map((item) => Number(item.stress_level)).filter((value) => value >= 1 && value <= 5));
      const highStress = monthCheckins.filter((item) => Number(item.stress_level) >= 4).length;
      metrics.push(
        { label: "Check-ins", value: String(monthCheckins.length), detail: "Dias com registro de bem-estar" },
        { label: "Mood médio", value: avgMood, detail: "Escala de 1 a 5 · apenas registros" },
        { label: "Estresse médio", value: avgStress, detail: "Escala de 1 a 5 · apenas registros" },
      );
      if (!monthCheckins.length) addFocus("Observe como você chega ao dia", "Ainda não há check-ins neste mês para comparar tendências. Registre humor e carga sem transformar isso em cobrança.");
      else if (highStress >= Math.max(3, Math.ceil(monthCheckins.length / 2))) addFocus("Baixe a carga antes de acrescentar metas", highStress + " check-in(s) registraram estresse alto. Revise o que pode ser simplificado e preserve pausas.");
      if (monthWorkouts.length === 0) addFocus("Inclua movimento que caiba na rotina", "Não há treinos registrados no mês selecionado. Um passeio ou sessão curta já pode ser um começo.");
      if (monthCheckins.length > 0 && monthCheckins.length < 8) addFocus("Procure padrões, não notas perfeitas", "Tente registrar alguns check-ins por semana para perceber o que melhora ou pesa na sua rotina.");
      break;
    }
    case "Fitness": {
      const workoutDays = new Set(monthWorkouts.map((item) => item.workout_date)).size;
      const weeks = Math.max(1, daysInMonth(month) / 7);
      const perWeek = (monthWorkouts.length / weeks).toFixed(1).replace(".", ",");
      metrics.push(
        { label: "Treinos registrados", value: String(monthWorkouts.length), detail: "Sessões no mês" },
        { label: "Tempo em movimento", value: workoutMinutes + " min", detail: Math.round(workoutMinutes / 60 * 10) / 10 + " horas registradas" },
        { label: "Média semanal", value: perWeek + "x", detail: "Sessões por semana aproximada" },
      );
      if (monthWorkouts.length === 0) addFocus("Recomece com uma sessão possível", "Escolha uma atividade fácil de iniciar e registre como foi, sem tentar compensar dias perdidos.");
      else if (Number(perWeek.replace(",", ".")) < 2.5) addFocus("Proteja 2–3 horários de movimento", "A média registrada está abaixo de três sessões por semana. Experimente reservar horários realistas e ajustar depois.");
      if (monthWorkouts.some((item) => /intensa/i.test(item.intensity)) && monthWorkouts.length > 12) addFocus("Equilibre esforço e recuperação", "Alterne sessões intensas e leves e observe como você se sente nos dias seguintes.");
      break;
    }
    case "Nutrição": {
      const mealDays = new Set(meals.map((item) => item.log_date)).size;
      const waterDays = new Set(monthNutrition.filter((item) => item.entry_type === "water").map((item) => item.log_date)).size;
      metrics.push(
        { label: "Registros de refeições", value: String(meals.length), detail: mealDays + " dias com registro" },
        { label: "Registros de água", value: String(monthNutrition.filter((item) => item.entry_type === "water").length), detail: waterDays + " dias com hidratação registrada" },
        { label: "Água registrada", value: water >= 1000 ? (water / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " L" : water + " ml", detail: "Total anotado no período" },
      );
      if (!meals.length) addFocus("Registre para enxergar padrões", "Anote refeições por alguns dias, sem buscar perfeição. Primeiro, construa uma visão do que costuma acontecer.");
      else if (mealDays < Math.min(12, daysInMonth(month))) addFocus("Aumente a regularidade dos registros", "Escolha um momento fácil, como almoço ou jantar, e registre com consistência por uma semana.");
      if (!waterDays) addFocus("Deixe a água visível na rotina", "Registre a hidratação em alguns dias para entender seu padrão, sem presumir que os registros atuais contam toda a ingestão.");
      break;
    }
    case "Finanças": {
      const balance = income - expenses;
      const expenseByCategory = Object.entries(monthFinances.filter((item) => item.kind === "saida").reduce<Record<string, number>>((acc, item) => {
        const category = item.category || "Outros";
        acc[category] = (acc[category] ?? 0) + Number(item.amount || 0);
        return acc;
      }, {})).sort((a, b) => b[1] - a[1]);
      metrics.push(
        { label: "Entradas", value: money(income), detail: "Valores registrados no mês" },
        { label: "Saídas", value: money(expenses), detail: "Despesas registradas no mês" },
        { label: "Saldo registrado", value: money(balance), detail: "Entradas menos saídas lançadas" },
      );
      if (!monthFinances.length) addFocus("Registre o fluxo antes de tirar conclusões", "Não há movimentações registradas neste mês. Confira também a integração financeira se você já usa outra planilha.");
      else if (income > 0 && expenses > income) addFocus("Revise o ritmo dos gastos", "As saídas registradas superam as entradas em " + money(expenses - income) + ". Confira lançamentos e gastos variáveis antes de ajustar o orçamento.");
      if (expenseByCategory[0] && expenseByCategory[0][1] > 0) addFocus("Olhe para " + expenseByCategory[0][0].toLocaleLowerCase("pt-BR"), "Essa foi a maior categoria registrada, com " + money(expenseByCategory[0][1]) + ". Veja se os lançamentos estão completos e se cabe algum ajuste.");
      if (income === 0 && expenses > 0) addFocus("Complete as entradas que faltam", "Há saídas registradas, mas nenhuma entrada neste mês. Confira se renda, repasses ou retiradas estão lançados corretamente.");
      break;
    }
    case "Casa": {
      const household = recordsInMonth(data.tasks.filter(householdTask), (item) => item.due_at ?? item.created_at, month);
      const open = household.filter((item) => !item.done);
      metrics.push(
        { label: "Tarefas domésticas", value: String(household.length), detail: "Ligadas ao mês selecionado" },
        { label: "Em aberto", value: String(open.length), detail: "Pendências atuais desse grupo" },
        { label: "Concluídas", value: String(household.filter((item) => item.done).length), detail: "Status atual das tarefas do período" },
      );
      if (open.length > 4) addFocus("Escolha as pendências que aliviam mais", "Separe até três tarefas que façam diferença na semana e deixe o restante para outro bloco.");
      if (!household.length) addFocus("Tire tarefas domésticas da cabeça", "Registre limpeza, compras ou manutenção na lista Casa para não depender apenas da memória.");
      addFocus("Distribua em blocos curtos", "Agrupe tarefas de 15–30 minutos em vez de deixar tudo acumular para um único dia.");
      break;
    }
    case "Diário": {
      const words = monthJournal.reduce((sum, item) => sum + item.body.trim().split(/\s+/).filter(Boolean).length, 0);
      const moods = new Map<string, number>();
      monthJournal.forEach((item) => { if (item.mood?.trim()) moods.set(item.mood.trim(), (moods.get(item.mood.trim()) ?? 0) + 1); });
      const frequentMood = [...moods.entries()].sort((a, b) => b[1] - a[1])[0];
      metrics.push(
        { label: "Registros", value: String(monthJournal.length), detail: "Notas, ideias e reflexões no mês" },
        { label: "Palavras registradas", value: words.toLocaleString("pt-BR"), detail: "Volume aproximado das anotações" },
        { label: "Mood mais anotado", value: frequentMood?.[0] ?? "—", detail: frequentMood ? frequentMood[1] + " registro(s) com esse mood" : "Sem mood associado às notas" },
      );
      if (!monthJournal.length) addFocus("Escreva uma linha por semana", "Use o diário para guardar algo que aprendeu, agradeceu ou quer entender melhor — sem precisar escrever muito.");
      else if (monthJournal.length >= 8) addFocus("Volte às notas antes de abrir outra frente", "Releia alguns registros e identifique uma ideia ou padrão que merece virar ação.");
      addFocus("Transforme uma ideia em próximo passo", "Escolha uma anotação e registre uma ação pequena, ou deixe claro por que ela fica para depois.");
      break;
    }
    case "Estudos": {
      const done = data.studies.filter((item) => isComplete(item.status) || item.progress >= 100).length;
      const average = data.studies.length ? Math.round(data.studies.reduce((sum, item) => sum + Number(item.progress || 0), 0) / data.studies.length) : null;
      metrics.push(
        { label: "Itens atualizados no mês", value: String(monthStudies.length), detail: "Leituras e cursos com registro no período" },
        { label: "Em andamento", value: String(data.studies.filter((item) => !isComplete(item.status) && item.progress < 100).length), detail: "Status atual da biblioteca" },
        { label: "Progresso médio", value: average === null ? "—" : average + "%", detail: "Entre os itens salvos" },
      );
      if (!data.studies.length) addFocus("Escolha uma trilha", "Adicione um livro, curso ou habilidade e defina uma próxima ação pequena.");
      else if (data.studies.length - done > 5) addFocus("Diminua o número de frentes", "Há muitos conteúdos ainda abertos. Escolha um principal e pause o restante sem culpa.");
      if (!monthStudies.length) addFocus("Registre seu avanço", "Não há atualização de estudo registrada no mês selecionado. Atualize o progresso após uma sessão ou capítulo.");
      break;
    }
    case "Carreira": {
      const waiting = activeProjects.filter((item) => /espera|aguard/i.test(item.status)).length;
      const due = data.projects.filter((item) => dateMonth(item.due_date) === month);
      metrics.push(
        { label: "Projetos com prazo no mês", value: String(due.length), detail: "Datas-alvo cadastradas" },
        { label: "Projetos ativos", value: String(activeProjects.length), detail: "Ainda não concluídos" },
        { label: "Aguardando retorno", value: String(waiting), detail: "Depende de cliente ou terceiro" },
      );
      if (waiting > 0) addFocus("Destrave o que está em espera", waiting + " projeto(s) estão aguardando. Defina quem precisa responder e quando você fará o próximo follow-up.");
      if (due.some((item) => !isComplete(item.status))) addFocus("Confirme capacidade para os prazos", "Revise as datas dos projetos ainda ativos e renegocie antecipadamente o que não couber.");
      if (activeProjects.length > 5) addFocus("Evite trabalhar em tudo ao mesmo tempo", "Escolha os projetos prioritários e limite as frentes em andamento nesta semana.");
      break;
    }
    case "Entretenimento": {
      const queued = data.mediaItems.filter((item) => /quero conferir|quero ver|lista/i.test(item.status)).length;
      const inProgress = data.mediaItems.filter((item) => /andamento/i.test(item.status)).length;
      const done = data.mediaItems.filter((item) => isComplete(item.status)).length;
      metrics.push(
        { label: "Itens adicionados no mês", value: String(monthMedia.length), detail: "Novos itens na curadoria" },
        { label: "Em andamento", value: String(inProgress), detail: "Livros, filmes, séries e outros" },
        { label: "Concluídos", value: String(done), detail: "Status atual da sua lista" },
      );
      if (queued > 10) addFocus("Escolha antes de adicionar mais", "Sua lista já tem " + queued + " itens para conferir. Escolha um para aproveitar no próximo intervalo livre.");
      else if (queued > 0) addFocus("Separe um momento de repertório", "Reserve um bloco leve para um item que você salvou por curiosidade.");
      if (inProgress > 3) addFocus("Conclua ou pause uma frente", "Mantenha poucas leituras ou séries em andamento ao mesmo tempo para aproveitar melhor cada uma.");
      if (!data.mediaItems.length) addFocus("Guarde o que despertou curiosidade", "Salve livros, filmes, músicas ou lugares para escolher com calma depois.");
      break;
    }
    default: {
      const doneTasks = data.tasks.filter((item) => item.done).length;
      metrics.push(
        { label: "Tarefas em aberto", value: String(data.tasks.filter((item) => !item.done).length), detail: "Pendências atuais" },
        { label: "Saldo registrado", value: money(income - expenses), detail: "Entradas menos saídas do mês" },
        { label: "Registros no diário", value: String(monthJournal.length), detail: "Reflexões guardadas no mês" },
      );
      if (openTasks.length > 4) addFocus("Escolha o próximo passo", "Você tem " + openTasks.length + " tarefa(s) ligadas ao período. Priorize até três e deixe o restante visível, mas fora do foco imediato.");
      if (income > 0 && expenses > income) addFocus("Revise os gastos do mês", "As saídas registradas ultrapassam as entradas. Confira as maiores categorias antes de mudar o plano.");
      if (monthWorkouts.length < 8) addFocus("Reserve espaço para você", "Foram " + monthWorkouts.length + " treino(s) registrados no período. Escolha uma frequência que caiba na agenda real.");
      if (!monthJournal.length) addFocus("Registre o que você quer repetir ou mudar", "Uma nota semanal já ajuda a fechar o mês com mais clareza.");
      if (doneTasks > 0 && focuses.length < 3) addFocus("Reconheça o que andou", "Há tarefas concluídas na sua lista atual. Leve esse avanço em conta ao escolher as prioridades seguintes.");
      break;
    }
  }

  if (focuses.length === 0) {
    addFocus("Continue com o que está funcionando", "Mantenha uma rotina simples e reveja este resumo no fim do próximo mês.");
  }
  if (data.loading) return { metrics, focuses: [], note: "Sincronizando seus registros…" };
  return {
    metrics,
    focuses,
    note: "Resumo baseado no que está registrado no app. Onde falta histórico, a sugestão é melhorar os registros — não tirar uma conclusão negativa sobre o mês.",
  };
}

export function MonthlyRecap(props: Props) {
  const options = useMemo(() => monthOptions(), []);
  const [selectedMonth, setSelectedMonth] = useState(options[0]?.value ?? monthPart(new Date()));
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [props.active]);
  const scope = scopeCopy[props.active];
  if (!scope || props.active === "Ajustes" || props.active === "Busca") return null;
  const Icon = scope.icon;

  const data = {
    tasks: props.tasks,
    habits: props.habits,
    habitLogs: props.habitLogs,
    finances: props.finances,
    journal: props.journal,
    studies: props.studies,
    projects: props.projects,
    workouts: props.workouts,
    nutritionLogs: props.nutritionLogs,
    mediaItems: props.mediaItems,
    events: props.events,
    googleEvents: props.googleEvents,
    goals: props.goals,
    checkins: props.checkins,
    loading: props.loading,
  };
  const recap = buildRecap(props.active, selectedMonth, data);

  return (
    <section className={styles.root} aria-label={"Revisão mensal de " + scope.title}>
      <button className={styles.toggle} type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
        <span className={styles.toggleMark}><Icon size={16}/></span>
        <span className={styles.toggleCopy}>
          <span className={styles.eyebrow}>REVISÃO MENSAL · {scope.title.toLocaleUpperCase("pt-BR")}</span>
          <strong>Fechamento do mês</strong>
          <small>Reveja o período e escolha um foco para o próximo mês.</small>
        </span>
        <span className={styles.toggleAction}>{expanded ? "Ocultar" : "Ver recap"}<ChevronDown size={15} className={expanded ? styles.chevronOpen : ""}/></span>
      </button>
      {expanded && (
        <div className={styles.details}>
          <div className={styles.head}>
            <div className={styles.headingCopy}>
              <h2>Como foi seu mês?</h2>
              <p>{scope.description} Reveja também os cinco meses anteriores.</p>
            </div>
            <label className={styles.monthPicker}>
              <span>Período</span>
              <select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} aria-label="Selecionar mês da revisão">
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <div className={styles.metrics}>
            {recap.metrics.map((metric, index) => (
              <article className={styles.metric} key={metric.label}>
                <span className={styles.metricIndex}>0{index + 1}</span>
                <span className={styles.metricLabel}>{metric.label}</span>
                <strong>{metric.value}</strong>
                <small>{metric.detail}</small>
              </article>
            ))}
          </div>
          <div className={styles.focusArea}>
            <div className={styles.focusHeading}>
              <span className={styles.focusIcon}><Lightbulb size={15}/></span>
              <div><strong>O que vale ajustar</strong><small>Focos práticos para o próximo ciclo</small></div>
            </div>
            {props.loading ? <p className={styles.emptyHint}>Sincronizando registros para montar sua revisão…</p> : (
              <div className={styles.focusList}>
                {recap.focuses.map((focus, index) => (
                  <article className={styles.focus} key={focus.title}>
                    <span className={styles.focusNumber}>{index + 1}</span>
                    <div><strong>{focus.title}</strong><p>{focus.detail}</p></div>
                  </article>
                ))}
              </div>
            )}
          </div>
          <footer className={styles.note}><Sparkles size={13}/><span>{props.loading ? "As informações aparecem assim que os dados terminarem de sincronizar." : recap.note}</span></footer>
        </div>
      )}
    </section>
  );
}
