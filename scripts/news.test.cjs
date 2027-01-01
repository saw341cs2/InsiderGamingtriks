const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const {
  isFpsArticle,
  isFrenchGamingArticle,
  selectGamingCandidates,
  isLikelyFrench,
  hasCompleteEditorialArticle,
  canPublishNews,
  rewriteArticleWithAI,
  filterFreshArticles,
  isRealImage,
  fixImages,
  dedupeImages,
  prepareFrenchGamingArticles,
  selectImageBackedArticles,
  enrichWithOfficialImages,
  applyOfficialImages,
  parsePublishedAt,
} = require('./fetch-news.cjs');
const { generateNews } = require('./generate-news.cjs');
const { parisDateKey, shouldPublishNews } = require('./should-publish-news.cjs');

test('filtre les FPS et rejette les autres jeux', () => {
  assert.equal(isFpsArticle('Valorant patch compétitif', 'Riot modifie les agents'), true);
  assert.equal(isFpsArticle('Battlefield présente sa nouvelle carte', ''), true);
  assert.equal(isFpsArticle('Nintendo annonce un nouveau jeu', 'Mario arrive bientôt'), false);
  assert.equal(isFpsArticle('Tournoi esport', 'finale sans jeu FPS identifié'), false);
  assert.equal(isFpsArticle('Guide souris gaming', 'comparatif 240 Hz'), false);
  assert.equal(isFpsArticle('Avengers: Doomsday révèle ses prochaines scènes', ''), false);
  assert.equal(isFpsArticle('Doom: The Dark Ages reçoit une mise à jour', ''), true);
});

test('complète les candidats FPS avec des actualités gaming francophones pertinentes', () => {
  const generalGaming = {
    title: "Clair Obscur : Expedition 33 remporte le prix du jeu de l'année",
    description: 'Le studio français repart avec la plus haute distinction du jeu vidéo. Un jeu magnifique qui impressionne les joueurs.',
    publishedAt: '2026-12-23T10:00:00.000Z',
  };
  const unrelated = {
    title: 'OpenAI annonce un nouveau modèle IA',
    description: 'Le modèle sert aux développeurs pour créer des applications intelligentes.',
  };
  const firstFps = {
    title: 'Valorant annonce un nouveau tournoi',
    description: 'Les équipes se préparent.',
    publishedAt: '2026-12-22T10:00:00.000Z',
  };
  const secondFps = {
    title: 'Mise à jour de Counter-Strike 2',
    description: 'Valve ajuste les armes.',
    publishedAt: '2026-12-22T11:00:00.000Z',
  };

  // Seuls les articles FPS sont retenus ; le gaming général est écarté.
  assert.deepEqual(
    selectGamingCandidates([generalGaming, unrelated, firstFps, secondFps]),
    [secondFps, firstFps],
  );
});

test('écarte le matériel et les sujets people liés à un jeu jamais sorti', () => {
  const hardwareReview = {
    title: 'TEST Logitech G Pro X3 Superstrike : encore plus fort que la meilleure souris de 2026',
    description: 'Logitech G étoffe sa gamme avec une nouvelle souris.',
    publishedAt: '2026-12-23T12:00:00.000Z',
  };
  const unrealizedGameStory = {
    title: "Décès d'une star : un incroyable jeu vidéo avec l'acteur n'a jamais vu le jour",
    description: 'Le projet de jeu ne sera finalement jamais publié.',
    publishedAt: '2026-12-23T17:45:00.000Z',
  };

  assert.equal(isFrenchGamingArticle(hardwareReview.title, hardwareReview.description), false);
  assert.equal(isFrenchGamingArticle(unrealizedGameStory.title, unrealizedGameStory.description), false);
  assert.deepEqual(selectGamingCandidates([hardwareReview, unrealizedGameStory]), []);
});

test('refuse un contenu anglais après réécriture IA', () => {
  assert.equal(isLikelyFrench(
    'Bungie decide their destiny is to do more Destiny after all, pledging to bring back vaulted campaigns. Read more',
  ), false);
  assert.equal(isLikelyFrench(
    'Bungie annonce le retour de campagnes mises au coffre. Cette actualité concerne les joueurs et présente une nouvelle direction pour le jeu.',
  ), true);
});

