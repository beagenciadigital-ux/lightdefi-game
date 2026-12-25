// LightDeFi Game — engine pura do MVP (sem UI, sem rede, sem carteira).
// Economia em créditos "LIGHT do jogo": saldo interno de brincadeira/teste,
// NÃO é o token LIGHT real e não promete retorno nenhum.
// Fase 2 (documentada no README): terrenos NFT ERC-721 na BNB Chain,
// queima real de LIGHT ao evoluir, marketplace on-chain e multiplayer.

export type Rarity = "comum" | "raro" | "epico" | "lendario";
export type TileKind =
  | "inicio"
  | "terreno"
  | "comercio"
  | "evento"
  | "energia"
  | "descanso"
  | "servico";

export interface Tile {
  id: number;
  kind: TileKind;
  name: string;
  short: string;
  rarity?: Rarity;
  price?: number;
  baseRent?: number;
}

export interface PropertyState {
  ownerId: string;
  level: number; // 0 terreno, 1 casa, 2 mansão, 3 prédio
  powered: boolean;
  energyDue: number;
  invested: number; // créditos gastos evoluindo (pra venda ao banco)
}

export type BotStyle = "agressivo" | "conservador" | "colecionador" | "equilibrado";

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  balance: number;
  position: number;
  lap: number;
  color: string;
  /** personalidade (só bots): muda como compram/evoluem e o que falam */
  style?: BotStyle;
  tagline?: string;
}

export interface EventChoice {
  label: string;
  delta: number;
  bonusRolls?: number;
  result: string;
}

export interface EventCard {
  id: string;
  title: string;
  text: string;
  delta?: number;
  /** bônus/penalidade multiplicada pelas suas propriedades */
  perProperty?: number;
  bonusRolls?: number;
  choices?: EventChoice[];
}

export interface PendingEvent {
  cardId: string;
  title: string;
  text: string;
  choices: EventChoice[];
}

export type DailyMetric =
  | "rolls" | "doubles" | "buys" | "evolves"
  | "services" | "laps" | "events" | "rentEarned";

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  metric: DailyMetric;
  target: number;
  reward: number;
}

export interface Mission {
  id: string;
  title: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  reward: number;
}

export interface GameState {
  version: 1;
  player: PlayerState;
  bots: PlayerState[];
  properties: Record<number, PropertyState>;
  rollsUsed: number;
  rollsDate: string; // YYYY-MM-DD local
  bonusRolls: number; // extras (dupla nos dados / recarga paga)
  history: string[];
  pendingMission: Mission | null;
  /** carta de evento aguardando a escolha do jogador */
  pendingEvent: PendingEvent | null;
  totalBurned: number; // créditos queimados evoluindo (saldo do jogo)
  totalRentEarned: number;
  /** missões diárias: progresso do dia (gira por data) */
  daily: {
    date: string;
    progress: Partial<Record<DailyMetric, number>>;
    claimed: string[];
  };
  /** temporada semanal do ranking: pontos da semana atual */
  season: { week: string; points: Record<string, number> };
  /** selos/objetivos de longo prazo já desbloqueados */
  badges: string[];
  stats: { rolls: number; buys: number; evolves: number; services: number; events: number };
}

export const WELCOME_BALANCE = 1000;
export const LAP_BONUS = 200;
export const BASE_ROLLS_PER_DAY = 10;
export const RECHARGE_COST = 50;
export const RECHARGE_ROLLS = 3;
export const LEVEL_NAMES = ["Terreno", "Casa", "Mansão", "Prédio"];
export const RENT_MULTIPLIERS = [1, 2.5, 5, 9];
export const EVOLVE_FACTORS = [0.6, 1.0, 1.6]; // custo p/ subir do nível i
export const SELL_BACK_RATE = 0.6;
export const MAGNATA_TARGET = 5000; // patrimônio-alvo do selo Magnata Solar
export const REGION_BONUS = 300; // bônus único ao completar uma região
export const REGION_RENT_MULTIPLIER = 1.5; // aluguel +50% na região completa

/**
 * Âncora honesta do treino: usamos o preço de referência do LIGHT real
 * (≈US$ 0,000019 em 25/12/2026) SÓ como régua visual ao lado dos créditos.
 * Crédito do treino não é o token, não vale nada e não promete retorno.
 */
export const TRAINING_LIGHT_USD = 0.000019;
export const TRAINING_USD_NOTE =
  "Valores ≈US$ usam a referência do LIGHT real (≈US$ 0,000019) só como régua visual: crédito do treino não é o token, não tem valor e não promete retorno.";

export function trainingUsdValue(amount: number): number {
  return amount * TRAINING_LIGHT_USD;
}

