// Testes locais do LightDeFiGame (coleção gigante, 16 tipos, milhares de
// lotes) numa EVM local (ganache) com MockLIGHT de 9 decimais.
// Rodar: npm run test:contracts
// Sem chave privada: contas desbloqueadas do ganache local, nada sai da máquina.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createPublicClient, createWalletClient, custom, decodeAbiParameters, defineChain, encodeDeployData } from "viem";
import {
  BURN_ADDRESS,
  DEFAULT_BASE_URI,
  compileContracts,
  loadTool,
  loadTypeSetup,
} from "../../scripts/contracts-lib.mjs";

const ganache = loadTool("ganache");
const { game, mock } = compileContracts();
const setup0 = loadTypeSetup();
const LIGHT = (n) => BigInt(n) * 10n ** 9n; // n LIGHT com 9 decimais
const MAX_UINT = 2n ** 256n - 1n;

let provider, publicClient, accounts;
const localBsc = defineChain({
  id: 56,
  name: "BNB Chain (ganache local)",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: { default: { http: [] } },
});
let owner, treasury, alice, bob, carol;

before(async () => {
  provider = ganache.provider({ logging: { quiet: true }, chain: { chainId: 56 } });
  const transport = custom({
    request: ({ method, params }) => provider.request({ method, params }),
  });
  publicClient = createPublicClient({ chain: localBsc, transport });
  accounts = await provider.request({ method: "eth_accounts" });
  [owner, treasury, alice, bob, carol] = accounts;
  provider.__transport = transport;
});

function wallet(account) {
  return createWalletClient({ account, chain: localBsc, transport: provider.__transport });
}

// viem + conta JSON-RPC não estima gas sozinho aqui (ganache usaria o
// padrão de 90.000 e o deploy revertia): simulamos antes pra pegar o motivo
// de revert e mandamos gas explícito. gasUsed do recibo continua real.
function revertReason(err) {
  const data = err?.data?.data ?? err?.data ?? err?.cause?.data;
  if (typeof data === "string" && data.startsWith("0x08c379a0")) {
    try {
      return decodeAbiParameters([{ type: "string" }], `0x${data.slice(10)}`)[0];
    } catch {}
  }
  return err?.message ?? String(err);
}

async function deploy(account, abi, bytecode, args) {
  try {
    await provider.request({
      method: "eth_call",
      params: [{ from: account, data: encodeDeployData({ abi, bytecode, args }) }, "latest"],
    });
  } catch (err) {
    throw new Error(revertReason(err));
  }
  const hash = await wallet(account).deployContract({ abi, bytecode, args, gas: 8_000_000n });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  assert.equal(receipt.status, "success");
  return receipt.contractAddress;
}

/** Deploy fresco de MockLIGHT + LightDeFiGame, jogadores com saldo e approve. */
async function setup(overrides = {}) {
  const mockAddr = await deploy(owner, mock.abi, mock.bytecode, []);
  const supplies = overrides.supplies ?? setup0.supplies;
  const gameAddr = await deploy(owner, game.abi, game.bytecode, [
    mockAddr,
    treasury,
    DEFAULT_BASE_URI,
    setup0.rarities,
    setup0.pricesWei.map(BigInt),
    setup0.baseRentsWei.map(BigInt),
    supplies.map(BigInt),
  ]);
  const ctx = { mockAddr, gameAddr };
  for (const who of [alice, bob, carol]) {
    await write(ctx, owner, mockAddr, mock.abi, "mint", [who, LIGHT(100_000_000)]);
    await write(ctx, who, mockAddr, mock.abi, "approve", [gameAddr, MAX_UINT]);
  }
  return ctx;
}

async function write(ctx, account, address, abi, functionName, args) {
  await publicClient.simulateContract({ account, address, abi, functionName, args });
  const hash = await wallet(account).writeContract({ address, abi, functionName, args, gas: 5_000_000n });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  assert.equal(receipt.status, "success", `${functionName} deveria ter sucesso`);
  return receipt;
}

function read(ctx, address, abi, functionName, args = []) {
  return publicClient.readContract({ address, abi, functionName, args });
}
const gRead = (ctx, fn, args) => read(ctx, ctx.gameAddr, game.abi, fn, args);
const gWrite = (ctx, who, fn, args) => write(ctx, who, ctx.gameAddr, game.abi, fn, args);
const lightBalance = (ctx, who) => read(ctx, ctx.mockAddr, mock.abi, "balanceOf", [who]);