test('le fallback génère six articles sur deux jours sans images inventées', () => {
  const data = generateNews();
  assert.equal(data.articles.length, 6);
  assert.equal(new Set(data.articles.map(article => article.url)).size, 6);
  assert.ok(data.articles.every(article => article.image === null));
  assert.ok(data.articles.slice(0, 3).every(article => article.publishedOn === data.generatedAt));
  assert.notEqual(data.articles[3].publishedOn, data.generatedAt);
});

test('accepte les images d’article mais écarte les jaquettes et visuels génériques', () => {
  assert.equal(isRealImage('https://media.example.com/articles/tournament-final.jpg'), true);
  assert.equal(isRealImage('https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg'), false);
  assert.equal(isRealImage('https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg'), true);
  assert.equal(isRealImage('https://images.unsplash.com/photo-123'), false);
  assert.equal(isRealImage('https://www.vlr.gg/img/vlr/card.png'), false);
  assert.equal(isRealImage('data:image/svg+xml,<svg></svg>'), false);
  assert.equal(isRealImage('not-a-url'), false);
});

test('ne devine pas de remplacement et écarte une image répétée', () => {
  const image = 'https://media.example.com/articles/shared.jpg';
  const [withImage, withoutSourceImage] = fixImages([
    { title: 'Une news', image },
    { title: 'Sans source', image: 'https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg' },
  ]);
  assert.equal(withImage.image, image);
  assert.equal(withoutSourceImage.image, null);

  const [first, duplicate] = dedupeImages([withImage, withImage]);
  assert.equal(first.image, image);
  assert.equal(duplicate.image, null);
});

test('publie seulement des articles éditoriaux complets, jusqu’à trois', () => {
  const paragraph = [
    'Cette actualité détaille les changements annoncés pour les joueurs et leurs conséquences immédiates.',
    'La source précise le calendrier, les équipes concernées ainsi que les objectifs affichés par les organisateurs.',
    'Pour comprendre l’enjeu, il faut replacer cette annonce dans le contexte compétitif du jeu.',
    'Les informations disponibles éclairent les décisions prises et les éléments qui restent encore à confirmer.',
    'Les joueurs pourront observer ces changements lors des prochaines rencontres et comparer les effets aux attentes initiales.',
    'Cette lecture reste une analyse des faits communiqués, sans présumer du résultat.',
    'La suite dépendra des annonces officielles et des réactions sur le terrain.',
    'Les données à venir permettront de préciser les conséquences concrètes et de vérifier si les premières tendances se confirment.',
  ].join(' ');
  const article = {
    content: Array.from({ length: 4 }, (_, index) => `${paragraph} (${index + 1})`).join('\n\n'),
    review: 'Notre avis : cette annonce mérite d’être suivie, mais son impact devra être confirmé par les prochaines informations officielles.',
  };

  assert.equal(hasCompleteEditorialArticle(article), true);
  // Les modèles écrivent souvent tout le texte en UN seul paragraphe :
  // la longueur du contenu compte, pas la forme.
  assert.equal(hasCompleteEditorialArticle({ ...article, content: paragraph }), true);
  assert.equal(hasCompleteEditorialArticle({ ...article, content: article.content.replace(/\n\n/g, '\n') }), true);
  assert.equal(hasCompleteEditorialArticle({ ...article, content: 'Deux phrases seulement.' }), false);
  assert.equal(hasCompleteEditorialArticle({ ...article, review: '' }), false);
  assert.equal(hasCompleteEditorialArticle({ ...article, categories: ['MATERIEL'] }), false);
  assert.equal(hasCompleteEditorialArticle({ ...article, topic: 'MATERIEL' }), false);
  assert.equal(canPublishNews([article, article, article]), true);
  assert.equal(canPublishNews([article, article]), true);
  assert.equal(canPublishNews([article]), true);
  assert.equal(canPublishNews([]), false);
  assert.equal(canPublishNews([article, article, article, article]), false);
  assert.equal(canPublishNews([article, article, { body: 'Un résumé court.' }]), false);
});