/** "≈US$ 0,019" — casas decimais suficientes pra não virar US$ 0,00. */
export function fmtTrainingUsd(amount: number): string {
  const v = Math.abs(trainingUsdValue(amount));
  const decimals = v >= 1 ? 2 : v >= 0.01 ? 3 : 4;
  return `≈US$ ${v.toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

const T = (
  id: number,
  kind: TileKind,
  name: string,
  short: string,
  rarity?: Rarity,
  price?: number,
): Tile => ({
  id,
  kind,
  name,
  short,
  rarity,
  price,
  baseRent: price ? Math.max(8, Math.round(price * 0.12)) : undefined,
});

// 28 casas: perímetro de um grid 8x8. Cantos: 0 Início, 7 Energia,
// 14 Sorte/Evento, 21 Descanso Solar.
export const TILES: Tile[] = [
  T(0, "inicio", "Início — Usina Central", "Início"),
  T(1, "terreno", "Lote Solar de São Carlos", "São Carlos", "comum", 120),
  T(2, "terreno", "Terreno do Cerrado", "Cerrado", "comum", 140),
  T(3, "comercio", "Mercado Luz — patrocinador", "Mercado Luz"),
  T(4, "terreno", "Placas de Araraquara", "Araraquara", "comum", 160),
  T(5, "evento", "Sorte Solar", "Sorte"),
  T(6, "terreno", "Usina de Ribeirão Preto", "Ribeirão", "raro", 220),
  T(7, "energia", "Central de Energia", "Energia"),
  T(8, "terreno", "Parque Solar de Campinas", "Campinas", "raro", 260),
  T(9, "servico", "Serviços da Vizinhança", "Serviços"),
  T(10, "terreno", "Telhados de Curitiba", "Curitiba", "raro", 280),
  T(11, "terreno", "Fazenda Solar do Interior", "Fazenda", "raro", 300),
  T(12, "comercio", "Café Fotovoltaico — patrocinador", "Café Foto"),
  T(13, "terreno", "Usina de Belo Horizonte", "BH Solar", "epico", 380),
  T(14, "evento", "Sorte / Evento", "Evento"),
  T(15, "terreno", "Parque de Goiânia", "Goiânia", "epico", 420),
  T(16, "terreno", "Usina do Sertão", "Sertão", "epico", 450),
  T(17, "servico", "Entregas do Bairro", "Entregas"),
  T(18, "terreno", "Solar de Salvador", "Salvador", "epico", 500),
  T(19, "comercio", "Loja Solar Parceira — patrocinador", "Loja Solar"),
  T(20, "terreno", "Usina de Fortaleza", "Fortaleza", "lendario", 620),
  T(21, "descanso", "Descanso Solar", "Descanso"),
  T(22, "terreno", "Parque Lendário de Natal", "Natal", "lendario", 680),
  T(23, "evento", "Sorte Solar", "Sorte"),
  T(24, "terreno", "Usina de Brasília", "Brasília", "lendario", 720),
  T(25, "terreno", "Mega Usina de São Paulo", "São Paulo", "lendario", 800),
  T(26, "servico", "Mutirão de Instalação", "Mutirão"),
  T(27, "terreno", "Coroa Solar do Brasil", "Coroa Solar", "lendario", 900),
];

export const BOARD_SIZE = TILES.length;

/** Regiões colecionáveis: completar os 4 lotes paga bônus e +50% de aluguel neles. */
export interface Region {
  id: string;
  name: string;
  tileIds: number[];
}
export const REGIONS: Region[] = [
  { id: "interior-paulista", name: "Interior Paulista", tileIds: [1, 4, 6, 8] },
  { id: "sul-cerrado", name: "Sul & Cerrado", tileIds: [10, 11, 15, 24] },
  { id: "nordeste", name: "Nordeste Ensolarado", tileIds: [16, 18, 20, 22] },
  { id: "coroa", name: "Coroa do Brasil", tileIds: [2, 13, 25, 27] },
];

export function regionOfTile(tileId: number): Region | null {
  return REGIONS.find((r) => r.tileIds.includes(tileId)) ?? null;
}

export function regionProgress(state: GameState, ownerId: string) {
  return REGIONS.map((region) => {
    const owned = region.tileIds.filter((id) => state.properties[id]?.ownerId === ownerId);
    return {
      region,
      owned: owned.length,
      total: region.tileIds.length,
      complete: owned.length === region.tileIds.length,
      missing: region.tileIds
        .filter((id) => state.properties[id]?.ownerId !== ownerId)
        .map((id) => TILES[id].short),
    };
  });
}

export function ownsCompleteRegion(state: GameState, ownerId: string, tileId: number): boolean {
  const region = regionOfTile(tileId);
  if (!region) return false;
  return region.tileIds.every((id) => state.properties[id]?.ownerId === ownerId);
}

const BOT_SEED: Array<{
  id: string;
  name: string;
  color: string;
  balance: number;
  position: number;
  props: Array<[number, number]>;
}> = [
  { id: "bot-maria", name: "Maria do Sol", color: "#ec4899", balance: 850, position: 9, props: [[2, 1], [11, 0]] },
  { id: "bot-ze", name: "Zé da Placa", color: "#22c55e", balance: 1100, position: 17, props: [[6, 1], [16, 0]] },
  { id: "bot-luzia", name: "Luzia Energia", color: "#38bdf8", balance: 1400, position: 23, props: [[10, 2], [18, 1]] },
  { id: "bot-rei", name: "Rei do Telhado", color: "#a78bfa", balance: 1800, position: 4, props: [[20, 1], [24, 0]] },
];

/** Personalidade dos bots: estilo de jogo + falas curtas por situação. */
export const BOT_PROFILES: Record<string, {
  style: BotStyle;
  tagline: string;
  lines: { buy: string[]; rentPaid: string[]; rentReceived: string[]; evolve: string[]; idle: string[] };
}> = {
  "bot-maria": {
    style: "colecionador",
    tagline: "Colecionadora: quer fechar regiões inteiras",
    lines: {
      buy: ["Mais um lote pra minha coleção!", "Esse combina com os meus outros."],
      rentPaid: ["Ai, meu bolso… mas a vista é linda.", "Pago, mas vou querer esse lote um dia."],
      rentReceived: ["Aluguel da minha coleção, obrigada!", "Viu? Colecionar compensa."],
      evolve: ["Minha coleção merece brilhar mais.", "Subindo de nível, do jeitinho que eu gosto."],
      idle: ["De olho nos lotes que faltam pra fechar a região…"],
    },
  },
  "bot-ze": {
    style: "agressivo",
    tagline: "Agressivo: compra tudo que vê pela frente",
    lines: {
      buy: ["Comprei! Quem dorme, perde lote.", "Mais placa, mais aluguel. Bora!"],
      rentPaid: ["Droga, paguei aluguel pra você.", "Isso não fica assim, viu?"],
      rentReceived: ["Caiu no meu lote, pagou. Simples.", "Aluguel pingando, do jeito que eu gosto."],
      evolve: ["Evoluí! Agora o aluguel morde.", "Prédio vindo aí, segura essa."],
      idle: ["Se tem lote vazio, eu tô comprando."],
    },
  },
  "bot-luzia": {
    style: "conservador",
    tagline: "Conservadora: só compra barato e guarda reserva",
    lines: {
      buy: ["Preço bom, risco baixo. Fechado.", "Comprei com calma, como sempre."],
      rentPaid: ["Aluguel pago, sem drama.", "Anotado na planilha."],
      rentReceived: ["Renda passiva, do jeitinho planejado.", "Aluguel recebido e guardado."],
      evolve: ["Investimento calculado, retorno no aluguel.", "Evoluindo sem apertar o caixa."],
      idle: ["Reserva cheia, cabeça fria."],
    },
  },
  "bot-rei": {
    style: "agressivo",
    tagline: "Magnata agressivo: mira os lotes lendários",
    lines: {
      buy: ["Lote de rei pra quem é rei.", "O tabuleiro vai ser meu."],
      rentPaid: ["Um rei pagando aluguel? Temporário.", "Paguei. Não se acostume."],
      rentReceived: ["O reino cobra seu tributo.", "Aluguel real, obrigado."],
      evolve: ["Meu império solar cresce.", "Mais um andar pro meu reino."],
      idle: ["A coroa solar me espera."],
    },
  },
};

export function botLine(botId: string, kind: keyof (typeof BOT_PROFILES)[string]["lines"], rng: () => number = Math.random): string {
  const lines = BOT_PROFILES[botId]?.lines[kind] ?? [];
  if (lines.length === 0) return "";
  return lines[Math.floor(rng() * lines.length) % lines.length];
}

function log(state: GameState, msg: string): void {
  state.history = [msg, ...state.history].slice(0, 30);
}

export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Chave da semana ISO (temporada do ranking): "2026-W52". */
export function weekKeyOf(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7; // seg=1 … dom=7
  date.setUTCDate(date.getUTCDate() + 4 - day); // quinta da mesma semana ISO
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** "22/12 a 28/12" da semana que contém a data. */
export function seasonLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const f = (x: Date) =>
    `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}`;
  return `${f(monday)} a ${f(sunday)}`;
}

function addSeasonPoints(s: GameState, whoId: string, points: number): void {
  s.season.points[whoId] = (s.season.points[whoId] ?? 0) + points;
}

function bumpDaily(s: GameState, metric: DailyMetric, amount = 1): void {
  s.daily.progress[metric] = (s.daily.progress[metric] ?? 0) + amount;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  check: (s: GameState) => boolean;
  progress: (s: GameState) => { current: number; target: number };
}

export const MILESTONES: Milestone[] = [
  {
    id: "primeiro-lote", title: "Primeiro Lote", description: "Compre seu primeiro terreno",
    check: (s) => myProperties(s).length >= 1,
    progress: (s) => ({ current: Math.min(1, myProperties(s).length), target: 1 }),
  },
  {
    id: "trio-solar", title: "Trio Solar", description: "Tenha 3 propriedades ao mesmo tempo",
    check: (s) => myProperties(s).length >= 3,
    progress: (s) => ({ current: Math.min(3, myProperties(s).length), target: 3 }),
  },
  {
    id: "regiao-completa", title: "Dono da Região", description: "Complete os 4 lotes de uma região (+50% de aluguel neles)",
    check: (s) => regionProgress(s, s.player.id).some((r) => r.complete),
    progress: (s) => ({
      current: Math.max(0, ...regionProgress(s, s.player.id).map((r) => r.owned)),
      target: 4,
    }),
  },
  {
    id: "primeira-evolucao", title: "Mão na Obra", description: "Evolua uma propriedade pela primeira vez",
    check: (s) => s.stats.evolves >= 1,
    progress: (s) => ({ current: Math.min(1, s.stats.evolves), target: 1 }),
  },
  {
    id: "predio-solar", title: "Prédio Solar", description: "Leve uma propriedade ao nível máximo (Prédio)",
    check: (s) => myProperties(s).some((m) => m.prop.level >= 3),
    progress: (s) => ({
      current: Math.max(0, ...myProperties(s).map((m) => m.prop.level)),
      target: 3,
    }),
  },
  {
    id: "rentista", title: "Rentista Solar", description: "Receba 500 LIGHT do jogo em aluguéis",
    check: (s) => s.totalRentEarned >= 500,
    progress: (s) => ({ current: Math.min(500, s.totalRentEarned), target: 500 }),
  },
  {
    id: "prestador", title: "Prestador do Bairro", description: "Complete 5 missões de serviço",
    check: (s) => s.stats.services >= 5,
    progress: (s) => ({ current: Math.min(5, s.stats.services), target: 5 }),
  },
  {
    id: "volta-5", title: "Maratonista Solar", description: "Complete 5 voltas no tabuleiro",
    check: (s) => s.player.lap >= 5,
    progress: (s) => ({ current: Math.min(5, s.player.lap), target: 5 }),
  },
  {
    id: "queimador", title: "Queima Controlada", description: "Queime 1.000 LIGHT do jogo evoluindo",
    check: (s) => s.totalBurned >= 1000,
    progress: (s) => ({ current: Math.min(1000, s.totalBurned), target: 1000 }),
  },
  {
    id: "magnata-solar", title: "Magnata Solar", description: `Alcance patrimônio de ${MAGNATA_TARGET.toLocaleString("pt-BR")} LIGHT do jogo`,
    check: (s) => netWorth(s, s.player) >= MAGNATA_TARGET,
    progress: (s) => ({ current: Math.min(MAGNATA_TARGET, netWorth(s, s.player)), target: MAGNATA_TARGET }),
  },
];

export function milestoneStatus(state: GameState) {
  return MILESTONES.map((m) => ({
    id: m.id, title: m.title, description: m.description,
    earned: state.badges.includes(m.id),
    ...m.progress(state),
  }));
}

/** Desbloqueia selos novos (com log). Devolve os ids recém-conquistados. */
function awardBadges(s: GameState): string[] {
  const fresh: string[] = [];
  for (const m of MILESTONES) {
    if (!s.badges.includes(m.id) && m.check(s)) {
      s.badges.push(m.id);
      fresh.push(m.id);
      log(s, `Selo desbloqueado: ${m.title}! ${m.description}.`);
    }
  }
  return fresh;
}

export function createGame(playerId: string, playerName: string, date = todayKey()): GameState {
  const properties: Record<number, PropertyState> = {};
  for (const bot of BOT_SEED) {
    for (const [tileId, level] of bot.props) {
      properties[tileId] = { ownerId: bot.id, level, powered: true, energyDue: 0, invested: 0 };
    }
  }
  const state: GameState = {
    version: 1,
    player: {
      id: playerId,
      name: playerName,
      isBot: false,
      balance: WELCOME_BALANCE,
      position: 0,
      lap: 1,
      color: "#f59e0b",
    },
    bots: BOT_SEED.map((b) => ({
      id: b.id, name: b.name, isBot: true, balance: b.balance,
      position: b.position, lap: 1, color: b.color,
      style: BOT_PROFILES[b.id]?.style,
      tagline: BOT_PROFILES[b.id]?.tagline,
    })),
    properties,
    rollsUsed: 0,
    rollsDate: date,
    bonusRolls: 0,
    history: [],
    pendingMission: null,
    pendingEvent: null,
    totalBurned: 0,
    totalRentEarned: 0,
    daily: { date, progress: {}, claimed: [] },
    season: {
      week: weekKeyOf(date),
      points: Object.fromEntries([playerId, ...BOT_SEED.map((b) => b.id)].map((id) => [id, 0])),
    },
    badges: [],
    stats: { rolls: 0, buys: 0, evolves: 0, services: 0, events: 0 },
  };
  log(state, `Boas-vindas! Você ganhou ${WELCOME_BALANCE} LIGHT do jogo pra começar.`);
  log(state, "Role os dados, caia num terreno vazio e compre. Complete uma região pra ganhar bônus e +50% de aluguel nela!");
  return state;
}

export function clone(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function ensureDailyReset(state: GameState, date = todayKey()): GameState {
  const week = weekKeyOf(date);
  if (state.rollsDate === date && state.daily?.date === date && state.season?.week === week) {
    return state;
  }
  const s = clone(state);
  if (s.rollsDate !== date) {
    s.rollsDate = date;
    s.rollsUsed = 0;
    log(s, "Novo dia: lançamentos recarregados e missões diárias novas no painel.");
  }
  if (s.daily?.date !== date) s.daily = { date, progress: {}, claimed: [] };
  if (s.season?.week !== week) {
    s.season = {
      week,
      points: Object.fromEntries([s.player.id, ...s.bots.map((b) => b.id)].map((id) => [id, 0])),
    };
    log(s, `Nova temporada do ranking (${seasonLabel(date)}): pontos zerados pra todo mundo. Boa sorte!`);
  }
  return s;
}

/** Completa saves antigos (antes das missões/temporada/selos) sem perder nada. */
export function hydrateGame(raw: GameState, date = todayKey()): GameState {
  const s = clone(raw);
  s.pendingEvent = s.pendingEvent ?? null;
  s.daily = s.daily ?? { date, progress: {}, claimed: [] };
  s.season = s.season ?? {
    week: weekKeyOf(date),
    points: Object.fromEntries([s.player.id, ...s.bots.map((b) => b.id)].map((id) => [id, 0])),
  };
  s.badges = s.badges ?? [];
  s.stats = s.stats ?? { rolls: 0, buys: 0, evolves: 0, services: 0, events: 0 };
  for (const bot of s.bots) {
    bot.style = bot.style ?? BOT_PROFILES[bot.id]?.style;
    bot.tagline = bot.tagline ?? BOT_PROFILES[bot.id]?.tagline;
  }
  return ensureDailyReset(s, date);
}

export function myProperties(state: GameState): Array<{ tile: Tile; prop: PropertyState }> {
  return Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === state.player.id)
    .map(([id, prop]) => ({ tile: TILES[Number(id)], prop }))
    .sort((a, b) => a.tile.id - b.tile.id);
}

/** Lançamentos/dia: base + 2 por propriedade + 1 por nível somado. */
export function dailyRollLimit(state: GameState): number {
  const mine = myProperties(state);
  return BASE_ROLLS_PER_DAY + mine.length * 2 + mine.reduce((a, m) => a + m.prop.level, 0);
}

export function rollsRemaining(state: GameState): number {
  return Math.max(0, dailyRollLimit(state) - state.rollsUsed) + state.bonusRolls;
}

export function rentFor(tile: Tile, prop: PropertyState): number {
  if (!tile.baseRent) return 0;
  return Math.round(tile.baseRent * RENT_MULTIPLIERS[prop.level]);
}

export function energyCostFor(tile: Tile, prop: PropertyState): number {
  const rarityBase = { comum: 10, raro: 16, epico: 24, lendario: 36 }[tile.rarity ?? "comum"];
  return rarityBase + prop.level * 8;
}

export function evolveCostFor(tile: Tile, prop: PropertyState): number | null {
  if (prop.level >= 3 || !tile.price) return null;
  return Math.round(tile.price * EVOLVE_FACTORS[prop.level]);
}

export function sellValueFor(tile: Tile, prop: PropertyState): number {
  return Math.round(((tile.price ?? 0) + prop.invested) * SELL_BACK_RATE);
}

export function totalEnergyDue(state: GameState): number {
  return myProperties(state).reduce((a, m) => a + m.prop.energyDue, 0);
}

export function netWorth(state: GameState, who: PlayerState): number {
  const props = Object.entries(state.properties)
    .filter(([, p]) => p.ownerId === who.id)
    .reduce((a, [id, p]) => a + (TILES[Number(id)].price ?? 0) + p.invested, 0);
  return who.balance + props;
}

export function ranking(state: GameState): Array<{ who: PlayerState; worth: number; props: number }> {
  return [state.player, ...state.bots]
    .map((who) => ({
      who,
      worth: netWorth(state, who),
      props: Object.values(state.properties).filter((p) => p.ownerId === who.id).length,
    }))
    .sort((a, b) => b.worth - a.worth);
}

/** Aluguel valendo no estado: região completa do dono = +50%. */
export function rentForInState(state: GameState, tile: Tile, prop: PropertyState): number {
  const base = rentFor(tile, prop);
  return ownsCompleteRegion(state, prop.ownerId, tile.id)
    ? Math.round(base * REGION_RENT_MULTIPLIER)
    : base;
}

/** Ranking da temporada (semana atual): pontos primeiro, patrimônio desempata. */
export function seasonRanking(state: GameState) {
  return [state.player, ...state.bots]
    .map((who) => ({
      who,
      points: state.season.points[who.id] ?? 0,
      worth: netWorth(state, who),
      props: Object.values(state.properties).filter((p) => p.ownerId === who.id).length,
    }))
    .sort((a, b) => b.points - a.points || b.worth - a.worth);
}

export const DAILY_MISSION_POOL: DailyMissionDef[] = [
  { id: "rolar-5", title: "Giro rápido", description: "Role os dados 5 vezes hoje", metric: "rolls", target: 5, reward: 60 },
  { id: "rolar-10", title: "Maratona de dados", description: "Role os dados 10 vezes hoje", metric: "rolls", target: 10, reward: 120 },
  { id: "dupla-1", title: "Dupla da sorte", description: "Tire uma dupla nos dados", metric: "doubles", target: 1, reward: 50 },
  { id: "comprar-1", title: "Expansão solar", description: "Compre 1 terreno hoje", metric: "buys", target: 1, reward: 100 },
  { id: "evoluir-1", title: "Obra do dia", description: "Evolua 1 propriedade hoje", metric: "evolves", target: 1, reward: 100 },
  { id: "servico-1", title: "Mão amiga", description: "Complete 1 missão de serviço", metric: "services", target: 1, reward: 40 },
  { id: "servico-2", title: "Prestador requisitado", description: "Complete 2 missões de serviço", metric: "services", target: 2, reward: 80 },
  { id: "volta-1", title: "Volta completa", description: "Complete 1 volta no tabuleiro", metric: "laps", target: 1, reward: 80 },
  { id: "evento-2", title: "Caçador de sorte", description: "Caia em 2 casas de Sorte/Evento", metric: "events", target: 2, reward: 50 },
  { id: "aluguel-100", title: "Aluguel pingando", description: "Receba 100 LIGHT do jogo em aluguéis hoje", metric: "rentEarned", target: 100, reward: 90 },
];

/** 3 missões do dia, determinísticas pela data (giram todo dia, iguais pra todo mundo). */
export function dailyMissionsFor(date: string): DailyMissionDef[] {
  let hash = 0;
  for (const ch of date) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const picked: DailyMissionDef[] = [];
  const usedMetrics = new Set<DailyMetric>();
  let cursor = hash;
  while (picked.length < 3) {
    cursor = (cursor * 1103515245 + 12345) >>> 0;
    const candidate = DAILY_MISSION_POOL[cursor % DAILY_MISSION_POOL.length];
    if (picked.includes(candidate) || usedMetrics.has(candidate.metric)) continue;
    picked.push(candidate);
    usedMetrics.add(candidate.metric);
  }
  return picked;
}

export function dailyMissionStatus(state: GameState) {
  return dailyMissionsFor(state.daily.date).map((def) => {
    const progress = Math.min(def.target, state.daily.progress[def.metric] ?? 0);
    return {
      ...def,
      progress,
      done: progress >= def.target,
      claimed: state.daily.claimed.includes(def.id),
    };
  });
}

export function claimDailyMission(
  state: GameState,
  missionId: string,
): { state: GameState; ok: boolean; reason?: string; reward?: number } {
  const status = dailyMissionStatus(state).find((m) => m.id === missionId);
  if (!status) return { state, ok: false, reason: "Essa missão não é de hoje." };
  if (status.claimed) return { state, ok: false, reason: "Recompensa já resgatada hoje." };
  if (!status.done) return { state, ok: false, reason: "Missão ainda não concluída." };
  const s = clone(state);
  s.daily.claimed.push(missionId);
  s.player.balance += status.reward;
  addSeasonPoints(s, s.player.id, 20);
  log(s, `Missão diária "${status.title}" resgatada: +${status.reward} LIGHT do jogo e +20 pontos na temporada.`);
  awardBadges(s);
  return { state: s, ok: true, reward: status.reward };
}

export interface RollResult {
  state: GameState;
  ok: boolean;
  reason?: string;
  doubles: boolean;
}

/** Consome um lançamento. Dupla = lançamento extra grátis. */
export function beginRoll(state: GameState, d1: number, d2: number, date = todayKey()): RollResult {
  let s = ensureDailyReset(state, date);
  if (rollsRemaining(s) <= 0) {
    return { state: s, ok: false, reason: "Sem lançamentos hoje. Recarregue ou volte amanhã.", doubles: false };
  }
  s = clone(s);
  if (s.bonusRolls > 0 && dailyRollLimit(s) - s.rollsUsed <= 0) s.bonusRolls -= 1;
  else s.rollsUsed += 1;
  const doubles = d1 === d2;
  s.stats.rolls += 1;
  bumpDaily(s, "rolls");
  if (doubles) {
    s.bonusRolls += 1;
    bumpDaily(s, "doubles");
    addSeasonPoints(s, s.player.id, 2);
    log(s, `Dupla (${d1}+${d2})! Você ganhou um lançamento extra grátis.`);
  }
  return { state: s, ok: true, doubles };
}

export function rechargeRolls(state: GameState): { state: GameState; ok: boolean; reason?: string } {
  if (state.player.balance < RECHARGE_COST) {
    return { state, ok: false, reason: `Saldo insuficiente: recarregar custa ${RECHARGE_COST} LIGHT do jogo.` };
  }
  const s = clone(state);
  s.player.balance -= RECHARGE_COST;
  s.bonusRolls += RECHARGE_ROLLS;
  log(s, `Recarga: -${RECHARGE_COST} LIGHT do jogo, +${RECHARGE_ROLLS} lançamentos.`);
  return { state: s, ok: true };
}

/**
 * Move o peão. Ao completar a volta (passar pelo Início): bônus da volta
 * e cobrança de energia de todas as suas propriedades. Sem saldo pra
 * energia = propriedade sem energia (inútil, não cobra aluguel) até pagar.
 */
export function movePlayer(state: GameState, steps: number): { state: GameState; passedStart: boolean } {
  const s = clone(state);
  const raw = s.player.position + steps;
  const passedStart = raw >= BOARD_SIZE;
  s.player.position = raw % BOARD_SIZE;
  if (passedStart) {
    s.player.lap += 1;
    s.player.balance += LAP_BONUS;
    bumpDaily(s, "laps");
    addSeasonPoints(s, s.player.id, 10);
    log(s, `Volta ${s.player.lap}! Bônus de +${LAP_BONUS} LIGHT do jogo ao passar pelo Início.`);
    chargeEnergy(s);
    awardBadges(s);
  }
  return { state: s, passedStart };
}

function chargeEnergy(s: GameState): void {
  const mine = myProperties(s);
  if (mine.length === 0) return;
  const total = mine.reduce((a, m) => a + energyCostFor(m.tile, m.prop), 0);
  if (s.player.balance >= total) {
    s.player.balance -= total;
    for (const m of mine) {
      s.properties[m.tile.id].powered = true;
      s.properties[m.tile.id].energyDue = 0;
    }
    log(s, `Conta de energia da volta: -${total} LIGHT do jogo (${mine.length} propriedade(s) ligadas).`);
  } else {
    for (const m of mine) {
      s.properties[m.tile.id].powered = false;
      s.properties[m.tile.id].energyDue = energyCostFor(m.tile, m.prop);
    }
    log(s, `Sem saldo pra energia (${total} LIGHT do jogo): suas propriedades ficaram SEM ENERGIA e não cobram aluguel até pagar a conta.`);
  }
}

export function payEnergyBill(state: GameState): { state: GameState; ok: boolean; reason?: string } {
  const due = totalEnergyDue(state);
  if (due <= 0) return { state, ok: false, reason: "Nenhuma conta de energia pendente." };
  if (state.player.balance < due) {
    return { state, ok: false, reason: `Saldo insuficiente: a conta é ${due} LIGHT do jogo. Faça missões pra ganhar créditos.` };
  }
  const s = clone(state);
  s.player.balance -= due;
  for (const m of myProperties(s)) {
    s.properties[m.tile.id].powered = true;
    s.properties[m.tile.id].energyDue = 0;
  }
  log(s, `Conta de energia paga: -${due} LIGHT do jogo. Propriedades ligadas de novo!`);
  return { state: s, ok: true };
}

const MISSIONS: Array<Omit<Mission, "id">> = [
  {
    title: "Entrega do patrocinador",
    prompt: "O Mercado Luz pediu uma entrega. O que vai na caixa?",
    options: ["Painéis solares e cabos", "Gelo e refrigerante", "Areia de construção"],
    correctIndex: 0, reward: 60,
  },
  {
    title: "Quiz solar",
    prompt: "O que uma placa fotovoltaica faz?",
    options: ["Guarda água da chuva", "Converte luz do sol em energia elétrica", "Esfria o telhado com vento"],
    correctIndex: 1, reward: 50,
  },
  {
    title: "Serviço pra vizinha",
    prompt: "A vizinha ficou sem bateria no carro elétrico. Como ajudar?",
    options: ["Empurrar até a esquina", "Chamar um guincho caro", "Oferecer o totem de recarga da sua usina"],
    correctIndex: 2, reward: 70,
  },
  {
    title: "Quiz LightDeFi",
    prompt: "Pra evoluir uma propriedade no jogo, o que acontece com os créditos?",
    options: ["São queimados (saem do saldo do jogo)", "Voltam dobrados", "Viram desconto no mercado"],
    correctIndex: 0, reward: 50,
  },
  {
    title: "Mutirão de instalação",
    prompt: "Qual item NÃO pode faltar numa instalação solar segura?",
    options: ["Guarda-chuva", "Equipamento de proteção e inversor", "Caixa de som"],
    correctIndex: 1, reward: 80,
  },
  {
    title: "Entrega rápida",
    prompt: "Entrega certa pro Café Fotovoltaico:",
    options: ["Café e copos recicláveis", "Pneus usados", "Tinta de parede"],
    correctIndex: 0, reward: 45,
  },
];

export const EVENT_CARDS: EventCard[] = [
  { id: "sol-forte", title: "Dia de sol forte", text: "Céu limpo o dia todo: suas placas renderam bônus.", delta: 80 },
  { id: "patrocinador", title: "Patrocinador feliz", text: "O patrocinador gostou do seu post e mandou um bônus.", delta: 60 },
  { id: "manutencao", title: "Manutenção inesperada", text: "O inversor pediu revisão urgente.", delta: -50 },
  { id: "totem", title: "Totem de recarga", text: "Vizinho pagou pelo uso do seu totem de recarga.", delta: 40 },
  { id: "nuvem", title: "Nuvem passageira", text: "Semana nublada: cada propriedade produziu menos.", perProperty: -15, delta: -10 },
  { id: "mutirao-bairro", title: "Mutirão no bairro", text: "Você ajudou a instalar placas no bairro e foi pago pelo serviço.", delta: 70 },
  { id: "festival", title: "Festival Solar da cidade", text: "A cidade fez festival e cada propriedade sua faturou com visitantes.", delta: 20, perProperty: 25 },
  {
    id: "contrato-prefeitura", title: "Contrato com a prefeitura",
    text: "A prefeitura quer energia limpa pros prédios públicos. Como fechar?",
    choices: [
      { label: "Assinar o contrato cheio (+150)", delta: 150, result: "Contrato assinado! A prefeitura pagou em dia." },
      { label: "Adiantamento menor + 2 lançamentos (+60)", delta: 60, bonusRolls: 2, result: "Adiantamento no bolso e fôlego pra jogar mais." },
    ],
  },
  {
    id: "placas-extras", title: "Oferta de placas extras",
    text: "Um fornecedor ofereceu placas com desconto, só hoje.",
    choices: [
      { label: "Investir agora (-80, +2 lançamentos)", delta: -80, bonusRolls: 2, result: "Placas instaladas: mais energia, mais jogo." },
      { label: "Guardar os créditos (+30 de economia)", delta: 30, result: "Você negociou e ainda economizou na conta." },
    ],
  },
  {
    id: "feira-solar", title: "Feira de energia solar",
    text: "Tem feira solar na praça neste fim de semana.",
    choices: [
      { label: "Expor suas usinas (+90)", delta: 90, result: "Sua exposição bombou e rendeu clientes." },
      { label: "Descansar e recarregar (+1 lançamento)", delta: 0, bonusRolls: 1, result: "Baterias cheias, cabeça fria." },
    ],
  },
  { id: "granizo", title: "Chuva de granizo", text: "Granizo trincou uma placa: conserto emergencial.", delta: -70 },
  { id: "premio-bairro", title: "Prêmio do bairro", text: "Seu projeto solar ganhou o prêmio de sustentabilidade do bairro.", delta: 110 },
  {
    id: "conta-surpresa", title: "Conta surpresa",
    text: "Chegou uma taxa de conexão que você não esperava.",
    choices: [
      { label: "Pagar à vista (-40, +1 lançamento)", delta: -40, bonusRolls: 1, result: "Pago e religado rapidinho." },
      { label: "Parcelar com juros (-65)", delta: -65, result: "Parcelado… os juros doeram um pouco." },
    ],
  },
  { id: "solsticio", title: "Solstício de verão", text: "O dia mais longo do ano: produção recorde!", delta: 100 },
  { id: "indicacao", title: "Indicação de vizinho", text: "Um vizinho indicou seu serviço pra rua inteira.", delta: 55 },
  { id: "poeira", title: "Poeira nas placas", text: "Estrada de terra levantou poeira: limpeza em cada propriedade.", delta: -10, perProperty: -10 },
];

function applyEventDelta(s: GameState, rawDelta: number): number {
  const delta = rawDelta < 0 ? -Math.min(-rawDelta, s.player.balance) : rawDelta;
  s.player.balance += delta;
  return delta;
}

/** Resolve a escolha de uma carta de evento pendente. */
export function chooseEvent(
  state: GameState,
  choiceIndex: number,
): { state: GameState; ok: boolean; reason?: string; delta?: number } {
  if (!state.pendingEvent) return { state, ok: false, reason: "Nenhum evento aguardando escolha." };
  const choice = state.pendingEvent.choices[choiceIndex];
  if (!choice) return { state, ok: false, reason: "Escolha inválida." };
  const s = clone(state);
  const title = s.pendingEvent!.title;
  s.pendingEvent = null;
  const delta = applyEventDelta(s, choice.delta);
  if (choice.bonusRolls) s.bonusRolls += choice.bonusRolls;
  addSeasonPoints(s, s.player.id, 3);
  log(s, `${title}: ${choice.result} (${delta >= 0 ? "+" : ""}${delta} LIGHT do jogo${choice.bonusRolls ? `, +${choice.bonusRolls} lançamento(s)` : ""})`);
  awardBadges(s);
  return { state: s, ok: true, delta };
}

export function makeMission(seed: number): Mission {
  const m = MISSIONS[Math.abs(Math.floor(seed)) % MISSIONS.length];
  return { ...m, id: `missao-${Math.abs(Math.floor(seed))}-${m.title}` };
}

export interface LandingResult {
  state: GameState;
  /** terreno vazio que pode ser comprado (modal na UI) */
  offerTileId: number | null;
}

/** Resolve a casa onde o peão parou: aluguel, evento, missão, cantos. */
export function resolveLanding(state: GameState, rng: () => number = Math.random): LandingResult {
  const s = clone(state);
  const tile = TILES[s.player.position];
  let offerTileId: number | null = null;

  if (tile.kind === "terreno") {
    const prop = s.properties[tile.id];
    if (!prop) {
      offerTileId = tile.id;
      log(s, `Você caiu em ${tile.name} (${tile.rarity}), vazio por ${tile.price} LIGHT do jogo.`);
    } else if (prop.ownerId === s.player.id) {
      const bonus = 10 + prop.level * 5;
      s.player.balance += bonus;
      log(s, `Visita técnica na sua propriedade ${tile.name}: +${bonus} LIGHT do jogo de produção extra.`);
    } else {
      const owner = s.bots.find((b) => b.id === prop.ownerId);
      if (!prop.powered) {
        log(s, `${tile.name} está sem energia: ${owner?.name ?? "o dono"} não cobra aluguel.`);
      } else {
        const rent = rentForInState(s, tile, prop);
        const paid = Math.min(rent, s.player.balance);
        s.player.balance -= paid;
        if (owner) {
          owner.balance += paid;
          addSeasonPoints(s, owner.id, Math.max(1, Math.round(paid / 10)));
        }
        const fala = owner ? ` ${owner.name}: “${botLine(owner.id, "rentReceived", rng)}”` : "";
        log(s, `Aluguel: -${paid} LIGHT do jogo pra ${owner?.name ?? "o dono"} (${tile.name}, ${LEVEL_NAMES[prop.level]}).${fala}`);
        if (paid < rent) log(s, "Seu saldo não cobriu o aluguel inteiro. Faça missões pra se recuperar!");
      }
    }
  } else if (tile.kind === "comercio" || tile.kind === "servico") {
    s.pendingMission = makeMission(Math.floor(rng() * 100000));
    log(s, `${tile.name}: missão de serviço disponível — complete pra ganhar créditos.`);
  } else if (tile.kind === "evento") {
    const card = EVENT_CARDS[Math.floor(rng() * EVENT_CARDS.length) % EVENT_CARDS.length];
    s.stats.events += 1;
    bumpDaily(s, "events");
    if (card.choices && card.choices.length > 0) {
      s.pendingEvent = { cardId: card.id, title: card.title, text: card.text, choices: card.choices };
      log(s, `${card.title}: ${card.text} Escolha como resolver.`);
    } else {
      const raw = (card.delta ?? 0) + (card.perProperty ?? 0) * myProperties(s).length;
      const delta = applyEventDelta(s, raw);
      if (card.bonusRolls) s.bonusRolls += card.bonusRolls;
      log(s, `${card.title}: ${card.text} (${delta >= 0 ? "+" : ""}${delta} LIGHT do jogo)`);
    }
  } else if (tile.kind === "energia") {
    const due = totalEnergyDue(s);
    if (due > 0) log(s, `Central de Energia: você tem ${due} LIGHT do jogo de conta pendente. Pague pra religar suas propriedades.`);
    else {
      s.player.balance += 30;
      log(s, "Central de Energia: tudo em dia! Bônus de +30 LIGHT do jogo.");
    }
  } else if (tile.kind === "descanso") {
    s.player.balance += 20;
    s.bonusRolls += 1;
    log(s, "Descanso Solar: baterias recarregadas. +20 LIGHT do jogo e +1 lançamento extra.");
  } else if (tile.kind === "inicio") {
    s.player.balance += 50;
    log(s, "Parou certinho no Início! Bônus extra de +50 LIGHT do jogo.");
  }
  awardBadges(s);
  return { state: s, offerTileId };
}

export function completeMission(
  state: GameState,
  chosenIndex: number,
): { state: GameState; ok: boolean; correct: boolean } {
  if (!state.pendingMission) return { state, ok: false, correct: false };
  const s = clone(state);
  const mission = s.pendingMission as Mission;
  const correct = chosenIndex === mission.correctIndex;
  s.pendingMission = null;
  if (correct) {
    s.player.balance += mission.reward;
    s.stats.services += 1;
    bumpDaily(s, "services");
    addSeasonPoints(s, s.player.id, 5);
    log(s, `Missão "${mission.title}" concluída: +${mission.reward} LIGHT do jogo.`);
    awardBadges(s);
  } else {
    log(s, `Missão "${mission.title}": resposta errada, sem recompensa dessa vez.`);
  }
  return { state: s, ok: true, correct };
}

export function requestMission(state: GameState, rng: () => number = Math.random): GameState {
  const s = clone(state);
  s.pendingMission = makeMission(Math.floor(rng() * 100000));
  log(s, "Missão avulsa aceita: preste o serviço pra ganhar créditos.");
  return s;
}

export function buyProperty(state: GameState, tileId: number): { state: GameState; ok: boolean; reason?: string } {
  const tile = TILES[tileId];
  if (tile.kind !== "terreno" || !tile.price) return { state, ok: false, reason: "Essa casa não é um terreno comprável." };
  if (state.properties[tileId]) return { state, ok: false, reason: "Esse terreno já tem dono." };
  if (state.player.balance < tile.price) {
    return { state, ok: false, reason: `Saldo insuficiente: custa ${tile.price} LIGHT do jogo.` };
  }
  const s = clone(state);
  const region = regionOfTile(tileId);
  const hadRegion = region ? ownsCompleteRegion(s, s.player.id, tileId) : false;
  s.player.balance -= tile.price;
  s.properties[tileId] = { ownerId: s.player.id, level: 0, powered: true, energyDue: 0, invested: 0 };
  s.stats.buys += 1;
  bumpDaily(s, "buys");
  addSeasonPoints(s, s.player.id, 10);
  log(s, `Comprou ${tile.name} (${tile.rarity}) por ${tile.price} LIGHT do jogo. Aluguel base: ${rentForInState(s, tile, s.properties[tileId])}/visita.`);
  if (region && !hadRegion && ownsCompleteRegion(s, s.player.id, tileId)) {
    s.player.balance += REGION_BONUS;
    addSeasonPoints(s, s.player.id, 50);
    log(s, `Região completa: ${region.name}! Bônus de +${REGION_BONUS} LIGHT do jogo e aluguel +50% nos 4 lotes da região.`);
  } else if (region) {
    const prog = regionProgress(s, s.player.id).find((r) => r.region.id === region.id);
    if (prog && prog.owned >= 2) {
      log(s, `Região ${region.name}: ${prog.owned}/${prog.total} lotes seus. Faltam: ${prog.missing.join(", ")}.`);
    }
  }
  awardBadges(s);
  return { state: s, ok: true };
}

export function evolveProperty(state: GameState, tileId: number): { state: GameState; ok: boolean; reason?: string } {
  const tile = TILES[tileId];
  const prop = state.properties[tileId];
  if (!prop || prop.ownerId !== state.player.id) return { state, ok: false, reason: "Essa propriedade não é sua." };
  const cost = evolveCostFor(tile, prop);
  if (cost === null) return { state, ok: false, reason: "Já está no nível máximo (Prédio)." };
  if (!prop.powered) return { state, ok: false, reason: "Sem energia não dá pra construir. Pague a conta de energia primeiro." };
  if (state.player.balance < cost) return { state, ok: false, reason: `Saldo insuficiente: evoluir custa ${cost} LIGHT do jogo (queima).` };
  const s = clone(state);
  s.player.balance -= cost;
  s.totalBurned += cost;
  s.properties[tileId].level += 1;
  s.properties[tileId].invested += cost;
  s.stats.evolves += 1;
  bumpDaily(s, "evolves");
  addSeasonPoints(s, s.player.id, 15);
  log(s, `Evoluiu ${tile.name} pra ${LEVEL_NAMES[s.properties[tileId].level]}: ${cost} LIGHT do jogo queimados. Novo aluguel: ${rentForInState(s, tile, s.properties[tileId])}/visita.`);
  awardBadges(s);
  return { state: s, ok: true };
}

export function sellProperty(state: GameState, tileId: number): { state: GameState; ok: boolean; reason?: string } {
  const tile = TILES[tileId];
  const prop = state.properties[tileId];
  if (!prop || prop.ownerId !== state.player.id) return { state, ok: false, reason: "Essa propriedade não é sua." };
  const value = sellValueFor(tile, prop);
  const s = clone(state);
  delete s.properties[tileId];
  s.player.balance += value;
  log(s, `Vendeu ${tile.name} de volta ao banco por ${value} LIGHT do jogo (60% do investido).`);
  return { state: s, ok: true };
}

/**
 * Vida dos bots entre os seus lançamentos, cada um com seu estilo:
 * agressivo compra quase tudo, conservador só barato com reserva,
 * colecionador mira fechar região. Bots pagam aluguel pra você, evoluem,
 * compram lotes vazios, pontuam na temporada e falam (log).
 */
export function botActivity(state: GameState, rng: () => number = Math.random): GameState {
  const s = clone(state);
  const roll = rng();
  const mine = myProperties(s).filter((m) => m.prop.powered);

  // 1) Bot cai numa propriedade sua e paga aluguel.
  if (roll < 0.35 && mine.length > 0) {
    const target = mine[Math.floor(rng() * mine.length) % mine.length];
    const bot = s.bots[Math.floor(rng() * s.bots.length) % s.bots.length];
    const rent = Math.min(rentForInState(s, target.tile, target.prop), bot.balance);
    if (rent > 0) {
      bot.balance -= rent;
      bot.position = target.tile.id;
      s.player.balance += rent;
      s.totalRentEarned += rent;
      bumpDaily(s, "rentEarned", rent);
      addSeasonPoints(s, s.player.id, Math.max(1, Math.round(rent / 10)));
      log(s, `${bot.name} caiu em ${target.tile.name} e pagou ${rent} LIGHT do jogo de aluguel pra você! ${bot.name}: \u201c${botLine(bot.id, "rentPaid", rng)}\u201d`);
      awardBadges(s);
    }
    return s;
  }

  // 2) Bot evolui uma propriedade dele.
  if (roll < 0.55) {
    const botProps = Object.entries(s.properties).filter(([, p]) => p.ownerId !== s.player.id && p.level < 3);
    if (botProps.length > 0) {
      const [id, prop] = botProps[Math.floor(rng() * botProps.length) % botProps.length];
      const tile = TILES[Number(id)];
      const cost = evolveCostFor(tile, prop) ?? 0;
      const bot = s.bots.find((b) => b.id === prop.ownerId);
      const reserve = bot?.style === "conservador" ? 300 : 0;
      if (bot && cost > 0 && bot.balance - cost >= reserve) {
        bot.balance -= cost;
        s.properties[Number(id)].level += 1;
        s.properties[Number(id)].invested += cost;
        addSeasonPoints(s, bot.id, 15);
        log(s, `${bot.name} evoluiu ${tile.name} pra ${LEVEL_NAMES[s.properties[Number(id)].level]} (queimou ${cost} LIGHT do jogo). ${bot.name}: \u201c${botLine(bot.id, "evolve", rng)}\u201d`);
        return s;
      }
    }
  }

  // 3) Bot compra um lote vazio (nunca o que você está pisando/ofertado).
  if (roll < 0.8) {
    const bot = s.bots[Math.floor(rng() * s.bots.length) % s.bots.length];
    const style = bot.style ?? "equilibrado";
    const reserve = style === "agressivo" ? 50 : style === "conservador" ? 400 : 150;
    const candidates = TILES.filter(
      (t) => t.kind === "terreno" && t.price && !s.properties[t.id] && t.id !== s.player.position,
    ).filter((t) => bot.balance - (t.price ?? 0) >= reserve)
      .filter((t) => style !== "conservador" || (t.price ?? 0) <= 300);
    if (candidates.length > 0) {
      const score = (t: Tile) => {
        let v = rng() * 100;
        if (style === "colecionador") {
          const region = regionOfTile(t.id);
          const ownedInRegion = region
            ? region.tileIds.filter((id) => s.properties[id]?.ownerId === bot.id).length
            : 0;
          v += ownedInRegion * 120; // mira fechar a região
        }
        if (style === "agressivo") v += (t.price ?? 0) / 5; // mira os caros/lendários
        if (style === "conservador") v += 300 - (t.price ?? 0); // mira os baratos
        return v;
      };
      const tile = candidates.sort((a, b) => score(b) - score(a))[0];
      bot.balance -= tile.price ?? 0;
      bot.position = tile.id;
      s.properties[tile.id] = { ownerId: bot.id, level: 0, powered: true, energyDue: 0, invested: 0 };
      addSeasonPoints(s, bot.id, 10);
      const region = regionOfTile(tile.id);
      const closed = region && ownsCompleteRegion(s, bot.id, tile.id);
      log(s, `${bot.name} comprou ${tile.name} por ${tile.price} LIGHT do jogo${closed ? ` e fechou a região ${region.name}!` : "."} ${bot.name}: \u201c${botLine(bot.id, "buy", rng)}\u201d`);
      return s;
    }
  }

  // 4) Bot passeia pelo tabuleiro (e às vezes comenta).
  const bot = s.bots[Math.floor(rng() * s.bots.length) % s.bots.length];
  const steps = 2 + Math.floor(rng() * 10);
  const raw = bot.position + steps;
  bot.position = raw % BOARD_SIZE;
  if (raw >= BOARD_SIZE) {
    bot.lap += 1;
    bot.balance += LAP_BONUS;
    addSeasonPoints(s, bot.id, 10);
    log(s, `${bot.name} completou a volta ${bot.lap} e pegou o bônus de ${LAP_BONUS} LIGHT do jogo. ${bot.name}: \u201c${botLine(bot.id, "idle", rng)}\u201d`);
  }
  return s;
}
