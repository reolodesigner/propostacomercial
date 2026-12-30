"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, CalendarDays, Check, CheckCircle2, Clock3, Dumbbell, Footprints, History,
  RotateCcw, ShieldCheck, Sparkles, Target, TrendingUp,
} from "lucide-react";
import styles from "./fitness-view.module.css";

type Workout = {
  id: string | number;
  workout_date: string;
  activity: string;
  duration_minutes: number;
  intensity: "Leve" | "Moderada" | "Intensa";
  notes?: string | null;
  created_at?: string;
};

type Exercise = { id: string; name: string; prescription: string; tip: string };
type Session = {
  id: string;
  letter: string;
  title: string;
  focus: string;
  minutes: number;
  intro: string;
  exercises: Exercise[];
};
type Week = { number: number; title: string; focus: string; sessions: Session[] };
type Progress = { checked: Record<string, string[]>; notes: Record<string, string>; completed: string[] };
type Props = {
  workouts: Workout[];
  onCreateWorkout: (entry: {
    activity: string;
    workout_date: string;
    duration_minutes: number;
    intensity: Workout["intensity"];
    notes: string | null;
  }) => void | Promise<void>;
};

const STORAGE_KEY = "mente-do-reolo-fitness-v1";
const blankProgress: Progress = { checked: {}, notes: {}, completed: [] };