async function expectRevert(promise, reason) {
  await assert.rejects(promise, (err) => {
    const msg = String(err?.message ?? err) + String(err?.cause?.message ?? "");
    if (reason && !msg.includes(reason)) {
      throw new Error(`revert sem o motivo "${reason}": ${msg.slice(0, 400)}`);
    }
    return true;
  });
}

test("metadados, 16 tipos e supply padrão de 9.400 lotes", async () => {
  const ctx = await setup();
  assert.equal(await gRead(ctx, "name"), "LightDeFi Game — Terrenos Solares");
  assert.equal(await gRead(ctx, "symbol"), "LDLAND");
  assert.equal(await gRead(ctx, "MAX_BATCH"), 50n);
  assert.equal(await gRead(ctx, "feeBps"), 250n);
  assert.equal(await gRead(ctx, "paused"), false);
  assert.equal((await gRead(ctx, "owner")).toLowerCase(), owner.toLowerCase());
  assert.equal((await gRead(ctx, "treasury")).toLowerCase(), treasury.toLowerCase());
  assert.equal(await gRead(ctx, "totalSupply"), 0n);
  assert.equal(await gRead(ctx, "supportsInterface", ["0x80ac58cd"]), true);
  assert.equal(await gRead(ctx, "supportsInterface", ["0x5b5e139f"]), true);
  assert.equal(await gRead(ctx, "supportsInterface", ["0x01ffc9a7"]), true);
  assert.equal(await gRead(ctx, "supportsInterface", ["0xffffffff"]), false);

  let total = 0n;
  for (let typeId = 0; typeId < 16; typeId++) {
    const [rarity, price, baseRent, supply, minted] = await gRead(ctx, "getType", [typeId]);
    assert.equal(rarity, setup0.rarities[typeId]);
    assert.equal(price, BigInt(setup0.pricesWei[typeId]));
    assert.equal(baseRent, BigInt(setup0.baseRentsWei[typeId]));
    assert.equal(supply, BigInt(setup0.supplies[typeId]));
    assert.equal(minted, 0n);
    total += supply;
  }
  assert.equal(total, 9400n);
  // tipo 0 = casa 1, comum, 120 do jogo → 120.000 LIGHT; tipo 15 = casa 27 lendário
  assert.equal(await gRead(ctx, "boardPositionOf", [0]), 1n);
  assert.equal(await gRead(ctx, "boardPositionOf", [15]), 27n);
  await expectRevert(gRead(ctx, "getType", [16]), "bad type");
});

test("mint unitário paga LIGHT pro treasury e NFT nasce pro comprador", async () => {
  const ctx = await setup();
  const treasuryBefore = await lightBalance(ctx, treasury);
  await gWrite(ctx, alice, "mintLots", [0, 1n]);
  assert.equal((await lightBalance(ctx, treasury)) - treasuryBefore, LIGHT(120_000));
  assert.equal((await gRead(ctx, "ownerOf", [1n])).toLowerCase(), alice.toLowerCase());
  assert.equal(await gRead(ctx, "balanceOf", [alice]), 1n);
  assert.equal(await gRead(ctx, "totalSupply"), 1n);
  const [typeId, rarity, price, baseRent, level, energyUntil, exists] = await gRead(ctx, "getLot", [1n]);
  assert.deepEqual([typeId, rarity, level, exists], [0, 0, 0, true]);
  assert.equal(price, LIGHT(120_000));
  assert.equal(baseRent, LIGHT(14_000));
  assert.equal(energyUntil, 0n);
  assert.equal(await gRead(ctx, "tokenURI", [1n]), `${DEFAULT_BASE_URI}1.json`);
});

