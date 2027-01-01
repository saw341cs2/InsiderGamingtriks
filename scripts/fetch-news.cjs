const fs = require('fs');
const path = require('path');
const { OFFICIAL_IMAGES, findOfficialImage } = require('./image-overrides.cjs');

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// 3 news du jour + 3 news de la veille = 6 au total.
const MAX_NEWS = 3;
const MAX_YESTERDAY = 3;
const MAX_SOURCE_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_AI_ATTEMPTS = MAX_NEWS * 2;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// =====================================================================
// IMAGES : chaque news garde l'image de SON article. Jamais d'image au hasard.
// Ordre : image de l'article > og:image de sa page > visuel officiel du jeu.
// Si rien de fiable : la news est ignorée.
// =====================================================================

// Images à écarter : logos, icônes, avatars, images par défaut...
const BAD_IMAGE = /logo|favicon|avatar|placeholder|default[-_.]|sprite|gravatar|news\.google|googleusercontent|vlr\.gg\/img\/vlr\/card\.png|\.svg(\?|$)/i;
const OFFICIAL_IMAGE_URLS = new Set(OFFICIAL_IMAGES.map(({ image }) => image));

// Vraie image d'article = lien http(s) qui n'est ni un logo ni une image générique
function isRealImage(url) {
  return typeof url === 'string'
    && /^https?:\/\//i.test(url)
    && (!/steamstatic\.com/i.test(url) || OFFICIAL_IMAGE_URLS.has(url))
    && !/images\.unsplash\.com/i.test(url)
    && !BAD_IMAGE.test(url);
}

// Conservé pour compatibilité (tests) : applique un visuel officiel s'il existe.
function applyOfficialImages(articles) {
  const seen = new Set();
  return articles.map(article => {
    const official = findOfficialImage(article.title);
    if (!official) return article;
    if (seen.has(official)) return article;
    seen.add(official);
    return { ...article, image: official, imageCredit: null };
  });
}

function fixImages(articles) {
  return articles.map(article => {
    if (isRealImage(article.image)) return article;
    return { ...article, image: null, imageCredit: null };
  });
}

// Une image dupliquée ne prouve pas qu'elle illustre plusieurs articles.
function dedupeImages(articles) {
  const seen = new Set();
  return articles.map(article => {
    if (!isRealImage(article.image) || !seen.has(article.image)) {
      if (isRealImage(article.image)) seen.add(article.image);
      return article;
    }
    return { ...article, image: null, imageCredit: null };
  });
}

// Image officielle de l'article : balise <meta property="og:image"> de sa page
function extractOgImage(html, baseUrl) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  const found = {};
  for (const tag of tags) {
    const key = (tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const content = (tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (!key || !content) continue;
    const k = key.toLowerCase();
    if (!found[k]) found[k] = content;
  }
  const raw = found['og:image'] || found['og:image:secure_url'] || found['og:image:url'] || found['twitter:image'] || found['twitter:image:src'];
  if (!raw) return null;
  try {
    const absolute = new URL(decodeHTMLEntities(raw.trim()), baseUrl).href;
    return /^https?:\/\//i.test(absolute) ? absolute : null;
  } catch { return null; }
}

async function fetchOgImage(pageUrl) {
  try {
    const res = await fetch(pageUrl, {
      headers: { 'User-Agent': USER_AGENT, 'Accept': 'text/html,application/xhtml+xml' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400000);
    return extractOgImage(html, res.url || pageUrl);
  } catch { return null; }
}

function isExternalUrl(url) {
  return /^https?:\/\//i.test(url || '') && !/insidertricks\.fr/i.test(url);
}

async function enrichWithOfficialImages(articles) {
  const out = [];
  for (const article of articles) {
    let current = article;
    if (isRealImage(article.image)) {
      out.push(current);
      continue;
    }
    if (isExternalUrl(article.url)) {
      const og = await fetchOgImage(article.url);
      if (og && isRealImage(og)) {
        current = { ...article, image: og, imageCredit: null };
        console.log(`   Image officielle trouvee : ${String(article.title || '').substring(0, 45)}`);
      } else {
        console.log(`   Pas d'image officielle : ${String(article.title || '').substring(0, 45)}`);
      }
    }
    out.push(current);
  }
  return out;
}

// Vérifie qu'une image charge réellement (HTTP 200 + type image).
async function isImageReachable(url) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': USER_AGENT, 'Range': 'bytes=0-255' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return false;
    const contentType = String(res.headers.get('content-type') || '');
    if (contentType && !contentType.startsWith('image/')) return false;
    return true;
  } catch { return false; }
}

// Écarte les images cassées : image source d'abord, puis og:image de l'article.
async function removeBrokenImages(articles) {
  const out = [];
  for (const article of articles) {
    if (!isRealImage(article.image)) { out.push(article); continue; }
    if (await isImageReachable(article.image)) { out.push(article); continue; }
    let replacement = null;
    if (isExternalUrl(article.url)) {
      replacement = await fetchOgImage(article.url);
      if (replacement && !(await isImageReachable(replacement))) replacement = null;
    }
    if (replacement) {
      out.push({ ...article, image: replacement, imageCredit: null });
    } else {
      out.push({ ...article, image: null, imageCredit: null });
    }
  }
  return out;
}

// Trouve LA bonne image d'une news, jamais déjà utilisée (aujourd'hui ou hier).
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

// =====================================================================
// RÉÉCRITURE EN FRANÇAIS (IA)
// =====================================================================

const AI_SYSTEM_PROMPT = `Tu es un journaliste gaming pour Insider Gaming Tricks, site français spécialisé dans les FPS.
Réécris l'article source en français, de façon originale, style dynamique gaming.
N'invente AUCUN fait : n'utilise que les informations données dans le titre et la description.
Réponds UNIQUEMENT avec un objet JSON valide (sans balises markdown) :
{"title":"Titre accrocheur","summary":"Résumé en 2 phrases.","content":"Article d'au moins 80 mots, sans inventer de faits.","review":"Notre avis en une phrase d'au moins 8 mots.","categories":["FPS"]}
Catégories autorisées : FPS, COMPETITION, JOUEURS, JEUX, ESPORT. Choisis-en une seule.
Refuse les tests de matériel, les sujets cinéma/people et les jeux qui n'ont jamais été publiés. Le sujet doit concerner directement un jeu vidéo existant, ses joueurs ou une compétition.
N'ajoute aucun fait absent de la source. Distingue clairement l'analyse des faits.
INTERDIT : copier-coller, phrases anglaises (sauf noms propres).`;

const ALLOWED_NEWS_TOPICS = new Set(['FPS', 'COMPETITION', 'JOUEURS', 'JEUX', 'ESPORT']);

const countWords = text => (String(text || '').match(/\S+/g) || []).length;
// Les modèles d'IA séparent souvent les paragraphes par un simple saut de
// ligne (\n) au lieu d'une ligne vide (\n\n) : on compte donc les lignes.
const countParagraphs = content =>
  String(content || '').split(/\n+/).filter(paragraph => paragraph.trim()).length;

function hasCompleteEditorialArticle(article) {
  if (typeof article?.content !== 'string' || typeof article?.review !== 'string') return false;
  const categories = [
    ...(Array.isArray(article.categories) ? article.categories : []),
    ...(typeof article.topic === 'string' ? [article.topic] : []),
  ];
  if (categories.some(category => !ALLOWED_NEWS_TOPICS.has(String(category).toUpperCase()))) return false;

  // Le nombre de paragraphes n'est PAS exigé : les modèles écrivent souvent
  // tout le texte en un bloc. La longueur du contenu et de « Notre avis »
  // suffisent à garantir un article substance.
  const content = article.content.trim();
  return countWords(content) >= 70 && countWords(article.review) >= 8;
}

// Découpe un texte continu en paragraphes lisibles (2 à 3 phrases chacun),
// pour un affichage soigné sur la page de l'article.
function formatContentIntoParagraphs(content) {
  const text = String(content || '').replace(/\r\n/g, '\n').trim();
  if (!text) return '';
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [text];
  const paragraphs = [];
  for (let i = 0; i < sentences.length; i += 3) {
    paragraphs.push(sentences.slice(i, i + 3).join(' ').trim());
  }
  return paragraphs.filter(Boolean).join('\n\n');
}

function canPublishNews(articles) {
  return Array.isArray(articles)
    && articles.length > 0
    && articles.length <= MAX_NEWS
    && articles.every(hasCompleteEditorialArticle);
}

function parseAIJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) { try { return JSON.parse(match[0]); } catch {} }
  return null;
}