const PLAN: Week[] = [
  {
    number: 1, title: "Criar a base", focus: "Técnica e consistência",
    sessions: [
      { id: "w1a", letter: "A", title: "Força equilibrada", focus: "Pernas, peito e costas", minutes: 35, intro: "Comece controlado. Aprenda os movimentos antes de tentar acelerar.",
        exercises: [
          { id: "squat", name: "Agachamento goblet", prescription: "3 × 8–10", tip: "Segure um halter na altura do peito. Quando tiver o kettlebell, pode alternar." },
          { id: "press", name: "Supino no chão com halteres", prescription: "3 × 8–12", tip: "Deite no chão, cotovelos a cerca de 45° do tronco e desça com controle." },
          { id: "row", name: "Remada unilateral", prescription: "3 × 10 por lado", tip: "Apoie a mão livre numa cadeira firme e puxe o cotovelo em direção ao quadril." },
          { id: "rdl", name: "Levantamento terra romeno", prescription: "3 × 10", tip: "Leve o quadril para trás, mantenha as costas neutras e os pesos perto das pernas." },
          { id: "plank", name: "Prancha", prescription: "3 × 20–30 s", tip: "Contraia abdômen e glúteos sem deixar a lombar afundar." },
        ] },
      { id: "w1b", letter: "B", title: "Pernas e ombros", focus: "Estabilidade e controle", minutes: 35, intro: "Use apoio para manter o equilíbrio. Se o peso atrapalhar a postura, faça a versão sem carga.",
        exercises: [
          { id: "lunge", name: "Afundo reverso assistido", prescription: "3 × 8 por lado", tip: "Dê um passo para trás e segure numa parede ou coluna se precisar." },
          { id: "shoulder", name: "Desenvolvimento de ombros", prescription: "3 × 8–10", tip: "Use os dois halteres só se conseguir controlar a subida e a descida; senão, faça um lado por vez." },
          { id: "bridge", name: "Ponte de glúteos", prescription: "3 × 12–15", tip: "Suba o quadril apertando os glúteos, sem hiperestender a lombar." },
          { id: "row2", name: "Remada curvada com halteres", prescription: "3 × 10", tip: "Incline o tronco pelo quadril e puxe os cotovelos para trás." },
          { id: "deadbug", name: "Dead bug", prescription: "3 × 8 por lado", tip: "Movimente braço e perna opostos sem tirar a lombar do controle." },
        ] },
      { id: "w1c", letter: "C", title: "Corpo inteiro", focus: "Movimento e resistência", minutes: 30, intro: "Treino completo, sem pressa. Descanse 60–90 segundos entre as séries.",
        exercises: [
          { id: "squat2", name: "Agachamento com halteres", prescription: "3 × 10", tip: "Use uma carga que permita manter os pés apoiados e o tronco estável." },
          { id: "pushup", name: "Flexão inclinada", prescription: "3 × 8–12", tip: "Apoie as mãos numa parede ou bancada bem firme; quanto mais alto, mais fácil." },
          { id: "deadlift", name: "Levantamento terra com peso", prescription: "3 × 10", tip: "Use um halter entre os pés ou o kettlebell. Suba estendendo o quadril, não puxando com a lombar." },
          { id: "carry", name: "Caminhada do fazendeiro", prescription: "4 × 25 s", tip: "Caminhe com os pesos ao lado do corpo, peito aberto e passos tranquilos." },
          { id: "bird", name: "Bird dog", prescription: "3 × 8 por lado", tip: "Em quatro apoios, estenda braço e perna opostos sem girar o quadril." },
        ] },
    ],
  },
  {
    number: 2, title: "Ganhar ritmo", focus: "Mais repetições com boa forma",
    sessions: [
      { id: "w2a", letter: "A", title: "Força com pausa", focus: "Controle e amplitude", minutes: 35, intro: "Aumente as repetições apenas se a semana 1 ficou confortável e sem dor.",
        exercises: [
          { id: "pause-squat", name: "Agachamento goblet com pausa", prescription: "3 × 10", tip: "Faça uma pausa de 1 segundo no ponto mais baixo que conseguir controlar." },
          { id: "floorpress2", name: "Supino no chão", prescription: "3 × 10–12", tip: "Não bata os braços no chão; encoste suavemente e empurre." },
          { id: "row3", name: "Remada unilateral", prescription: "3 × 12 por lado", tip: "Evite girar o tronco para ganhar impulso." },
          { id: "rdl2", name: "Terra romeno com halteres", prescription: "3 × 10–12", tip: "Desça só até onde mantém as costas neutras e sente alongar a parte posterior das pernas." },
          { id: "sideplank", name: "Prancha lateral", prescription: "3 × 15–25 s por lado", tip: "Dobre os joelhos para facilitar se necessário." },
        ] },
      { id: "w2b", letter: "B", title: "Unilateral e ombros", focus: "Equilíbrio e força", minutes: 35, intro: "Movimentos unilaterais ajudam a perceber diferenças entre os lados. Não precisa igualar na força à força.",
        exercises: [
          { id: "split", name: "Agachamento dividido com apoio", prescription: "3 × 8 por lado", tip: "Mantenha uma mão na parede ou em apoio firme; comece sem halteres." },
          { id: "shoulder2", name: "Desenvolvimento de ombros", prescription: "3 × 8–10", tip: "Não arqueie a lombar. Reduza a amplitude ou faça um braço por vez se necessário." },
          { id: "bridge2", name: "Ponte de glúteos com halter", prescription: "3 × 15", tip: "Apoie o peso com cuidado sobre o quadril e use uma toalha para conforto." },
          { id: "curl", name: "Rosca martelo", prescription: "3 × 10–12", tip: "Mantenha os cotovelos junto ao tronco e evite balançar o corpo." },
          { id: "deadbug2", name: "Dead bug", prescription: "3 × 10 por lado", tip: "Faça mais devagar se a lombar começar a perder o contato com o chão." },
        ] },
      { id: "w2c", letter: "C", title: "Condicionamento leve", focus: "Corpo inteiro e pegada", minutes: 30, intro: "Mantenha o ritmo em que ainda consegue falar frases curtas. Não transforme o treino em corrida.",
        exercises: [
          { id: "sumo", name: "Agachamento sumô", prescription: "3 × 10", tip: "Pés um pouco mais abertos, joelhos seguindo a direção dos pés." },
          { id: "pushup2", name: "Flexão inclinada", prescription: "3 × 10", tip: "Use um apoio estável; pare antes de perder a postura." },
          { id: "row4", name: "Remada curvada", prescription: "3 × 12", tip: "Mantenha o tronco inclinado e os ombros longe das orelhas." },
          { id: "march", name: "Marcha carregando um peso", prescription: "3 × 30 s", tip: "Segure um halter ou kettlebell ao lado do corpo e marche sem inclinar o tronco." },
          { id: "calf", name: "Elevação de panturrilhas", prescription: "3 × 15", tip: "Segure num apoio para equilíbrio e faça a descida devagar." },
        ] },
    ],
  },
  {
    number: 3, title: "Progredir com controle", focus: "Mais volume, sem sacrificar a técnica",
    sessions: [
      { id: "w3a", letter: "A", title: "Força A", focus: "Pernas, peito, costas e core", minutes: 40, intro: "Se estiver recuperado e a execução estiver firme, acrescente uma série nos dois primeiros exercícios.",
        exercises: [
          { id: "squat3", name: "Agachamento goblet", prescription: "4 × 8–10", tip: "Aumente uma série, não a carga e a velocidade ao mesmo tempo." },
          { id: "press3", name: "Supino no chão com halteres", prescription: "4 × 8–10", tip: "Pés apoiados no chão, punhos alinhados e descida controlada." },
          { id: "row5", name: "Remada unilateral", prescription: "3 × 12 por lado", tip: "Segure 1 segundo no topo sem girar o corpo." },
          { id: "rdl3", name: "Terra romeno", prescription: "3 × 12", tip: "Continue usando uma amplitude confortável e controlada." },
          { id: "plank3", name: "Prancha", prescription: "3 × 30–35 s", tip: "Qualidade primeiro; pare quando não conseguir manter alinhamento." },
        ] },
      { id: "w3b", letter: "B", title: "Força B", focus: "Pernas, glúteos e ombros", minutes: 35, intro: "Não precisa chegar à falha. Termine cada série sentindo que ainda conseguiria fazer 2–3 repetições com boa forma.",
        exercises: [
          { id: "lunge3", name: "Afundo reverso", prescription: "3 × 10 por lado", tip: "Use apoio e peso corporal se a estabilidade ainda for um desafio." },
          { id: "shoulder3", name: "Desenvolvimento de ombros", prescription: "3 × 10", tip: "Escolha a versão que permite punhos e tronco estáveis." },
          { id: "hip", name: "Elevação de quadril", prescription: "4 × 12", tip: "Faça uma pausa de 1 segundo no topo, sem forçar a lombar." },
          { id: "row6", name: "Remada curvada", prescription: "3 × 12", tip: "Se a lombar cansar antes das costas, volte à remada apoiada." },
          { id: "deadbug3", name: "Dead bug", prescription: "3 × 10 por lado", tip: "Expire ao estender a perna e mantenha o abdômen firme." },
        ] },
      { id: "w3c", letter: "C", title: "Circuito de corpo inteiro", focus: "Força e condicionamento", minutes: 35, intro: "Faça os exercícios em sequência. Descanse 90 segundos ao fim de cada volta; complete 3 voltas.",
        exercises: [
          { id: "circuit-squat", name: "Agachamento com peso", prescription: "10 repetições por volta", tip: "Use um halter ou kettlebell; sem peso também vale." },
          { id: "circuit-press", name: "Supino no chão", prescription: "10 repetições por volta", tip: "Faça o movimento com controle, sem quicar os cotovelos." },
          { id: "circuit-row", name: "Remada unilateral", prescription: "10 por lado, por volta", tip: "Use apoio estável para a mão livre." },
          { id: "circuit-hip", name: "Terra romeno", prescription: "10 repetições por volta", tip: "Mantenha o peso próximo das pernas." },
          { id: "circuit-carry", name: "Caminhada do fazendeiro", prescription: "30 s por volta", tip: "Postura alta, abdômen firme e passos controlados." },
        ] },
    ],
  },
  {
    number: 4, title: "Consolidar", focus: "Repetir com mais confiança e comparar a evolução",
    sessions: [
      { id: "w4a", letter: "A", title: "Força e estabilidade", focus: "Unilateral e controle", minutes: 35, intro: "Faça cada repetição com intenção. Só aumente carga se ela continuar fácil de controlar.",
        exercises: [
          { id: "split4", name: "Agachamento dividido com apoio", prescription: "3 × 10 por lado", tip: "Comece sem peso; segure os halteres apenas se estiver estável." },
          { id: "floor4", name: "Supino no chão com pausa", prescription: "3 × 10", tip: "Pause brevemente perto do chão e empurre sem perder o alinhamento." },
          { id: "row7", name: "Remada unilateral", prescription: "3 × 12 por lado", tip: "Compare o controle de ambos os lados." },
          { id: "rdl4", name: "Terra romeno com descida lenta", prescription: "3 × 10", tip: "Leve 3 segundos para descer; mantenha a carga que permite a técnica." },
          { id: "side4", name: "Prancha lateral", prescription: "3 × 20–30 s por lado", tip: "Use os joelhos apoiados se necessário." },
        ] },
      { id: "w4b", letter: "B", title: "Pernas e pegada", focus: "Força geral e postura", minutes: 35, intro: "O objetivo é fazer melhor, não terminar destruído. Respeite o descanso entre séries.",
        exercises: [
          { id: "goblet4", name: "Agachamento goblet", prescription: "3 × 12", tip: "Use halter ou kettlebell junto ao peito." },
          { id: "press4", name: "Desenvolvimento de ombros", prescription: "3 × 10", tip: "Se o peso estiver excessivo, faça um braço por vez ou reduza a carga." },
          { id: "bridge4", name: "Ponte de glúteos com pausa", prescription: "3 × 15", tip: "Pause 1–2 segundos no topo, mantendo a lombar confortável." },
          { id: "curl4", name: "Rosca martelo", prescription: "3 × 12", tip: "Suba e desça sem embalo." },
          { id: "carry4", name: "Caminhada do fazendeiro", prescription: "4 × 30–35 s", tip: "Se não tiver espaço, marche parado com os pesos ao lado do corpo." },
        ] },
      { id: "w4c", letter: "C", title: "Circuito de fechamento", focus: "Checar consistência e qualidade", minutes: 35, intro: "Anote como se sentiu. Compare com as primeiras semanas usando técnica e conforto, não velocidade.",
        exercises: [
          { id: "close-squat", name: "Agachamento com peso", prescription: "3 × 12", tip: "Use a mesma variação que já domina e mantenha a amplitude controlada." },
          { id: "close-push", name: "Flexão inclinada", prescription: "3 × 8–12", tip: "Anote a altura do apoio para comparar futuramente." },
          { id: "close-row", name: "Remada unilateral", prescription: "3 × 10–12 por lado", tip: "Compare o controle e a estabilidade com a semana 1." },
          { id: "close-bridge", name: "Ponte de glúteos", prescription: "3 × 15", tip: "Movimento suave, contraindo glúteos no topo." },
          { id: "close-plank", name: "Prancha", prescription: "3 × 30–40 s", tip: "Registre o tempo com boa postura, sem forçar até perder o alinhamento." },
        ] },
    ],
  },
];

