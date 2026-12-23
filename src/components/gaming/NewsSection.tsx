import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import NewsArticleImage from './NewsArticleImage';
import { filterArticlesFromLast24Hours, selectNewsDays } from '@/lib/news-display.mjs';

type NewsArticle = {
  title: string;
  body: string;
  summary?: string;
  content?: string;
  review?: string;
  url: string;
  image?: string | null;
  imageCredit?: { name: string; url?: string } | null;
  dateTimePub: string;
  publishedOn?: string;
  source: string;
  topic: string;
  categories?: string[];
  originalSource?: string;
};

type NewsResponse = {
  articles: NewsArticle[];
  generatedAt?: string;
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

const DAILY_NEWS_COUNT = 6;

const getParisDateKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const getArticleParisDateKey = (dateTimePub: string) => {
  const date = new Date(dateTimePub);
  return Number.isNaN(date.getTime()) ? null : getParisDateKey(date);
};

const ArticleCard: React.FC<{
  article: NewsArticle;
  index: number;
  onClick: (article: NewsArticle, index: number) => void;
}> = ({ article, index, onClick }) => (
  <div
    onClick={() => onClick(article, index)}
    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 transition duration-300 hover:-translate-y-1 hover:border-red-500/30 cursor-pointer"
  >
    <NewsArticleImage
      src={article.image}
      alt={article.title}
      className="relative h-48 shrink-0 overflow-hidden transition duration-300 group-hover:scale-105"
    />
    <div className="flex flex-1 flex-col gap-2 p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-red-400">
        <span>{article.topic}</span>
        <span className="text-gray-500">•</span>
        <span>{formatDate(article.publishedOn || article.dateTimePub)}</span>
      </div>
      <h3 className="min-h-[3rem] text-base font-bold text-white line-clamp-2">{article.title}</h3>
      <p className="text-gray-400 text-sm line-clamp-3">{article.summary || article.body}</p>
      {article.categories && article.categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {article.categories.map((cat, i) => (
            <span key={i} className="px-2 py-0.5 bg-gray-800 text-gray-300 text-[10px] font-semibold uppercase tracking-wider rounded">
              {cat}
            </span>
          ))}
        </div>
      )}
      <span className="mt-auto pt-2 text-xs font-semibold text-red-400">Lire l'article &rarr;</span>
    </div>
  </div>
);

const Divider: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex items-center gap-3 my-6">
    <div className="flex-1 h-px bg-gray-800" />
    <span className="text-xs text-gray-500 uppercase tracking-widest">{label}</span>
    <div className="flex-1 h-px bg-gray-800" />
  </div>
);

const NewsSection: React.FC = () => {
  const [articleDays, setArticleDays] = useState<Array<{ date: string; articles: NewsArticle[] }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const loadNews = async () => {
    setLoading(true);
    setError(null);
    try {
      const newsUrl = new URL('news.json', document.baseURI);
      newsUrl.searchParams.set('t', Date.now().toString());
      const response = await fetch(newsUrl.href);
      if (!response.ok) throw new Error(`Impossible de charger les news (${response.status}).`);
      const data = (await response.json()) as NewsResponse;
      if (!Array.isArray(data.articles)) throw new Error('Format de données invalide.');

      let archiveArticles: NewsArticle[] = [];
      try {
        const archiveUrl = new URL('news-archives.json', document.baseURI);
        archiveUrl.searchParams.set('t', Date.now().toString());
        const archiveResponse = await fetch(archiveUrl.href);
        if (archiveResponse.ok) {
          const archiveData = (await archiveResponse.json()) as NewsResponse;
          if (Array.isArray(archiveData.articles)) archiveArticles = archiveData.articles;
        }
      } catch { archiveArticles = []; }

      const seenUrls = new Set<string>();
      const allArticles = [...data.articles, ...archiveArticles]
        .filter(article => {
          if (!article.url || seenUrls.has(article.url)) return false;
          seenUrls.add(article.url);
          return true;
        })
        .map(article => ({
          ...article,
          publishedOn: article.publishedOn || (
            data.articles.some(a => a.url === article.url)
              ? data.generatedAt || article.dateTimePub
              : article.dateTimePub
          ),
        }));

      const groupedArticles = new Map<string, NewsArticle[]>();
      for (const article of allArticles) {
        const dateKey = getArticleParisDateKey(article.publishedOn || article.dateTimePub);
        if (!dateKey) continue;
        const group = groupedArticles.get(dateKey) || [];
        group.push(article);
        groupedArticles.set(dateKey, group);
      }

      setArticleDays([...groupedArticles.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([date, articles]) => ({
          date,
          articles: articles
            .sort((a, b) => new Date(b.publishedOn || b.dateTimePub).getTime() - new Date(a.publishedOn || a.dateTimePub).getTime())
            .slice(0, DAILY_NEWS_COUNT),
        })));

      setPage(1);
    } catch (catchError) {
      setError(catchError instanceof Error ? catchError.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadNews(); }, []);

  const now = new Date();
  const todayKey = getParisDateKey(now);
  const { todayArticles: articlesForToday, previousDay, olderDays } = selectNewsDays(articleDays, todayKey);
  const todayArticles = filterArticlesFromLast24Hours(articlesForToday, now).slice(0, 3);
  const previousArticles = (previousDay?.articles || []).slice(0, 3);
  const totalPages = 1 + Math.ceil(olderDays.length / 2);
  const archiveArticles = olderDays.slice((page - 2) * 2, (page - 1) * 2).flatMap(day => day.articles);

  const previousLabel = previousDay
    ? new Date(previousDay.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    : 'Précédent';

  const handleArticleClick = (article: NewsArticle, index: number) => {
    localStorage.setItem('selectedNews', JSON.stringify(article));
    navigate(`/news/${index}?url=${encodeURIComponent(article.url)}`);
  };

  return (
    <section className="bg-gray-950 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 bg-red-600/10 border border-red-600/20 rounded-full text-red-400 text-xs font-semibold uppercase tracking-widest">
              News
            </span>
            <h2 className="mt-3 text-2xl md:text-3xl font-black text-white">
              Actualités <span className="text-red-500">Gaming</span>
            </h2>
          </div>
          <button type="button" onClick={loadNews} disabled={loading}
            className="inline-flex items-center justify-center rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-60">
            {loading ? 'Chargement...' : 'Actualiser'}
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/40 p-6 text-center text-red-200 mb-6">
            <p className="font-semibold">Erreur lors du chargement des actualités</p>
            <p className="mt-1 text-sm text-red-300">{error}</p>
          </div>
        )}

        {page === 1 ? (
          <>
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">
              {todayArticles.map((article, index) => (
                <ArticleCard key={article.url + index} article={article} index={index} onClick={handleArticleClick} />
              ))}
            </div>
            {todayArticles.length === 0 && (
              <p className="py-8 text-center text-gray-400">Aucune actualité récente disponible pour le moment.</p>
            )}
            {previousArticles.length > 0 && (
              <>
                <Divider label={previousLabel} />
                <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">
                  {previousArticles.map((article, index) => (
                    <ArticleCard key={article.url + index} article={article} index={index + 3} onClick={handleArticleClick} />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <Divider label="Archives" />
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">
              {archiveArticles.map((article, index) => (
                <ArticleCard key={article.url + index} article={article} index={index} onClick={handleArticleClick} />
              ))}
            </div>
          </>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-8">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-30 transition-all">
              <ChevronLeft className="w-5 h-5" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)}
                className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${page === p ? 'bg-red-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700'}`}>
                {p}
              </button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 disabled:opacity-30 transition-all">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default NewsSection;
