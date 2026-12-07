// Visuels officiels par jeu, utilisés en priorité sur les vignettes des sites d'actu.
// Une entrée = mot-clé dans le titre (minuscules) + URL image stable vérifiée.

const OFFICIAL_IMAGES = [
  {
    title: 'valorant',
    image: 'https://images.unsplash.com/photo-1614294149010-950b698f72c0?w=800&h=450&fit=crop',
  },
  {
    title: 'vct',
    image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&h=450&fit=crop',
  },
  {
    title: 'call of duty',
    image: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?w=800&h=450&fit=crop',
  },
  {
    title: 'warzone',
    image: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?w=800&h=450&fit=crop',
  },
  {
    title: 'black ops',
    image: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?w=800&h=450&fit=crop',
  },
  {
    title: 'apex legends',
    image: 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?w=800&h=450&fit=crop',
  },
  {
    title: 'battlefield',
    image: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&h=450&fit=crop',
  },
  {
    title: 'counter-strike',
    image: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&h=450&fit=crop',
  },
  {
    title: 'cs2',
    image: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=800&h=450&fit=crop',
  },
  {
    title: 'grand theft auto',
    image: 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=800&h=450&fit=crop',
  },
  {
    title: 'gta',
    image: 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=800&h=450&fit=crop',
  },
];

// Retourne l'URL du visuel officiel si le titre correspond, sinon null.
function findOfficialImage(title) {
  const normalized = String(title || '').toLowerCase();
  if (!normalized) return null;
  const match = OFFICIAL_IMAGES.find(entry => normalized.includes(entry.title));
  return match ? match.image : null;
}

module.exports = { OFFICIAL_IMAGES, findOfficialImage };
