<<<<<<< HEAD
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
=======
// Visuels officiels par jeu (key arts des éditeurs).
// Ils servent UNIQUEMENT de secours quand l'article n'a pas sa propre image.
// Une entrée = mot-clé présent dans le titre (en minuscules) + URL d'image officielle.
// N'ajoute ici que de vraies images officielles du jeu (jamais de photo générique).

const OFFICIAL_IMAGES = [
  {
    title: 'grand theft auto',
    image: 'https://www.rockstargames.com/VI/_next/static/media/meta.0t8ty~nlmxq2s.jpg',
  },
  {
    title: 'gta 6',
    image: 'https://www.rockstargames.com/VI/_next/static/media/meta.0t8ty~nlmxq2s.jpg',
  },
  {
    title: 'gta',
    image: 'https://www.rockstargames.com/VI/_next/static/media/meta.0t8ty~nlmxq2s.jpg',
  },
  {
    title: 'call of duty',
    image: 'https://www.callofduty.com/content/dam/atvi/callofduty/cod-touchui/store/games/bo6/Store_BO6PDP_Hero.webp',
  },
  {
    title: 'warzone',
    image: 'https://www.callofduty.com/content/dam/atvi/callofduty/cod-touchui/store/games/bo6/Store_BO6PDP_Hero.webp',
  },
  {
    title: 'black ops',
    image: 'https://www.callofduty.com/content/dam/atvi/callofduty/cod-touchui/store/games/bo6/Store_BO6PDP_Hero.webp',
  },
  {
    title: 'apex legends',
    image: 'https://drop-assets.ea.com/images/3y7UvygiXzw9jlo05Mn3I5/3d6885fa12103d27c410646df999b979/Apex_S31-Season-Page-16x9.jpg',
  },
  {
    title: 'battlefield',
    image: 'https://drop-assets.ea.com/images/2I7VhVjwdzBgmbpeldmM8t/4f2dcad2d115abd786aa2bb9ff38d89f/battlefield-6-standard-edition-16x9.jpg',
>>>>>>> 278ecd0a56d9aa1b61733ec2f55e5d76c5b0dee9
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
