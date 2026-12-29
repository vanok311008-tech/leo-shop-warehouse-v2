export const formatLoad = (loadAvg) => loadAvg.map((value) => value.toFixed(2)).join(' / ');

export function formatUptime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days) return `${days} дн ${hours % 24} год`;
  if (hours) return `${hours} год ${minutes % 60} хв`;
  return `${minutes} хв`;
}
