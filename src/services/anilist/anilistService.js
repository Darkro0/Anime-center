const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const CACHE_PREFIX = "naa_anilist_v1_";

export const DEFAULT_CHARACTERS = [
  { id: 1, name: "Naruto Uzumaki", image: "https://s4.anilist.co/file/anilistcdn/character/large/b17-I5E4g8kJ9x1L.png", anime: "Naruto", year: 2002, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 95000, gender: "Male", hair: "Blond", seiyuu: "Junko Takeuchi", description: "Ninja hyperactif de Konoha rêvant de devenir Hokage." },
  { id: 2, name: "Monkey D. Luffy", image: "https://s4.anilist.co/file/anilistcdn/character/large/b40-5r0uN0C1r1dS.png", anime: "One Piece", year: 1999, format: "TV", status: "CURRENT", role: "MAIN", popularity: 98000, gender: "Male", hair: "Noir", seiyuu: "Mayumi Tanaka", description: "Capitaine au chapeau de paille en quête du One Piece." },
  { id: 3, name: "Rem", image: "https://s4.anilist.co/file/anilistcdn/character/large/b88695-4L7W8gQ2x6nP.jpg", anime: "Re:ZERO", year: 2016, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 89000, gender: "Female", hair: "Bleu", seiyuu: "Inori Minase", description: "Servante dévouée au manoir de Roswaal." },
  { id: 4, name: "Gojo Satoru", image: "https://s4.anilist.co/file/anilistcdn/character/large/n127691-60m8H8x0p2wR.jpg", anime: "Jujutsu Kaisen", year: 2020, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 97000, gender: "Male", hair: "Blanc", seiyuu: "Yuichi Nakamura", description: "Exorciste de classe spéciale aux yeux Six Œils." },
  { id: 5, name: "Makima", image: "https://s4.anilist.co/file/anilistcdn/character/large/n137022-8f6w3nP9k1mL.png", anime: "Chainsaw Man", year: 2022, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 88000, gender: "Female", hair: "Roux", seiyuu: "Tomori Kusunoki", description: "Haute fonctionnaire énigmatique de la sécurité publique." },
  { id: 6, name: "Lelouch Lamperouge", image: "https://s4.anilist.co/file/anilistcdn/character/large/b417-2u8o1x4k7nP.png", anime: "Code Geass", year: 2006, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 92000, gender: "Male", hair: "Noir", seiyuu: "Jun Fukuyama", description: "Stratège masqué doté du pouvoir absolu du Geass." },
  { id: 7, name: "Frieren", image: "https://s4.anilist.co/file/anilistcdn/character/large/n176754-9v1k3mL5x8pR.jpg", anime: "Sousou no Frieren", year: 2023, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 94000, gender: "Female", hair: "Blanc", seiyuu: "Atsumi Tanezaki", description: "Magicienne elfe immortelle redécouvrant le temps qui passe." },
  { id: 8, name: "Levi Ackerman", image: "https://s4.anilist.co/file/anilistcdn/character/large/b45627-9w1n3pK7x2mL.png", anime: "Shingeki no Kyojin", year: 2013, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 96000, gender: "Male", hair: "Noir", seiyuu: "Hiroshi Kamiya", description: "Capitaine redoutable du Bataillon d'exploration." },
  { id: 9, name: "Power", image: "https://s4.anilist.co/file/anilistcdn/character/large/n137020-3r6t9y2u5iO.png", anime: "Chainsaw Man", year: 2022, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 84000, gender: "Female", hair: "Blond", seiyuu: "Fairouz Ai", description: "Démon du sang bruyant et imprévisible." },
  { id: 10, name: "Killua Zoldyck", image: "https://s4.anilist.co/file/anilistcdn/character/large/b27-3w8k1mP5x9nL.png", anime: "Hunter x Hunter", year: 2011, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 93000, gender: "Male", hair: "Blanc", seiyuu: "Mariya Ise", description: "Ancien prodige d'une famille d'assassins devenu Hunter." },
  { id: 11, name: "Violet Evergarden", image: "https://s4.anilist.co/file/anilistcdn/character/large/b87732-4k8p2mN6x1vB.jpg", anime: "Violet Evergarden", year: 2018, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 87000, gender: "Female", hair: "Blond", seiyuu: "Yui Ishikawa", description: "Ancienne soldate devenue poupée de souvenirs automatiques." },
  { id: 12, name: "Roronoa Zoro", image: "https://s4.anilist.co/file/anilistcdn/character/large/b62-4x8k1mN5p9vB.png", anime: "One Piece", year: 1999, format: "TV", status: "CURRENT", role: "MAIN", popularity: 94500, gender: "Male", hair: "Vert", seiyuu: "Kazuya Nakai", description: "Bretteur à trois sabres visant le titre suprême." },
  { id: 13, name: "Chihiro Ogino", image: "https://s4.anilist.co/file/anilistcdn/character/large/b201-7p3k9mN1x5vB.jpg", anime: "Sen to Chihiro no Kamikakushi", year: 2001, format: "MOVIE", status: "COMPLETED", role: "MAIN", popularity: 79000, gender: "Female", hair: "Noir", seiyuu: "Rumi Hiiragi", description: "Fillette courageuse piégée dans un bain thermal d'esprits." },
  { id: 14, name: "Spike Spiegel", image: "https://s4.anilist.co/file/anilistcdn/character/large/b1-6k9m2pN4x8vB.png", anime: "Cowboy Bebop", year: 1998, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 85000, gender: "Male", hair: "Noir", seiyuu: "Koichi Yamadera", description: "Chasseur de primes flegmatique à bord du Bebop." },
  { id: 15, name: "Hinata Shoyo", image: "https://s4.anilist.co/file/anilistcdn/character/large/b46511-2n6m8pK4x1vB.png", anime: "Haikyuu!!", year: 2014, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 86000, gender: "Male", hair: "Roux", seiyuu: "Ayumu Murase", description: "Attaquant bondissant au physique modeste mais au ressort immense." },
  { id: 16, name: "Mikasa Ackerman", image: "https://s4.anilist.co/file/anilistcdn/character/large/b40881-5m9p2kN7x3vB.png", anime: "Shingeki no Kyojin", year: 2013, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 91000, gender: "Female", hair: "Noir", seiyuu: "Yui Ishikawa", description: "Combattante d'élite déterminée à protéger ses proches." },
  { id: 17, name: "Hisoka Morow", image: "https://s4.anilist.co/file/anilistcdn/character/large/b31-8p2k5mN9x4vB.png", anime: "Hunter x Hunter", year: 2011, format: "TV", status: "COMPLETED", role: "SUPPORTING", popularity: 82000, gender: "Male", hair: "Roux", seiyuu: "Daisuke Namikawa", description: "Magicien et combattant imprévisible avide de duels." },
  { id: 18, name: "Asuka Langley Soryu", image: "https://s4.anilist.co/file/anilistcdn/character/large/b94-1k4m7pN2x6vB.png", anime: "Neon Genesis Evangelion", year: 1995, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 83000, gender: "Female", hair: "Roux", seiyuu: "Yuko Miyamura", description: "Pilote orgueilleuse de l'Unité-02." },
  { id: 19, name: "Megumin", image: "https://s4.anilist.co/file/anilistcdn/character/large/b89363-3m7p9kN1x5vB.jpg", anime: "KonoSuba", year: 2016, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 81000, gender: "Female", hair: "Noir", seiyuu: "Rie Takahashi", description: "Archimage obsédée par la magie d'Explosion." },
  { id: 20, name: "Edward Elric", image: "https://s4.anilist.co/file/anilistcdn/character/large/b11-6p9k2mN4x8vB.png", anime: "Fullmetal Alchemist: Brotherhood", year: 2009, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 90500, gender: "Male", hair: "Blond", seiyuu: "Romi Park", description: "Jeune alchimiste d'État en quête de la pierre philosophale." },
  { id: 21, name: "Kaguya Shinomiya", image: "https://s4.anilist.co/file/anilistcdn/character/large/b127462-9k2m5pN7x1vB.jpg", anime: "Kaguya-sama wa Kokurasetai", year: 2019, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 78000, gender: "Female", hair: "Noir", seiyuu: "Aoi Koga", description: "Vice-présidente du bureau des élèves experte en ruses." },
  { id: 22, name: "Light Yagami", image: "https://s4.anilist.co/file/anilistcdn/character/large/b80-4m7p1kN5x9vB.png", anime: "Death Note", year: 2006, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 94000, gender: "Male", hair: "Noir", seiyuu: "Mamoru Miyano", description: "Lycéen brillant découvrant un carnet mortuaire surnaturel." },
  { id: 23, name: "Anya Forger", image: "https://s4.anilist.co/file/anilistcdn/character/large/n137054-7p1k4mN8x2vB.png", anime: "SPY x FAMILY", year: 2022, format: "TV", status: "CURRENT", role: "MAIN", popularity: 88500, gender: "Female", hair: "Rose", seiyuu: "Atsumi Tanezaki", description: "Télépathe espiègle cherchant à maintenir la paix mondiale." },
  { id: 24, name: "Tanjiro Kamado", image: "https://s4.anilist.co/file/anilistcdn/character/large/n126075-2k5m8pN1x4vB.jpg", anime: "Kimetsu no Yaiba", year: 2019, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 92500, gender: "Male", hair: "Noir", seiyuu: "Natsuki Hanae", description: "Pourfendeur de démons au cœur indéfectible." },
  { id: 25, name: "Ken Kaneki", image: "https://s4.anilist.co/file/anilistcdn/character/large/b87275-5m8p2kN6x9vB.jpg", anime: "Tokyo Ghoul", year: 2014, format: "TV", status: "COMPLETED", role: "MAIN", popularity: 87500, gender: "Male", hair: "Blanc", seiyuu: "Natsuki Hanae", description: "Demi-goules tiraillé entre deux mondes." }
];