const allSessions = PLAN.flatMap((week) => week.sessions);
const todayIso = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return get("year") + "-" + get("month") + "-" + get("day");
};
const formatDate = (value: string) => {
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(date);
};
const readProgress = (): Progress => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return blankProgress;
    const data = JSON.parse(raw) as Partial<Progress>;
    return {
      checked: data.checked && typeof data.checked === "object" ? data.checked : {},
      notes: data.notes && typeof data.notes === "object" ? data.notes : {},
      completed: Array.isArray(data.completed) ? data.completed.filter((item): item is string => typeof item === "string") : [],
    };
  } catch {
    return blankProgress;
  }
};

export function FitnessView({ workouts, onCreateWorkout }: Props) {
  const [progress, setProgress] = useState<Progress>(blankProgress);
  const [loaded, setLoaded] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedSessionId, setSelectedSessionId] = useState("w1a");
  const [notice, setNotice] = useState("");
  const [cardioNotice, setCardioNotice] = useState("");
  const [cardioSaving, setCardioSaving] = useState(false);
  const week = PLAN[selectedWeek - 1];
  const current = week.sessions.find((session) => session.id === selectedSessionId) ?? week.sessions[0];

  useEffect(() => {
    setProgress(readProgress());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch {}
  }, [progress, loaded]);

  const loggedKeys = useMemo(() => {
    const keys = new Set<string>();
    workouts.forEach((workout) => {
      const match = workout.notes?.match(/fitness-plan:(w[1-4][abc])/i);
      if (match?.[1]) keys.add(match[1].toLowerCase());
    });
    return keys;
  }, [workouts]);

  const doneKeys = useMemo(() => new Set<string>([...progress.completed, ...loggedKeys]), [progress.completed, loggedKeys]);
  const doneCount = allSessions.filter((session) => doneKeys.has(session.id)).length;
  const weekDone = week.sessions.filter((session) => doneKeys.has(session.id)).length;
  const checkedIds = progress.checked[current.id] ?? [];
  const checkedCount = checkedIds.length;
  const isDone = doneKeys.has(current.id);
  const sortedWorkouts = [...workouts].sort((a, b) => b.workout_date.localeCompare(a.workout_date)).slice(0, 6);
  const currentMonthPrefix = todayIso().slice(0, 7);
  const monthlyWorkouts = workouts.filter((workout) => workout.workout_date.startsWith(currentMonthPrefix));
  const monthlyMinutes = monthlyWorkouts.reduce((total, workout) => total + workout.duration_minutes, 0);

  const toggleExercise = (exerciseId: string, checked: boolean) => {
    setProgress((old) => {
      const selected = old.checked[current.id] ?? [];
      const next = checked ? Array.from(new Set([...selected, exerciseId])) : selected.filter((id) => id !== exerciseId);
      return { ...old, checked: { ...old.checked, [current.id]: next } };
    });
  };

  const updateNote = (value: string) => {
    setProgress((old) => ({ ...old, notes: { ...old.notes, [current.id]: value } }));
  };

  const clearCurrent = () => {
    setProgress((old) => {
      const checked = { ...old.checked };
      const notes = { ...old.notes };
      delete checked[current.id];
      delete notes[current.id];
      return { ...old, checked, notes };
    });
    setNotice("");
  };

  const finishSession = async () => {
    if (!checkedCount || isDone) return;
    const customNote = (progress.notes[current.id] ?? "").trim();
    const sessionNote = "[fitness-plan:" + current.id + "] " + checkedCount + "/" + current.exercises.length + " exercícios marcados." + (customNote ? " Observações: " + customNote : "");
    try {
      await onCreateWorkout({
        activity: "Plano 4 semanas • S" + selectedWeek + current.letter + " — " + current.title,
        workout_date: todayIso(),
        duration_minutes: current.minutes,
        intensity: "Moderada",
        notes: sessionNote,
      });
      setProgress((old) => ({ ...old, completed: Array.from(new Set([...old.completed, current.id])) }));
      setNotice("Sessão registrada no histórico. Boa consistência!");
      const index = allSessions.findIndex((session) => session.id === current.id);
      const next = allSessions.slice(index + 1).find((session) => !doneKeys.has(session.id));
      if (next) {
        const nextWeek = PLAN.find((candidate) => candidate.sessions.some((session) => session.id === next.id));
        if (nextWeek) setSelectedWeek(nextWeek.number);
        setSelectedSessionId(next.id);
      }
    } catch {
      setNotice("Não consegui salvar o treino. Confira a conexão e tente novamente.");
    }
  };

  const registerWalk = async (minutes: number) => {
    if (cardioSaving) return;
    setCardioSaving(true);
    setCardioNotice("");
    try {
      await onCreateWorkout({
        activity: "Caminhada leve • " + minutes + " min",
        workout_date: todayIso(),
        duration_minutes: minutes,
        intensity: "Leve",
        notes: "[fitness-cardio] Recuperação ativa; ritmo confortável.",
      });
      setCardioNotice("Caminhada de " + minutes + " min registrada no histórico.");
    } catch {
      setCardioNotice("Não consegui salvar. Confira a conexão e tente novamente.");
    } finally {
      setCardioSaving(false);
    }
  };

  const chooseWeek = (nextWeek: number) => {
    setSelectedWeek(nextWeek);
    setSelectedSessionId(PLAN[nextWeek - 1].sessions[0].id);
    setNotice("");
  };

  const getSessionStatus = (session: Session) => {
    if (doneKeys.has(session.id)) return "Feito";
    return (progress.checked[session.id] ?? []).length ? "Em andamento" : "Pendente";
  };

  return (
    <section className={styles.screen}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}><Dumbbell size={15} /> FITNESS / PLANO DE 4 SEMANAS</div>
          <h1>Mais força, no seu ritmo.</h1>
          <p>Quatro semanas de força no quintal, com sessões variadas, recuperação ativa e progresso registrado treino a treino.</p>
        </div>
        <div className={styles.heroBadge}>
          <span className={styles.badgeIcon}><Target size={18} /></span>
          <span className={styles.badgeLabel}>Seu próximo objetivo</span>
          <strong>12 sessões</strong>
          <span className={styles.badgeSub}>3 treinos por semana</span>
        </div>
      </header>

      <div className={styles.profileStrip}>
        <article className={styles.profileCard}>
          <span className={styles.profileLabel}>PONTO DE PARTIDA</span>
          <strong>1,75 m <span>·</span> 90 kg</strong>
          <small>Referência inicial para acompanhar sua evolução, sem cobrança com variações diárias.</small>
        </article>
        <article className={styles.profileCard}>
          <span className={styles.profileLabel}>OBJETIVO DO MÊS</span>
          <strong>Menos gordura, mais força</strong>
          <small>Treino de força 3× por semana, em dias alternados, com progressão gradual.</small>
        </article>
        <article className={styles.profileCard}>
          <span className={styles.profileLabel}>ATIVIDADES NO MÊS</span>
          <strong>{monthlyWorkouts.length} treinos</strong>
          <small>{monthlyMinutes} min registrados, incluindo caminhadas e recuperação ativa.</small>
        </article>
      </div>

      <div className={styles.equipmentStrip}>
        <div className={styles.equipmentIcon}><Dumbbell size={20} /></div>
        <div className={styles.equipmentText}>
          <strong>Seu kit de treino</strong>
          <span>2 halteres (estimados em 10–12 kg cada) + peso corporal. Ao comprar, comece com kettlebell fixo de 12 kg; até lá, use um halter nas variações equivalentes. Aprenda a dobradiça do quadril antes de testar swings.</span>
        </div>
        <span className={styles.equipmentTag}><ShieldCheck size={14} /> Comece simples</span>
      </div>

      <div className={styles.statsGrid}>
        <article className={styles.statCard}>
          <span className={styles.statIcon}><CheckCircle2 size={18} /></span>
          <span className={styles.statLabel}>Treinos registrados</span>
          <strong>{doneCount}<small> / 12</small></strong>
          <div className={styles.statBar}><span style={{ width: ((doneCount / 12) * 100) + "%" }} /></div>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statIcon}><CalendarDays size={18} /></span>
          <span className={styles.statLabel}>Semana selecionada</span>
          <strong>{weekDone}<small> / 3 sessões</small></strong>
          <span className={styles.statHint}>{week.title}</span>
        </article>
        <article className={styles.statCard}>
          <span className={styles.statIcon}><TrendingUp size={18} /></span>
          <span className={styles.statLabel}>Meta de hoje</span>
          <strong>{isDone ? "Concluído" : checkedCount + " / " + current.exercises.length}</strong>
          <span className={styles.statHint}>{isDone ? "Esse treino já está no histórico" : "exercícios marcados"}</span>
        </article>
      </div>

      <section className={styles.planPanel}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.eyebrow}>SUA JORNADA</span>
            <h2>Plano de treino</h2>
            <p>Escolha a semana, abra a sessão e marque cada exercício conforme terminar.</p>
          </div>
          <span className={styles.durationPill}><Clock3 size={14} /> 30–40 min</span>
        </div>

        <div className={styles.weekPicker}>
          {PLAN.map((item) => (
            <button type="button" key={item.number} className={selectedWeek === item.number ? styles.weekActive : styles.weekButton} onClick={() => chooseWeek(item.number)} aria-pressed={selectedWeek === item.number}>
              <span>SEMANA {item.number}</span>
              <strong>{item.title}</strong>
              <small>{item.sessions.filter((session) => doneKeys.has(session.id)).length}/3 feitos</small>
            </button>
          ))}
        </div>

        <div className={styles.weekFocus}><Sparkles size={16} /><span><strong>{week.focus}.</strong> {week.number === 1 ? "Priorize aprender e terminar com energia." : week.number === 2 ? "Adicione repetições só se a execução continuar boa." : week.number === 3 ? "Aumente o volume devagar; não precisa chegar à falha." : "Compare a qualidade dos movimentos com a semana 1."}</span></div>

        <div className={styles.sessionPicker}>
          {week.sessions.map((session) => {
            const status = getSessionStatus(session);
            return (
              <button key={session.id} type="button" className={current.id === session.id ? styles.sessionActive : styles.sessionButton} onClick={() => { setSelectedSessionId(session.id); setNotice(""); }} aria-pressed={current.id === session.id}>
                <span className={styles.sessionLetter}>{session.letter}</span>
                <span className={styles.sessionSummary}><strong>{session.title}</strong><small>{session.focus}</small></span>
                <span className={status === "Feito" ? styles.statusDone : status === "Em andamento" ? styles.statusProgress : styles.statusPending}>{status}</span>
              </button>
            );
          })}
        </div>

        <div className={styles.workoutLayout}>
          <article className={styles.workoutCard}>
            <div className={styles.workoutTitle}>
              <span className={styles.sessionLetterLarge}>{current.letter}</span>
              <div className={styles.workoutTitleCopy}>
                <span className={styles.eyebrow}>SEMANA {selectedWeek} · TREINO {current.letter}</span>
                <h3>{current.title}</h3>
                <p>{current.intro}</p>
              </div>
              <span className={styles.durationPill}><Clock3 size={14} /> {current.minutes} min</span>
            </div>

            <div className={styles.warmup}>
              <span className={styles.warmupIcon}><Activity size={17} /></span>
              <div><strong>Aquecimento · 5 minutos</strong><p>Marcha no lugar, círculos de ombros, mobilidade de quadril e 8 agachamentos sem peso.</p></div>
            </div>

            <div className={styles.exerciseProgressHead}>
              <div><strong>Seu checklist</strong><span>{checkedCount} de {current.exercises.length} exercícios marcados</span></div>
              <div className={styles.exerciseProgress}><span style={{ width: ((checkedCount / current.exercises.length) * 100) + "%" }} /></div>
            </div>

            <div className={styles.exerciseList}>
              {current.exercises.map((exercise, index) => {
                const checked = checkedIds.includes(exercise.id);
                return (
                  <label key={exercise.id} className={checked ? styles.exerciseDone : styles.exerciseRow}>
                    <input type="checkbox" checked={checked} disabled={isDone} onChange={(event) => toggleExercise(exercise.id, event.target.checked)} />
                    <span className={styles.checkboxVisual}>{checked ? <Check size={15} /> : <span>{String(index + 1).padStart(2, "0")}</span>}</span>
                    <span className={styles.exerciseCopy}>
                      <strong>{exercise.name}</strong>
                      <span className={styles.prescription}>{exercise.prescription}</span>
                      <small>{exercise.tip}</small>
                    </span>
                  </label>
                );
              })}
            </div>

            <label className={styles.notesLabel}>
              Observações rápidas <span>(opcional)</span>
              <textarea value={progress.notes[current.id] ?? ""} disabled={isDone} onChange={(event) => updateNote(event.target.value)} placeholder="Ex.: usei o halter de 10 kg, senti o treino leve..." rows={2} />
            </label>

            {notice && <div className={styles.notice}><CheckCircle2 size={16} /><span>{notice}</span></div>}

            <div className={styles.workoutActions}>
              <button type="button" className={styles.finishButton} onClick={() => void finishSession()} disabled={isDone || checkedCount === 0}>
                {isDone ? <><CheckCircle2 size={17} /> Treino registrado</> : <><CheckCircle2 size={17} /> Registrar sessão ({checkedCount}/{current.exercises.length})</>}
              </button>
              <button type="button" className={styles.resetButton} onClick={clearCurrent} disabled={isDone || (checkedCount === 0 && !(progress.notes[current.id] ?? ""))}><RotateCcw size={14} /> Limpar</button>
            </div>
            <p className={styles.finishHint}>Marque os exercícios que fez. O registro guarda a data, o tempo estimado e suas observações.</p>
          </article>

          <aside className={styles.coachColumn}>
            <article className={styles.coachCard}>
              <span className={styles.coachIcon}><ShieldCheck size={18} /></span>
              <span className={styles.eyebrow}>REGRA DE OURO</span>
              <h3>Boa execução vale mais que peso.</h3>
              <p>Termine cada série sentindo que ainda conseguiria fazer 2–3 repetições. Descanse 60–90 segundos entre séries.</p>
            </article>
            <article className={styles.coachCard}>
              <span className={styles.coachIcon}><Footprints size={18} /></span>
              <span className={styles.eyebrow}>NOS DIAS LIVRES</span>
              <h3>Movimente-se sem se esgotar.</h3>
              <p>Faça uma caminhada de 20–30 minutos em ritmo confortável em 1–2 dias da semana. Deixe pelo menos um dia de recuperação entre os treinos de força.</p>
            </article>
            <article className={styles.coachCard}>
              <span className={styles.coachIcon}><Target size={18} /></span>
              <span className={styles.eyebrow}>PROGRESSÃO</span>
              <h3>Como evoluir este mês</h3>
              <ul>
                <li>Semana 1: aprender a técnica.</li>
                <li>Semana 2: aumentar algumas repetições.</li>
                <li>Semana 3: adicionar séries onde indicado.</li>
                <li>Semana 4: consolidar e comparar o controle.</li>
                <li>Caminhadas: comece com 20 min e evolua para 25–30 min, 1–2 vezes por semana.</li>
              </ul>
            </article>
          </aside>
        </div>
      </section>

      <section className={styles.recoveryPanel}>
        <div className={styles.sectionHeading}>
          <div>
            <span className={styles.eyebrow}>RECUPERAÇÃO ATIVA</span>
            <h2>Movimento nos dias livres</h2>
            <p>Escolha uma caminhada em ritmo confortável. Ela também entra no seu histórico, sem substituir os treinos de força.</p>
          </div>
          <span className={styles.durationPill}><Footprints size={14} /> 1–2× por semana</span>
        </div>
        <div className={styles.recoveryActions}>
          <button type="button" className={styles.recoveryButton} onClick={() => void registerWalk(20)} disabled={cardioSaving}>
            <Footprints size={19} />
            <span><strong>Caminhada leve</strong><small>20 min · para criar consistência</small></span>
          </button>
          <button type="button" className={styles.recoveryButton} onClick={() => void registerWalk(30)} disabled={cardioSaving}>
            <Activity size={19} />
            <span><strong>Caminhada contínua</strong><small>30 min · mantenha ritmo de conversa</small></span>
          </button>
        </div>
        {cardioNotice && <div className={styles.recoveryNotice}><CheckCircle2 size={16} /><span>{cardioNotice}</span></div>}
      </section>

      <section className={styles.historyPanel}>
        <div className={styles.sectionHeading}>
          <div><span className={styles.eyebrow}>CONSISTÊNCIA</span><h2>Histórico de treinos</h2><p>As últimas sessões registradas aparecem aqui para você acompanhar a frequência.</p></div>
          <span className={styles.historyIcon}><History size={18} /></span>
        </div>
        {sortedWorkouts.length ? (
          <div className={styles.historyList}>
            {sortedWorkouts.map((workout) => (
              <article key={workout.id} className={styles.historyRow}>
                <span className={styles.historyCheck}><Check size={16} /></span>
                <div className={styles.historyCopy}><strong>{workout.activity}</strong><span>{formatDate(workout.workout_date)} · {workout.duration_minutes} min · {workout.intensity}</span></div>
                {workout.notes?.match(/(\d+\/\d+ exercícios marcados)/) && <span className={styles.historyMeta}>{workout.notes.match(/(\d+\/\d+ exercícios marcados)/)?.[1]}</span>}
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyHistory}><Dumbbell size={22} /><strong>Seu primeiro treino começa aqui.</strong><span>Marque os exercícios e registre a sessão para criar seu histórico.</span></div>
        )}
      </section>
      <p className={styles.safetyNote}>Se sentir dor aguda, tontura ou perder o controle do movimento, pare e ajuste o exercício. Caso tenha lesão ou restrição médica, combine as adaptações com um profissional de educação física ou de saúde.</p>
    </section>
  );
}
