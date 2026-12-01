#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const articlesPool = [
  // Jour 1
  [
    {
      title: "🔫 CS2 : Le nouveau patch change complètement le méta",
      body: "Valve vient de déployer une mise à jour majeure sur CS2. Nouvelles smokes, équilibrage des armes et corrections de bugs.",
      url: "https://insidertricks.fr/news/cs2-patch-meta",
      topic: "FPS"
    },
    {
      title: "🖱️ Top 5 des souris gaming pour les FPS en 2026",
      body: "Logitech, Razer, SteelSeries : on a testé les meilleures souris pour dominer en FPS. Notre classement complet.",
      url: "https://insidertricks.fr/news/top-souris-fps-2026",
      topic: "MATERIEL"
    }
  ],
  // Jour 2
  [
    {
      title: "🏆 Major CS2 : Les équipes qualifiées pour les playoffs",
      body: "Le Major CS2 bat son plein. NaVi, Vitality, FaZe Clan et G2 Esports sont en lice pour le titre mondial.",
      url: "https://insidertricks.fr/news/major-cs2-playoffs",
      topic: "COMPETITION"
    },
    {
      title: "⭐ s1mple revient en compétition : ce qu'on sait",
      body: "Le légendaire joueur ukrainien s1mple serait en discussions avec plusieurs équipes top tier pour un retour.",
      url: "https://insidertricks.fr/news/s1mple-retour",
      topic: "JOUEURS"
    }
  ],
  // Jour 3
  [
    {
      title: "🎮 Call of Duty 2027 : premières infos officielles",
      body: "Activision confirme le prochain opus de Call of Duty. Nouveau moteur graphique, mode Battle Royale entièrement refondu.",
      url: "https://insidertricks.fr/news/cod-2027-infos",
      topic: "JEUX"
    },
    {
      title: "🎯 Warzone : les meilleures armes de la saison actuelle",
      body: "Notre tier list complète des armes Warzone. SMG, AR, sniper : tout sur le méta actuel pour dominer.",
      url: "https://insidertricks.fr/news/warzone-armes-meta",
      topic: "FPS"
    }
  ],
  // Jour 4
  [
    {
      title: "🎧 Test : le casque HyperX Cloud Alpha 2026 vaut-il son prix ?",
      body: "On a testé le nouveau casque HyperX Cloud Alpha pendant 2 semaines. Son de qualité, micro précis, confort optimal.",
      url: "https://insidertricks.fr/news/test-hyperx-cloud-2026",
      topic: "MATERIEL"
    },
    {
      title: "🏅 Valorant Champions 2026 : le programme complet",
      body: "Le tournoi Valorant Champions 2026 se déroulera à Paris. 16 équipes mondiales s'affrontent pour le titre.",
      url: "https://insidertricks.fr/news/valorant-champions-2026",
      topic: "COMPETITION"
    }
  ],
  // Jour 5
  [
    {
      title: "🌟 ZywOo : le meilleur joueur CS2 du monde en 2026 ?",
      body: "Mathieu ZywOo Herbaut continue d'impressionner la scène mondiale. Analyse complète de ses stats et son style de jeu.",
      url: "https://insidertricks.fr/news/zywoo-meilleur-2026",
      topic: "JOUEURS"
    },
    {
      title: "💥 Battlefield 2025 : nouveau mode de jeu dévoilé",
      body: "EA et DICE annoncent un nouveau mode 128 joueurs pour Battlefield. Destruction améliorée et nouvelles cartes.",
      url: "https://insidertricks.fr/news/battlefield-nouveau-mode",
      topic: "FPS"
    }
  ],
  // Jour 6
  [
    {
      title: "🖥️ Meilleurs moniteurs gaming 144Hz en 2026 : notre sélection",
      body: "On a comparé les meilleurs écrans gaming 144Hz et 240Hz du marché. IPS, VA ou TN : lequel choisir pour les FPS ?",
      url: "https://insidertricks.fr/news/moniteurs-gaming-2026",
      topic: "MATERIEL"
    },
    {
      title: "🎮 Apex Legends : la nouvelle légende change tout",
      body: "Respawn Entertainment dévoile la nouvelle légende de la saison. Ses capacités vont bouleverser le méta compétitif.",
      url: "https://insidertricks.fr/news/apex-nouvelle-legende",
      topic: "JEUX"
    }
  ],
  // Jour 7
  [
    {
      title: "🏆 Fnatic remporte l'IEM Cologne 2026 face à NaVi",
      body: "Fnatic s'impose en finale de l'IEM Cologne dans un match épique en 3 maps. Retour au sommet pour la légende britannique.",
      url: "https://insidertricks.fr/news/fnatic-iem-cologne-2026",
      topic: "COMPETITION"
    },
    {
      title: "⌨️ Guide : choisir son clavier mécanique pour le gaming",
      body: "Cherry MX Red, Blue ou Brown ? On t'explique tout sur les switchs mécaniques pour trouver le clavier parfait.",
      url: "https://insidertricks.fr/news/guide-clavier-mecanique",
      topic: "MATERIEL"
    }
  ],
  // Jour 8
  [
    {
      title: "🎯 Valorant : patch 9.0 — tous les changements d'agents",
      body: "Riot Games déploie le patch 9.0 de Valorant. Nerfs, buffs et reworks : voici tout ce qui change pour les agents.",
      url: "https://insidertricks.fr/news/valorant-patch-9",
      topic: "FPS"
    },
    {
      title: "🌍 Rainbow Six Siege : la nouvelle opération dévoilée",
      body: "Ubisoft présente la nouvelle opération de Rainbow Six Siege avec deux nouveaux opérateurs et une map remasterisée.",
      url: "https://insidertricks.fr/news/r6-nouvelle-operation",
      topic: "FPS"
    }
  ],
  // Jour 9
  [
    {
      title: "💻 RTX 5090 vs RX 9900 XTX : le duel des GPU gaming",
      body: "On a comparé les deux monstres du marché GPU. Performances en 4K, ray tracing et rapport qualité/prix analysés.",
      url: "https://insidertricks.fr/news/rtx5090-vs-rx9900",
      topic: "MATERIEL"
    },
    {
      title: "🎮 Overwatch 2 : la saison 15 apporte des changements majeurs",
      body: "Blizzard annonce des changements profonds pour la saison 15 d'Overwatch 2. Nouveau mode de jeu et héros retravaillé.",
      url: "https://insidertricks.fr/news/overwatch2-saison15",
      topic: "JEUX"
    }
  ],
  // Jour 10
  [
    {
      title: "🏅 EWC 2026 : l'Esport World Cup bat tous les records",
      body: "L'Esport World Cup 2026 à Riyad affiche un prize pool record de 60 millions de dollars. Les meilleures équipes mondiales présentes.",
      url: "https://insidertricks.fr/news/ewc-2026-record",
      topic: "COMPETITION"
    },
    {
      title: "🎙️ shroud revient sur Twitch : ses premiers streams analysés",
      body: "Michael shroud Grzesiek est de retour sur Twitch après une longue pause. Ses performances sur CS2 et Valorant impressionnent.",
      url: "https://insidertricks.fr/news/shroud-retour-twitch",
      topic: "JOUEURS"
    }
  ],
  // Jour 11
  [
    {
      title: "🔧 Comment optimiser CS2 pour avoir plus de FPS",
      body: "Guide complet pour booster tes FPS sur CS2. Paramètres graphiques, launch options et config Windows optimale.",
      url: "https://insidertricks.fr/news/optimiser-cs2-fps",
      topic: "FPS"
    },
    {
      title: "🎮 GTA VI : ce qu'on sait sur le mode multijoueur",
      body: "Rockstar Games lève le voile sur GTA Online VI. Nouvelles mécaniques, map étendue et mode compétitif inédit.",
      url: "https://insidertricks.fr/news/gta6-multijoueur",
      topic: "JEUX"
    }
  ],
  // Jour 12
  [
    {
      title: "🎧 Comparatif : les meilleurs DAC/AMP pour gamer en 2026",
      body: "Tu veux le meilleur son possible pour entendre les pas ennemis ? On compare les meilleurs DAC/AMP du marché.",
      url: "https://insidertricks.fr/news/dac-amp-gaming-2026",
      topic: "MATERIEL"
    },
    {
      title: "🏆 NiKo rejoint une nouvelle équipe : les détails",
      body: "Nikola NiKo Kovač quitte G2 Esports et signe dans une nouvelle organisation. Analyse de ce transfert qui secoue la scène.",
      url: "https://insidertricks.fr/news/niko-nouveau-transfert",
      topic: "JOUEURS"
    }
  ],
  // Jour 13
  [
    {
      title: "🎮 Escape from Tarkov : la nouvelle map Arena dévoilée",
      body: "Battlestate Games présente Arena, une nouvelle map compétitive pour Escape from Tarkov. Format 5v5 et ranked intégré.",
      url: "https://insidertricks.fr/news/tarkov-arena-map",
      topic: "FPS"
    },
    {
      title: "📊 Classement mondial FPS 2026 : les meilleurs joueurs",
      body: "Notre classement des 10 meilleurs joueurs FPS du monde en 2026. CS2, Valorant, R6 : qui domine la scène mondiale ?",
      url: "https://insidertricks.fr/news/classement-mondial-fps-2026",
      topic: "COMPETITION"
    }
  ],
  // Jour 14
  [
    {
      title: "🖱️ Guide tapis de souris gaming : grand format ou petit ?",
      body: "Quel tapis de souris choisir pour le gaming compétitif ? On compare les formats, matières et marques du marché.",
      url: "https://insidertricks.fr/news/guide-tapis-souris-gaming",
      topic: "MATERIEL"
    },
    {
      title: "🎮 Hunt Showdown 2 : le FPS extraction qui monte",
      body: "Hunt Showdown 2 s'impose comme le FPS extraction incontournable. Analyse du gameplay, des mécaniques et du méta actuel.",
      url: "https://insidertricks.fr/news/hunt-showdown-2-analyse",
      topic: "FPS"
    }
  ],
];