test("mint em lote de 50: um pagamento, ownerOf de todos, tokenIds sequenciais", async () => {
  const ctx = await setup();
  const treasuryBefore = await lightBalance(ctx, treasury);
  const aliceBefore = await lightBalance(ctx, alice);
  await gWrite(ctx, alice, "mintLots", [3, 50n]); // tipo 3 (raro, casa 6): 220.000 LIGHT/lote
  assert.equal((await lightBalance(ctx, treasury)) - treasuryBefore, LIGHT(220_000 * 50));
  assert.equal(aliceBefore - (await lightBalance(ctx, alice)), LIGHT(220_000 * 50));
  assert.equal(await gRead(ctx, "balanceOf", [alice]), 50n);
  assert.equal(await gRead(ctx, "totalSupply"), 50n);
  for (let id = 1; id <= 50; id++) {
    assert.equal((await gRead(ctx, "ownerOf", [BigInt(id)])).toLowerCase(), alice.toLowerCase(), `ownerOf ${id}`);
    assert.equal(await gRead(ctx, "lotType", [BigInt(id)]), 3);
  }
  const [, , , supply, minted] = await gRead(ctx, "getType", [3]);
  assert.equal(minted, 50n);
  assert.equal(supply, 800n);
  // próximo mint (outro tipo) continua a sequência
  await gWrite(ctx, bob, "mintLots", [15, 2n]);
  assert.equal((await gRead(ctx, "ownerOf", [51n])).toLowerCase(), bob.toLowerCase());
  assert.equal((await gRead(ctx, "ownerOf", [52n])).toLowerCase(), bob.toLowerCase());
  assert.equal(await gRead(ctx, "lotType", [52n]), 15);
  assert.equal(await gRead(ctx, "tokenURI", [52n]), `${DEFAULT_BASE_URI}27.json`);
});

test("gas: lote de 50 sai muito mais barato por lote que mint unitário", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 1n]); // primeiro mint (slots frios)
  const single = await gWrite(ctx, carol, "mintLots", [0, 1n]); // unitário já aquecido
  const batch = await gWrite(ctx, bob, "mintLots", [0, 50n]);
  const singleGas = Number(single.gasUsed);
  const batchGas = Number(batch.gasUsed);
  console.log(
    `    gas mint 1 lote: ${singleGas} | mint 50 lotes: ${batchGas} (${Math.round(batchGas / 50)}/lote)`,
  );
  assert.ok(batchGas / 50 < singleGas / 2, "batch deveria custar menos da metade por lote");
});

test("transferir o meio do lote não quebra os vizinhos (lazy ownership)", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 10n]); // ids 1..10 da alice
  await gWrite(ctx, alice, "transferFrom", [alice, bob, 5n]); // meio do lote
  assert.equal((await gRead(ctx, "ownerOf", [5n])).toLowerCase(), bob.toLowerCase());
  for (const id of [1, 2, 3, 4, 6, 7, 8, 9, 10]) {
    assert.equal((await gRead(ctx, "ownerOf", [BigInt(id)])).toLowerCase(), alice.toLowerCase(), `vizinho ${id}`);
  }
  // transfere o vizinho inicializado (6), a cabeça (1) e a cauda (10)
  await gWrite(ctx, alice, "transferFrom", [alice, carol, 6n]);
  await gWrite(ctx, alice, "transferFrom", [alice, carol, 1n]);
  await gWrite(ctx, alice, "safeTransferFrom", [alice, bob, 10n]);
  const expected = { 1: carol, 2: alice, 3: alice, 4: alice, 5: bob, 6: carol, 7: alice, 8: alice, 9: alice, 10: bob };
  for (const [id, who] of Object.entries(expected)) {
    assert.equal((await gRead(ctx, "ownerOf", [BigInt(id)])).toLowerCase(), who.toLowerCase(), `ownerOf ${id}`);
  }
  assert.equal(await gRead(ctx, "balanceOf", [alice]), 6n);
  assert.equal(await gRead(ctx, "balanceOf", [bob]), 2n);
  assert.equal(await gRead(ctx, "balanceOf", [carol]), 2n);
});

test("limites do mint: quantidade, tipo, supply esgotado, sem allowance", async () => {
  const ctx = await setup({ supplies: [3, 0, ...Array(14).fill(10)] });
  await expectRevert(gWrite(ctx, alice, "mintLots", [0, 0n]), "bad quantity");
  await expectRevert(gWrite(ctx, alice, "mintLots", [0, 51n]), "bad quantity");
  await expectRevert(gWrite(ctx, alice, "mintLots", [16, 1n]), "bad type");
  await expectRevert(gWrite(ctx, alice, "mintLots", [1, 1n]), "supply exhausted"); // supply 0
  await gWrite(ctx, alice, "mintLots", [0, 3n]);
  await expectRevert(gWrite(ctx, alice, "mintLots", [0, 1n]), "supply exhausted");
  // dono aumenta o supply e volta a mintar; diminuir abaixo do mintado reverte
  await expectRevert(gWrite(ctx, owner, "setTypeSupply", [0, 2n]), "supply below minted");
  await gWrite(ctx, owner, "setTypeSupply", [0, 5n]);
  await gWrite(ctx, bob, "mintLots", [0, 2n]);
  assert.equal(await gRead(ctx, "totalSupply"), 5n);
  // sem approve do LIGHT, mint reverte e nada é mintado
  const stranger = accounts[5];
  await write(ctx, owner, ctx.mockAddr, mock.abi, "mint", [stranger, LIGHT(1_000_000)]);
  await expectRevert(gWrite(ctx, stranger, "mintLots", [2, 1n]));
  assert.equal(await gRead(ctx, "totalSupply"), 5n);
});