const COMMON_FRENCH_WORDS = new Set([
  'le', 'la', 'les', 'des', 'une', 'un', 'est', 'et', 'avec', 'pour', 'dans',
  'que', 'qui', 'du', 'au', 'aux', 'plus', 'sur', 'ce', 'cette', 'ces', 'notre',
  'votre', 'son', 'ses', 'être', 'après', 'mais', 'sans', 'entre', 'joueurs',
  'actualité', 'nouvelle', 'annonce', 'selon', 'leurs',
]);
const COMMON_ENGLISH_WORDS = new Set([
  'the', 'and', 'after', 'while', 'that', 'they', 'have', 'will', 'with', 'from',
  'into', 'this', 'are', 'was', 'were', 'more', 'than', 'for', 'not', 'how',
  'what', 'when', 'its', 'their', 'back', 'needs', 'evolve', 'decide', 'pledging',
  'bring', 'announcing', 'changes', 'developing', 'read',
]);

function isLikelyFrench(text) {
  const words = (text || '').toLocaleLowerCase('fr-FR').match(/[a-zàâçéèêëîïôûùüÿœæ]+/g) || [];
  if (words.length < 8) return false;
  const frenchCount = words.filter(word => COMMON_FRENCH_WORDS.has(word)).length;
  const englishCount = words.filter(word => COMMON_ENGLISH_WORDS.has(word)).length;
  return frenchCount >= 3 && englishCount <= Math.max(1, frenchCount * 0.35);
}

const MISTRAL_DISABLED = { reason: null };

