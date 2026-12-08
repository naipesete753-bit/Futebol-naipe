export const CLUBS = [
  {
    id: "aurora",
    name: "Aurora Boreal",
    short: "AUR",
    home: "Vale Bravio",
    primary: "#78e7dc",
    secondary: "#183e50",
    accent: "#ddff90",
    rating: 78,
    style: "Toque rápido",
    motto: "Acenda o jogo.",
  },
  {
    id: "ferrovale",
    name: "Ferrovale Atlético",
    short: "FVA",
    home: "Pedra Clara",
    primary: "#ffbf55",
    secondary: "#49301c",
    accent: "#ffe4a2",
    rating: 76,
    style: "Força e pressão",
    motto: "Até o último lance.",
  },
  {
    id: "mare",
    name: "Maré Alta",
    short: "MAR",
    home: "Costa de Âmbar",
    primary: "#56c9f2",
    secondary: "#17385d",
    accent: "#91f6e5",
    rating: 77,
    style: "Jogo pelos lados",
    motto: "A maré vira aqui.",
  },
  {
    id: "rubrovento",
    name: "Rubrovento SC",
    short: "RVS",
    home: "Campo Rubro",
    primary: "#ff6f67",
    secondary: "#4c2029",
    accent: "#ffd178",
    rating: 79,
    style: "Ataque vertical",
    motto: "Vento a favor.",
  },
  {
    id: "vertice",
    name: "Vértice FC",
    short: "VFC",
    home: "Alto do Cedro",
    primary: "#bba1ff",
    secondary: "#302d58",
    accent: "#e1d7ff",
    rating: 75,
    style: "Técnica e visão",
    motto: "Veja além do campo.",
  },
  {
    id: "trovao",
    name: "Trovão do Cerrado",
    short: "TDC",
    home: "Serra do Ipê",
    primary: "#b8e56e",
    secondary: "#32452a",
    accent: "#f0ffb4",
    rating: 77,
    style: "Marcação intensa",
    motto: "O campo sente.",
  },
];

export const ATTRIBUTE_LABELS = [
  ["pace", "VEL"],
  ["shooting", "CHU"],
  ["passing", "PAS"],
  ["dribbling", "DRI"],
  ["defense", "DEF"],
  ["stamina", "FÔL"],
  ["reflexes", "REF"],
];

export const ROLE_LABELS = {
  GOL: "Goleiro",
  ZAG: "Zagueiro",
  VOL: "Volante",
  MEI: "Meia",
  PON: "Ponta",
  ATA: "Atacante",
};

export const FORMATIONS = [
  { id: "2-3-1", label: "2–3–1", note: "Equilíbrio e linhas curtas" },
  { id: "3-2-1", label: "3–2–1", note: "Proteção extra atrás" },
  { id: "2-2-2", label: "2–2–2", note: "Dois jogadores na frente" },
];

const player = (id, name, role, number, style, stats) => ({
  id,
  name,
  role,
  number,
  style,
  attributes: {
    pace: stats[0],
    shooting: stats[1],
    passing: stats[2],
    dribbling: stats[3],
    defense: stats[4],
    stamina: stats[5],
    reflexes: stats[6],
  },
});

