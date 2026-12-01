const fs = require('fs');
const path = require('path');
const { findOfficialImage } = require('./image-overrides.cjs');

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// 3 news du jour + 3 news de la veille = 6 au total.
const MAX_NEWS = 3;
const MAX_YESTERDAY = 3;

// Les images viennent d'abord du visuel officiel du jeu (scripts/image-overrides.cjs),
// sinon de l'article source (RSS/API ou balise Open Graph).
function applyOfficialImages(articles) {
  const seen = new Set();
  return articles.map(article => {
    const official = findOfficialImage(article.title);
    if (!official) return article;
    if (seen.has(official)) {
      console.log(`   â†©ï¸  Visuel officiel dÃ©jÃ  utilisÃ© dans le lot, image d'article conservÃ©e : ${String(article.title || '').substring(0, 45)}`);
      return article;
    }
    seen.add(official);
    return { ...article, image: official, imageCredit: null };
  });
}

const TOPIC_IMAGES = {
  FPS: [
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1591370874773-6702e8f12fd8?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1593305841991-05c297ba4575?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1598550476439-6847785fcea6?w=800&h=450&fit=crop',
  ],
  COMPETITION: [
    'https://images.unsplash.com/photo-1560253023-3ec5d502959f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1633545495735-25df17fb9f31?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1542751110-97427bbecf20?w=800&h=450&fit=crop',
  ],
  MATERIEL: [
    'https://images.unsplash.com/photo-1527814050087-3793815479db?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1541140532154-b024d705b90a?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1599669454699-248893623440?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1593640495253-23196b27a87f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1591488320449-011701bb6704?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=450&fit=crop',
  ],
  JOUEURS: [
    'https://images.unsplash.com/photo-1603481588273-2f908a9a7a1b?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1586182987320-4f376d39d787?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1593305841991-05c297ba4575?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?w=800&h=450&fit=crop',
  ],
  JEUX: [
    'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1547394765-185e1e68f34e?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1600861194942-f883de0dfe96?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1591370874773-6702e8f12fd8?w=800&h=450&fit=crop',
  ],
  ESPORT: [
    'https://images.unsplash.com/photo-1560253023-3ec5d502959f?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1633545495735-25df17fb9f31?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1542751110-97427bbecf20?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&h=450&fit=crop',
    'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=800&h=450&fit=crop',
  ],
};

// Images Ã  Ã©carter : logos, icÃ´nes, avatars, images par dÃ©faut...
const BAD_IMAGE = /logo|favicon|avatar|placeholder|default[-_.]|sprite|gravatar|news\.google|googleusercontent|vlr\.gg\/img\/vlr\/card\.png|\.svg(\?|$)/i;

// Vraie image d'article = lien http(s) qui n'est ni une de nos images de remplissage, ni un logo
function isRealImage(url) {
  return typeof url === 'string'
    && /^https?:\/\//i.test(url)
    && !/steamstatic\.com|images\.unsplash\.com/i.test(url)
    && !BAD_IMAGE.test(url);
}

function fixImages(articles) {
  return articles.map(article => {
    if (isRealImage(article.image)) return article;
    return { ...article, image: null, imageCredit: null };
  });
}

// Une image dupliquÃ©e ne prouve pas qu'elle illustre plusieurs articles.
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
        console.log(`   ðŸ–¼ï¸  Image officielle trouvÃ©e : ${String(article.title || '').substring(0, 45)}`);
      } else {
        console.log(`   âš ï¸ Pas d'image officielle : ${String(article.title || '').substring(0, 45)}`);
      }
    }
    out.push(current);
  }
  return out;
}

// =====================================================================