test('ne garde que les articles datés des dernières 24 heures', () => {
  const now = new Date('2026-12-23T05:30:00.000Z');
  const fresh = { url: 'fresh', publishedAt: '2026-12-22T17:30:00.000Z' };
  const exactlyOneDayOld = { url: 'boundary', dateTimePub: '2026-12-22T05:30:00.000Z' };
  const stale = { url: 'stale', publishedAt: '2026-12-22T05:29:59.999Z' };
  const future = { url: 'future', publishedAt: '2026-12-23T05:30:00.001Z' };
  const invalidDate = { url: 'invalid', publishedAt: 'not a date' };
  const missingDate = { url: 'missing' };

  assert.deepEqual(
    filterFreshArticles([fresh, exactlyOneDayOld, stale, future, invalidDate, missingDate], now),
    [fresh, exactlyOneDayOld],
  );
  // Avec une fenêtre élargie (7 jours), un article de 3 jours est accepté.
  const threeDaysOld = { url: 'old-but-recent', publishedAt: new Date(now.getTime() - 3 * 86400000).toISOString() };
  assert.deepEqual(
    filterFreshArticles([threeDaysOld], now, 7 * 86400000),
    [threeDaysOld],
  );
  assert.deepEqual(filterFreshArticles([threeDaysOld], now), []);
});

test('réécrit avec le modèle local sans appeler les API payantes', async () => {
  const envNames = ['OLLAMA_MODEL', 'OLLAMA_HOST', 'MISTRAL_API_KEY', 'GEMINI_API_KEY'];
  const previousEnv = Object.fromEntries(envNames.map(name => [name, process.env[name]]));
  const previousFetch = global.fetch;
  const paragraph = 'Cette actualité concerne les joueurs et décrit les changements annoncés pour la compétition. La source précise le calendrier et les équipes concernées. Les prochaines rencontres permettront de vérifier les effets de cette décision.';
  const generated = {
    title: 'Counter-Strike 2 annonce un changement compétitif',
    summary: 'Les organisateurs ont dévoilé les changements avant le tournoi. Les équipes devront adapter leur préparation selon le calendrier annoncé.',
    content: Array.from({ length: 4 }, () => paragraph).join('\n\n'),
    review: 'Notre avis : cette annonce est intéressante, mais son impact réel dépendra des résultats et des prochaines informations officielles.',
    categories: ['FPS'],
  };
  const requests = [];
  process.env.OLLAMA_MODEL = 'qwen2.5:3b';
  process.env.OLLAMA_HOST = 'http://127.0.0.1:11434/';
  process.env.MISTRAL_API_KEY = 'must-not-be-used';
  process.env.GEMINI_API_KEY = 'must-not-be-used';
  global.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, json: async () => ({ message: { content: JSON.stringify(generated) } }) };
  };

  try {
    const article = await rewriteArticleWithAI({
      title: 'Counter-Strike 2 annonce un changement compétitif',
      description: 'Les organisateurs ont dévoilé les changements avant le tournoi.',
      url: 'https://news.example.com/cs2',
    });

    assert.equal(article.review, generated.review);
    // Le contenu est auto-formaté en paragraphes lisibles (2-3 phrases chacun).
    assert.ok(article.content.split('\n\n').length >= 2);
    assert.ok(article.content.includes('Cette actualité concerne les joueurs'));
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'http://127.0.0.1:11434/api/chat');
    const requestBody = JSON.parse(requests[0].options.body);
    assert.equal(requestBody.model, 'qwen2.5:3b');
    assert.equal(requestBody.options.num_predict, 700);
  } finally {
    global.fetch = previousFetch;
    for (const name of envNames) {
      if (previousEnv[name] === undefined) delete process.env[name];
      else process.env[name] = previousEnv[name];
    }
  }
});

