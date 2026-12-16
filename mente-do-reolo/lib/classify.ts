export type EntryKind =
  | "tarefa"
  | "agenda"
  | "financa"
  | "meta"
  | "habito"
  | "diario"
  | "estudo"
  | "projeto"
  | "inespecífico";

export type Classification = {
  kind: EntryKind;
  label: string;
  reason: string;
};

const keywordMap: Array<{ kind: EntryKind; label: string; keywords: string[]; reason: string }> = [
  {
    kind: "agenda",
    label: "Agenda",
    keywords: ["amanhã", "hoje", "às ", "reunião", "call", "encontro", "evento", "compromisso", "horário", "15h", "10h"],
    reason: "Encontrei data, horário ou compromisso marcado.",
  },
  {
    kind: "financa",
    label: "Finanças",
    keywords: ["r$", "paguei", "gastei", "custo", "cobrança", "pix", "boleto", "mercado", "conta", "recebi", "entrada", "saída"],
    reason: "Parece dinheiro entrando, saindo ou algum gasto.",
  },
  {
    kind: "tarefa",
    label: "Tarefas",
    keywords: ["fazer", "responder", "enviar", "revisar", "finalizar", "entregar", "organizar", "conferir", "correr atrás", "lembrar"],
    reason: "Parece algo com ação clara pra concluir.",
  },
  {
    kind: "meta",
    label: "Metas",
    keywords: ["quero", "meta", "objetivo", "planejo", "pretendo", "preciso melhorar", "até o mês", "este ano"],
    reason: "Tem cara de objetivo maior ou direção.",
  },
  {
    kind: "habito",
    label: "Hábitos",
    keywords: ["todo dia", "3x por semana", "hábitos", "rotina", "acordar", "treinar", "beber água", "ler 20 minutos"],
    reason: "Parece repetição ou rotina contínua.",
  },
  {
    kind: "estudo",
    label: "Estudos",
    keywords: ["curso", "estudar", "ler", "livro", "aula", "pesquisar", "aprender", "referência"],
    reason: "Parece algo para estudo ou repertório.",
  },
  {
    kind: "diario",
    label: "Diário",
    keywords: ["ideia", "pensando", "anotar", "reflexão", "sentindo", "desabafo", "fiquei", "lembrei"],
    reason: "Tem mais cara de nota, pensamento ou registro pessoal.",
  },
  {
    kind: "projeto",
    label: "Projetos",
    keywords: ["cliente", "projeto", "branding", "identidade", "site", "post", "campanha", "pitch", "proposta"],
    reason: "Isso parece um projeto ou demanda de trabalho.",
  },
];

export function classifyEntry(text: string): Classification {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return { kind: "inespecífico", label: "Sem classificação", reason: "Escreve alguma coisa primeiro." };

  for (const entry of keywordMap) {
    if (entry.keywords.some((keyword) => normalized.includes(keyword))) return { kind: entry.kind, label: entry.label, reason: entry.reason };
  }

  return {
    kind: "inespecífico",
    label: "Precisa confirmar",
    reason: "Ainda não ficou claro onde isso entra. Posso pedir um detalhe antes de salvar.",
  };
}
