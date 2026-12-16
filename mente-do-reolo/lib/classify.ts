export type EntryKind =
  | "tarefa"
  | "agenda"
  | "financa"
  | "meta"
  | "habito"
  | "diario"
  | "estudo"
  | "projeto"
  | "inespecifico";

export type Classification = {
  kind: EntryKind;
  label: string;
  reason: string;
  needsConfirmation?: boolean;
};

const rules: Array<{ kind: EntryKind; label: string; patterns: RegExp[]; reason: string }> = [
  {
    kind: "financa",
    label: "Finanças",
    patterns: [
      /\br\$\s*\d/i, /\b(paguei|pagar|gastei|gastar|recebi|receber|cobrei|cobrar|pix|boleto|fatura|orçamento|custo|entrada de dinheiro|saída de dinheiro)\b/i,
      /\b(conta de luz|conta de água|mercado|feira|aluguel|assinatura|imposto|das mei)\b.*\b\d{1,}(?:[.,]\d{2})?\b/i,
    ],
    reason: "Parece uma entrada ou saída de dinheiro.",
  },
  {
    kind: "agenda",
    label: "Agenda",
    patterns: [
      /\b(reunião|compromisso|consulta|encontro marcado|evento|call|entrevista|aula marcada|vou encontrar|agendado|agendar)\b/i,
    ],
    reason: "Parece algo com data ou horário marcado.",
  },
  {
    kind: "diario",
    label: "Diário / Ideias",
    patterns: [
      /^\s*(ideia|ideia de|anotar|nota|diário|diario|reflexão|reflexao|pensamento|desabafo)\s*[:—-]/i,
      /\b(pensei numa ideia|tive uma ideia|me veio uma ideia|quero guardar essa ideia|desabafo|estou sentindo|fiquei pensando|lembrei que)\b/i,
    ],
    reason: "Parece uma ideia ou anotação para guardar.",
  },
  {
    kind: "habito",
    label: "Hábitos",
    patterns: [
      /\b(todo dia|todos os dias|diariamente|3x por semana|2x por semana|toda semana|criar hábito|criar habito|novo hábito|novo habito|rotina de|manter o hábito|manter o habito)\b/i,
      /^\s*(hábito|habito)\s*[:—-]/i,
    ],
    reason: "Parece uma rotina para repetir, não uma tarefa única.",
  },
  {
    kind: "meta",
    label: "Metas",
    patterns: [
      /^\s*(meta|objetivo)\s*[:—-]/i,
      /\b(minha meta|meu objetivo|quero chegar a|quero alcançar|quero alcancar|até dezembro|até o fim do ano|em 6 meses|em seis meses|meta de longo prazo)\b/i,
    ],
    reason: "Parece um objetivo maior, com progresso ao longo do tempo.",
  },
  {
    kind: "estudo",
    label: "Estudos",
    patterns: [
      /^\s*(estudo|estudar|curso|leitura|livro|referência|referencia)\s*[:—-]/i,
      /\b(fazer um curso|começar um curso|comecar um curso|estudar sobre|estudar|ler o livro|assistir a aula|assistir aula|aprender sobre|guardar referência|guardar referencia)\b/i,
    ],
    reason: "Parece estudo, leitura ou repertório.",
  },
  {
    kind: "tarefa",
    label: "Tarefas",
    patterns: [
      /^\s*(tarefa|to do|pendência|pendencia|lembrar de)\s*[:—-]/i,
      /\b(preciso|tenho que|não posso esquecer|nao posso esquecer|fazer|revisar|responder|enviar|mandar|entregar|finalizar|organizar|conferir|pagar|marcar|separar|preparar|resolver|ligar para|ligar|cobrar o cliente|comprar|criar|editar|atualizar|imprimir|baixar|planejar|confirmar|aprovar|desenhar|prototipar|montar|terminar|cancelar|pedir|buscar|instalar|configurar|arrumar)\b/i,
    ],
    reason: "Parece uma ação concreta para concluir.",
  },
  {
    kind: "projeto",
    label: "Projetos / Reolo Studio",
    patterns: [
      /^\s*(projeto|cliente|job|demanda)\s*[:—-]/i,
      /\b(novo projeto|projeto novo|identidade visual|branding|brandbook|landing page|site para cliente|campanha de marca|proposta comercial)\b/i,
    ],
    reason: "Parece uma demanda ou projeto de trabalho.",
  },
];