test("tokensOfOwner paginado com dezenas de lotes", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 50n]);
  await gWrite(ctx, alice, "mintLots", [1, 10n]); // total 60
  await gWrite(ctx, alice, "transferFrom", [alice, bob, 30n]); // alice fica com 59
  const [page1, total] = await gRead(ctx, "tokensOfOwner", [alice, 0n, 10n]);
  assert.equal(total, 59n);
  assert.deepEqual(page1, [1n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n, 10n]);
  const [lastPage, total2] = await gRead(ctx, "tokensOfOwner", [alice, 55n, 10n]);
  assert.equal(total2, 59n);
  assert.deepEqual(lastPage, [57n, 58n, 59n, 60n]);
  const [empty] = await gRead(ctx, "tokensOfOwner", [alice, 59n, 10n]);
  assert.deepEqual(empty, []);
  const [bobPage, bobTotal] = await gRead(ctx, "tokensOfOwner", [bob, 0n, 10n]);
  assert.deepEqual(bobPage, [30n]);
  assert.equal(bobTotal, 1n);
});

test("upgrade queima LIGHT pro dEaD, sobe nível e custo segue a fórmula", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 1n]); // preço 120.000 LIGHT
  assert.equal(await gRead(ctx, "upgradeCost", [1n]), LIGHT(60_000)); // 120k*1/2
  await expectRevert(gWrite(ctx, bob, "upgrade", [1n]), "not lot owner");

  await gWrite(ctx, alice, "upgrade", [1n]);
  assert.equal(await lightBalance(ctx, BURN_ADDRESS), LIGHT(60_000));
  assert.equal(await gRead(ctx, "levelOf", [1n]), 1);
  assert.equal(await gRead(ctx, "upgradeCost", [1n]), LIGHT(120_000)); // 120k*2/2
  assert.equal(await gRead(ctx, "rentAmount", [1n]), LIGHT(28_000)); // 14k*2

  await gWrite(ctx, alice, "upgrade", [1n]);
  assert.equal(await gRead(ctx, "upgradeCost", [1n]), LIGHT(180_000)); // 120k*3/2
  await gWrite(ctx, alice, "upgrade", [1n]);
  assert.equal(await gRead(ctx, "levelOf", [1n]), 3);
  assert.equal(await gRead(ctx, "upgradeCost", [1n]), 0n); // nível máximo
  assert.equal(await lightBalance(ctx, BURN_ADDRESS), LIGHT(60_000 + 120_000 + 180_000));
  await expectRevert(gWrite(ctx, alice, "upgrade", [1n]), "max level");
});

test("energia ativa/estende e aluguel só com energia, direto pro dono", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 1n]);
  assert.equal(await gRead(ctx, "energyCost", [1n]), LIGHT(7_000)); // 14k/2
  assert.equal(await gRead(ctx, "energyActive", [1n]), false);
  await expectRevert(gWrite(ctx, bob, "payRent", [1n]), "energy inactive");

  const treasuryBefore = await lightBalance(ctx, treasury);
  await gWrite(ctx, alice, "payEnergy", [1n]);
  assert.equal((await lightBalance(ctx, treasury)) - treasuryBefore, LIGHT(7_000));
  assert.equal(await gRead(ctx, "energyActive", [1n]), true);
  const until1 = await gRead(ctx, "energyUntilOf", [1n]);

  // pagar de novo (qualquer um) estende +30 dias do vencimento, sem perder dias
  await gWrite(ctx, bob, "payEnergy", [1n]);
  const until2 = await gRead(ctx, "energyUntilOf", [1n]);
  assert.equal(until2 - until1, 30n * 24n * 3600n);

  // aluguel: bob paga 14.000 LIGHT direto pra alice; dono não paga pra si
  const aliceBefore = await lightBalance(ctx, alice);
  await expectRevert(gWrite(ctx, alice, "payRent", [1n]), "owner cannot pay rent");
  await gWrite(ctx, bob, "payRent", [1n]);
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(14_000));

  // depois de 61 dias a energia vence e o aluguel volta a reverter
  await provider.request({ method: "evm_increaseTime", params: [61 * 24 * 3600] });
  await provider.request({ method: "evm_mine", params: [] });
  assert.equal(await gRead(ctx, "energyActive", [1n]), false);
  await expectRevert(gWrite(ctx, bob, "payRent", [1n]), "energy inactive");
});

