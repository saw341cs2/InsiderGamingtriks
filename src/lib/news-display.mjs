function getPreviousDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

const MAX_NEWS_AGE_MS = 24 * 60 * 60 * 1000;

export function filterArticlesFromLast24Hours(articles, now = new Date()) {
  if (!Array.isArray(articles)) {
    throw new TypeError('articles doit être un tableau');
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!Number.isFinite(nowMs)) {
    throw new TypeError('now doit être une date valide');
  }

  return articles.filter(article => {
    const publishedMs = new Date(article?.dateTimePub).getTime();
    const ageMs = nowMs - publishedMs;
    return Number.isFinite(publishedMs) && ageMs >= 0 && ageMs <= MAX_NEWS_AGE_MS;
  });
}

export function selectNewsDays(articleDays, todayKey) {
  const previousDateKey = getPreviousDateKey(todayKey);

  return {
    todayArticles: articleDays.find(({ date }) => date === todayKey)?.articles || [],
    previousDay: articleDays.find(({ date }) => date === previousDateKey),
    olderDays: articleDays.filter(({ date }) => date !== todayKey && date !== previousDateKey),
  };
}
