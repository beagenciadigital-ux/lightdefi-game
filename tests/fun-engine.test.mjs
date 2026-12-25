// Testes da diversão: eventos, missões diárias, regiões, selos,
// temporada, bots com personalidade e âncora em dólar do treino.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGame, hydrateGame, beginRoll, movePlayer, resolveLanding, buyProperty,
  evolveProperty, botActivity, chooseEvent, claimDailyMission, dailyMissionsFor,
  dailyMissionStatus, seasonRanking, weekKeyOf, seasonLabel, regionProgress,
  rentFor, rentForInState, milestoneStatus, fmtTrainingUsd, trainingUsdValue,
  EVENT_CARDS, REGIONS, REGION_BONUS, TILES, WELCOME_BALANCE,
} from "../lib/game-engine.ts";

const DATE = "2026-12-25"; // sexta

test("pelo menos 12 cartas de evento, algumas com escolha", () => {
  assert.ok(EVENT_CARDS.length >= 12, `só ${EVENT_CARDS.length} eventos`);
  const withChoice = EVENT_CARDS.filter((c) => (c.choices ?? []).length >= 2);
  assert.ok(withChoice.length >= 3);
  assert.equal(new Set(EVENT_CARDS.map((c) => c.id)).size, EVENT_CARDS.length);
});

test("evento com escolha fica pendente e resolve na escolha", () => {
  // acha um rng que cai numa carta com escolha
  let s = createGame("v", "V", DATE);
  s.player.position = 5; // Sorte Solar
  let landed = null;
  for (let i = 0; i < EVENT_CARDS.length; i++) {
    const r = resolveLanding(s, () => (i + 0.5) / EVENT_CARDS.length);
    if (r.state.pendingEvent) { landed = r; break; }
  }
  assert.ok(landed, "nenhuma carta com escolha sorteada");
  const before = landed.state.player.balance;
  const choice = landed.state.pendingEvent.choices[0];
  const done = chooseEvent(landed.state, 0);
  assert.equal(done.ok, true);
  assert.equal(done.state.pendingEvent, null);
  assert.equal(done.state.player.balance, before + Math.max(choice.delta, -before));
  // escolher de novo falha
  assert.equal(chooseEvent(done.state, 0).ok, false);
});

test("evento simples aplica delta e conta pra missão diária", () => {
  let s = createGame("v", "V", DATE);
  s.player.position = 14;
  // rng 0 -> primeira carta (sol forte, +80)
  const r = resolveLanding(s, () => 0);
  assert.equal(r.state.player.balance, WELCOME_BALANCE + 80);
  assert.equal(r.state.daily.progress.events, 1);
  assert.equal(r.state.stats.events, 1);
});

test("missões diárias: 3 por dia, giram por data, resgate paga uma vez", () => {
  const a = dailyMissionsFor("2026-12-25");
  const b = dailyMissionsFor("2026-12-26");
  assert.equal(a.length, 3);
  assert.equal(new Set(a.map((m) => m.metric)).size, 3);
  assert.notDeepEqual(a.map((m) => m.id), b.map((m) => m.id));
  // mesma data = mesmas missões (determinístico)
  assert.deepEqual(dailyMissionsFor(DATE).map((m) => m.id), a.map((m) => m.id));

  let s = createGame("v", "V", DATE);
  // força progresso completo da primeira missão
  const first = dailyMissionStatus(s)[0];
  s.daily.progress[first.metric] = first.target;
  const before = s.player.balance;
  const claimed = claimDailyMission(s, first.id);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.state.player.balance, before + first.reward);
  assert.ok(claimed.state.season.points.v >= 20);
  // segundo resgate recusado; missão incompleta recusada
  assert.equal(claimDailyMission(claimed.state, first.id).ok, false);
  const other = dailyMissionStatus(claimed.state).find((m) => !m.claimed);
  assert.equal(claimDailyMission(claimed.state, other.id).ok, false);
});

test("rolar/comprar/evoluir alimentam progresso diário e temporada", () => {
  let s = createGame("v", "V", DATE);
  s = beginRoll(s, 3, 3, DATE).state; // dupla
  assert.equal(s.daily.progress.rolls, 1);
  assert.equal(s.daily.progress.doubles, 1);
  s.player.balance = 5000;
  s = buyProperty(s, 1).state;
  assert.equal(s.daily.progress.buys, 1);
  s = evolveProperty(s, 1).state;
  assert.equal(s.daily.progress.evolves, 1);
  assert.ok(s.season.points.v >= 2 + 10 + 15);
  assert.ok(s.badges.includes("primeiro-lote"));
  assert.ok(s.badges.includes("primeira-evolucao"));
});

test("completar região paga bônus, +50% de aluguel e selo", () => {
  let s = createGame("v", "V", DATE);
  s.player.balance = 10000;
  const region = REGIONS[0]; // Interior Paulista: 1,4,6,8 (6 é do Zé no seed)
  delete s.properties[6];
  for (const id of region.tileIds.slice(0, 3)) s = buyProperty(s, id).state;
  const before = s.player.balance;
  const last = region.tileIds[3];
  s = buyProperty(s, last).state;
  assert.equal(s.player.balance, before - TILES[last].price + REGION_BONUS);
  assert.ok(regionProgress(s, "v").find((r) => r.region.id === region.id).complete);
  const tile = TILES[region.tileIds[0]];
  assert.equal(rentForInState(s, tile, s.properties[tile.id]), Math.round(rentFor(tile, s.properties[tile.id]) * 1.5));
  assert.ok(s.badges.includes("regiao-completa"));
  assert.ok(s.badges.includes("trio-solar"));
});