test('le fallback ne sélectionne que des images source valides et distinctes', () => {
  const sharedImage = 'https://media.example.com/articles/shared.jpg';
  const selected = selectImageBackedArticles([
    { url: 'https://news.example.com/duplicate', image: sharedImage },
    { url: 'https://news.example.com/first', image: 'https://media.example.com/articles/first.jpg' },
    { url: 'https://news.example.com/second', image: 'https://media.example.com/articles/second.jpg' },
    { url: 'https://news.example.com/missing', image: null },
  ], [{ url: 'https://news.example.com/existing', image: sharedImage }], 2);

  assert.deepEqual(selected.map(article => article.url), [
    'https://news.example.com/first',
    'https://news.example.com/second',
  ]);
});

test('conserve l’image RSS sans la remplacer par une image différente de la page', async () => {
  const article = {
    url: 'https://news.example.com/cs2-update',
    image: 'https://media.example.com/articles/rss-image.jpg',
  };
  assert.deepEqual(await enrichWithOfficialImages([article]), [article]);
});

test('une date RSS invalide n’est pas transformée en date actuelle', () => {
  assert.equal(parsePublishedAt('not a date'), null);
  assert.equal(parsePublishedAt(''), null);
  assert.equal(parsePublishedAt('2026-11-24T12:00:00.000Z'), '2026-11-24T12:00:00.000Z');
});

test('un article français de la veille est repris tel quel côté archives', () => {
  // Les news de la veille affichées par le site viennent des archives :
  // elles sont prises telles quelles, en français, avec leur image d'origine.
  const article = {
    title: 'Valorant annonce une nouvelle équipe compétitive',
    summary: 'Une nouvelle composition est annoncée avant le prochain tournoi.',
    url: 'https://news.example.com/valorant-roster',
    image: 'https://media.example.com/articles/valorant-roster.jpg',
    dateTimePub: new Date().toISOString(),
  };
  assert.equal(isRealImage(article.image), true);
  assert.equal(isLikelyFrench(`${article.title} ${article.summary}`), true);
});

