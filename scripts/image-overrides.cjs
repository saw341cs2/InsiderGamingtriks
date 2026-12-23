// Images officielles utilisées uniquement en dernier recours, quand l'article
// source et sa page ne fournissent pas de visuel exploitable.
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
    title: 'valorant',
    image: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/cbf4460132cdfeb2a97fad5f9dd25ba0bc058f76-128x128.png?accountingTag=VAL',
  },
  {
    title: 'counter-strike',
    image: 'https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg',
  },
  {
    title: 'counter strike',
    image: 'https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg',
  },
  {
    title: 'cs2',
    image: 'https://cdn.akamai.steamstatic.com/apps/csgo/images/csgo_react/social/cs2.jpg',
  },
  {
    title: 'battlefield 6',
    image: 'https://drop-assets.ea.com/images/2I7VhVjwdzBgmbpeldmM8t/4f2dcad2d115abd786aa2bb9ff38d89f/battlefield-6-standard-edition-16x9.jpg',
  },
  {
    title: 'apex legends',
    image: 'https://drop-assets.ea.com/images/3y7UvygiXzw9jlo05Mn3I5/3d6885fa12103d27c410646df999b979/Apex_S31-Season-Page-16x9.jpg?im=AspectCrop=(16,9),xPosition=0.76875,yPosition=0.4444444444444444',
  },
];

function findOfficialImage(title) {
  const normalized = String(title || '').toLowerCase();
  if (!normalized) return null;
  const match = OFFICIAL_IMAGES.find(entry => normalized.includes(entry.title));
  return match ? match.image : null;
}

module.exports = { OFFICIAL_IMAGES, findOfficialImage };