async function callMistral(prompt, systemPrompt = AI_SYSTEM_PROMPT) {
  const key = process.env.MISTRAL_API_KEY;
  if (!key) return null;
  if (MISTRAL_DISABLED.reason) return null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let res;
    try {
      res = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({ model: 'mistral-small-latest', messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }], temperature: 0.7, max_tokens: 1200, response_format: { type: 'json_object' } }),
        signal: AbortSignal.timeout(25000),
      });
    } catch (error) {
      console.warn(`   Erreur reseau Mistral (${error.name || 'inconnue'})`);
      return null;
    }
    if (res.status === 402) {
      MISTRAL_DISABLED.reason = 'credits epuises (HTTP 402)';
      console.warn('   Mistral : credits epuises (HTTP 402), Mistral est ignore pour ce run.');
      return null;
    }
    if (res.status === 429) { await sleep(attempt * 5000); continue; }
    if (!res.ok) {
      console.warn(`   Mistral HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content;
  }
  return null;
}

async function callGemini(prompt, systemPrompt = AI_SYSTEM_PROMPT) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const models = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt + '\n\n' + prompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 1400,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal: AbortSignal.timeout(60000),
        });
        if (res.status === 404) {
          console.warn(`   Gemini HTTP 404 (${model}), essai du modele suivant`);
          break;
        }
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          const detail = (await res.text().catch(() => '')).slice(0, 200);
          console.warn(`   Gemini HTTP ${res.status} (${model}) : cle API refusee ou requete invalide. ${detail}`);
          return null;
        }
        if (res.status === 429 || res.status === 503) {
          console.warn(`   Gemini HTTP ${res.status} (${model}), tentative ${attempt}/3`);
          await sleep(attempt * 5000);
          continue;
        }
        if (!res.ok) {
          console.warn(`   Gemini HTTP ${res.status} (${model})`);
          return null;
        }
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map(part => part.text).filter(Boolean).join('');
        if (text) { console.log(`   Gemini OK (${model})`); return text; }
        console.warn(`   Gemini reponse vide (${model})`);
        break;
      } catch (error) {
        console.warn(`   Erreur reseau Gemini (${model}, ${error.name || 'inconnue'}), tentative ${attempt}/3`);
        if (attempt === 3) break;
        await sleep(5000);
      }
    }
  }
  return null;
}

async function callOllama(prompt, systemPrompt = AI_SYSTEM_PROMPT) {
  const model = process.env.OLLAMA_MODEL;
  if (!model) return null;
  const host = (process.env.OLLAMA_HOST || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  let res;
  try {
    res = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        format: 'json',
        stream: false,
        // 700 tokens suffisent pour titre + résumé + ~100 mots + avis :
        // réponses plus rapides, moins de timeouts.
        options: { temperature: 0.3, num_predict: 700 },
      }),
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    console.warn(`   Erreur reseau Ollama (${error.name || 'inconnue'})`);
    return null;
  }
  if (!res.ok) {
    console.warn(`   Ollama HTTP ${res.status}`);
    return null;
  }
  const data = await res.json();
  const text = data.message?.content;
  if (text) {
    console.log(`   Ollama OK (${model})`);
    return text;
  }
  console.warn(`   Ollama reponse vide (${model})`);
  return null;
}

// Secours de traduction : la sortie conserve le format éditorial complet.
const TRANSLATE_SYSTEM_PROMPT = `Tu es un journaliste gaming pour Insider Gaming Tricks, site français.
Traduis en français de façon naturelle sans inventer de faits.
Réponds UNIQUEMENT avec un objet JSON valide (sans balises markdown) :
{"title":"titre traduit","summary":"Résumé en 2 ou 3 phrases.","content":"Article en au moins 4 paragraphes distincts et 100 mots.","review":"Notre avis argumenté en 1 ou 2 phrases.","categories":["FPS"]}
N'ajoute aucun fait absent de la source. Distingue clairement l'analyse des faits.
INTERDIT : anglais (sauf noms propres).`;

const EXPAND_SYSTEM_PROMPT = `Tu es un journaliste gaming pour Insider Gaming Tricks, site français.
Développe un article en français de façon originale et claire, sans inventer de faits.
Réponds UNIQUEMENT avec un objet JSON valide (sans balises markdown) :
{"content":"Article développé en au moins 100 mots","review":"Notre avis en une phrase d'au moins 8 mots"}.`;

async function rewriteArticleWithAI(article) {
  const prompt = `Réécris cet article en français :
TITRE : ${article.title || ''}
DESCRIPTION : ${(article.description || article.content || article.body || '').substring(0, 1500)}`;
  const localModel = Boolean(process.env.OLLAMA_MODEL);
  let raw = localModel
    ? await callOllama(prompt)
    : (await callMistral(prompt)) || (await callGemini(prompt));
  let mode = localModel ? 'modele local' : 'reecriture';

  if (!raw && !localModel) {
    const simplePrompt = `Traduis en français :
TITRE : ${article.title || ''}
DESCRIPTION : ${(article.description || article.content || article.body || '').substring(0, 1500)}`;
    raw = (await callMistral(simplePrompt, TRANSLATE_SYSTEM_PROMPT)) || (await callGemini(simplePrompt, TRANSLATE_SYSTEM_PROMPT));
    mode = 'traduction simple';
  }
  if (!raw) {
    console.warn(`   Aucune reponse IA (cle absente, refusee ou erreur reseau) : ${article.title || ''}`.substring(0, 100));
    return null;
  }
  const parsed = parseAIJson(raw);
  if (!parsed?.title || !parsed?.summary) {
    console.warn(`   Article IA incomplet (${mode}) : titre ou resume manquant, titre : ${String(article.title || '').substring(0, 80)}`);
    return null;
  }
  // Normalisation tolérante : catégories hors liste => JEUX, « Notre avis »
  // trop court => résumé de l'article (évite de rejeter un bon article).
  const content = typeof parsed.content === 'string'
    ? formatContentIntoParagraphs(parsed.content)
    : '';
  const summary = String(parsed.summary).trim();
  let review = typeof parsed.review === 'string' ? parsed.review.trim() : '';
  if (countWords(review) < 8 && countWords(summary) >= 8) review = summary;
  const allowedCats = (Array.isArray(parsed.categories) ? parsed.categories : [])
    .map(category => String(category).toUpperCase())
    .filter(category => ALLOWED_NEWS_TOPICS.has(category));
  const categories = allowedCats.length ? allowedCats : ['JEUX'];
  const candidate = { title: parsed.title, summary, content, review, categories, topic: categories[0] };

  // Si le modèle écrit un texte trop court, on lui demande de l'étendre
  // une seule fois au lieu de rejeter l'article d'emblée.
  if (countWords(candidate.content) < 70) {
    const expandPrompt = `Développe cet article en français en au moins 100 mots, sans inventer de faits :
TITRE : ${candidate.title}
RÉSUMÉ : ${candidate.summary}`;
    const expandRaw = localModel
      ? await callOllama(expandPrompt, EXPAND_SYSTEM_PROMPT)
      : ((await callMistral(expandPrompt, EXPAND_SYSTEM_PROMPT)) || (await callGemini(expandPrompt, EXPAND_SYSTEM_PROMPT)));
    const expandParsed = parseAIJson(expandRaw);
    if (expandParsed?.content) {
      const expanded = formatContentIntoParagraphs(expandParsed.content);
      if (countWords(expanded) > countWords(candidate.content)) {
        candidate.content = expanded;
        console.log(`  Texte étendu par l'IA (${countWords(expanded)} mots).`);
      }
    }
    if (expandParsed?.review && countWords(expandParsed.review) >= 8) {
      candidate.review = String(expandParsed.review).trim();
    }
  }

  // Dernier repli : si « Notre avis » reste trop court, on utilise le
  // début du contenu pour ne pas rejeter un article par ailleurs valide.
  if (countWords(candidate.review) < 8) {
    const fallbackReview = candidate.content.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').trim();
    if (countWords(fallbackReview) >= 8) candidate.review = fallbackReview;
  }

  const rewrittenText = `${candidate.title} ${candidate.summary} ${candidate.content}`;
  if (!hasCompleteEditorialArticle(candidate)) {
    console.warn(`   Article IA incomplet (${mode}) : paras=${countParagraphs(candidate.content)} mots=${countWords(candidate.content)} avis=${countWords(candidate.review)} cats=${JSON.stringify(categories)} titre=${String(article.title || '').substring(0, 60)}`);
    return null;
  }
  if (!isLikelyFrench(rewrittenText)) {
    console.warn(`   Reponse IA non francaise (${mode}) : ${parsed.title}`.substring(0, 140));
    return null;
  }
  return {
    title: candidate.title,
    summary: candidate.summary,
    content: candidate.content,
    review: candidate.review,
    categories: candidate.categories,
    topic: candidate.topic,
    url: article.url || '#',
    image: isRealImage(article.image) ? article.image : null,
    dateTimePub: article.publishedAt || article.dateTimePub || new Date().toISOString(),
    source: 'InsiderGamingtriks',
    originalSource: article.source || '',
  };
}