function generateNews(today = new Date()) {
  const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 86400000);
  const publishedOn = today.toISOString();

  const allArticles = [];
  const todayPool = articlesPool[((dayOfYear - 1) % articlesPool.length + articlesPool.length) % articlesPool.length];
  const extraPool = articlesPool[((dayOfYear) % articlesPool.length + articlesPool.length) % articlesPool.length];
  const todayArticles = [...todayPool, ...extraPool].slice(0, 3);
  todayArticles.forEach((article, i) => allArticles.push({
    ...article,
    dateTimePub: today.toISOString(),
    publishedOn,
  }));

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = yesterday.toISOString();
  const yPool = articlesPool[((dayOfYear - 2) % articlesPool.length + articlesPool.length) % articlesPool.length];
  const yExtraPool = articlesPool[((dayOfYear + 1) % articlesPool.length + articlesPool.length) % articlesPool.length];
  const yesterdayArticles = [...yPool, ...yExtraPool].slice(0, 3);
  yesterdayArticles.forEach((article, i) => allArticles.push({
    ...article,
    dateTimePub: yesterdayIso,
    publishedOn: yesterdayIso,
  }));

  const selectedArticles = allArticles.slice(0, 6);

  if (selectedArticles.length < 3) {
    throw new Error(`Fallback incomplet: ${selectedArticles.length}/6 articles`);
  }

  return {
    articles: selectedArticles.map(article => ({
      ...article,
      image: null,
      summary: article.body,
      content: buildFallbackContent(article),
      review: buildFallbackReview(article),
      categories: [article.topic],
    })),
    generatedAt: publishedOn,
  };
}