const AI_SYSTEM_PROMPT = `Tu es un journaliste gaming pour Insider Gaming Tricks, site franÃ§ais.
RÃ©Ã©cris l'article source en franÃ§ais, de faÃ§on originale, style dynamique gaming.
RÃ©ponds UNIQUEMENT avec un objet JSON valide (sans balises markdown) :
{"title":"ðŸŽ¯ Titre accrocheur","summary":"1 phrase.","content":"4 paragraphes min 300 mots.","review":"Notre avis.","categories":["FPS"]}
CatÃ©gories : FPS, COMPETITION, MATERIEL, JOUEURS, JEUX, ESPORT.
INTERDIT : copier-coller, phrases anglaises (sauf noms propres).`;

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
  'votre', 'son', 'ses', 'Ãªtre', 'aprÃ¨s', 'mais', 'sans', 'entre', 'joueurs',
  'actualitÃ©', 'nouvelle', 'annonce', 'selon', 'leurs',
]);
const COMMON_ENGLISH_WORDS = new Set([
  'the', 'and', 'after', 'while', 'that', 'they', 'have', 'will', 'with', 'from',
  'into', 'this', 'are', 'was', 'were', 'more', 'than', 'for', 'not', 'how',
  'what', 'when', 'its', 'their', 'back', 'needs', 'evolve', 'decide', 'pledging',
  'bring', 'announcing', 'changes', 'developing', 'read',
]);

function isLikelyFrench(text) {
  const words = (text || '').toLocaleLowerCase('fr-FR').match(/[a-zÃ Ã¢Ã§Ã©Ã¨ÃªÃ«Ã®Ã¯Ã´Ã»Ã¹Ã¼Ã¿Å“Ã¦]+/g) || [];
  if (words.length < 8) return false;
  const frenchCount = words.filter(word => COMMON_FRENCH_WORDS.has(word)).length;
  const englishCount = words.filter(word => COMMON_ENGLISH_WORDS.has(word)).length;
  return frenchCount >= 3 && englishCount <= Math.max(1, frenchCount * 0.35);
}

const MISTRAL_DISABLED = { reason: null };

async function callMistral(prompt, systemPrompt = AI_SYSTEM_PROMPT) {
  const key = process.env.MISTRAL_API_KEY;
  if (!key) return null;
  if (MISTRAL_DISABLED.reason) return null; // dÃ©jÃ  tombÃ© sur une erreur dÃ©finitive pendant ce run
  for (let attempt = 1; attempt <= 2; attempt++) {
    let res;
    try {
      res = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({ model: 'mistral-small-latest', messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }], temperature: 0.8, max_tokens: 1200, response_format: { type: 'json_object' } }),
        signal: AbortSignal.timeout(25000),
      });
    } catch (error) {
      console.warn(`   âš ï¸ Erreur rÃ©seau Mistral (${error.name || 'inconnue'})`);
      return null;
    }
    if (res.status === 402) {
      MISTRAL_DISABLED.reason = 'crÃ©dits Ã©puisÃ©s (HTTP 402)';
      console.warn('   â›” Mistral : crÃ©dits Ã©puisÃ©s (HTTP 402), Mistral est ignorÃ© pour ce run.');
      return null;
    }
    if (res.status === 429) { await new Promise(r => setTimeout(r, attempt * 5000)); continue; }
    if (!res.ok) {
      console.warn(`   âš ï¸ Mistral HTTP ${res.status}`);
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
  // gemini-flash-latest en premier : c'est le seul nom qui existe encore fin
  // 2026 (gemini-2.x renvoient 404). Les 503 sont des surcharges temporaires :
  // on rÃ©essaie au lieu d'abandonner.
  const models = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
  for (const model of models) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt + '\n\n' + prompt }] }],
            // JSON forcÃ© en sortie + budget de rÃ©flexion nul : rÃ©ponses rapides.
            generationConfig: {
              temperature: 0.8,
              maxOutputTokens: 1400,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal: AbortSignal.timeout(60000),
        });
        if (res.status === 404) {
          console.warn(`   âš ï¸ Gemini HTTP 404 (${model}), essai du modÃ¨le suivant`);
          break; // modÃ¨le inexistant : on passe au suivant
        }
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          const detail = (await res.text().catch(() => '')).slice(0, 200);
          console.warn(`   â›” Gemini HTTP ${res.status} (${model}) : clÃ© API refusÃ©e ou requÃªte invalide. ${detail}`);
          return null; // clÃ© refusÃ©e : inutile d'insister
        }
        if (res.status === 429 || res.status === 503) {
          console.warn(`   âš ï¸ Gemini HTTP ${res.status} (${model}), tentative ${attempt}/3, nouvelle tentative dans ${attempt * 5} s`);
          await new Promise(r => setTimeout(r, attempt * 5000));
          continue;
        }
        if (!res.ok) {
          console.warn(`   âš ï¸ Gemini HTTP ${res.status} (${model})`);
          return null;
        }
        const data = await res.json();
        const text = (data.candidates?.[0]?.content?.parts || []).map(part => part.text).filter(Boolean).join('');
        if (text) { console.log(`   âœ… Gemini OK (${model})`); return text; }
        console.warn(`   âš ï¸ Gemini rÃ©ponse vide (${model}) : ${JSON.stringify(data).slice(0, 250)}`);
        break;
      } catch (error) {
        console.warn(`   âš ï¸ Erreur rÃ©seau Gemini (${model}, ${error.name || 'inconnue'}), tentative ${attempt}/3`);
        if (attempt === 3) break;
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }
  return null;
}

