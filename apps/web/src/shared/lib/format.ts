const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Formata 'YYYY-MM-DD' sem deslocamento de fuso. */
export function formatDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