// =====================================================================
// CATÉGORIES, FILTRE FPS
// =====================================================================

const TOPICS = {
  fps: ['fps', 'shooter', 'call of duty', 'valorant', 'counter-strike', 'cs2', 'battlefield', 'halo', 'warzone', 'apex', 'aim', 'headshot', 'recoil', 'crosshair', 'fps boost', 'optimisation'],
  competition: ['esport', 'tournoi', 'competition', 'league of legends', 'csgo', 'dota', 'equipe', 'team', 'championnat', 'ranking', 'pro player', 'strategie', 'tactique'],
  materiel: ['souris', 'clavier', 'casque', 'écran', 'moniteur', 'gpu', 'cpu', 'carte graphique', 'processeur', 'pc gamer', 'setup', 'périphérique', 'hardware', '144hz', 'performance'],
  gamers: ['streamer', 'joueur', 'pro player', 'twitch', 'youtube gaming', 'gamer', 'influenceur', 'community', 'discord'],
  jeux: ['jeu video', 'jeu', 'game', 'sortie', 'release', 'test', 'review', 'gaming', 'playstation', 'xbox', 'nintendo', 'patch', 'update', 'gameplay', 'astuce', 'trick', 'guide', 'nouveaute'],
};

// Un mot-clé doit apparaître comme mot entier (pas à l'intérieur d'un autre mot).
function keywordMatches(text, keyword) {
  return new RegExp(`\\b${escapeRegExp(keyword)}\\b`, 'i').test(text);
}

function categorizeArticle(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  for (const topic of TOPICS.fps) { if (keywordMatches(text, topic)) return 'fps'; }
  for (const topic of TOPICS.competition) { if (keywordMatches(text, topic)) return 'competition'; }
  for (const topic of TOPICS.materiel) { if (keywordMatches(text, topic)) return 'materiel'; }
  for (const topic of TOPICS.gamers) { if (keywordMatches(text, topic)) return 'gamers'; }
  for (const topic of TOPICS.jeux) { if (keywordMatches(text, topic)) return 'jeux'; }
  return 'jeux';
}

// Remplace les codes HTML (&amp; &quot; &#39; etc.) par les vrais caractères.
// Le caractère esperluette est construit à part (AMP) pour résister aux copier-coller.
const AMP = '&';
function decodeHTMLEntities(text) {
  if (!text) return '';
  return String(text)
    .replace(new RegExp(AMP + 'nbsp;', 'g'), ' ')
    .replace(new RegExp(AMP + '#39;', 'g'), "'")
    .replace(new RegExp(AMP + 'quot;', 'g'), '"')
    .replace(new RegExp(AMP + 'lt;', 'g'), '<')
    .replace(new RegExp(AMP + 'gt;', 'g'), '>')
    .replace(new RegExp(AMP + 'amp;', 'g'), AMP)
    .replace(new RegExp(AMP + '(rsquo|lsquo|ldquo|rdquo|hellip|mdash|ndash|oelig|eacute|egrave|agrave|ccedil|uuml|euml|auml|ouml);', 'g'), (m, name) => ({
      rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201C', rdquo: '\u201D',
      hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', oelig: '\u0153',
      eacute: '\u00E9', egrave: '\u00E8', agrave: '\u00E0', ccedil: '\u00E7',
      uuml: '\u00FC', euml: '\u00EB', auml: '\u00E4', ouml: '\u00F6',
    }[name] || m))
    .replace(new RegExp(AMP + '#([0-9]+);', 'g'), (m, code) => {
      const codePoint = Number(code);
      return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : m;
    });
}