function buildFallbackContent(article) {
  const topicParagraphs = {
    FPS: [
      `Cette actualité concerne directement les joueurs de FPS, qui suivent de près les changements susceptibles de modifier leurs habitudes de jeu. Derrière l'annonce, ce sont surtout le rythme des parties, la précision et les choix de stratégie qui peuvent évoluer.`,
      `Pour les joueurs réguliers, le plus important sera d'observer les effets concrets en match. Une modification annoncée comme secondaire peut changer la valeur d'une arme, d'une position ou d'une routine d'entraînement. Il faudra donc prendre le temps de tester avant de modifier définitivement ses réglages.`,
      `Dans un environnement compétitif, l'adaptation fera la différence. Les équipes et les joueurs qui analyseront rapidement les changements pourront ajuster leur équipement, leurs déplacements et leur communication. Les prochains jours permettront de distinguer l'effet de nouveauté d'un véritable changement de méta.`,
      `Notre rédaction suivra l'évolution du sujet et les retours de la communauté. En attendant, cette actualité mérite d'être surveillée par tous ceux qui veulent rester performants sans suivre aveuglément les premières réactions publiées en ligne.`,
    ],
    COMPETITION: [
      `Cette actualité s'inscrit dans une scène esport où chaque résultat peut modifier l'équilibre entre les équipes. Les performances ne dépendent pas seulement du talent individuel : préparation, choix tactiques et capacité à garder son calme pèsent également lourd dans les moments décisifs.`,
      `L'intérêt de ce rendez-vous réside aussi dans les détails. Une carte bien préparée, une adaptation rapide ou une lecture différente de l'adversaire peuvent faire basculer une rencontre. C'est souvent dans ces ajustements que se construit une victoire durable.`,
      `Pour les spectateurs, les prochaines confrontations permettront de vérifier si la tendance actuelle se confirme. Pour les joueurs amateurs, ces matchs offrent aussi des exemples utiles de communication, de placement et de gestion des rounds sous pression.`,
      `La suite de la compétition sera donc déterminante. Les résultats à venir donneront une image plus précise du niveau réel des participants et de leur capacité à répondre lorsque leurs adversaires auront eu le temps d'étudier leurs habitudes.`,
    ],
    JOUEURS: [
      `Cette actualité met en lumière un joueur dont les choix peuvent avoir des conséquences sur toute une équipe. Dans l'esport moderne, une carrière se construit autant sur les performances que sur la compatibilité avec un projet, un encadrement et une méthode de travail.`,
      `Le changement évoqué devra être observé sur la durée. Les premières apparitions attirent naturellement l'attention, mais c'est la régularité en match officiel qui permettra de juger l'efficacité de cette nouvelle étape.`,
      `Au-delà du résultat immédiat, cette situation rappelle l'importance de la préparation et de la confiance. Un joueur performant doit pouvoir retrouver ses automatismes tout en s'intégrant aux habitudes de ses nouveaux partenaires.`,
      `Les prochains matchs apporteront les réponses les plus fiables. Notre analyse se concentrera sur le rôle réellement occupé, les décisions prises en jeu et l'impact du joueur sur la dynamique collective.`,
    ],
  };
  const paragraphs = topicParagraphs[article.topic] || topicParagraphs.FPS;
  return [article.body, ...paragraphs].join('\n\n');
}