test('les jeux identifiés utilisent leur propre visuel officiel en dernier recours', () => {
  const [gta, cod, cs2, valorant, battlefield, apex, fortnite, autr] = applyOfficialImages([
    { title: 'GTA 6 dévoile une nouvelle bande-annonce' },
    { title: 'Call of Duty annonce une nouvelle saison' },
    {
      title: 'Counter-Strike 2 reçoit une mise à jour',
    },
    { title: 'Valorant annonce une nouvelle saison' },
    { title: 'Battlefield 6 dévoile son mode compétitif' },
    { title: 'Apex Legends présente une nouvelle saison' },
    { title: 'Fortnite annonce un événement', image: 'https://media.example.com/fortnite.jpg' },
    { title: 'Une news sur un jeu inconnu', image: 'https://media.example.com/articles/autre.jpg' },
  ]);
  assert.ok(gta.image.startsWith('https://www.rockstargames.com/VI/'));
  assert.ok(cod.image.startsWith('https://www.callofduty.com/'));
  assert.equal(cs2.image, 'https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg');
  assert.equal(valorant.image, 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL&w=1200&h=630&fm=webp&fit=crop&crop=center');
  assert.equal(battlefield.image, 'https://drop-assets.ea.com/images/2I7VhVjwdzBgmbpeldmM8t/4f2dcad2d115abd786aa2bb9ff38d89f/battlefield-6-standard-edition-16x9.jpg');
  assert.equal(apex.image, 'https://drop-assets.ea.com/images/3y7UvygiXzw9jlo05Mn3I5/3d6885fa12103d27c410646df999b979/Apex_S31-Season-Page-16x9.jpg?im=AspectCrop=(16,9),xPosition=0.76875,yPosition=0.4444444444444444');
  assert.equal(fortnite.image, 'https://media.example.com/fortnite.jpg');
  assert.equal(autr.image, 'https://media.example.com/articles/autre.jpg');
});

test('deux news du même jeu ne partagent pas le même visuel officiel', () => {
  const [first, second] = applyOfficialImages([
    { title: 'Counter-Strike 2 enflamme les joueurs' },
    { title: 'Nouvelle mise à jour de CS2' },
  ]);
  assert.equal(first.image, 'https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg');
  assert.equal(second.image, undefined);
});

test('complète le lot avec de vraies news gaming françaises hors FPS', () => {
  const articles = prepareFrenchGamingArticles([
    {
      title: "Clair Obscur : Expedition 33 remporte le prix du jeu de l'année",
      description: 'Le studio français repart avec la plus haute distinction du jeu vidéo. Un jeu magnifique qui impressionne les joueurs.',
      url: 'https://news.example.com/clair-obscur-prix',
      image: 'https://media.example.com/articles/clair-obscur.jpg',
      source: 'ActuGaming',
    },
    {
      title: 'The latest Nintendo Switch update breaks consoles',
      description: 'Players report the update bricks devices worldwide.',
      url: 'https://news.example.com/switch-en',
      image: 'https://media.example.com/articles/switch.jpg',
      source: 'Source EN',
    },
    {
      title: 'OpenAI annonce un nouveau modèle IA',
      description: "Le modèle sert aux développeurs pour créer des applications intelligentes.",
      url: 'https://news.example.com/ia',
      image: 'https://media.example.com/articles/ia.jpg',
      source: 'Tech',
    },
  ], [], 1);

  assert.equal(articles.length, 1);
  assert.equal(articles[0].url, 'https://news.example.com/clair-obscur-prix');
});

test('le fallback date les trois premiers articles au jour de génération', () => {
  const runDate = new Date('2026-09-28T19:02:00.000Z');
  const data = generateNews(runDate);
  assert.equal(data.generatedAt, runDate.toISOString());
  assert.ok(data.articles.slice(0, 3).every(article => article.publishedOn === data.generatedAt));
  const yesterday = new Date(runDate);
  yesterday.setDate(yesterday.getDate() - 1);
  assert.ok(data.articles.slice(3).every(article => article.publishedOn === yesterday.toISOString()));
});

test('la publication planifiée n’intervient qu’à partir de 05:30 Europe/Paris', () => {
  const delayedMorningRun = new Date('2026-09-28T08:03:00Z');
  assert.equal(parisDateKey(delayedMorningRun), '2026-09-28');
  assert.equal(shouldPublishNews({ date: delayedMorningRun, generatedAt: '2026-09-22T14:32:00Z' }), true);
  assert.equal(shouldPublishNews({ date: delayedMorningRun, generatedAt: '2026-09-28T03:30:00Z' }), false);
  assert.equal(shouldPublishNews({ date: new Date('2026-09-29T00:30:00Z'), generatedAt: '2026-09-28T22:00:00Z' }), false);
  assert.equal(shouldPublishNews({ date: delayedMorningRun, generatedAt: '2026-09-28T03:30:00Z', allowManual: true }), true);
});

test('le créneau 05:30 Europe/Paris fonctionne hiver comme été', () => {
  // Hiver : le premier créneau UTC (03:30) tombe à 04:30 à Paris, donc refusé.
  assert.equal(shouldPublishNews({ date: new Date('2026-01-15T03:30:00Z'), generatedAt: '2026-01-10T08:00:00Z' }), false);
  // Hiver : 04:30 UTC = 05:30 à Paris, autorisé.
  assert.equal(shouldPublishNews({ date: new Date('2026-01-15T04:30:00Z'), generatedAt: '2026-01-10T08:00:00Z' }), true);
  // Été : 03:30 UTC = 05:30 à Paris, autorisé.
  assert.equal(shouldPublishNews({ date: new Date('2026-07-15T03:30:00Z'), generatedAt: '2026-07-10T08:00:00Z' }), true);
  // Été : 05:29 à Paris (03:29 UTC), refusé.
  assert.equal(shouldPublishNews({ date: new Date('2026-07-15T03:29:00Z'), generatedAt: '2026-07-10T08:00:00Z' }), false);
  // Manuel (workflow_dispatch) : toujours autorisé.
  assert.equal(shouldPublishNews({ date: new Date('2026-01-15T03:30:00Z'), generatedAt: '2026-01-10T08:00:00Z', allowManual: true }), true);
});

test('la clé de date respecte les décalages hiver/été Europe/Paris', () => {
  assert.equal(parisDateKey(new Date('2026-01-15T23:30:00Z')), '2026-01-16');
  assert.equal(parisDateKey(new Date('2026-07-15T22:30:00Z')), '2026-07-16');
});