function transformArticle(article, topic, index = 0) {
  const title = decodeHTMLEntities(article.title || '').trim();
  let body = decodeHTMLEntities((article.description || article.content || article.summary || '').replace(/<[^>]*>/g, '').trim());
  // Certains flux préfixent le texte par le nom de la source : on le retire.
  const sourceName = String(article.source || '').trim();
  if (sourceName) {
    const sourcePattern = new RegExp('^' + escapeRegExp(sourceName) + '\\s*[\\n:|-]*\\s*', 'i');
    body = body.replace(sourcePattern, '').trim();
  }
  if (!body) body = title;
  if (body.length > 1600) body = body.substring(0, 1597) + '...';

  const image = isRealImage(article.image) ? article.image : null;

  return {
    title,
    body,
    url: article.url || article.link || '#',
    image,
    dateTimePub: article.publishedAt || article.dateTimePub || new Date().toISOString(),
    source: 'InsiderGamingtriks',
    originalSource: article.source || '',
    topic: String(topic).toUpperCase(),
  };
}

const FPS_KEYWORDS = [
  'cs2', 'cs:go', 'counter-strike', 'valorant', 'warzone', 'call of duty', 'black ops',
  'battlefield', 'apex legends', 'halo infinite', 'halo', 'overwatch', 'rainbow six siege',
  'r6 siege', 'hunt showdown', 'escape from tarkov', 'delta force', 'xdefiant', 'the finals',
  'doom eternal', 'doom: the dark ages', 'doom 2016', 'quake', 'destiny 2', 'tarkov',
  'vct', 'faceit', 'blast premier', 'iem',
  'marvel rivals', 'arc raiders', 'jeu de tir', 'tir à la première personne',
];

const EXCLUDE_KEYWORDS = [
  'nba', 'fifa', 'football', 'pokemon', 'nintendo', 'mario', 'zelda', 'persona', 'final fantasy', 'dragon quest',
  'mobile game', 'candy crush', 'clash of clans', 'minecraft', 'roblox', 'the sims', 'civilization',
  'openai', 'chatgpt', 'ai model', 'machine learning',
  'mlbb', 'mobile legends', 'free fire', 'pubg mobile',
];

const HARDWARE_KEYWORDS = [
  'souris', 'clavier', 'casque', 'écran', 'ecran', 'moniteur', 'gpu', 'cpu',
  'carte graphique', 'processeur', 'périphérique', 'peripherique', 'hardware',
  '144hz', '240hz', 'ssd',
];

const NON_GAMING_KEYWORDS = [
  'openai', 'chatgpt', 'ai model', 'machine learning', 'iphone', 'android',
  'smartphone', 'film', 'cinéma', 'cinema', 'série', 'serie tv', 'netflix',
  'crypto', 'bitcoin',
];

const NON_CURRENT_GAME_KEYWORDS = [
  'jamais vu le jour', "n'a jamais vu le jour", 'n’a jamais vu le jour',
  'aurait dû être un jeu', 'aurait du etre un jeu',
];

function isHardwareArticle(title) {
  return HARDWARE_KEYWORDS.some(keyword => keywordMatches(String(title || '').toLowerCase(), keyword));
}

function isOffTopicArticle(title, description) {
  const text = `${title} ${description || ''}`.toLowerCase();
  return NON_GAMING_KEYWORDS.some(keyword => keywordMatches(text, keyword))
    || NON_CURRENT_GAME_KEYWORDS.some(keyword => keywordMatches(text, keyword));
}

function isFpsArticle(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (EXCLUDE_KEYWORDS.some(kw => keywordMatches(text, kw))
    || isHardwareArticle(title)
    || isOffTopicArticle(title, description)) return false;
  return FPS_KEYWORDS.some(kw => keywordMatches(text, kw));
}

const GAMING_KEYWORDS = [
  'jeu', 'jeux', 'gaming', 'gamer', 'console', 'playstation', 'ps5', 'xbox',
  'nintendo', 'switch', 'steam', 'epic games', 'sortie', 'patch', 'mise à jour',
  'dlc', 'extension', 'trailer', 'bande-annonce', 'gameplay', 'esport', 'e-sport',
  'tournoi', 'remake', 'remaster', 'saison', 'season', 'battle pass', 'studio',
  'développeur', 'test', 'preview', 'clair obscur', 'annonce',
  'démo', 'early access', 'fps', 'shooter', 'mmorpg', 'rpg',
];

// Articles gaming francophones hors FPS : ils complètent le lot si nécessaire.
function isFrenchGamingArticle(title, description) {
  const text = `${title} ${description || ''}`.toLowerCase();
  if (isHardwareArticle(title) || isOffTopicArticle(title, description)) return false;
  if (!isLikelyFrench(text)) return false;
  return GAMING_KEYWORDS.some(kw => keywordMatches(text, kw));
}

// Le site est consacré aux FPS : on ne retient QUE les articles FPS
// (Counter-Strike, Call of Duty, Battlefield, Valorant, Apex, Warzone…).
// Les autres jeux gaming (Nintendo, Disney, GTA, etc.) sont écartés.
function selectGamingCandidates(articles) {
  const fpsArticles = [];
  for (const article of articles) {
    const title = article.title || '';
    const description = article.description || article.content || '';
    if (isHardwareArticle(title) || isOffTopicArticle(title, description)) continue;
    if (isFpsArticle(title, description)) {
      fpsArticles.push(article);
    }
  }
  const newestFirst = (a, b) =>
    new Date(b.publishedAt || b.dateTimePub || 0) - new Date(a.publishedAt || a.dateTimePub || 0);
  fpsArticles.sort(newestFirst);
  return fpsArticles;
}