function buildFallbackReview(article) {
  return `Notre avis : ${article.title.replace(/^\S+\s*/, '')} mérite d'être suivi, mais il faudra attendre davantage de données avant de tirer des conclusions définitives.`;
}

const NEWS_TARGETS = [
  path.join(__dirname, '..', 'public', 'news.json'),
  path.join(__dirname, '..', 'docs', 'news.json'),
  path.join(__dirname, '..', 'news.json'),
];

const ARCHIVE_TARGETS = [
  path.join(__dirname, '..', 'public', 'news-archives.json'),
  path.join(__dirname, '..', 'docs', 'news-archives.json'),
  path.join(__dirname, '..', 'news-archives.json'),
];

function readJson(file, fallback) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.warn(`⚠️  Lecture impossible de ${file}: ${error.message}`);
  }
  return fallback;
}

function archiveOldNews(freshArticles) {
  const previous = readJson(NEWS_TARGETS[0], { articles: [] });
  const previousArticles = Array.isArray(previous.articles) ? previous.articles : [];
  const freshUrls = new Set(freshArticles.map(a => a.url));
  const previousPublishedOn = previous.generatedAt || new Date().toISOString();
  const droppedFromHome = previousArticles
    .filter(a => !freshUrls.has(a.url))
    .map(article => ({ ...article, publishedOn: article.publishedOn || previousPublishedOn }));
  if (droppedFromHome.length === 0) return;

  const archive = readJson(ARCHIVE_TARGETS[0], { articles: [] });
  const archiveArticles = Array.isArray(archive.articles) ? archive.articles : [];
  const existingUrls = new Set(archiveArticles.map(a => a.url));
  const newlyArchived = droppedFromHome.filter(a => !existingUrls.has(a.url));
  const merged = [...newlyArchived, ...archiveArticles].slice(0, 100);
  const output = { articles: merged, generatedAt: new Date().toISOString() };
  for (const target of ARCHIVE_TARGETS) {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(target, JSON.stringify(output, null, 2), 'utf8');
  }
  console.log(`🗄️  ${newlyArchived.length} news archivée(s)`);
}

function saveNews(data) {
  for (const target of NEWS_TARGETS) {
    const dir = path.dirname(target);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf8');
    console.log(`✅ Saved to: ${target}`);
  }
}
  if (process.env.ALLOW_FAKE_NEWS !== 'true') {
    console.error('generate-news.cjs : contenu fictif desactive.');
    process.exit(0);
  }
const sleep = ms => new Promise(r => setTimeout(r, ms));

function parisDay(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

function readJsonSafe(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return fallback; }
}

// Ecarte les fausses news de generate-news.cjs et les anciennes images Unsplash
function isStoredArticleUsable(a) {
  return Boolean(a && a.url && a.image)
    && !/insidertricks\.fr\/news\//i.test(a.url)
    && !/images\.unsplash\.com/i.test(a.image);
}

function publishedTime(a) {
  const t = new Date(a.publishedOn || a.dateTimePub || 0).getTime();
  return Number.isNaN(t) ? 0 : t;
}

