// Testes da engine pura: node --test tests/ (Node >= 22, type stripping)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGame, beginRoll, movePlayer, resolveLanding, buyProperty,
  evolveProperty, rentFor, payEnergyBill, rollsRemaining, dailyRollLimit,
  rechargeRolls, completeMission, requestMission, TILES, WELCOME_BALANCE,
} from "../lib/game-engine.ts";

const DATE = "2026-12-25";

test("cria jogo com boas-vindas, bots e terrenos ocupados", () => {
  const s = createGame("visitante-1", "Visitante", DATE);
  assert.equal(s.player.balance, WELCOME_BALANCE);
  assert.equal(s.bots.length, 4);
  assert.ok(Object.keys(s.properties).length >= 8);
  assert.equal(TILES.length, 28);
});

test("rolar consome lançamento; dupla dá extra; limite bloqueia", () => {
  let s = createGame("v", "V", DATE);
  const limit = dailyRollLimit(s);
  assert.equal(rollsRemaining(s), limit);
  let r = beginRoll(s, 3, 4, DATE);
  assert.equal(r.ok, true);
  assert.equal(rollsRemaining(r.state), limit - 1);
  r = beginRoll(r.state, 2, 2, DATE); // dupla
  assert.equal(r.doubles, true);
  assert.equal(rollsRemaining(r.state), limit - 1); // consumiu 1, ganhou 1 extra
  s = r.state;
  s.rollsUsed = limit; s.bonusRolls = 0;
  r = beginRoll(s, 1, 2, DATE);
  assert.equal(r.ok, false);
  // novo dia reseta
  r = beginRoll(s, 1, 2, "2026-12-26");
  assert.equal(r.ok, true);
});

test("mover anda as casas e volta completa paga bônus", () => {
  let s = createGame("v", "V", DATE);
  let m = movePlayer(s, 5);
  assert.equal(m.state.player.position, 5);
  assert.equal(m.passedStart, false);
  m.state.player.position = 26;
  const before = m.state.player.balance;
  m = movePlayer(m.state, 4); // 26 -> 2, passou pelo Início
  assert.equal(m.state.player.position, 2);
  assert.equal(m.passedStart, true);
  assert.equal(m.state.player.balance, before + 200); // sem propriedades, sem energia
  assert.equal(m.state.player.lap, 2);
});

test("comprar terreno vazio debita e vira dono; sem saldo recusa", () => {
  let s = createGame("v", "V", DATE);
  s.player.position = 1;
  const landing = resolveLanding(s, () => 0);
  assert.equal(landing.offerTileId, 1);
  const buy = buyProperty(landing.state, 1);
  assert.equal(buy.ok, true);
  assert.equal(buy.state.player.balance, WELCOME_BALANCE - TILES[1].price);
  assert.equal(buy.state.properties[1].ownerId, "v");
  // já tem dono
  assert.equal(buyProperty(buy.state, 1).ok, false);
  // sem saldo
  const poor = createGame("v", "V", DATE);
  poor.player.balance = 10;
  assert.equal(buyProperty(poor, 25).ok, false);
});

test("aluguel transfere pro dono bot; sem energia não cobra", () => {
  let s = createGame("v", "V", DATE);
  s.player.position = 2; // Maria do Sol, casa nível 1
  const rent = rentFor(TILES[2], s.properties[2]);
  const botBefore = s.bots.find((b) => b.id === "bot-maria").balance;
  let r = resolveLanding(s, () => 0);
  assert.equal(r.state.player.balance, WELCOME_BALANCE - rent);
  assert.equal(r.state.bots.find((b) => b.id === "bot-maria").balance, botBefore + rent);
  // desligada: não cobra
  s = createGame("v", "V", DATE);
  s.player.position = 2;
  s.properties[2].powered = false;
  r = resolveLanding(s, () => 0);
  assert.equal(r.state.player.balance, WELCOME_BALANCE);
});