// Sujet d'une news, pour ne pas publier 3 news sur le même jeu d'affilée
function subjectKey(title, description, topic) {
  const text = `${title || ''} ${description || ''}`;
  const keyword = FPS_KEYWORDS.find(candidate => keywordMatches(text, candidate));
  return keyword ? keyword.toUpperCase() : String(topic || 'FPS').toUpperCase();
}

// 1 news par sujet d'abord (les plus récentes), puis le reste
function diversify(articles) {
  const picked = [];
  const rest = [];
  const seen = new Set();
  for (const article of articles) {
    const key = subjectKey(article.title, article.description || article.body || '', categorizeArticle(article.title || '', article.description || ''));
    if (seen.has(key)) { rest.push(article); continue; }
    seen.add(key);
    picked.push(article);
  }
  return [...picked, ...rest];
}

function prepareFrenchGamingArticles(articles, existingArticles = [], limit = MAX_NEWS) {
  if (limit <= 0) return [];
  const existingUrls = new Set(existingArticles.map(article => article.url || article.link).filter(Boolean));
  const eligible = articles.filter(article =>
    !existingUrls.has(article.url || article.link) &&
      isFrenchGamingArticle(article.title || '', article.description || article.content || ''),
  );
  return diversify(eligible)
    .slice(0, limit)
    .map(article => transformArticle(
      article,
      categorizeArticle(article.title || '', article.description || article.content || ''),
    ));
}

function selectImageBackedArticles(articles, existingArticles = [], limit = MAX_NEWS) {
  if (limit <= 0) return [];
  const usedUrls = new Set(existingArticles.map(article => article.url || article.link).filter(Boolean));
  const usedImages = new Set(existingArticles.map(article => article.image).filter(isRealImage));
  const selected = [];
  for (const article of articles) {
    const url = article.url || article.link;
    if (!isRealImage(article.image) || (url && usedUrls.has(url)) || usedImages.has(article.image)) continue;
    selected.push(article);
    if (url) usedUrls.add(url);
    usedImages.add(article.image);
    if (selected.length >= limit) break;
  }
  return selected;
}

// =====================================================================
// SOURCES
// =====================================================================

async function fetchFromNewsAPI() {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) { console.log('NewsAPI: pas de cle API'); return []; }
  try {
    const queries = ['valorant esport', 'CS2 counter-strike', 'warzone call of duty', 'apex legends', 'overwatch'];
    let all = [];
    for (const q of queries) {
      const url = `https://newsapi.org/v2/everything?q=${encodeURIComponent(q)}&language=en&sortBy=publishedAt&pageSize=5&apiKey=${apiKey}`;
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) });
      const data = await res.json();
      if (data.articles) all = [...all, ...data.articles.map(a => ({
        title: a.title, description: a.description, content: a.content,
        url: a.url, image: a.urlToImage, publishedAt: a.publishedAt, source: a.source?.name,
      }))];
    }
    console.log(`NewsAPI: ${all.length} articles`);
    return all;
  } catch (e) { console.log('NewsAPI erreur:', e.message); return []; }
}

async function fetchFromGNews() {
  const apiKey = process.env.GNEWS_API_KEY;
  if (!apiKey) { console.log('GNews: pas de cle API'); return []; }
  try {
    const queries = ['cs2 counter-strike valorant', 'battlefield call of duty warzone', 'esport fps tournoi', 'apex legends overwatch pro player'];
    let all = [];
    for (const q of queries) {
      const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(q)}&lang=fr&max=10&apikey=${apiKey}`;
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) });
      const data = await res.json();
      if (data.articles) all = [...all, ...data.articles.map(a => ({ ...a, image: a.image }))];
    }
    console.log(`GNews: ${all.length} articles`);
    return all;
  } catch (e) { console.log('GNews erreur:', e.message); return []; }
}

async function fetchFromNewsDataIO() {
  const apiKey = process.env.NEWSDATA_API_KEY;
  if (!apiKey) { console.log('NewsData: pas de cle API'); return []; }
  try {
    const url = `https://newsdata.io/api/1/news?apikey=${apiKey}&q=gaming&language=fr&category=technology`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10000) });
    const data = await res.json();
    if (data.results) {
      return data.results.map(a => ({
        title: a.title, description: a.description, content: a.content,
        url: a.link, image: a.image_url, publishedAt: a.pubDate, source: a.source_id,
      }));
    }
    return [];
  } catch (e) { console.log('NewsData erreur:', e.message); return []; }
}

// Cherche la vraie image d'un item RSS : media:content > media:thumbnail > enclosure > première <img>
function extractRssImage(item) {
  const decoded = decodeHTMLEntities(item);
  const patterns = [
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const match = decoded.match(pattern);
    if (match && isRealImage(match[1]) && !/\.(mp4|webm|mp3)(\?|$)/i.test(match[1])) return match[1];
  }
  return null;
}

function filterFreshArticles(articles, now = new Date(), maxAgeMs = MAX_SOURCE_AGE_MS) {
  if (!Array.isArray(articles)) throw new TypeError('La liste des articles doit être un tableau.');
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!Number.isFinite(nowMs)) throw new TypeError('La date de référence des news est invalide.');

  return articles.filter(article => {
    const value = article?.publishedAt || article?.dateTimePub;
    const publishedMs = value ? new Date(value).getTime() : Number.NaN;
    const ageMs = nowMs - publishedMs;
    return Number.isFinite(publishedMs) && ageMs >= 0 && ageMs <= maxAgeMs;
  });
}

function parsePublishedAt(value) {
  const parsedDate = value ? new Date(value) : null;
  return parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toISOString()
    : null;
}