function inferHair(description = "", name = "") {
  const txt = `${name} ${description}`.toLowerCase();
  if (txt.includes("blond") || txt.includes("blonde")) return "Blond";
  if (txt.includes("white") || txt.includes("silver") || txt.includes("blanc")) return "Blanc";
  if (txt.includes("red") || txt.includes("ginger") || txt.includes("roux")) return "Roux";
  if (txt.includes("blue") || txt.includes("bleu")) return "Bleu";
  if (txt.includes("pink") || txt.includes("rose")) return "Rose";
  if (txt.includes("green") || txt.includes("vert")) return "Vert";
  return "Noir";
}

const QUERY_USER_LIST = `
query ($username: String) {
  MediaListCollection(userName: $username, type: ANIME) {
    lists {
      status
      entries {
        score
        status
        media {
          id
          title { romaji english }
          seasonYear
          format
          characters(perPage: 10, sort: [ROLE, FAVOURITES_DESC]) {
            edges {
              role
              voiceActors(language: JAPANESE, sort: FAVOURITES_DESC) {
                name { full }
              }
              node {
                id
                name { full }
                image { large }
                favourites
                gender
                description(asHtml: false)
              }
            }
          }
        }
      }
    }
  }
}
`;

export function readCache(username) {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${username.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.ts > 1000 * 60 * 60 * 12) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeCache(username, data) {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${username.toLowerCase()}`, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchAniListPool(username, { forceRefresh = false } = {}) {
  const cleanName = (username || "").trim();
  if (!cleanName) {
    return { characters: DEFAULT_CHARACTERS, animeCount: 15, source: "default" };
  }

  if (!forceRefresh) {
    const cached = readCache(cleanName);
    if (cached) return { ...cached, fromCache: true };
  }

  const res = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: QUERY_USER_LIST, variables: { username: cleanName } })
  });

  if (res.status === 404) {
    throw new Error(`Pseudo AniList « ${cleanName} » introuvable.`);
  }
  if (!res.ok) {
    throw new Error(`Erreur AniList (${res.status}). Vérifie que la liste n'est pas privée.`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    const msg = json.errors[0].message || "Liste privée ou inaccessible.";
    if (msg.toLowerCase().includes("private")) {
      throw new Error(`La liste AniList de « ${cleanName} » est privée.`);
    }
    throw new Error(`AniList : ${msg}`);
  }

  const lists = json.data?.MediaListCollection?.lists || [];
  const seenCharIds = new Set();
  const seenAnimeIds = new Set();
  const characters = [];

  for (const list of lists) {
    for (const entry of list.entries || []) {
      const media = entry.media;
      if (!media) continue;
      seenAnimeIds.add(media.id);
      const animeTitle = media.title?.english || media.title?.romaji || "Anime";

      for (const edge of media.characters?.edges || []) {
        const node = edge.node;
        if (!node?.image?.large || seenCharIds.has(node.id)) continue;
        seenCharIds.add(node.id);
        const cleanDesc = (node.description || "").replace(/~!.*?!~/g, "").trim();
        characters.push({
          id: node.id,
          name: node.name?.full || "Personnage",
          image: node.image.large,
          anime: animeTitle,
          year: media.seasonYear || 2020,
          format: media.format || "TV",
          status: (entry.status || list.status || "COMPLETED").toUpperCase(),
          score: entry.score || 0,
          role: edge.role === "MAIN" ? "MAIN" : "SUPPORTING",
          popularity: node.favourites || 1000,
          gender: node.gender || "Unknown",
          hair: inferHair(cleanDesc, node.name?.full),
          seiyuu: edge.voiceActors?.[0]?.name?.full || "Seiyuu inconnu",
          description: cleanDesc || `Personnage issu de ${animeTitle}.`
        });
      }
    }
  }

  if (characters.length === 0) {
    throw new Error(`Aucun personnage trouvé sur la liste de « ${cleanName} » (liste vide ou privée).`);
  }

  const payload = {
    characters,
    animeCount: seenAnimeIds.size,
    source: `anilist:${cleanName}`
  };
  writeCache(cleanName, payload);
  return payload;
}

export function filterCharacterPool(characters, filters = {}) {
  const base = characters?.length ? characters : DEFAULT_CHARACTERS;
  const {
    statuses = [],
    yearMin = 1970,
    formats = [],
    role = "ALL",
    minPopularity = 0,
    minScore = 0
  } = filters;

  const hasExplicitFilter =
    statuses.length > 0 ||
    yearMin > 1970 ||
    formats.length > 0 ||
    role !== "ALL" ||
    minPopularity > 0 ||
    minScore > 0;

  const filtered = base.filter((c) => {
    const charStatus = (c.status || "").toUpperCase();
    if (statuses.length > 0 && !statuses.includes(charStatus)) return false;
    if ((c.year || 2000) < yearMin) return false;
    if (formats.length > 0 && c.format && !formats.includes(c.format)) return false;
    if (role !== "ALL" && c.role !== role) return false;
    if ((c.popularity || 0) < minPopularity) return false;
    if (minScore > 0 && (c.score || 0) < minScore) return false;
    return true;
  });

  if (hasExplicitFilter) return filtered;
  return filtered.length >= 6 ? filtered : base;
}