// Tentative de secours : traduction simple (titre + rÃ©sumÃ©), moins exigeante
// que la rÃ©Ã©criture complÃ¨te en 4 paragraphes.
const TRANSLATE_SYSTEM_PROMPT = `Tu es un journaliste gaming pour Insider Gaming Tricks, site franÃ§ais.
Traduis en franÃ§ais, de faÃ§on naturelle et concise.
RÃ©ponds UNIQUEMENT avec un objet JSON valide (sans balises markdown) :
{"title":"titre traduit","summary":"2 phrases en franÃ§ais rÃ©sumant l'actualitÃ©."}
INTERDIT : anglais (sauf noms propres), invention d'informations.`;

async function rewriteArticleWithAI(article) {
  const prompt = `RÃ©Ã©cris cet article en franÃ§ais :
TITRE : ${article.title || ''}
DESCRIPTION : ${(article.description || article.body || '').substring(0, 500)}`;
  let raw = (await callMistral(prompt)) || (await callGemini(prompt));
  let mode = 'rÃ©Ã©criture';

  if (!raw) {
    // DerniÃ¨re chance : traduction simple titre + rÃ©sumÃ©
    const simplePrompt = `Traduis en franÃ§ais :
TITRE : ${article.title || ''}
DESCRIPTION : ${(article.description || article.body || '').substring(0, 500)}`;
    raw = (await callMistral(simplePrompt, TRANSLATE_SYSTEM_PROMPT)) || (await callGemini(simplePrompt, TRANSLATE_SYSTEM_PROMPT));
    mode = 'traduction simple';
  }
  if (!raw) {
    console.warn(`   â›” Aucune rÃ©ponse IA (clÃ© absente, refusÃ©e ou erreur rÃ©seau) â€” ${article.title || ''}`.substring(0, 100));
    return null;
  }
  const parsed = parseAIJson(raw);
  const rewrittenText = `${parsed?.title || ''} ${parsed?.summary || ''} ${parsed?.content || ''}`;
  if (!parsed?.title || !parsed?.summary) {
    console.warn(`   â›” RÃ©ponse IA inexploitable (${mode}) : ${String(raw).slice(0, 150)}`);
    return null;
  }
  if (!isLikelyFrench(rewrittenText)) {
    console.warn(`   â›” RÃ©ponse IA non franÃ§aise (${mode}) : ${parsed.title} â€” ${parsed.summary}`.substring(0, 140));
    return null;
  }
  const cats = Array.isArray(parsed.categories) ? parsed.categories : ['JEUX'];
  const topic = cats[0]?.toUpperCase() || 'JEUX';
  return {
    title: parsed.title,
    summary: parsed.summary || '',
    content: parsed.content || '',
    review: parsed.review || '',
    categories: cats,
    topic,
    url: article.url || '#',
    image: isRealImage(article.image) ? article.image : null,
    dateTimePub: article.publishedAt || article.dateTimePub || new Date().toISOString(),
    source: 'InsiderGamingtriks',
    originalSource: article.source || '',
  };
}