async function fetchFromRSS() {
  // Un flux qui ne répond pas est simplement ignoré.
  // Sources françaises en premier, puis sources internationales (réécrites en français par l'IA).
  const rssUrls = [
    // Google Actualités en français : grande variété d'articles FPS récents
    // (Counter-Strike, Valorant, Call of Duty, Battlefield, Overwatch…).
    'https://news.google.com/rss/search?q=Counter-Strike+OR+Valorant+OR+%22Call+of+Duty%22+OR+Battlefield+OR+Overwatch+OR+%22Rainbow+Six%22&hl=fr&gl=FR&ceid=FR:fr',
    'https://www.jeuxvideo.com/rss/rss.xml',
    'https://www.actugaming.net/feed/',
    'https://www.gameblog.fr/rss',
    'https://www.gamergen.com/rss',
    'https://www.journaldugeek.com/feed/',
    // Sources spécialisées FPS / esport : assurent un flux régulier
    // d'articles Counter-Strike, Valorant, Overwatch, Rainbow Six…
    'https://www.ginx.tv/en/rss',
    'https://www.gamekult.com/feed.xml',
    'https://www.vlr.gg/rss',
    'https://dotesports.com/feed',
    'https://www.rockpapershotgun.com/feed',
    'https://www.eurogamer.net/feed',
    'https://www.pcgamer.com/rss/',
    'https://www.gamesradar.com/rss/',
    'https://dexerto.com/feed/',
    'https://www.hltv.org/rss/news',
  ];
  let all = [];
  for (const rssUrl of rssUrls) {
    try {
      const res = await fetch(rssUrl, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) { console.log(`RSS ${rssUrl}: HTTP ${res.status}`); continue; }
      const text = await res.text();
      const items = text.match(/<item[\s\S]*?>[\s\S]*?<\/item>/g) || [];
      for (const item of items.slice(0, 25)) {
        const titleMatch = item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
        const descMatch = item.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i);
        const linkMatch = item.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i);
        const dateMatch = item.match(/<pubDate>(.*?)<\/pubDate>/i);
        if (titleMatch && linkMatch) {
          const title = decodeHTMLEntities(titleMatch[1].trim());
          const description = decodeHTMLEntities((descMatch ? descMatch[1] : '').replace(/<[^>]*>/g, '').trim());
          all.push({
            title,
            description,
            url: linkMatch[1].trim(),
            image: extractRssImage(item),
            publishedAt: parsePublishedAt(dateMatch ? dateMatch[1] : ''),
            source: new URL(rssUrl).hostname.replace('www.', ''),
          });
        }
      }
      console.log(`RSS ${rssUrl}: ${items.length} articles`);
    } catch (e) { console.log(`RSS erreur ${rssUrl}:`, e.message); }
  }
  return all;
}

// =====================================================================
// LECTURE DES NEWS DÉJÀ PUBLIÉES (pour la veille) ET ÉCRITURE
// =====================================================================

// Date au format AAAA-MM-JJ, à l'heure de Paris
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

// Écarte les fausses news de generate-news.cjs et les anciennes images Unsplash "de remplissage"
function isStoredArticleUsable(a) {
  return Boolean(a && a.url && a.image)
    && !/insidertricks\.fr\/news\//i.test(a.url)
    && !/images\.unsplash\.com/i.test(a.image);
}

function publishedTime(a) {
  const t = new Date(a.publishedOn || a.dateTimePub || 0).getTime();
  return Number.isNaN(t) ? 0 : t;
}

// La veille = les vraies news déjà publiées avant aujourd'hui (jamais retirées au hasard)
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
    urls.add(a.url);
    images.add(a.image);
    out.push(a);
    if (out.length >= MAX_YESTERDAY) break;
  }
  return out;
}

// Choisit les news : FPS, en français, avec UNE image à elle, jamais déjà utilisée.
async function pickArticles(candidates, limit, usedImages, usedUrls, useAI) {
  const picked = [];
  let attempts = 0;
  if (!useAI) {
    console.warn('   Aucune IA disponible : les articles existants sont conserves.');
    return picked;
  }
  for (const candidate of candidates) {
    if (picked.length >= limit) break;
    if (attempts >= MAX_AI_ATTEMPTS) {
      console.warn(`   Limite de ${MAX_AI_ATTEMPTS} tentatives IA atteinte.`);
      break;
    }
    const url = candidate.url || candidate.link;
    if (!url || usedUrls.has(url)) continue;

    const image = await resolveImage(candidate, usedImages);
    if (!image) {
      console.log(`   Pas d'image fiable, news ignoree : ${String(candidate.title || '').substring(0, 50)}`);
      continue;
    }

    attempts += 1;
    const article = await rewriteArticleWithAI({ ...candidate, image });
    await sleep(800);
    if (!hasCompleteEditorialArticle(article)) {
      console.log(`   Article complet avec Notre avis indisponible, news ignoree : ${String(candidate.title || '').substring(0, 50)}`);
      continue;
    }
    // Évite de publier deux news avec le même titre réécrit.
    const normalizeTitle = text => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (picked.some(p => normalizeTitle(p.title) === normalizeTitle(article.title))) {
      console.log(`   Titre en double, news ignoree : ${String(article.title || '').substring(0, 50)}`);
      continue;
    }

    article.image = image;
    usedImages.add(image);
    usedUrls.add(url);
    picked.push(article);
    console.log(`   [${picked.length}] ${String(article.title).substring(0, 60)}`);
  }
  return picked;
}