test("evoluir debita (queima), sobe nível e aluguel", () => {
  let s = createGame("v", "V", DATE);
  s = buyProperty(s, 1).state;
  const rent0 = rentFor(TILES[1], s.properties[1]);
  const before = s.player.balance;
  const ev = evolveProperty(s, 1);
  assert.equal(ev.ok, true);
  assert.equal(ev.state.properties[1].level, 1);
  assert.ok(ev.state.player.balance < before);
  assert.ok(ev.state.totalBurned > 0);
  assert.ok(rentFor(TILES[1], ev.state.properties[1]) > rent0);
  // nível máximo
  ev.state.properties[1].level = 3;
  assert.equal(evolveProperty(ev.state, 1).ok, false);
});

test("energia: volta cobra; sem saldo desliga; pagar religa", () => {
  let s = createGame("v", "V", DATE);
  s = buyProperty(s, 1).state; // comum: energia 10/volta
  s.player.position = 27;
  const before = s.player.balance;
  let m = movePlayer(s, 2); // volta: +200 -10 energia
  assert.equal(m.state.player.balance, before + 200 - 10);
  assert.equal(m.state.properties[1].powered, true);
  // sem saldo: bônus da volta não cobre? força saldo baixo e propriedade cara
  s = createGame("v", "V", DATE);
  s.player.balance = 5000;
  s = buyProperty(s, 27).state; // lendário: energia 36
  s.player.balance = 0; // bônus 200 cobre 36... então zera com várias
  s.properties[25] = { ownerId: "v", level: 3, powered: true, energyDue: 0, invested: 0 };
  s.properties[24] = { ownerId: "v", level: 3, powered: true, energyDue: 0, invested: 0 };
  s.properties[22] = { ownerId: "v", level: 3, powered: true, energyDue: 0, invested: 0 };
  s.properties[20] = { ownerId: "v", level: 3, powered: true, energyDue: 0, invested: 0 };
  // bot dono original de 20/24 substituído só neste cenário de teste
  s.player.position = 27;
  m = movePlayer(s, 1); // +200, energia total > 200
  assert.equal(m.state.properties[27].powered, false);
  assert.ok(m.state.properties[27].energyDue > 0);
  // pagar sem saldo falha; com saldo religa
  assert.equal(payEnergyBill(m.state).ok, false);
  m.state.player.balance = 10000;
  const paid = payEnergyBill(m.state);
  assert.equal(paid.ok, true);
  assert.equal(paid.state.properties[27].powered, true);
  assert.equal(paid.state.properties[27].energyDue, 0);
});

test("recarregar lançamentos custa créditos", () => {
  let s = createGame("v", "V", DATE);
  const before = rollsRemaining(s);
  const r = rechargeRolls(s);
  assert.equal(r.ok, true);
  assert.equal(rollsRemaining(r.state), before + 3);
  assert.equal(r.state.player.balance, WELCOME_BALANCE - 50);
});

test("missão de serviço paga recompensa quando acerta", () => {
  let s = createGame("v", "V", DATE);
  s = requestMission(s, () => 0.1);
  assert.ok(s.pendingMission);
  const reward = s.pendingMission.reward;
  const done = completeMission(s, s.pendingMission.correctIndex);
  assert.equal(done.correct, true);
  assert.equal(done.state.player.balance, WELCOME_BALANCE + reward);
  // errando não paga
  s = requestMission(createGame("v", "V", DATE), () => 0.1);
  const wrong = (s.pendingMission.correctIndex + 1) % s.pendingMission.options.length;
  const fail = completeMission(s, wrong);
  assert.equal(fail.correct, false);
  assert.equal(fail.state.player.balance, WELCOME_BALANCE);
});

test("propriedades aumentam lançamentos por dia", () => {
  let s = createGame("v", "V", DATE);
  const base = dailyRollLimit(s);
  s = buyProperty(s, 1).state;
  assert.equal(dailyRollLimit(s), base + 2);
  s = evolveProperty(s, 1).state;
  assert.equal(dailyRollLimit(s), base + 3);
});