test("marketplace: listar, comprar com taxa pro treasury, cancelar", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 3n]); // ids 1,2,3
  await expectRevert(gWrite(ctx, bob, "listForSale", [1n, LIGHT(100_000)]), "not lot owner");
  await expectRevert(gWrite(ctx, alice, "listForSale", [1n, 0n]), "price zero");
  await expectRevert(gWrite(ctx, bob, "buyListing", [1n]), "not listed");

  await gWrite(ctx, alice, "listForSale", [1n, LIGHT(100_000)]);
  const [seller, price, active] = await gRead(ctx, "listingOf", [1n]);
  assert.deepEqual([seller.toLowerCase(), price, active], [alice.toLowerCase(), LIGHT(100_000), true]);
  await expectRevert(gWrite(ctx, alice, "buyListing", [1n]), "seller cannot buy");

  const aliceBefore = await lightBalance(ctx, alice);
  const treasuryBefore = await lightBalance(ctx, treasury);
  await gWrite(ctx, bob, "buyListing", [1n]);
  // taxa 2,5% de 100.000 = 2.500 pro treasury; 97.500 pra vendedora
  assert.equal((await lightBalance(ctx, treasury)) - treasuryBefore, LIGHT(2_500));
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(97_500));
  assert.equal((await gRead(ctx, "ownerOf", [1n])).toLowerCase(), bob.toLowerCase());
  const [, , activeAfter] = await gRead(ctx, "listingOf", [1n]);
  assert.equal(activeAfter, false);

  // cancelar: só o vendedor; depois de cancelado não compra
  await gWrite(ctx, alice, "listForSale", [2n, LIGHT(50_000)]);
  await expectRevert(gWrite(ctx, bob, "cancelListing", [2n]), "not seller");
  await gWrite(ctx, alice, "cancelListing", [2n]);
  await expectRevert(gWrite(ctx, bob, "buyListing", [2n]), "not listed");

  // transferir fora do marketplace cancela a listagem automaticamente
  await gWrite(ctx, alice, "listForSale", [3n, LIGHT(50_000)]);
  await gWrite(ctx, alice, "transferFrom", [alice, carol, 3n]);
  const [, , active3] = await gRead(ctx, "listingOf", [3n]);
  assert.equal(active3, false);
  await expectRevert(gWrite(ctx, bob, "buyListing", [3n]), "not listed");
});

test("approve, operador e safeTransferFrom (2 variantes)", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 3n]);
  await expectRevert(gWrite(ctx, bob, "transferFrom", [alice, bob, 1n]), "not authorized");
  await gWrite(ctx, alice, "approve", [bob, 1n]);
  assert.equal((await gRead(ctx, "getApproved", [1n])).toLowerCase(), bob.toLowerCase());
  await gWrite(ctx, bob, "transferFrom", [alice, carol, 1n]);
  assert.equal(await gRead(ctx, "getApproved", [1n]), "0x0000000000000000000000000000000000000000");

  await gWrite(ctx, alice, "setApprovalForAll", [bob, true]);
  assert.equal(await gRead(ctx, "isApprovedForAll", [alice, bob]), true);
  // overloads de safeTransferFrom: viem distingue pela assinatura completa
  await gWrite(ctx, bob, "safeTransferFrom", [alice, bob, 2n]);
  await gWrite(ctx, alice, "safeTransferFrom", [alice, carol, 3n, "0x1234"]);
  assert.equal((await gRead(ctx, "ownerOf", [2n])).toLowerCase(), bob.toLowerCase());
  assert.equal((await gRead(ctx, "ownerOf", [3n])).toLowerCase(), carol.toLowerCase());
});