test("temporada semanal: chave ISO, rótulo e reset na virada da semana", () => {
  assert.equal(weekKeyOf("2026-12-25"), weekKeyOf("2026-12-27")); // sex e dom, mesma semana
  assert.notEqual(weekKeyOf("2026-12-25"), weekKeyOf("2026-12-28")); // segunda seguinte
  assert.match(seasonLabel("2026-12-25"), /^\d{2}\/\d{2} a \d{2}\/\d{2}$/);

  let s = createGame("v", "V", DATE);
  s.season.points.v = 99;
  s = beginRoll(s, 1, 2, "2026-12-28").state; // nova semana
  assert.equal(s.season.week, weekKeyOf("2026-12-28"));
  assert.ok((s.season.points.v ?? 0) < 99);
  // ranking da temporada ordena por pontos
  s.season.points["bot-rei"] = 500;
  assert.equal(seasonRanking(s)[0].who.id, "bot-rei");
});

test("bots têm personalidade, compram/evoluem/pagam e pontuam", () => {
  let s = createGame("v", "V", DATE);
  const styles = s.bots.map((b) => b.style);
  assert.ok(styles.includes("agressivo"));
  assert.ok(styles.includes("conservador"));
  assert.ok(styles.includes("colecionador"));
  assert.ok(s.bots.every((b) => b.tagline));

  // bot paga aluguel pra você (roll < 0.35 com propriedade sua ligada)
  s.player.balance = 5000;
  s = buyProperty(s, 1).state;
  const before = s.player.balance;
  const paid = botActivity(s, () => 0.1);
  assert.ok(paid.player.balance > before);
  assert.ok(paid.totalRentEarned > 0);
  assert.ok(paid.history[0].includes("aluguel pra você"));

  // em muitas rodadas, bots compram lotes vazios e pontuam na temporada
  let g = createGame("v", "V", DATE);
  const propsBefore = Object.keys(g.properties).length;
  let seed = 42;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 60; i++) g = botActivity(g, rng);
  assert.ok(Object.keys(g.properties).length > propsBefore, "bots não compraram nada");
  const botPoints = g.bots.reduce((a, b) => a + (g.season.points[b.id] ?? 0), 0);
  assert.ok(botPoints > 0, "bots não pontuaram na temporada");
  // nunca compram o lote onde o jogador está pisando
  assert.notEqual(g.properties[g.player.position]?.ownerId?.startsWith("bot"), true);
});

test("objetivos de longo prazo: Magnata Solar com progresso", () => {
  let s = createGame("v", "V", DATE);
  const magnata = () => milestoneStatus(s).find((m) => m.id === "magnata-solar");
  assert.equal(magnata().earned, false);
  assert.equal(magnata().target, 5000);
  s.player.balance = 6000;
  s = buyProperty(s, 1).state; // qualquer ação reavalia selos
  assert.equal(magnata().earned, true);
  assert.ok(s.badges.includes("magnata-solar"));
});

test("save antigo é hidratado sem perder saldo/terrenos", () => {
  const old = createGame("v", "V", DATE);
  // simula save da versão anterior (sem os campos novos)
  delete old.pendingEvent; delete old.daily; delete old.season;
  delete old.badges; delete old.stats;
  for (const b of old.bots) { delete b.style; delete b.tagline; }
  old.player.balance = 777;
  const hydrated = hydrateGame(old, DATE);
  assert.equal(hydrated.player.balance, 777);
  assert.ok(hydrated.daily && hydrated.season && hydrated.stats);
  assert.ok(hydrated.bots.every((b) => b.style));
  // e o jogo continua jogável
  assert.equal(beginRoll(hydrated, 2, 3, DATE).ok, true);
});

test("âncora em dólar do treino é honesta e legível", () => {
  assert.ok(Math.abs(trainingUsdValue(1000) - 0.019) < 1e-9);
  assert.equal(fmtTrainingUsd(1000), "≈US$ 0,019");
  assert.equal(fmtTrainingUsd(120), "≈US$ 0,0023");
  assert.match(fmtTrainingUsd(100000), /^≈US\$ 1,90$/);
  assert.equal(fmtTrainingUsd(0), "≈US$ 0,0000");
});

test("descanso dá lançamento extra; casa própria dá bônus de visita", () => {
  let s = createGame("v", "V", DATE);
  s.player.position = 21;
  const r = resolveLanding(s, () => 0);
  assert.equal(r.state.bonusRolls, s.bonusRolls + 1);
  assert.equal(r.state.player.balance, WELCOME_BALANCE + 20);

  s = buyProperty(createGame("v", "V", DATE), 1).state;
  s.player.position = 1;
  const before = s.player.balance;
  const own = resolveLanding(s, () => 0);
  assert.ok(own.state.player.balance > before);
});