const TOPICS = {
  fps: ['fps', 'shooter', 'call of duty', 'valorant', 'counter-strike', 'cs2', 'battlefield', 'halo', 'warzone', 'apex', 'aim', 'headshot', 'recoil', 'crosshair', 'fps boost', 'optimisation'],
  competition: ['esport', 'tournoi', 'competition', 'league of legends', 'csgo', 'dota', 'equipe', 'team', 'championnat', 'ranking', 'pro player', 'strategie', 'tactique'],
  materiel: ['souris', 'clavier', 'casque', 'Ã©cran', 'moniteur', 'gpu', 'cpu', 'carte graphique', 'processeur', 'pc gamer', 'setup', 'pÃ©riphÃ©rique', 'hardware', '144hz', 'performance'],
  gamers: ['streamer', 'joueur', 'pro player', 'twitch', 'youtube gaming', 'gamer', 'influenceur', 'community', 'discord'],
  jeux: ['jeu video', 'jeu', 'game', 'sortie', 'release', 'test', 'review', 'gaming', 'playstation', 'xbox', 'nintendo', 'patch', 'update', 'gameplay', 'astuce', 'trick', 'guide', 'nouveaute'],
};

/**
 * VÃ©rifie qu'un mot-clÃ© apparaÃ®t comme un mot entier dans le texte (et non
 * comme simple sous-chaÃ®ne). Ã‰vite les faux positifs du type "team" dÃ©tectÃ©
 * Ã  l'intÃ©rieur de "myTEAM" ou "cod" dÃ©tectÃ© Ã  l'intÃ©rieur de "codes".
 */
function keywordMatches(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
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

// Remplace les codes HTML (esperluette-amp, esperluette-lt, etc.) par les vrais caractÃ¨res.
// Le caractere esperluette est construit a part (AMP) pour que le code reste a l'abri d'un copier-coller.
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
    // EntitÃ©s nommÃ©es courantes : &rsquo; ('), &hellip; (â€¦), &mdash; (-), etc.
    .replace(new RegExp(AMP + '(rsquo|lsquo|ldquo|rdquo|hellip|mdash|ndash|oelig|eacute|egrave|agrave|ccedil|uuml|euml|auml|ouml);', 'g'), (m, name) => ({
      rsquo: '\u2019', lsquo: '\u2018', ldquo: '\u201C', rdquo: '\u201D',
      hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', oelig: '\u0153',
      eacute: '\u00E9', egrave: '\u00E8', agrave: '\u00E0', ccedil: '\u00E7',
      uuml: '\u00FC', euml: '\u00EB', auml: '\u00E4', ouml: '\u00F6',
    }[name] || m))
    // EntitÃ©s numÃ©riques : &#8217; ('), &#8230; (â€¦), &#8211; (-), etc.
    .replace(new RegExp(AMP + '#([0-9]+);', 'g'), (m, code) => {
      const codePoint = Number(code);
      return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : m;
    });
}

function transformArticle(article, topic, index = 0) {
  const title = decodeHTMLEntities(article.title || '').trim();
  let body = decodeHTMLEntities((article.description || article.content || article.summary || '').replace(/<[^>]*>/g, '').trim());
  // Certains flux prÃ©fixent le texte par le nom de la source : on le retire.
  const sourceName = String(article.source || '').trim();
  if (sourceName) {
    const sourcePattern = new RegExp('^' + sourceName.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '\\s*[\\n:|-]*\\s*', 'i');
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
    topic: topic.toUpperCase(),
  };
}