export function classifyEntry(text: string): Classification {
  const value = text.trim();
  if (!value) {
    return { kind: "inespecifico", label: "Sem classificação", reason: "Joga uma ideia ou pendência na caixa primeiro." };
  }
  for (const rule of rules) {
    if (rule.patterns.some((pattern) => pattern.test(value))) {
      return { kind: rule.kind, label: rule.label, reason: rule.reason };
    }
  }
  return {
    kind: "inespecifico",
    label: "Precisa de um detalhe",
    reason: "Ainda não ficou claro onde isso entra. Me dá mais contexto antes de salvar.",
    needsConfirmation: true,
  };
}

export function cleanCaptureTitle(text: string): string {
  return text
    .trim()
    .replace(/^\s*(tarefa|to do|pendência|pendencia|agenda|evento|gasto|finança|financa|ideia|nota|diário|diario|meta|objetivo|hábito|habito|estudo|estudar|curso|leitura|livro|projeto|cliente|job|demanda)\s*[:—-]\s*/i, "")
    .replace(/^\s*(hoje|amanhã|amanha|depois de amanhã|depois de amanha)\s*,?\s*/i, "")
    .replace(/^\s*às?\s+\d{1,2}(?::\d{2})?\s*h?\s*,?\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseAmount(text: string): number | null {
  const patterns = [
    /\br\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/i,
    /\b(?:paguei|gastei|custou|recebi|cobrei|pagar|gastar|receber)\s+(?:cerca de\s+)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(?:reais|real)?\b/i,
    /\b(\d+(?:[.,]\d{2}))\s*(?:reais|real)\b/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      const parsed = Number(match[1].replace(/\./g, "").replace(",", "."));
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  }
  return null;
}

export function parseDateTime(text: string): Date | null {
  const timeMatch =
    text.match(/\b(?:às|as)\s*(\d{1,2})(?::([0-5]\d))?\s*h?\b/i) ??
    text.match(/\b(\d{1,2}):([0-5]\d)\b/) ??
    text.match(/\b(\d{1,2})h(?:([0-5]\d))?\b/i);
  if (!timeMatch) return null;

  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2] ?? 0);
  if (hour > 23 || minute > 59) return null;

  const date = new Date();
  date.setSeconds(0, 0);

  if (/\bdepois de amanhã|depois de amanha\b/i.test(text)) {
    date.setDate(date.getDate() + 2);
  } else if (/\bamanhã|amanha\b/i.test(text)) {
    date.setDate(date.getDate() + 1);
  } else {
    const weekdays: Array<[RegExp, number]> = [
      [/\bdomingo\b/i, 0], [/\bsegunda(?:-feira)?\b/i, 1], [/\bterça(?:-feira)?|terca(?:-feira)?\b/i, 2],
      [/\bquarta(?:-feira)?\b/i, 3], [/\bquinta(?:-feira)?\b/i, 4], [/\bsexta(?:-feira)?\b/i, 5], [/\bsábado|sabado\b/i, 6],
    ];
    const target = weekdays.find(([pattern]) => pattern.test(text));
    if (target) {
      const delta = (target[1] - date.getDay() + 7) % 7 || 7;
      date.setDate(date.getDate() + delta);
    } else if (/\bhoje\b/i.test(text) || /\b(?:às|as)\s*\d/i.test(text)) {
      // Keep today's date when explicitly requested or a time is given without a date.
    } else {
      return null;
    }
  }

  date.setHours(hour, minute, 0, 0);
  if (!/\bhoje\b/i.test(text) && date.getTime() < Date.now() && !/\bamanhã|amanha|segunda|terça|terca|quarta|quinta|sexta|sábado|sabado|domingo\b/i.test(text)) {
    return null;
  }
  return date;
}
