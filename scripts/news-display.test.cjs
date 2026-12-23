const test = require('node:test');
const assert = require('node:assert/strict');

test('does not show an old archive day as yesterday when yesterday has no news', async () => {
  const { selectNewsDays } = await import('../src/lib/news-display.mjs');
  const today = [{ date: '2026-11-25', articles: ['today'] }];
  const archive = { date: '2026-11-07', articles: ['old'] };

  const result = selectNewsDays([...today, archive], '2026-11-25');

  assert.deepEqual(result.todayArticles, ['today']);
  assert.equal(result.previousDay, undefined);
  assert.deepEqual(result.olderDays, [archive]);
});

test('selects only the immediately previous calendar day across a year boundary', async () => {
  const { selectNewsDays } = await import('../src/lib/news-display.mjs');
  const yesterday = { date: '2026-12-31', articles: ['yesterday'] };
  const older = { date: '2026-12-30', articles: ['older'] };

  const result = selectNewsDays([yesterday, older], '2027-01-01');

  assert.equal(result.previousDay, yesterday);
  assert.deepEqual(result.olderDays, [older]);
});

test('ne remonte pas une archive ancienne dans les actualités du jour', async () => {
  const { selectNewsDays } = await import('../src/lib/news-display.mjs');
  const archive = { date: '2026-11-07', articles: ['ancienne'] };

  const result = selectNewsDays([archive], '2026-11-28');

  assert.deepEqual(result.todayArticles, []);
  assert.equal(result.previousDay, undefined);
  assert.deepEqual(result.olderDays, [archive]);
});

test('filtre les articles affichés aux dernières 24 heures', async () => {
  const { filterArticlesFromLast24Hours } = await import('../src/lib/news-display.mjs');
  const now = new Date('2026-12-23T05:30:00.000Z');
  const fresh = { dateTimePub: '2026-12-22T17:30:00.000Z' };
  const boundary = { dateTimePub: '2026-12-22T05:30:00.000Z' };
  const stale = { dateTimePub: '2026-12-22T05:29:59.999Z' };
  const future = { dateTimePub: '2026-12-23T05:30:00.001Z' };
  const missing = {};

  assert.deepEqual(
    filterArticlesFromLast24Hours([fresh, boundary, stale, future, missing], now),
    [fresh, boundary],
  );
});