test("pause trava ações e transferências; só owner pausa/configura", async () => {
  const ctx = await setup();
  await gWrite(ctx, alice, "mintLots", [0, 2n]);
  await gWrite(ctx, alice, "payEnergy", [1n]);
  await expectRevert(gWrite(ctx, alice, "pause", []), "not owner");
  await gWrite(ctx, owner, "pause", []);
  assert.equal(await gRead(ctx, "paused"), true);
  await expectRevert(gWrite(ctx, alice, "mintLots", [0, 1n]), "paused");
  await expectRevert(gWrite(ctx, alice, "upgrade", [1n]), "paused");
  await expectRevert(gWrite(ctx, bob, "payRent", [1n]), "paused");
  await expectRevert(gWrite(ctx, alice, "payEnergy", [1n]), "paused");
  await expectRevert(gWrite(ctx, alice, "listForSale", [1n, LIGHT(1)]), "paused");
  await expectRevert(gWrite(ctx, alice, "transferFrom", [alice, bob, 2n]), "paused");
  // views continuam funcionando pausado
  assert.equal((await gRead(ctx, "ownerOf", [1n])).toLowerCase(), alice.toLowerCase());
  await gWrite(ctx, owner, "unpause", []);
  await gWrite(ctx, bob, "payRent", [1n]); // volta a funcionar
});

test("admin: preço/supply/aluguel/treasury/taxa/baseURI/ownership", async () => {
  const ctx = await setup();
  await expectRevert(gWrite(ctx, alice, "setTypePrice", [0, LIGHT(1)]), "not owner");
  await expectRevert(gWrite(ctx, alice, "setFeeBps", [100n]), "not owner");
  await expectRevert(gWrite(ctx, owner, "setFeeBps", [1001n]), "fee too high");
  await expectRevert(gWrite(ctx, owner, "setTreasury", ["0x0000000000000000000000000000000000000000"]), "zero treasury");
  await expectRevert(gWrite(ctx, owner, "setTypePrice", [0, 0n]), "price zero");

  // novo preço vale pro próximo mint
  await gWrite(ctx, owner, "setTypePrice", [0, LIGHT(200_000)]);
  const treasuryBefore = await lightBalance(ctx, treasury);
  await gWrite(ctx, alice, "mintLots", [0, 1n]);
  assert.equal((await lightBalance(ctx, treasury)) - treasuryBefore, LIGHT(200_000));

  // novo aluguel base muda rentAmount e energyCost
  await gWrite(ctx, owner, "setBaseRent", [0, LIGHT(20_000)]);
  assert.equal(await gRead(ctx, "rentAmount", [1n]), LIGHT(20_000));
  assert.equal(await gRead(ctx, "energyCost", [1n]), LIGHT(10_000));

  await gWrite(ctx, owner, "setFeeBps", [500n]);
  assert.equal(await gRead(ctx, "feeBps"), 500n);
  await gWrite(ctx, owner, "setBaseURI", ["https://exemplo.test/meta/"]);
  assert.equal(await gRead(ctx, "tokenURI", [1n]), "https://exemplo.test/meta/1.json");

  const newTreasury = accounts[6];
  await gWrite(ctx, owner, "setTreasury", [newTreasury]);
  assert.equal((await gRead(ctx, "treasury")).toLowerCase(), newTreasury.toLowerCase());

  await gWrite(ctx, owner, "transferOwnership", [alice]);
  assert.equal((await gRead(ctx, "owner")).toLowerCase(), alice.toLowerCase());
  await expectRevert(gWrite(ctx, owner, "pause", []), "not owner");
  await gWrite(ctx, alice, "pause", []); // novo dono manda
});

test("constructor valida endereços e os 16 tipos; lote inexistente", async () => {
  const ctx = await setup();
  const [, , , , , , exists] = await gRead(ctx, "getLot", [999n]);
  assert.equal(exists, false);
  await expectRevert(gRead(ctx, "ownerOf", [999n]), "nonexistent token");
  await expectRevert(gRead(ctx, "tokenURI", [0n]), "nonexistent token");
  await expectRevert(gWrite(ctx, alice, "upgrade", [999n]), "nonexistent token");

  const base = [
    ctx.mockAddr,
    treasury,
    DEFAULT_BASE_URI,
    setup0.rarities,
    setup0.pricesWei.map(BigInt),
    setup0.baseRentsWei.map(BigInt),
    setup0.supplies.map(BigInt),
  ];
  await expectRevert(
    deploy(owner, game.abi, game.bytecode, ["0x0000000000000000000000000000000000000000", ...base.slice(1)]),
    "zero token",
  );
  await expectRevert(
    deploy(owner, game.abi, game.bytecode, [base[0], "0x0000000000000000000000000000000000000000", ...base.slice(2)]),
    "zero treasury",
  );
  await expectRevert(
    deploy(owner, game.abi, game.bytecode, [...base.slice(0, 3), setup0.rarities.slice(0, 15), ...base.slice(4)]),
    "need 16 types",
  );
});