// Sans IA, on ne publie que des articles dÃ©jÃ  en franÃ§ais, jamais d'anglais.
function prepareArticlesWithoutAI(
  articles,
  existingArticles = [],
  { excludeUrls = [] } = {},
) {
  const existingUrls = new Set([
    ...existingArticles.map(article => article.url || article.link),
    ...excludeUrls,
  ].filter(Boolean));
  const eligibleArticles = articles.filter(article =>
    !existingUrls.has(article.url || article.link) &&
      isFpsArticle(article.title || '', '') &&
      isLikelyFrench(`${article.title || ''} ${article.description || article.content || ''}`),
  );
  return diversify(eligibleArticles)
    .slice(0, Math.max(0, MAX_NEWS - existingArticles.length))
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

async function fetchFromNewsAPI() {
  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey) { console.log('NewsAPI: pas de clÃ© API'); return []; }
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
  if (!apiKey) { console.log('GNews: pas de clÃ© API'); return []; }
  try {
    const queries = ['cs2 counter-strike valorant', 'battlefield call of duty warzone', 'esport fps tournoi', 'souris clavier gaming promo', 'apex legends overwatch pro player'];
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
  if (!apiKey) { console.log('NewsData: pas de clÃ© API'); return []; }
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

const FPS_KEYWORDS = [
  'cs2', 'cs:go', 'counter-strike', 'valorant', 'warzone', 'call of duty', 'black ops',
  'battlefield', 'apex legends', 'halo infinite', 'halo', 'overwatch', 'rainbow six siege',
  'r6 siege', 'hunt showdown', 'escape from tarkov', 'delta force', 'xdefiant', 'the finals',
  'doom eternal', 'doom: the dark ages', 'doom 2016', 'quake', 'destiny 2', 'tarkov',
  'vct', 'faceit', 'blast premier', 'iem',
];

const EXCLUDE_KEYWORDS = [
  'nba', 'fifa', 'football', 'pokemon', 'nintendo', 'mario', 'zelda', 'persona', 'final fantasy', 'dragon quest',
  'mobile game', 'candy crush', 'clash of clans', 'minecraft', 'roblox', 'the sims', 'civilization',
  'openai', 'chatgpt', 'ai model', 'machine learning',
  'mlbb', 'mobile legends', 'free fire', 'pubg mobile',
];

function isFpsArticle(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (EXCLUDE_KEYWORDS.some(kw => keywordMatches(text, kw))) return false;
  return FPS_KEYWORDS.some(kw => keywordMatches(text, kw));
}

// Sujets hors jeu vidÃ©o Ã  Ã©carter du lot gaming gÃ©nÃ©ral.
const NON_GAMING_KEYWORDS = [
  'openai', 'chatgpt', 'ai model', 'machine learning', 'iphone', 'android',
  'smartphone', 'film', 'cinÃ©ma', 'cinema', 'sÃ©rie', 'serie tv', 'netflix',
  'crypto', 'bitcoin',
];

const GAMING_KEYWORDS = [
  'jeu', 'jeux', 'gaming', 'gamer', 'console', 'playstation', 'ps5', 'xbox',
  'nintendo', 'switch', 'steam', 'epic games', 'sortie', 'patch', 'mise Ã  jour',
  'dlc', 'extension', 'trailer', 'bande-annonce', 'gameplay', 'esport', 'e-sport',
  'tournoi', 'remake', 'remaster', 'saison', 'season', 'battle pass', 'studio',
  'dÃ©veloppeur', 'test', 'preview', 'clair obscur', 'annonce',
  'dÃ©mo', 'early access', 'fps', 'shooter', 'mmorpg', 'rpg', 'annonce',
];
// Article gaming en franÃ§ais, hors FPS : sert Ã  complÃ©ter le lot du jour
// pour que la page 1 ne soit jamais vide.
function isFrenchGamingArticle(title, description) {
  const text = `${title} ${description || ''}`.toLowerCase();
  if (NON_GAMING_KEYWORDS.some(kw => keywordMatches(text, kw))) return false;
  if (!isLikelyFrench(text)) return false;
  return GAMING_KEYWORDS.some(kw => keywordMatches(text, kw));
}

// Comme prepareArticlesWithoutAI mais pour tout le gaming (pas seulement le FPS).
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

// Cherche la vraie image d'un item RSS : media:content > media:thumbnail > enclosure > premiÃ¨re <img>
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

function parsePublishedAt(value, fallbackDate = new Date()) {
  const parsedDate = value ? new Date(value) : null;
  return parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toISOString()
    : fallbackDate.toISOString();
}

async function fetchFromRSS() {
  // Un flux qui ne rÃ©pond pas est simplement ignorÃ©
  // Sources franÃ§aises en premier, puis sources internationales.
  const rssUrls = [
    'https://www.jeuxvideo.com/rss/rss.xml',
    'https://www.actugaming.net/feed/',
    'https://www.gameblog.fr/rss',
    'https://www.gamergen.com/rss',
    'https://www.journaldugeek.com/feed/',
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
      if (!res.ok) continue;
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
          // Tout est collectÃ© ici ; le filtrage FPS / gaming se fait ensuite
          // dans main() pour garder les articles franÃ§ais non-FPS disponibles.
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

// Sujet d'une news (jeu / matÃ©riel / esport), pour ne pas publier 3 news sur le mÃªme jeu d'affilÃ©e
function subjectKey(title, description, topic) {
  const text = `${title || ''} ${description || ''}`;
  const keyword = FPS_KEYWORDS.find(candidate => keywordMatches(text, candidate));
  return keyword ? keyword.toUpperCase() : String(topic || 'FPS').toUpperCase();
}

// 1 news par sujet d'abord (les plus rÃ©centes), puis le reste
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

function archiveOldNews(publicPath) {
  const newsPath = path.join(publicPath, 'news.json');
  const archivePath = path.join(publicPath, 'news-archives.json');
  if (!fs.existsSync(newsPath)) return;

  const current = JSON.parse(fs.readFileSync(newsPath, 'utf-8'));
  let archives = { articles: [] };
  if (fs.existsSync(archivePath)) {
    archives = JSON.parse(fs.readFileSync(archivePath, 'utf-8'));
  }

  const existingUrls = new Set(archives.articles.map(a => a.url));
  const toArchive = (current.articles || [])
    .filter(a => !existingUrls.has(a.url))
    .map(article => ({ ...article, publishedOn: article.publishedOn || article.dateTimePub || current.generatedAt || new Date().toISOString() }));
  archives.articles = [...toArchive, ...archives.articles].slice(0, 100); // garder max 100 anciennes news
  fs.writeFileSync(archivePath, JSON.stringify(archives, null, 2), 'utf-8');
  console.log(`ArchivÃ© ${toArchive.length} news (total: ${archives.articles.length})`);
}

// VÃ©rifie qu'une image d'article charge rÃ©ellement (HTTP 200 + type image).
// Une image cassÃ©e ou une page HTML renvoyÃ©e Ã  la place d'une image est Ã©cartÃ©e.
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

// Ã‰carte les images cassÃ©es : image source d'abord, puis balise og:image de l'article.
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
      console.log(`   ðŸ–¼ï¸  Image cassÃ©e remplacÃ©e par l'image officielle : ${String(article.title || '').substring(0, 45)}`);
    } else {
      out.push({ ...article, image: null, imageCredit: null });
      console.log(`   âš ï¸ Image cassÃ©e Ã©cartÃ©e : ${String(article.title || '').substring(0, 45)}`);
    }
  }
  return out;
}

// Ã‰tape finale commune : images, archivage, Ã©criture
async function publish(todayArticles, yesterdayArticles = []) {
  // Appliquer les images officielles + vÃ©rification sur les deux lots
  async function enrichLot(articles) {
    let lot = articles.slice();
    lot = applyOfficialImages(lot);
    lot = await enrichWithOfficialImages(lot);
    lot = await removeBrokenImages(lot);
    lot = dedupeImages(fixImages(lot));
    // Fallback image par topic pour les articles sans image
    lot = lot.map((article, i) => {
      if (article.image) return article;
      const pool = TOPIC_IMAGES[article.topic] || TOPIC_IMAGES.JEUX;
      return { ...article, image: pool[i % pool.length] };
    });
    return lot;
  }

  console.log('ðŸ–¼ï¸  Recherche et vÃ©rification des images officielles...');
  let finalToday = await enrichLot(todayArticles.slice(0, MAX_NEWS));
  let finalYesterday = await enrichLot(yesterdayArticles.slice(0, MAX_YESTERDAY));

  const publicPath = path.join(__dirname, '..', 'public');
  const publishedOn = new Date().toISOString();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = yesterday.toISOString();

  finalToday = finalToday.map(a => ({ ...a, publishedOn: a.publishedOn || publishedOn }));
  finalYesterday = finalYesterday.map(a => ({ ...a, publishedOn: a.publishedOn || yesterdayIso }));

  // Archiver les anciennes news avant d'Ã©craser
  archiveOldNews(publicPath);

  // news.json = aujourd'hui uniquement (3 articles)
  const output = { articles: finalToday, generatedAt: publishedOn };
  fs.writeFileSync(path.join(publicPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');

  // Ajouter les news d'hier dans news-archives.json
  if (finalYesterday.length > 0) {
    const archivePath = path.join(publicPath, 'news-archives.json');
    let archives = { articles: [] };
    if (fs.existsSync(archivePath)) archives = JSON.parse(fs.readFileSync(archivePath, 'utf-8'));
    const existingUrls = new Set(archives.articles.map(a => a.url));
    const newArchived = finalYesterday.filter(a => !existingUrls.has(a.url));
    archives.articles = [...newArchived, ...archives.articles].slice(0, 100);
    fs.writeFileSync(archivePath, JSON.stringify(archives, null, 2), 'utf-8');
    console.log(`ðŸ—„ï¸  ${newArchived.length} news d'hier archivÃ©es`);
  }

  const docsPath = path.join(__dirname, '..', 'docs');
  if (fs.existsSync(docsPath)) {
    fs.writeFileSync(path.join(docsPath, 'news.json'), JSON.stringify(output, null, 2), 'utf-8');
  }

  console.log(`\n=== ${finalToday.length} news aujourd'hui + ${finalYesterday.length} news hier ===`);
  finalToday.forEach((a, i) => console.log(`Aujourd'hui ${i + 1}. [${a.topic}] ${a.title.substring(0, 60)}`));
  finalYesterday.forEach((a, i) => console.log(`Hier ${i + 1}. [${a.topic}] ${a.title.substring(0, 60)}`));
}

async function main() {
  console.log('=== RÃ©cupÃ©ration des news gaming ===');

  let all = [];
  all = [...all, ...(await fetchFromRSS())];
  all = [...all, ...(await fetchFromNewsAPI())];
  all = [...all, ...(await fetchFromGNews())];
  all = [...all, ...(await fetchFromNewsDataIO())];

  console.log(`Total brut: ${all.length} articles`);

  // DÃ©doublonner par URL et par titre normalisÃ© (les agrÃ©gateurs republient
  // souvent la mÃªme dÃ©pÃªche avec plusieurs URL de tracking).
  const seenUrls = new Set();
  const seenTitles = new Set();
  const unique = all.filter(a => {
    const url = a.url || a.link;
    const normalizedTitle = (a.title || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (!url || seenUrls.has(url) || (normalizedTitle && seenTitles.has(normalizedTitle))) return false;
    seenUrls.add(url);
    if (normalizedTitle) seenTitles.add(normalizedTitle);
    return true;
  });

  // Filtrer uniquement les articles FPS, les plus rÃ©cents d'abord
  const gaming = unique.filter(a => isFpsArticle(a.title, a.description || a.content || ''));
  console.log(`Articles FPS: ${gaming.length}`);
  gaming.sort((a, b) => new Date(b.publishedAt || b.dateTimePub || 0) - new Date(a.publishedAt || a.dateTimePub || 0));

  // RÃ©Ã©criture IA directe (Mistral puis Gemini en fallback), en variant les sujets.
  // Aucun article n'est publiÃ© en anglais : si la traduction Ã©choue, on passe au suivant.
  const hasAI = process.env.MISTRAL_API_KEY || process.env.GEMINI_API_KEY;
  let finalArticles = [];

  if (hasAI) {
    console.log('ðŸ”„ RÃ©Ã©criture IA en cours (franÃ§ais uniquement)...');
    const candidates = diversify(gaming).slice(0, MAX_NEWS + 6); // marge en cas d'Ã©checs IA
    for (const candidate of candidates) {
      if (finalArticles.length >= MAX_NEWS) break;
      const result = await rewriteArticleWithAI(candidate);
      if (result) {
        finalArticles.push(result);
        console.log(`   âœ… [${finalArticles.length}] ${result.title.substring(0, 60)}`);
      } else {
        console.log(`   â›” Article Ã©cartÃ© (pas de traduction franÃ§aise fiable) : ${String(candidate.title || '').substring(0, 50)}`);
      }
      await new Promise(r => setTimeout(r, 800));
    }
    console.log(`âœ… ${finalArticles.length} articles rÃ©Ã©crits en franÃ§ais`);
  } else {
    console.log("â„¹ï¸  Aucune clÃ© IA : sÃ©lection d'articles sources franÃ§ais avec image, sans rÃ©Ã©criture.");
    finalArticles = prepareArticlesWithoutAI(gaming);
  }

  if (finalArticles.length < MAX_NEWS) {
    // ComplÃ¨te uniquement avec des articles dÃ©jÃ  en franÃ§ais (jamais d'anglais).
    const frenchSources = prepareArticlesWithoutAI(gaming, finalArticles);
    const enrichedSources = await enrichWithOfficialImages(frenchSources);
    const missingArticles = selectImageBackedArticles(
      enrichedSources,
      finalArticles,
      MAX_NEWS - finalArticles.length,
    );
    if (missingArticles.length > 0) {
      console.log(`ðŸ“° ${missingArticles.length} article(s) franÃ§ais avec image source publiÃ©s directement.`);
      finalArticles = [...finalArticles, ...missingArticles];
    }
  }

  if (finalArticles.length < MAX_NEWS) {
    // Dernier filet de sÃ©curitÃ© : vraies news gaming franÃ§aises hors FPS,
    // pour que la page 1 ne soit jamais vide.
    const gamingFrench = prepareFrenchGamingArticles(unique, finalArticles, MAX_NEWS - finalArticles.length);
    const enrichedGaming = await enrichWithOfficialImages(gamingFrench);
    const gamingArticles = selectImageBackedArticles(
      enrichedGaming,
      finalArticles,
      MAX_NEWS - finalArticles.length,
    );
    if (gamingArticles.length > 0) {
      console.log(`ðŸŽ® ${gamingArticles.length} news gaming franÃ§aise(s) complÃ©mentaire(s).`);
      finalArticles = [...finalArticles, ...gamingArticles];
    }
  }

  if (finalArticles.length === 0) {
    console.error('Aucune news ; news.json conserve.');
    return;
  }

  const usedUrls = new Set(finalArticles.map(a => a.url));
  const remainingCandidates = gaming.filter(a => !usedUrls.has(a.url || a.link));
  let yesterdayArticles = [];
  if (hasAI) {
    for (const candidate of diversify(remainingCandidates).slice(0, MAX_YESTERDAY + 6)) {
      if (yesterdayArticles.length >= MAX_YESTERDAY) break;
      const r = await rewriteArticleWithAI(candidate);
      if (r) yesterdayArticles.push(r);
      await new Promise(res => setTimeout(res, 800));
    }
  }
  if (yesterdayArticles.length < MAX_YESTERDAY) {
    const french = prepareArticlesWithoutAI(remainingCandidates, yesterdayArticles);
    const enriched = await enrichWithOfficialImages(french);
    yesterdayArticles.push(...selectImageBackedArticles(enriched, yesterdayArticles, MAX_YESTERDAY - yesterdayArticles.length));
  }
  await publish(finalArticles, yesterdayArticles);
}

if (require.main === module) main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { isFpsArticle, isFrenchGamingArticle, isLikelyFrench, keywordMatches, categorizeArticle, transformArticle, prepareArticlesWithoutAI, prepareFrenchGamingArticles, selectImageBackedArticles, isRealImage, fixImages, dedupeImages, diversify, extractOgImage, enrichWithOfficialImages, removeBrokenImages, applyOfficialImages, parsePublishedAt, decodeHTMLEntities };