// Écrit news.json : les 3 du jour en premier, puis les 3 de la veille.
async function publish(todayArticles, yesterdayArticles = []) {
  const publicPath = path.join(__dirname, '..', 'public');
  const now = new Date().toISOString();
  const today = todayArticles.slice(0, MAX_NEWS).map(a => ({ ...a, publishedOn: now }));
  const yesterday = yesterdayArticles.slice(0, MAX_YESTERDAY);
  const output = { articles: [...today, ...yesterday], generatedAt: now };

  // Ce qui sort de la page d'accueil part dans les archives
  const keep = new Set(output.articles.map(a => a.url));
  const previous = readJsonSafe(path.join(publicPath, 'news.json'), { articles: [] });
  const archivePath = path.join(publicPath, 'news-archives.json');
  const archives = readJsonSafe(archivePath, { articles: [] });
  if (!Array.isArray(archives.articles)) archives.articles = [];
  const known = new Set(archives.articles.map(a => a.url));
  const dropped = (previous.articles || []).filter(a =>
    a.url && !/insidertricks\.fr\/news\//i.test(a.url) && !keep.has(a.url) && !known.has(a.url));
  archives.articles = [...dropped, ...archives.articles].slice(0, 100);
  fs.writeFileSync(archivePath, JSON.stringify(archives, null, 2), 'utf-8');

  fs.writeFileSync(path.join(publicPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');
  const docsPath = path.join(__dirname, '..', 'docs');
  if (fs.existsSync(docsPath)) {
    fs.writeFileSync(path.join(docsPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');
  }

  console.log(`\n=== ${today.length} news aujourd'hui + ${yesterday.length} news hier ===`);
  today.forEach((a, i) => console.log(`Aujourd'hui ${i + 1}. [${a.topic}] ${String(a.title).substring(0, 60)}`));
  yesterday.forEach((a, i) => console.log(`Hier ${i + 1}. ${String(a.title).substring(0, 60)}`));
}

async function main() {
  console.log('=== Recuperation des news FPS ===');

  let all = [];
  all = [...all, ...(await fetchFromRSS())];
  all = [...all, ...(await fetchFromNewsAPI())];
  all = [...all, ...(await fetchFromGNews())];
  all = [...all, ...(await fetchFromNewsDataIO())];

  console.log(`Total brut: ${all.length} articles`);
  let freshArticles = filterFreshArticles(all);
  console.log(`Articles publiés dans les dernières 24 h: ${freshArticles.length}`);

  // Si les 24h ne donnent pas assez d'articles FPS (jours creux, fêtes...),
  // on élargit progressivement la fenêtre : 72 h puis 7 jours.
  if (selectGamingCandidates(freshArticles).length < MAX_NEWS) {
    for (const days of [3, 7]) {
      const extended = filterFreshArticles(all, new Date(), days * 24 * 60 * 60 * 1000);
      console.log(`Fenêtre élargie à ${days} jours : ${extended.length} articles récents.`);
      if (extended.length > freshArticles.length) freshArticles = extended;
      if (selectGamingCandidates(freshArticles).length >= MAX_NEWS) break;
    }
  }

  // Dédoublonner par URL et par titre normalisé
  const seenUrls = new Set();
  const seenTitles = new Set();
  const unique = freshArticles.filter(a => {
    const url = a.url || a.link;
    const normalizedTitle = (a.title || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (!url || seenUrls.has(url) || (normalizedTitle && seenTitles.has(normalizedTitle))) return false;
    seenUrls.add(url);
    if (normalizedTitle) seenTitles.add(normalizedTitle);
    return true;
  });

  // Sélection FPS uniquement (le site est dédié aux FPS).
  const gaming = selectGamingCandidates(unique);
  console.log(`Articles FPS éligibles: ${gaming.length}`);

  const hasAI = process.env.OLLAMA_MODEL || process.env.MISTRAL_API_KEY || process.env.GEMINI_API_KEY;
  const publicPath = path.join(__dirname, '..', 'public');
  const todayKey = parisDay(new Date());

  // La veille = les vraies news publiées avant aujourd'hui
  const yesterdayArticles = loadYesterday(publicPath, todayKey);
  const archives = readJsonSafe(path.join(publicPath, 'news-archives.json'), { articles: [] });
  const usedUrls = new Set([...yesterdayArticles, ...(archives.articles || [])].map(a => a.url).filter(Boolean));
  const usedImages = new Set(yesterdayArticles.map(a => a.image));

  console.log(process.env.OLLAMA_MODEL
    ? `Reecriture via le modele local ${process.env.OLLAMA_MODEL}...`
    : hasAI
      ? 'Reecriture IA en francais...'
      : 'Pas de cle IA : les news existantes seront conservees.');
  const todayArticles = await pickArticles(diversify(gaming), MAX_NEWS, usedImages, usedUrls, Boolean(hasAI));

  if (!canPublishNews(todayArticles)) {
    console.error(`Lot incomplet : ${todayArticles.length}/${MAX_NEWS} articles complets avec Notre avis. news.json conserve.`);
    todayArticles.forEach(a => console.error(
      `   Diagnostic : paras=${countParagraphs(a.content)} mots=${countWords(a.content)} avis=${countWords(a.review)} cats=${JSON.stringify(a.categories)} titre=${String(a.title || '').substring(0, 50)}`,
    ));
    return;
  }
  if (todayArticles.length < MAX_NEWS) {
    console.warn(`Seulement ${todayArticles.length} news récentes et complètes disponibles aujourd'hui.`);
  }
  await publish(todayArticles, yesterdayArticles);
}

if (require.main === module) main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { isFpsArticle, isFrenchGamingArticle, selectGamingCandidates, isLikelyFrench, keywordMatches, categorizeArticle, transformArticle, hasCompleteEditorialArticle, canPublishNews, rewriteArticleWithAI, filterFreshArticles, prepareFrenchGamingArticles, selectImageBackedArticles, isRealImage, fixImages, dedupeImages, diversify, extractOgImage, enrichWithOfficialImages, removeBrokenImages, applyOfficialImages, parsePublishedAt, decodeHTMLEntities };