// Todos os clubes, atletas, escudos e competições deste protótipo são originais e fictícios.
const ROSTERS = {
  aurora: [
    player("aur-mael", "Mael Douran", "GOL", 1, "Reflexo felino", [58, 31, 76, 50, 79, 70, 91]),
    player("aur-oriel", "Oriel Ventura", "ZAG", 4, "Saída limpa", [69, 48, 78, 62, 86, 82, 28]),
    player("aur-iago", "Iago Vian", "ZAG", 3, "Antecipação", [78, 54, 72, 65, 82, 86, 25]),
    player("aur-ravi", "Ravi Solano", "VOL", 5, "Passe vertical", [77, 67, 88, 79, 76, 90, 22]),
    player("aur-caio", "Caio Valença", "MEI", 10, "Maestro", [75, 76, 91, 88, 49, 82, 20]),
    player("aur-luma", "Luma Vales", "PON", 11, "Arranque curto", [92, 77, 74, 90, 42, 79, 19]),
    player("aur-nilo", "Nilo Avelar", "ATA", 9, "Finalização colocada", [84, 91, 69, 85, 38, 80, 18]),
  ],
  ferrovale: [
    player("fer-dora", "Dora Valim", "GOL", 1, "Jogo aéreo", [55, 28, 69, 46, 83, 74, 88]),
    player("fer-bento", "Bento Arcos", "ZAG", 4, "Duelo físico", [70, 56, 66, 57, 91, 91, 24]),
    player("fer-tales", "Tales Moura", "ZAG", 13, "Carrinho preciso", [75, 48, 70, 58, 88, 87, 24]),
    player("fer-noa", "Noa Saldanha", "VOL", 6, "Cão de guarda", [79, 65, 75, 70, 89, 94, 22]),
    player("fer-luca", "Luca Ferral", "MEI", 8, "Chute de média", [74, 85, 79, 73, 56, 84, 19]),
    player("fer-iris", "Íris Valença", "PON", 17, "Fôlego de sobra", [87, 70, 71, 81, 63, 96, 19]),
    player("fer-miro", "Miro Belmonte", "ATA", 9, "Pivô forte", [77, 88, 72, 76, 44, 89, 18]),
  ],
  mare: [
    player("mar-auri", "Auri Marçal", "GOL", 1, "Saída corajosa", [64, 30, 81, 54, 75, 78, 86]),
    player("mar-zeca", "Zeca Farol", "ZAG", 4, "Bote limpo", [80, 45, 72, 67, 83, 81, 24]),
    player("mar-tain", "Tainã Brisa", "ZAG", 2, "Cobertura veloz", [86, 51, 77, 69, 79, 88, 22]),
    player("mar-eli", "Eli Candeia", "VOL", 5, "Ritmo constante", [78, 63, 84, 78, 73, 92, 21]),
    player("mar-sol", "Sol Nascimento", "MEI", 10, "Passe de primeira", [80, 72, 88, 85, 48, 80, 19]),
    player("mar-dani", "Dani Almar", "PON", 7, "Cruzamento tenso", [93, 73, 78, 87, 41, 83, 18]),
    player("mar-yuri", "Yuri das Ondas", "ATA", 19, "Ataque ao espaço", [90, 86, 66, 82, 35, 82, 17]),
  ],
  rubrovento: [
    player("rub-lia", "Lia Venturim", "GOL", 1, "Reflexo rápido", [68, 29, 74, 52, 80, 76, 90]),
    player("rub-raul", "Raul Serpa", "ZAG", 3, "Líder da linha", [76, 53, 75, 61, 89, 84, 24]),
    player("rub-joa", "Joá Ramires", "ZAG", 15, "Arranque na cobertura", [85, 58, 71, 70, 79, 89, 22]),
    player("rub-mavi", "Mavi Lacerda", "VOL", 8, "Pressão alta", [89, 68, 77, 75, 85, 91, 20]),
    player("rub-teo", "Téo Ardan", "MEI", 10, "Infiltração", [82, 82, 81, 86, 51, 84, 18]),
    player("rub-ken", "Kenzo Alvim", "PON", 21, "Um contra um", [95, 79, 69, 93, 39, 78, 17]),
    player("rub-ivo", "Ivo Cardenal", "ATA", 9, "Chute potente", [83, 94, 71, 77, 42, 86, 18]),
  ],
  vertice: [
    player("ver-enya", "Enya Montel", "GOL", 1, "Passe curto", [59, 26, 88, 59, 72, 75, 84]),
    player("ver-cael", "Cael Diniz", "ZAG", 5, "Construtor", [70, 48, 86, 67, 81, 81, 22]),
    player("ver-sima", "Simão Veras", "ZAG", 14, "Leitura de jogo", [73, 52, 82, 70, 84, 83, 25]),
    player("ver-bia", "Bia Luar", "VOL", 6, "Passe entre linhas", [76, 68, 91, 84, 65, 86, 20]),
    player("ver-ian", "Ian Belis", "MEI", 10, "Drible de corpo", [77, 79, 87, 94, 42, 78, 18]),
    player("ver-alma", "Alma Ciro", "PON", 11, "Canhota criativa", [88, 80, 85, 89, 38, 81, 17]),
    player("ver-lio", "Lio Estevan", "ATA", 20, "Toque sutil", [80, 88, 75, 90, 35, 79, 18]),
  ],
  trovao: [
    player("tro-aure", "Auré Nóbrega", "GOL", 1, "Goleiro de área", [57, 28, 70, 48, 86, 79, 87]),
    player("tro-rui", "Rui Serzedo", "ZAG", 4, "Marcação firme", [74, 48, 70, 60, 91, 89, 23]),
    player("tro-maia", "Maia Vilar", "ZAG", 12, "Desarme no tempo", [80, 50, 76, 66, 88, 92, 23]),
    player("tro-kai", "Kai Dourado", "VOL", 5, "Recuperador", [86, 65, 78, 73, 87, 96, 20]),
    player("tro-ilda", "Ilda Pires", "MEI", 8, "Motor do time", [83, 75, 82, 80, 66, 95, 19]),
    player("tro-fel", "Fel Nascimento", "PON", 7, "Pressão e pique", [91, 72, 74, 85, 61, 94, 17]),
    player("tro-vic", "Vic Arantes", "ATA", 9, "Ataca a sobra", [86, 89, 69, 80, 44, 90, 17]),
  ],
};

