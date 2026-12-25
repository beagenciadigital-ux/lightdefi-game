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

export interface PlayerState {
  id: string;
  name: string;
  isBot: boolean;
  balance: number;
  position: number;
  lap: number;
  color: string;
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
  totalBurned: number; // créditos queimados evoluindo (saldo do jogo)
  totalRentEarned: number;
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

function log(state: GameState, msg: string): void {
  state.history = [msg, ...state.history].slice(0, 30);
}

export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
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
    })),
    properties,
    rollsUsed: 0,
    rollsDate: date,
    bonusRolls: 0,
    history: [],
    pendingMission: null,
    totalBurned: 0,
    totalRentEarned: 0,
  };
  log(state, `Boas-vindas! Você ganhou ${WELCOME_BALANCE} LIGHT do jogo pra começar.`);
  log(state, "Role os dados, caia num terreno vazio e compre. Sem energia, o terreno não cobra aluguel.");
  return state;
}

export function clone(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function ensureDailyReset(state: GameState, date = todayKey()): GameState {
  if (state.rollsDate === date) return state;
  const s = clone(state);
  s.rollsDate = date;
  s.rollsUsed = 0;
  log(s, "Novo dia: seus lançamentos foram recarregados.");
  return s;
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
  if (doubles) {
    s.bonusRolls += 1;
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
    log(s, `Volta ${s.player.lap}! Bônus de +${LAP_BONUS} LIGHT do jogo ao passar pelo Início.`);
    chargeEnergy(s);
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

const EVENTS: Array<{ text: string; delta: number }> = [
  { text: "Dia de sol forte! Suas placas renderam bônus.", delta: 80 },
  { text: "Patrocinador gostou do seu post e mandou um bônus.", delta: 60 },
  { text: "Manutenção inesperada no inversor.", delta: -50 },
  { text: "Vizinho pagou pelo uso do seu totem de recarga.", delta: 40 },
  { text: "Semana nublada: produção menor.", delta: -30 },
  { text: "Você ajudou a instalar placas no bairro.", delta: 70 },
];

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
      log(s, `Você caiu na sua própria propriedade: ${tile.name}. Nada a pagar.`);
    } else {
      const owner = s.bots.find((b) => b.id === prop.ownerId);
      if (!prop.powered) {
        log(s, `${tile.name} está sem energia: ${owner?.name ?? "o dono"} não cobra aluguel.`);
      } else {
        const rent = rentFor(tile, prop);
        const paid = Math.min(rent, s.player.balance);
        s.player.balance -= paid;
        if (owner) owner.balance += paid;
        log(s, `Aluguel: -${paid} LIGHT do jogo pra ${owner?.name ?? "o dono"} (${tile.name}, ${LEVEL_NAMES[prop.level]}).`);
        if (paid < rent) log(s, "Seu saldo não cobriu o aluguel inteiro. Faça missões pra se recuperar!");
      }
    }
  } else if (tile.kind === "comercio" || tile.kind === "servico") {
    s.pendingMission = makeMission(Math.floor(rng() * 100000));
    log(s, `${tile.name}: missão de serviço disponível — complete pra ganhar créditos.`);
  } else if (tile.kind === "evento") {
    const ev = EVENTS[Math.floor(rng() * EVENTS.length) % EVENTS.length];
    const delta = ev.delta < 0 ? -Math.min(-ev.delta, s.player.balance) : ev.delta;
    s.player.balance += delta;
    log(s, `${tile.name}: ${ev.text} (${delta >= 0 ? "+" : ""}${delta} LIGHT do jogo)`);
  } else if (tile.kind === "energia") {
    const due = totalEnergyDue(s);
    if (due > 0) log(s, `Central de Energia: você tem ${due} LIGHT do jogo de conta pendente. Pague pra religar suas propriedades.`);
    else {
      s.player.balance += 30;
      log(s, "Central de Energia: tudo em dia! Bônus de +30 LIGHT do jogo.");
    }
  } else if (tile.kind === "descanso") {
    s.player.balance += 20;
    log(s, "Descanso Solar: recarregou as baterias. +20 LIGHT do jogo.");
  } else if (tile.kind === "inicio") {
    s.player.balance += 50;
    log(s, "Parou certinho no Início! Bônus extra de +50 LIGHT do jogo.");
  }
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
    log(s, `Missão "${mission.title}" concluída: +${mission.reward} LIGHT do jogo.`);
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
  s.player.balance -= tile.price;
  s.properties[tileId] = { ownerId: s.player.id, level: 0, powered: true, energyDue: 0, invested: 0 };
  log(s, `Comprou ${tile.name} (${tile.rarity}) por ${tile.price} LIGHT do jogo. Aluguel base: ${rentFor(tile, s.properties[tileId])}/visita.`);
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
  log(s, `Evoluiu ${tile.name} pra ${LEVEL_NAMES[s.properties[tileId].level]}: ${cost} LIGHT do jogo queimados. Novo aluguel: ${rentFor(tile, s.properties[tileId])}/visita.`);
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
 * Vida dos bots entre os seus lançamentos: às vezes um bot cai numa
 * propriedade sua e paga aluguel; às vezes evolui uma dele. Simples e
 * determinístico dado o rng.
 */
export function botActivity(state: GameState, rng: () => number = Math.random): GameState {
  const s = clone(state);
  const roll = rng();
  const mine = myProperties(s).filter((m) => m.prop.powered);
  if (roll < 0.35 && mine.length > 0) {
    const target = mine[Math.floor(rng() * mine.length) % mine.length];
    const bot = s.bots[Math.floor(rng() * s.bots.length) % s.bots.length];
    const rent = Math.min(rentFor(target.tile, target.prop), bot.balance);
    if (rent > 0) {
      bot.balance -= rent;
      bot.position = target.tile.id;
      s.player.balance += rent;
      s.totalRentEarned += rent;
      log(s, `${bot.name} caiu em ${target.tile.name} e pagou ${rent} LIGHT do jogo de aluguel pra você!`);
    }
    return s;
  }
  if (roll < 0.55) {
    const botProps = Object.entries(s.properties).filter(([, p]) => p.ownerId !== s.player.id && p.level < 3);
    if (botProps.length > 0) {
      const [id, prop] = botProps[Math.floor(rng() * botProps.length) % botProps.length];
      const tile = TILES[Number(id)];
      const cost = evolveCostFor(tile, prop) ?? 0;
      const bot = s.bots.find((b) => b.id === prop.ownerId);
      if (bot && bot.balance >= cost && cost > 0) {
        bot.balance -= cost;
        s.properties[Number(id)].level += 1;
        s.properties[Number(id)].invested += cost;
        log(s, `${bot.name} evoluiu ${tile.name} pra ${LEVEL_NAMES[s.properties[Number(id)].level]} (queimou ${cost} LIGHT do jogo).`);
      }
    }
  }
  return s;
}