// La veille = les vraies news deja publiees avant aujourd'hui (jamais retirees au hasard)
function loadYesterday(publicPath, todayKey) {
  const current = readJsonSafe(path.join(publicPath, 'news.json'), { articles: [] });
  const archives = readJsonSafe(path.join(publicPath, 'news-archives.json'), { articles: [] });
  const pool = [...(current.articles || []), ...(archives.articles || [])]
    .filter(isStoredArticleUsable)
    .filter(a => parisDay(a.publishedOn || a.dateTimePub) !== todayKey)
    .sort((a, b) => publishedTime(b) - publishedTime(a));
  const out = [];
  const urls = new Set();
  const images = new Set();
  for (const a of pool) {
    if (urls.has(a.url) || images.has(a.image)) continue;
    urls.add(a.url); images.add(a.image); out.push(a);
    if (out.length >= MAX_YESTERDAY) break;
  }
  return out;
}

// Image de LA news : 1) image de l'article, 2) og:image de sa page, 3) visuel officiel du jeu.
// Jamais d'image au hasard, jamais deux fois la meme image.
async function resolveImage(article, usedImages) {
  const usable = async url => Boolean(url) && isRealImage(url) && !usedImages.has(url) && await isImageReachable(url);
  if (await usable(article.image)) return article.image;
  if (isExternalUrl(article.url)) {
    const og = await fetchOgImage(article.url);
    if (await usable(og)) return og;
  }
  const official = findOfficialImage(article.title);
  if (await usable(official)) return official;
  return null;
}

async function pickArticles(candidates, limit, usedImages, usedUrls, useAI) {
  const picked = [];
  for (const candidate of candidates) {
    if (picked.length >= limit) break;
    const url = candidate.url || candidate.link;
    if (!url || usedUrls.has(url)) continue;

    const image = await resolveImage(candidate, usedImages);
    if (!image) { console.log('   Pas d\'image fiable, news ignoree : ' + String(candidate.title || '').substring(0, 50)); continue; }

    const rawText = `${candidate.title || ''} ${candidate.description || candidate.content || ''}`;
    let article = null;
    if (useAI) { article = await rewriteArticleWithAI({ ...candidate, image }); await sleep(800); }
    if (!article && isLikelyFrench(rawText)) {
      article = transformArticle({ ...candidate, image }, categorizeArticle(candidate.title || '', candidate.description || ''));
    }
    if (!article) { console.log('   Pas de version francaise fiable, news ignoree : ' + String(candidate.title || '').substring(0, 50)); continue; }

    article.image = image;
    usedImages.add(image);
    usedUrls.add(url);
    picked.push(article);
  }
  return picked;
}

async function publish(todayArticles, yesterdayArticles = []) {
  const publicPath = path.join(__dirname, '..', 'public');
  const now = new Date().toISOString();
  const today = todayArticles.slice(0, MAX_NEWS).map(a => ({ ...a, publishedOn: now }));
  const yesterday = yesterdayArticles.slice(0, MAX_YESTERDAY);
  const output = { articles: [...today, ...yesterday], generatedAt: now };

  // Ce qui sort de la page d'accueil part en archives
  const keep = new Set(output.articles.map(a => a.url));
  const previous = readJsonSafe(path.join(publicPath, 'news.json'), { articles: [] });
  const archivePath = path.join(publicPath, 'news-archives.json');
  const archives = readJsonSafe(archivePath, { articles: [] });
  const known = new Set(archives.articles.map(a => a.url));
  const dropped = (previous.articles || []).filter(a => a.url && !/insidertricks\.fr\/news\//i.test(a.url) && !keep.has(a.url) && !known.has(a.url));
  archives.articles = [...dropped, ...archives.articles].slice(0, 100);
  fs.writeFileSync(archivePath, JSON.stringify(archives, null, 2), 'utf-8');

  fs.writeFileSync(path.join(publicPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');
  const docsPath = path.join(__dirname, '..', 'docs');
  if (fs.existsSync(docsPath)) fs.writeFileSync(path.join(docsPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');

  console.log(`\n=== ${today.length} news aujourd'hui + ${yesterday.length} news hier ===`);
  today.forEach((a, i) => console.log(`Aujourd'hui ${i + 1}. [${a.topic}] ${a.title.substring(0, 60)}`));
  yesterday.forEach((a, i) => console.log(`Hier ${i + 1}. ${String(a.title).substring(0, 60)}`));
}
  console.log('📰 Generating daily gaming news...');
  try {
    const newsData = generateNews();
    archiveOldNews(newsData.articles);
    saveNews(newsData);
    console.log(`\n✅ ${newsData.articles.length} articles générés`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
  if (process.env.ALLOW_FAKE_NEWS !== 'true') {
    console.error('generate-news.cjs : contenu fictif desactive.');
    process.exit(0);
  }

module.exports = { articlesPool, generateNews, buildFallbackContent, buildFallbackReview, main };