export const MARKET_PROSPECTS = [
  player("pros-amara", "Amara Veloso", "MEI", 18, "Visão de jogo", [82, 75, 89, 86, 48, 84, 18]),
  player("pros-biel", "Biel Arandu", "ZAG", 22, "Zagueiro veloz", [88, 55, 72, 66, 84, 87, 22]),
  player("pros-ciro", "Ciro Marfim", "ATA", 27, "Chute de primeira", [79, 92, 68, 82, 35, 78, 17]),
  player("pros-joana", "Joana Rubim", "PON", 16, "Ponta imprevisível", [94, 74, 77, 92, 41, 82, 17]),
].map((prospect, index) => ({ ...prospect, fee: [1250, 1480, 1620, 1780][index] }));

export function getClub(id) {
  return CLUBS.find((club) => club.id === id) || CLUBS[0];
}

export function getBaseRoster(clubId) {
  return (ROSTERS[clubId] || ROSTERS.aurora).map((athlete) => ({
    ...athlete,
    attributes: { ...athlete.attributes },
  }));
}

export function getSquad(profile) {
  const base = getBaseRoster(profile?.clubId || CLUBS[0].id);
  const signed = (profile?.signed || []).map((athlete) => ({
    ...athlete,
    attributes: { ...athlete.attributes },
  }));
  const boosts = profile?.boosts || {};
  return [...base, ...signed].map((athlete) => {
    const extra = boosts[athlete.id] || {};
    return {
      ...athlete,
      attributes: Object.fromEntries(
        Object.entries(athlete.attributes).map(([key, value]) => [key, Math.min(99, value + (extra[key] || 0))]),
      ),
    };
  });
}

export function getStartingRoster(profile) {
  const squad = getSquad(profile);
  const byId = new Map(squad.map((athlete) => [athlete.id, athlete]));
  const lineup = Array.isArray(profile?.lineup) ? profile.lineup : [];
  const selected = lineup.map((id) => byId.get(id)).filter(Boolean);
  const used = new Set(selected.map((athlete) => athlete.id));
  const base = getBaseRoster(profile?.clubId || CLUBS[0].id);
  for (const athlete of base) {
    if (selected.length >= 7) break;
    if (!used.has(athlete.id)) {
      selected.push(byId.get(athlete.id) || athlete);
      used.add(athlete.id);
    }
  }
  return selected.slice(0, 7);
}

export function getOverall(athlete) {
  const a = athlete.attributes;
  const weights = {
    GOL: [0.08, 0.01, 0.12, 0.04, 0.22, 0.06, 0.47],
    ZAG: [0.17, 0.04, 0.13, 0.08, 0.40, 0.15, 0.03],
    VOL: [0.13, 0.08, 0.19, 0.15, 0.23, 0.19, 0.03],
    MEI: [0.14, 0.15, 0.22, 0.24, 0.08, 0.14, 0.03],
    PON: [0.23, 0.16, 0.11, 0.28, 0.05, 0.14, 0.03],
    ATA: [0.18, 0.34, 0.10, 0.20, 0.04, 0.12, 0.02],
  }[athlete.role] || [1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7, 1 / 7];
  return Math.round(ATTRIBUTE_LABELS.reduce((sum, [key], index) => sum + a[key] * weights[index], 0));
}

export function getRoleGroup(role) {
  if (role === "GOL") return "GOL";
  if (role === "ZAG") return "DEF";
  if (role === "ATA") return "ATA";
  return "MID";
}

export function createProfile(name, clubId) {
  const club = getClub(clubId);
  const lineup = getBaseRoster(club.id).map((athlete) => athlete.id);
  return {
    coach: name.trim().slice(0, 18) || "Técnico",
    clubId: club.id,
    credits: 2200,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    formation: "2-3-1",
    lineup,
    signed: [],
    boosts: {},
    history: [],
  };
}
