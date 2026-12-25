// Testes locais do LightDeFiMarketplace (marketplace complementar
// não-custodial + aluguel com taxa + conversão LIGHT->BNB) numa EVM local
// (ganache) com MockLIGHT (9 decimais), LightDeFiGame real e MockRouter
// no lugar da PancakeSwap. Rodar: npm run test:contracts
// Sem chave privada: contas desbloqueadas do ganache local.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import {
  createPublicClient,
  createWalletClient,
  custom,
  decodeAbiParameters,
  defineChain,
  encodeDeployData,
  parseEventLogs,
  parseEther,
} from "viem";
import {
  DEFAULT_BASE_URI,
  compileContracts,
  loadTool,
  loadTypeSetup,
} from "../../scripts/contracts-lib.mjs";

const ganache = loadTool("ganache");
const { game, marketplace, mock, mockRouter } = compileContracts();
const setup0 = loadTypeSetup();
const LIGHT = (n) => BigInt(n) * 10n ** 9n; // n LIGHT com 9 decimais
const MAX_UINT = 2n ** 256n - 1n;
const DAY = 24 * 3600;
const ZERO = "0x0000000000000000000000000000000000000000";
// MockRouter: 1 LIGHT = 0,001 BNB -> n LIGHT convertidos = n/1000 BNB.
const BNB_FOR_LIGHT = (n) => parseEther(String(n / 1000));

let provider, publicClient, accounts;
const localBsc = defineChain({
  id: 56,
  name: "BNB Chain (ganache local)",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: { default: { http: [] } },
});
let owner, treasury, alice, bob, carol, dave;

before(async () => {
  provider = ganache.provider({
    logging: { quiet: true },
    chain: { chainId: 56 },
    wallet: { defaultBalance: 1_000_000 }, // BNB de sobra pra financiar o MockRouter em cada setup
  });
  const transport = custom({
    request: ({ method, params }) => provider.request({ method, params }),
  });
  publicClient = createPublicClient({ chain: localBsc, transport });
  accounts = await provider.request({ method: "eth_accounts" });
  [owner, treasury, alice, bob, carol, dave] = accounts;
  provider.__transport = transport;
});

function wallet(account) {
  return createWalletClient({ account, chain: localBsc, transport: provider.__transport });
}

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
const mRead = (ctx, fn, args) => read(ctx, ctx.marketAddr, marketplace.abi, fn, args);
const mWrite = (ctx, who, fn, args) => write(ctx, who, ctx.marketAddr, marketplace.abi, fn, args);
const rRead = (ctx, fn, args) => read(ctx, ctx.routerAddr, mockRouter.abi, fn, args);
const rWrite = (ctx, who, fn, args) => write(ctx, who, ctx.routerAddr, mockRouter.abi, fn, args);
const lightBalance = (ctx, who) => read(ctx, ctx.mockAddr, mock.abi, "balanceOf", [who]);
const bnbBalance = (who) => publicClient.getBalance({ address: who });

async function expectRevert(promise, reason) {
  await assert.rejects(promise, (err) => {
    const msg = String(err?.message ?? err) + String(err?.cause?.message ?? "");
    if (reason && !msg.includes(reason)) {
      throw new Error(`revert sem o motivo "${reason}": ${msg.slice(0, 400)}`);
    }
    return true;
  });
}

async function increaseTime(seconds) {
  await provider.request({ method: "evm_increaseTime", params: [seconds] });
  await provider.request({ method: "evm_mine", params: [] });
}

/**
 * Deploy fresco: MockLIGHT + LightDeFiGame + LightDeFiMarketplace
 * (taxa plataforma 2,5%, royalty 5% por padrão) + MockRouter financiado
 * com BNB e ligado via setRouter. Jogadores com saldo e approve de LIGHT
 * pro jogo e pro marketplace.
 */
async function setup(overrides = {}) {
  const mockAddr = await deploy(owner, mock.abi, mock.bytecode, []);
  const gameAddr = await deploy(owner, game.abi, game.bytecode, [
    mockAddr,
    treasury,
    DEFAULT_BASE_URI,
    setup0.rarities,
    setup0.pricesWei.map(BigInt),
    setup0.baseRentsWei.map(BigInt),
    setup0.supplies.map(BigInt),
  ]);
  const marketAddr = await deploy(owner, marketplace.abi, marketplace.bytecode, [
    gameAddr,
    mockAddr,
    treasury,
    overrides.platformFeeBps ?? 250n,
    overrides.royaltyBps ?? 500n,
  ]);
  const ctx = { mockAddr, gameAddr, marketAddr, routerAddr: null };
  if (overrides.useRouter !== false) {
    ctx.routerAddr = await deploy(owner, mockRouter.abi, mockRouter.bytecode, []);
    const hash = await wallet(owner).sendTransaction({ to: ctx.routerAddr, value: parseEther("100") });
    await publicClient.waitForTransactionReceipt({ hash });
    await mWrite(ctx, owner, "setRouter", [ctx.routerAddr]);
  }
  for (const who of [alice, bob, carol, dave]) {
    await write(ctx, owner, mockAddr, mock.abi, "mint", [who, LIGHT(100_000_000)]);
    await write(ctx, who, mockAddr, mock.abi, "approve", [gameAddr, MAX_UINT]);
    await write(ctx, who, mockAddr, mock.abi, "approve", [marketAddr, MAX_UINT]);
  }
  return ctx;
}

/** Alice minta `qty` lotes do tipo 0 (ids sequenciais a partir do próximo). */
async function aliceMints(ctx, qty) {
  const before = await gRead(ctx, "totalSupply", []);
  await gWrite(ctx, alice, "mintLots", [0, BigInt(qty)]);
  return Array.from({ length: qty }, (_, i) => before + BigInt(i + 1));
}

const approveMarket = (ctx, who) => gWrite(ctx, who, "setApprovalForAll", [ctx.marketAddr, true]);

function marketEvents(receipt, eventName) {
  return parseEventLogs({ abi: marketplace.abi, logs: receipt.logs, eventName, strict: false });
}

test("constructor, padrões, views, supportsInterface, quoteFees e royaltyInfo", async () => {
  const ctx = await setup({ useRouter: false });
  assert.equal((await mRead(ctx, "owner", [])).toLowerCase(), owner.toLowerCase());
  assert.equal((await mRead(ctx, "nft", [])).toLowerCase(), ctx.gameAddr.toLowerCase());
  assert.equal((await mRead(ctx, "lightToken", [])).toLowerCase(), ctx.mockAddr.toLowerCase());
  assert.equal((await mRead(ctx, "treasury", [])).toLowerCase(), treasury.toLowerCase());
  // royaltyReceiver começa = treasury
  assert.equal((await mRead(ctx, "royaltyReceiver", [])).toLowerCase(), treasury.toLowerCase());
  assert.equal(await mRead(ctx, "platformFeeBps", []), 250n);
  assert.equal(await mRead(ctx, "royaltyBps", []), 500n);
  assert.equal(await mRead(ctx, "paused", []), false);
  assert.equal(await mRead(ctx, "MAX_FEE_BPS", []), 1000n);
  assert.equal(await mRead(ctx, "MAX_TOTAL_BPS", []), 2000n);
  // padrões do complemento
  assert.equal(await mRead(ctx, "rentFeeBps", []), 500n);
  assert.equal(await mRead(ctx, "autoConvert", []), true);
  assert.equal(await mRead(ctx, "slippageBps", []), 300n);
  assert.equal(await mRead(ctx, "addToLiquidity", []), false);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(
    (await mRead(ctx, "PANCAKE_ROUTER", [])).toLowerCase(),
    "0x10ed43c718714eb63d5aa57b78b54704e256024e",
  );
  assert.equal(
    (await mRead(ctx, "WBNB", [])).toLowerCase(),
    "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c",
  );
  // router padrão é o oficial da Pancake (mock só entra via setRouter)
  assert.equal((await mRead(ctx, "router", [])).toLowerCase(), "0x10ed43c718714eb63d5aa57b78b54704e256024e");
  assert.equal(await mRead(ctx, "supportsInterface", ["0x01ffc9a7"]), true);
  assert.equal(await mRead(ctx, "supportsInterface", ["0x2a55205a"]), true); // ERC-2981
  assert.equal(await mRead(ctx, "supportsInterface", ["0xffffffff"]), false);

  // quoteFees exato + arredondamento floor com resto pro vendedor
  assert.deepEqual(await mRead(ctx, "quoteFees", [LIGHT(100_000)]), [
    LIGHT(2_500),
    LIGHT(5_000),
    LIGHT(92_500),
  ]);
  assert.deepEqual(await mRead(ctx, "quoteFees", [999n]), [24n, 49n, 926n]);
  const [receiver, royaltyAmount] = await mRead(ctx, "royaltyInfo", [1n, LIGHT(100_000)]);
  assert.equal(receiver.toLowerCase(), treasury.toLowerCase());
  assert.equal(royaltyAmount, LIGHT(5_000));
  await mWrite(ctx, owner, "setRoyaltyReceiver", [carol]);
  const [receiver2] = await mRead(ctx, "royaltyInfo", [1n, LIGHT(100_000)]);
  assert.equal(receiver2.toLowerCase(), carol.toLowerCase());

  // constructor valida endereços e tetos
  const base = [ctx.gameAddr, ctx.mockAddr, treasury, 250n, 500n];
  await expectRevert(deploy(owner, marketplace.abi, marketplace.bytecode, [ZERO, ...base.slice(1)]), "zero nft");
  await expectRevert(
    deploy(owner, marketplace.abi, marketplace.bytecode, [base[0], ZERO, ...base.slice(2)]),
    "zero token",
  );
  await expectRevert(
    deploy(owner, marketplace.abi, marketplace.bytecode, [...base.slice(0, 2), ZERO, 250n, 500n]),
    "zero treasury",
  );
  await expectRevert(
    deploy(owner, marketplace.abi, marketplace.bytecode, [...base.slice(0, 3), 1001n, 500n]),
    "fee too high",
  );
  await expectRevert(
    deploy(owner, marketplace.abi, marketplace.bytecode, [...base.slice(0, 3), 250n, 1001n]),
    "royalty too high",
  );
});

test("listar e comprar: divisão exata, parte do treasury vira BNB na hora", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(7 * DAY)]);
  const [seller, price, expiresAt, active] = await mRead(ctx, "listingOf", [tokenId]);
  assert.deepEqual([seller.toLowerCase(), price, active], [alice.toLowerCase(), LIGHT(100_000), true]);
  assert.ok(expiresAt > 0n);
  // não-custodial: NFT continua com a vendedora
  assert.equal((await gRead(ctx, "ownerOf", [tokenId])).toLowerCase(), alice.toLowerCase());

  const aliceBefore = await lightBalance(ctx, alice);
  const bobBefore = await lightBalance(ctx, bob);
  const treasuryLightBefore = await lightBalance(ctx, treasury); // mint já pagou o treasury no jogo
  const treasuryBnbBefore = await bnbBalance(treasury);
  const receipt = await mWrite(ctx, bob, "buy", [tokenId]);

  // vendedor 92.500 LIGHT direto; treasury: 2.500+5.000=7.500 LIGHT -> 7,5 BNB
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(92_500));
  assert.equal(bobBefore - (await lightBalance(ctx, bob)), LIGHT(100_000));
  assert.equal(await lightBalance(ctx, treasury), treasuryLightBefore); // nada em LIGHT pro treasury
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(7_500));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), 0n);
  assert.equal((await gRead(ctx, "ownerOf", [tokenId])).toLowerCase(), bob.toLowerCase());
  assert.equal((await mRead(ctx, "listingOf", [tokenId]))[3], false);
  assert.equal((await mRead(ctx, "getActiveListings", [0n, 10n]))[4], 0n);

  // swap conferido no router: amountIn, minOut com slippage de 3%, destino
  assert.equal(await rRead(ctx, "lastAmountIn", []), LIGHT(7_500));
  assert.equal(await rRead(ctx, "lastAmountOutMin", []), (BNB_FOR_LIGHT(7_500) * 9700n) / 10000n);
  assert.equal((await rRead(ctx, "lastSwapTo", [])).toLowerCase(), treasury.toLowerCase());

  const sold = marketEvents(receipt, "Sold");
  assert.equal(sold.length, 1);
  assert.deepEqual(
    [sold[0].args.price, sold[0].args.platformFee, sold[0].args.royalty],
    [LIGHT(100_000), LIGHT(2_500), LIGHT(5_000)],
  );
  const converted = marketEvents(receipt, "TreasuryConverted");
  assert.deepEqual([converted[0].args.lightAmount, converted[0].args.bnbOut], [LIGHT(7_500), BNB_FOR_LIGHT(7_500)]);
});

test("royaltyReceiver != treasury: royalty em LIGHT direto, só a taxa converte", async () => {
  const ctx = await setup();
  await mWrite(ctx, owner, "setRoyaltyReceiver", [carol]);
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const carolBefore = await lightBalance(ctx, carol);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "buy", [tokenId]);
  assert.equal((await lightBalance(ctx, carol)) - carolBefore, LIGHT(5_000)); // royalty em LIGHT
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(2_500)); // só a taxa
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
});

test("list: validações, sem aprovação falha, relistar atualiza, cancelar", async () => {
  const ctx = await setup();
  const [t1, t2] = await aliceMints(ctx, 2);
  await expectRevert(mWrite(ctx, bob, "list", [t1, LIGHT(1), BigInt(DAY)]), "not token owner");
  await approveMarket(ctx, alice);
  await expectRevert(mWrite(ctx, alice, "list", [t1, 0n, BigInt(DAY)]), "price zero");
  await expectRevert(mWrite(ctx, alice, "list", [t1, LIGHT(1), 0n]), "bad duration");
  await expectRevert(mWrite(ctx, alice, "list", [t1, LIGHT(1), BigInt(181 * DAY)]), "bad duration");
  await mWrite(ctx, alice, "list", [t1, LIGHT(100_000), BigInt(180 * DAY)]); // teto exato ok

  // relistar atualiza preço/expiração sem duplicar na enumeração
  await mWrite(ctx, alice, "list", [t1, LIGHT(90_000), BigInt(DAY)]);
  const [, price, , active] = await mRead(ctx, "listingOf", [t1]);
  assert.deepEqual([price, active], [LIGHT(90_000), true]);
  assert.equal((await mRead(ctx, "getActiveListings", [0n, 10n]))[4], 1n);

  // sem aprovação no NFT não lista (t2 sem approve por token nem operator novo)
  const [t3] = await aliceMints(ctx, 1);
  await gWrite(ctx, alice, "setApprovalForAll", [ctx.marketAddr, false]);
  await expectRevert(mWrite(ctx, alice, "list", [t3, LIGHT(1), BigInt(DAY)]), "marketplace not approved");
  // approve por token resolve
  await gWrite(ctx, alice, "approve", [ctx.marketAddr, t3]);
  await mWrite(ctx, alice, "list", [t3, LIGHT(50_000), BigInt(DAY)]);
  assert.equal((await mRead(ctx, "getActiveListings", [0n, 10n]))[4], 2n);

  // cancelar: só vendedor; depois não compra
  await expectRevert(mWrite(ctx, bob, "cancelListing", [t1]), "not seller");
  await mWrite(ctx, alice, "cancelListing", [t1]);
  assert.equal((await mRead(ctx, "listingOf", [t1]))[3], false);
  await expectRevert(mWrite(ctx, bob, "buy", [t1]), "not listed");
  await expectRevert(mWrite(ctx, alice, "cancelListing", [t2]), "not listed");
});

test("buy: expirado, vendedor sem NFT, aprovação revogada, vendedor comprando", async () => {
  const ctx = await setup();
  const [t1, t2, t3] = await aliceMints(ctx, 3);
  await approveMarket(ctx, alice);

  // expirado não compra, mas continua enumerado (frontend filtra)
  await mWrite(ctx, alice, "list", [t1, LIGHT(10_000), 60n]);
  await increaseTime(61);
  await expectRevert(mWrite(ctx, bob, "buy", [t1]), "listing expired");
  const [ids, , , expiresAts, total] = await mRead(ctx, "getActiveListings", [0n, 10n]);
  assert.equal(total, 1n);
  assert.equal(ids[0], t1);
  const now = (await publicClient.getBlock()).timestamp;
  assert.ok(expiresAts[0] <= now);

  // vendedor transfere por fora: anúncio obsoleto, compra reverte sem mover fundos
  await mWrite(ctx, alice, "list", [t2, LIGHT(10_000), BigInt(DAY)]);
  await expectRevert(mWrite(ctx, alice, "buy", [t2]), "seller cannot buy");
  await gWrite(ctx, alice, "transferFrom", [alice, carol, t2]);
  const bobBefore = await lightBalance(ctx, bob);
  await expectRevert(mWrite(ctx, bob, "buy", [t2]), "seller no longer owns");
  assert.equal(await lightBalance(ctx, bob), bobBefore);
  // novo dono relista por cima (atualiza vendedor) e compra funciona
  await approveMarket(ctx, carol);
  await mWrite(ctx, carol, "list", [t2, LIGHT(12_000), BigInt(DAY)]);
  assert.equal((await mRead(ctx, "listingOf", [t2]))[0].toLowerCase(), carol.toLowerCase());
  await mWrite(ctx, bob, "buy", [t2]);
  assert.equal((await gRead(ctx, "ownerOf", [t2])).toLowerCase(), bob.toLowerCase());

  // aprovação revogada depois de anunciar: compra falha, fundos intactos
  await mWrite(ctx, alice, "list", [t3, LIGHT(10_000), BigInt(DAY)]);
  await gWrite(ctx, alice, "setApprovalForAll", [ctx.marketAddr, false]);
  await expectRevert(mWrite(ctx, bob, "buy", [t3]), "marketplace not approved");
  await approveMarket(ctx, alice);
  await mWrite(ctx, bob, "buy", [t3]);
  assert.equal((await gRead(ctx, "ownerOf", [t3])).toLowerCase(), bob.toLowerCase());
});

test("getActiveListings paginado e swap-pop ao cancelar do meio", async () => {
  const ctx = await setup();
  const ids = await aliceMints(ctx, 5);
  await approveMarket(ctx, alice);
  for (const [i, id] of ids.entries()) {
    await mWrite(ctx, alice, "list", [id, LIGHT(10_000 + i * 1_000), BigInt(DAY)]);
  }
  const [page1, sellers1, prices1, , total1] = await mRead(ctx, "getActiveListings", [0n, 2n]);
  assert.equal(total1, 5n);
  assert.deepEqual(page1, [ids[0], ids[1]]);
  assert.ok(sellers1.every((s) => s.toLowerCase() === alice.toLowerCase()));
  assert.deepEqual(prices1, [LIGHT(10_000), LIGHT(11_000)]);
  const [page3] = await mRead(ctx, "getActiveListings", [4n, 2n]);
  assert.deepEqual(page3, [ids[4]]);
  const [empty, , , , totalEmpty] = await mRead(ctx, "getActiveListings", [5n, 2n]);
  assert.deepEqual(empty, []);
  assert.equal(totalEmpty, 5n);
  const [zeroLimit] = await mRead(ctx, "getActiveListings", [0n, 0n]);
  assert.deepEqual(zeroLimit, []);

  // cancelar o do meio: swap-pop mantém o resto sem duplicar/perder
  await mWrite(ctx, alice, "cancelListing", [ids[2]]);
  const [all, , , , totalAfter] = await mRead(ctx, "getActiveListings", [0n, 100n]);
  assert.equal(totalAfter, 4n);
  assert.deepEqual(new Set(all.map(String)), new Set([ids[0], ids[1], ids[3], ids[4]].map(String)));
});

test("oferta: escrow, uma ativa por ofertante, cancelar reembolsa integral", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  const bobBefore = await lightBalance(ctx, bob);
  await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(80_000), BigInt(7 * DAY)]);
  assert.equal(bobBefore - (await lightBalance(ctx, bob)), LIGHT(80_000));
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(80_000)); // escrow no contrato
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n); // escrow não é pendente
  const [amount, expiresAt, active] = await mRead(ctx, "offerOf", [tokenId, bob]);
  assert.deepEqual([amount, active], [LIGHT(80_000), true]);
  assert.ok(expiresAt > 0n);
  await expectRevert(mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(81_000), BigInt(DAY)]), "offer already active");
  // outro ofertante pode ofertar no mesmo token
  await mWrite(ctx, carol, "makeOffer", [tokenId, LIGHT(85_000), BigInt(DAY)]);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(165_000));
  // escrow não converte: convertPending sem pendente reverte
  await expectRevert(mWrite(ctx, dave, "convertPending", []), "nothing pending");

  await mWrite(ctx, bob, "cancelOffer", [tokenId]);
  assert.equal(await lightBalance(ctx, bob), bobBefore); // reembolso integral
  assert.equal((await mRead(ctx, "offerOf", [tokenId, bob]))[2], false);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(85_000));
  await expectRevert(mWrite(ctx, bob, "cancelOffer", [tokenId]), "no active offer");
});

test("aceitar oferta: divisão exata do escrow, conversão e limpeza", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(80_000), BigInt(DAY)]);

  const aliceBefore = await lightBalance(ctx, alice);
  const treasuryBnbBefore = await bnbBalance(treasury);
  const receipt = await mWrite(ctx, alice, "acceptOffer", [tokenId, bob]);
  // 80.000: taxa 2.000 + royalty 4.000 = 6.000 LIGHT -> 6 BNB; vendedora 74.000
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(74_000));
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(6_000));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), 0n);
  assert.equal((await gRead(ctx, "ownerOf", [tokenId])).toLowerCase(), bob.toLowerCase());
  assert.equal((await mRead(ctx, "listingOf", [tokenId]))[3], false);
  assert.equal((await mRead(ctx, "offerOf", [tokenId, bob]))[2], false);
  assert.equal((await mRead(ctx, "getActiveListings", [0n, 10n]))[4], 0n);
  const accepted = marketEvents(receipt, "OfferAccepted");
  assert.deepEqual(
    [accepted[0].args.amount, accepted[0].args.platformFee, accepted[0].args.royalty],
    [LIGHT(80_000), LIGHT(2_000), LIGHT(4_000)],
  );
});

test("oferta: validações, expirada não aceita mas reembolsa, sem aprovação não aceita", async () => {
  const ctx = await setup();
  const [t1, t2] = await aliceMints(ctx, 2);
  await expectRevert(mWrite(ctx, alice, "makeOffer", [t1, LIGHT(1), BigInt(DAY)]), "cannot offer on own token");
  await expectRevert(mWrite(ctx, bob, "makeOffer", [t1, 0n, BigInt(DAY)]), "amount zero");
  await expectRevert(mWrite(ctx, bob, "makeOffer", [t1, LIGHT(1), 0n]), "bad duration");
  await expectRevert(mWrite(ctx, bob, "makeOffer", [t1, LIGHT(1), BigInt(181 * DAY)]), "bad duration");

  await mWrite(ctx, bob, "makeOffer", [t1, LIGHT(50_000), 60n]);
  await expectRevert(mWrite(ctx, bob, "acceptOffer", [t1, bob]), "not token owner");
  await expectRevert(mWrite(ctx, alice, "acceptOffer", [t1, carol]), "no active offer");
  // sem aprovação do marketplace, aceitar falha e escrow fica intacto
  await expectRevert(mWrite(ctx, alice, "acceptOffer", [t1, bob]), "marketplace not approved");
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(50_000));

  await increaseTime(61);
  await approveMarket(ctx, alice);
  await expectRevert(mWrite(ctx, alice, "acceptOffer", [t1, bob]), "offer expired");
  // expirada: cancelar reembolsa integral mesmo assim
  const bobBefore = await lightBalance(ctx, bob);
  await mWrite(ctx, bob, "cancelOffer", [t1]);
  assert.equal((await lightBalance(ctx, bob)) - bobBefore, LIGHT(50_000));

  // token inexistente
  await expectRevert(mWrite(ctx, bob, "makeOffer", [999n, LIGHT(1), BigInt(DAY)]), "nonexistent token");
  assert.ok(t2 > 0n);
});

test("substituir oferta expirada reembolsa a antiga na mesma transação", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(50_000), 60n]);
  await increaseTime(61);
  const bobBefore = await lightBalance(ctx, bob);
  const receipt = await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(60_000), BigInt(DAY)]);
  // líquido: -60.000 da nova +50.000 de reembolso = -10.000
  assert.equal(bobBefore - (await lightBalance(ctx, bob)), LIGHT(10_000));
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(60_000));
  const [amount, , active] = await mRead(ctx, "offerOf", [tokenId, bob]);
  assert.deepEqual([amount, active], [LIGHT(60_000), true]);
  assert.equal(marketEvents(receipt, "OfferCancelled").length, 1);
  assert.equal(marketEvents(receipt, "OfferMade").length, 1);
});

test("payRent: split exato dono direto + taxa convertida pra BNB", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await gWrite(ctx, alice, "payEnergy", [tokenId]); // aluguel base tipo 0: 14.000 LIGHT
  const aliceBefore = await lightBalance(ctx, alice);
  const bobBefore = await lightBalance(ctx, bob);
  const treasuryLightBefore = await lightBalance(ctx, treasury); // mint+energia já pagaram o treasury
  const treasuryBnbBefore = await bnbBalance(treasury);
  const receipt = await mWrite(ctx, bob, "payRent", [tokenId]);
  // 14.000: 95% = 13.300 direto pra dona; 5% = 700 de taxa -> 0,7 BNB
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(13_300));
  assert.equal(bobBefore - (await lightBalance(ctx, bob)), LIGHT(14_000));
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(700));
  assert.equal(await lightBalance(ctx, treasury), treasuryLightBefore);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await rRead(ctx, "lastAmountIn", []), LIGHT(700));
  const rent = marketEvents(receipt, "RentPaidWithFee");
  assert.equal(rent.length, 1);
  assert.deepEqual(
    [rent[0].args.amount, rent[0].args.ownerAmount, rent[0].args.fee, rent[0].args.feeBnbOut],
    [LIGHT(14_000), LIGHT(13_300), LIGHT(700), BNB_FOR_LIGHT(700)],
  );
});

test("payRent: energia inativa, dono não paga, taxa administrável e zero", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await expectRevert(mWrite(ctx, bob, "payRent", [tokenId]), "energy inactive");
  await gWrite(ctx, alice, "payEnergy", [tokenId]);
  await expectRevert(mWrite(ctx, alice, "payRent", [tokenId]), "owner cannot pay rent");
  await expectRevert(mWrite(ctx, bob, "payRent", [999n]), "nonexistent token");

  // taxa 10%: dona 12.600, taxa 1.400 -> 1,4 BNB
  await mWrite(ctx, owner, "setRentFeeBps", [1000n]);
  const aliceBefore = await lightBalance(ctx, alice);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "payRent", [tokenId]);
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(12_600));
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(1_400));

  // taxa zero: tudo pra dona, nenhum swap
  await mWrite(ctx, owner, "setRentFeeBps", [0n]);
  const swapsBefore = await rRead(ctx, "swapCount", []);
  const aliceBefore2 = await lightBalance(ctx, alice);
  await mWrite(ctx, bob, "payRent", [tokenId]);
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore2, LIGHT(14_000));
  assert.equal(await rRead(ctx, "swapCount", []), swapsBefore);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
});

test("swap falhando não trava venda nem aluguel; convertPending resolve depois", async () => {
  const ctx = await setup();
  const [t1, t2] = await aliceMints(ctx, 2);
  await approveMarket(ctx, alice);
  await rWrite(ctx, owner, "setFailSwap", [true]);

  await mWrite(ctx, alice, "list", [t1, LIGHT(100_000), BigInt(DAY)]);
  const aliceBefore = await lightBalance(ctx, alice);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "buy", [t1]); // venda vale mesmo com swap quebrado
  assert.equal((await gRead(ctx, "ownerOf", [t1])).toLowerCase(), bob.toLowerCase());
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(92_500));
  assert.equal(await bnbBalance(treasury), treasuryBnbBefore);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(7_500));
  assert.equal(await lightBalance(ctx, ctx.marketAddr), LIGHT(7_500));

  // aluguel também vale e acumula pendente
  await gWrite(ctx, alice, "payEnergy", [t2]);
  await mWrite(ctx, bob, "payRent", [t2]);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(8_200));

  // convertPending com swap ainda quebrado reverte e mantém o pendente
  await expectRevert(mWrite(ctx, carol, "convertPending", []), "conversion failed");
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(8_200));

  // router volta: qualquer um converte, BNB vai pro treasury
  await rWrite(ctx, owner, "setFailSwap", [false]);
  await mWrite(ctx, carol, "convertPending", []);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(8_200));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), 0n);
});

test("autoConvert desligado retém em LIGHT; convertPending manual converte", async () => {
  const ctx = await setup();
  await mWrite(ctx, owner, "setAutoConvert", [false]);
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const treasuryBnbBefore = await bnbBalance(treasury);
  const receipt = await mWrite(ctx, bob, "buy", [tokenId]);
  assert.equal(await bnbBalance(treasury), treasuryBnbBefore);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(7_500));
  assert.equal(marketEvents(receipt, "TreasuryLightRetained").length, 1);
  assert.equal(await rRead(ctx, "swapCount", []), 0n);

  // manual funciona mesmo com autoConvert desligado
  await mWrite(ctx, dave, "convertPending", []);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(7_500));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
});

test("slippage: minOut protege a conversão e retém se o preço andar demais", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  // swap entrega 10% menos que o quote; slippage padrão é 3% -> retém
  await rWrite(ctx, owner, "setSwapMultiplier", [900_000n]);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "buy", [tokenId]); // venda não trava
  assert.equal(await bnbBalance(treasury), treasuryBnbBefore);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(7_500));

  // dono afrouxa pra 20%: converte a 6,75 BNB, minOut = 80% do quote
  await mWrite(ctx, owner, "setSlippageBps", [2000n]);
  await mWrite(ctx, carol, "convertPending", []);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, parseEther("6.75"));
  assert.equal(await rRead(ctx, "lastAmountOutMin", []), (BNB_FOR_LIGHT(7_500) * 8000n) / 10000n);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
});

test("liquidez ligada: metade vira BNB e pareia, LP pro treasury", async () => {
  const ctx = await setup();
  await mWrite(ctx, owner, "setAddToLiquidity", [true]);
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const treasuryBnbBefore = await bnbBalance(treasury);
  const receipt = await mWrite(ctx, bob, "buy", [tokenId]);
  // 7.500 LIGHT do treasury: 3.750 -> 3,75 BNB + 3.750 LIGHT em liquidez
  assert.equal(await rRead(ctx, "liquidityCount", []), 1n);
  assert.equal((await rRead(ctx, "lastLiquidityTo", [])).toLowerCase(), treasury.toLowerCase());
  assert.equal(await rRead(ctx, "lastLiquidityTokenDesired", []), LIGHT(3_750));
  assert.equal(await rRead(ctx, "lpBalanceOf", [treasury]), parseEther("3.75"));
  assert.equal(await bnbBalance(treasury), treasuryBnbBefore); // BNB foi pra liquidez, não puro
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await lightBalance(ctx, ctx.marketAddr), 0n);
  assert.equal(await bnbBalance(ctx.marketAddr), 0n);
  const added = marketEvents(receipt, "LiquidityAdded");
  assert.deepEqual([added[0].args.lightAmount, added[0].args.bnbAmount], [LIGHT(3_750), parseEther("3.75")]);
});

test("liquidez falhando cai pro fluxo normal (BNB puro pro treasury)", async () => {
  const ctx = await setup();
  await mWrite(ctx, owner, "setAddToLiquidity", [true]);
  await rWrite(ctx, owner, "setFailLiquidity", [true]);
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "buy", [tokenId]);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(7_500));
  assert.equal(await rRead(ctx, "lpBalanceOf", [treasury]), 0n);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
  assert.equal(await bnbBalance(ctx.marketAddr), 0n);
});

test("liquidez parcial: resto fica pendente, reembolso de BNB vai pro treasury", async () => {
  const ctx = await setup();
  await mWrite(ctx, owner, "setAddToLiquidity", [true]);
  await rWrite(ctx, owner, "setLiquidityUseBps", [9800n]); // router usa 98% do pareado (dentro do slippage)
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, bob, "buy", [tokenId]);
  // 3.750 LIGHT -> 3,75 BNB; liquidez usa 3.675 LIGHT + 3,675 BNB,
  // reembolsa 0,075 BNB (varrido pro treasury) e 75 LIGHT fica pendente
  assert.equal(await rRead(ctx, "lpBalanceOf", [treasury]), parseEther("3.675"));
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, parseEther("0.075"));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(75));
  assert.equal(await bnbBalance(ctx.marketAddr), 0n);

  await mWrite(ctx, owner, "setAddToLiquidity", [false]);
  await mWrite(ctx, carol, "convertPending", []);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, parseEther("0.15"));
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);
});

test("pause bloqueia list/buy/oferta/aceite/aluguel, nunca cancelamentos nem convertPending", async () => {
  const ctx = await setup();
  const [t1, t2, t3] = await aliceMints(ctx, 3);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [t1, LIGHT(10_000), BigInt(DAY)]);
  await mWrite(ctx, bob, "makeOffer", [t2, LIGHT(9_000), BigInt(DAY)]);
  await gWrite(ctx, alice, "payEnergy", [t3]);
  await mWrite(ctx, owner, "setAutoConvert", [false]);
  await mWrite(ctx, bob, "payRent", [t3]); // gera pendente de 700 LIGHT
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), LIGHT(700));

  await expectRevert(mWrite(ctx, alice, "pause", []), "not owner");
  await mWrite(ctx, owner, "pause", []);
  assert.equal(await mRead(ctx, "paused", []), true);
  await expectRevert(mWrite(ctx, alice, "list", [t3, LIGHT(1), BigInt(DAY)]), "paused");
  await expectRevert(mWrite(ctx, bob, "buy", [t1]), "paused");
  await expectRevert(mWrite(ctx, carol, "makeOffer", [t1, LIGHT(1), BigInt(DAY)]), "paused");
  await expectRevert(mWrite(ctx, alice, "acceptOffer", [t2, bob]), "paused");
  await expectRevert(mWrite(ctx, carol, "payRent", [t3]), "paused");

  // devolver fundos / desfazer / converter sempre funciona
  await mWrite(ctx, alice, "cancelListing", [t1]);
  const bobBefore = await lightBalance(ctx, bob);
  await mWrite(ctx, bob, "cancelOffer", [t2]);
  assert.equal((await lightBalance(ctx, bob)) - bobBefore, LIGHT(9_000));
  const treasuryBnbBefore = await bnbBalance(treasury);
  await mWrite(ctx, carol, "convertPending", []);
  assert.equal((await bnbBalance(treasury)) - treasuryBnbBefore, BNB_FOR_LIGHT(700));

  await mWrite(ctx, owner, "unpause", []);
  await mWrite(ctx, owner, "setAutoConvert", [true]);
  await mWrite(ctx, alice, "list", [t1, LIGHT(10_000), BigInt(DAY)]);
  await mWrite(ctx, bob, "buy", [t1]); // volta a funcionar
  assert.equal((await gRead(ctx, "ownerOf", [t1])).toLowerCase(), bob.toLowerCase());
});

test("admin: só dono, tetos, zeros, soma das taxas e transferOwnership", async () => {
  const ctx = await setup();
  // só dono em todos os setters
  for (const [fn, args] of [
    ["setPlatformFeeBps", [100n]],
    ["setRoyaltyBps", [100n]],
    ["setTreasury", [carol]],
    ["setRoyaltyReceiver", [carol]],
    ["setRentFeeBps", [100n]],
    ["setAutoConvert", [false]],
    ["setSlippageBps", [100n]],
    ["setAddToLiquidity", [true]],
    ["setRouter", [carol]],
    ["pause", []],
    ["transferOwnership", [carol]],
  ]) {
    await expectRevert(mWrite(ctx, alice, fn, args), "not owner");
  }
  // tetos
  await expectRevert(mWrite(ctx, owner, "setPlatformFeeBps", [1001n]), "fee too high");
  await expectRevert(mWrite(ctx, owner, "setRoyaltyBps", [1001n]), "royalty too high");
  await expectRevert(mWrite(ctx, owner, "setRentFeeBps", [2001n]), "rent fee too high");
  await expectRevert(mWrite(ctx, owner, "setSlippageBps", [2001n]), "slippage too high");
  // zeros
  await expectRevert(mWrite(ctx, owner, "setTreasury", [ZERO]), "zero treasury");
  await expectRevert(mWrite(ctx, owner, "setRoyaltyReceiver", [ZERO]), "zero royalty receiver");
  await expectRevert(mWrite(ctx, owner, "setRouter", [ZERO]), "zero router");
  await expectRevert(mWrite(ctx, owner, "transferOwnership", [ZERO]), "zero address");

  // teto exato das duas taxas: soma 20%, vendedor fica com 80%
  await mWrite(ctx, owner, "setPlatformFeeBps", [1000n]);
  await mWrite(ctx, owner, "setRoyaltyBps", [1000n]);
  assert.deepEqual(await mRead(ctx, "quoteFees", [LIGHT(100_000)]), [
    LIGHT(10_000),
    LIGHT(10_000),
    LIGHT(80_000),
  ]);
  // taxas zero: vendedor recebe tudo, nenhum swap
  await mWrite(ctx, owner, "setPlatformFeeBps", [0n]);
  await mWrite(ctx, owner, "setRoyaltyBps", [0n]);
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  await mWrite(ctx, alice, "list", [tokenId, LIGHT(100_000), BigInt(DAY)]);
  const aliceBefore = await lightBalance(ctx, alice);
  await mWrite(ctx, bob, "buy", [tokenId]);
  assert.equal((await lightBalance(ctx, alice)) - aliceBefore, LIGHT(100_000));
  assert.equal(await rRead(ctx, "swapCount", []), 0n);
  assert.equal(await mRead(ctx, "pendingTreasuryLight", []), 0n);

  // novo treasury recebe as próximas conversões
  const newTreasury = accounts[7];
  await mWrite(ctx, owner, "setTreasury", [newTreasury]);
  await mWrite(ctx, owner, "setPlatformFeeBps", [250n]);
  const [t2] = await aliceMints(ctx, 1);
  await mWrite(ctx, alice, "list", [t2, LIGHT(100_000), BigInt(DAY)]);
  const newTreasuryBnbBefore = await bnbBalance(newTreasury);
  await mWrite(ctx, bob, "buy", [t2]);
  assert.equal((await bnbBalance(newTreasury)) - newTreasuryBnbBefore, BNB_FOR_LIGHT(2_500));

  // transferOwnership: dono antigo perde, novo manda
  await mWrite(ctx, owner, "transferOwnership", [alice]);
  assert.equal((await mRead(ctx, "owner", [])).toLowerCase(), alice.toLowerCase());
  await expectRevert(mWrite(ctx, owner, "pause", []), "not owner");
  await mWrite(ctx, alice, "pause", []);
  assert.equal(await mRead(ctx, "paused", []), true);
});

test("resgate total: token estranho, LIGHT inteiro (inclusive escrow), BNB e NFT", async () => {
  const ctx = await setup();
  const [t1, t2] = await aliceMints(ctx, 2);
  await approveMarket(ctx, alice);

  // token estranho enviado por engano: saldo integral resgatável
  const otherAddr = await deploy(owner, mock.abi, mock.bytecode, []);
  await write(ctx, owner, otherAddr, mock.abi, "mint", [ctx.marketAddr, LIGHT(5_000)]);
  await expectRevert(mWrite(ctx, alice, "rescueTokens", [otherAddr, LIGHT(5_000)]), "not owner");
  await expectRevert(mWrite(ctx, owner, "rescueTokens", [ZERO, LIGHT(1)]), "zero token");
  await expectRevert(mWrite(ctx, owner, "rescueTokens", [otherAddr, 0n]), "amount zero");
  const ownerOtherBefore = await read(ctx, otherAddr, mock.abi, "balanceOf", [owner]);
  const receipt = await mWrite(ctx, owner, "rescueTokens", [otherAddr, LIGHT(5_000)]);
  assert.equal((await read(ctx, otherAddr, mock.abi, "balanceOf", [owner])) - ownerOtherBefore, LIGHT(5_000));
  const rescued = marketEvents(receipt, "TokensRescued");
  assert.deepEqual(
    [rescued[0].args.token.toLowerCase(), rescued[0].args.amount, rescued[0].args.to.toLowerCase()],
    [otherAddr.toLowerCase(), LIGHT(5_000), owner.toLowerCase()],
  );

  // LIGHT: escrow ativo + excedente; rescuable = saldo integral (decisão do dono)
  await mWrite(ctx, bob, "makeOffer", [t1, LIGHT(80_000), BigInt(DAY)]);
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), LIGHT(80_000));
  await write(ctx, carol, ctx.mockAddr, mock.abi, "transfer", [ctx.marketAddr, LIGHT(10_000)]);
  assert.equal(await mRead(ctx, "rescuableLight", []), LIGHT(90_000));
  const ownerLightBefore = await lightBalance(ctx, owner);
  await mWrite(ctx, owner, "rescueTokens", [ctx.mockAddr, LIGHT(90_000)]); // inclui o escrow
  assert.equal((await lightBalance(ctx, owner)) - ownerLightBefore, LIGHT(90_000));
  assert.equal(await mRead(ctx, "rescuableLight", []), 0n);
  // contador continua mostrando a custódia que existia (transparência)
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), LIGHT(80_000));

  // BNB enviado por engano: saldo integral, só dono, evento
  const hash = await wallet(carol).sendTransaction({ to: ctx.marketAddr, value: parseEther("1") });
  await publicClient.waitForTransactionReceipt({ hash });
  assert.equal(await mRead(ctx, "rescuableBNB", []), parseEther("1"));
  await expectRevert(mWrite(ctx, alice, "rescueBNB", [parseEther("1")]), "not owner");
  await expectRevert(mWrite(ctx, owner, "rescueBNB", [parseEther("2")]), "insufficient BNB");
  const bnbReceipt = await mWrite(ctx, owner, "rescueBNB", [parseEther("0.4")]);
  assert.equal(await mRead(ctx, "rescuableBNB", []), parseEther("0.6"));
  const bnbRescued = marketEvents(bnbReceipt, "BNBRescued");
  assert.deepEqual([bnbRescued[0].args.amount, bnbRescued[0].args.to.toLowerCase()], [
    parseEther("0.4"),
    owner.toLowerCase(),
  ]);

  // NFT do jogo no contrato: resgata pro owner; fora do contrato reverte
  await expectRevert(mWrite(ctx, owner, "rescueNFT", [t2]), "nft not in contract");
  await mWrite(ctx, alice, "list", [t2, LIGHT(10_000), BigInt(DAY)]);
  await gWrite(ctx, alice, "transferFrom", [alice, ctx.marketAddr, t2]);
  await expectRevert(mWrite(ctx, alice, "rescueNFT", [t2]), "not owner");
  const nftReceipt = await mWrite(ctx, owner, "rescueNFT", [t2]);
  assert.equal((await gRead(ctx, "ownerOf", [t2])).toLowerCase(), owner.toLowerCase());
  assert.equal((await mRead(ctx, "listingOf", [t2]))[3], false); // anúncio limpo
  assert.equal(marketEvents(nftReceipt, "NFTRescued").length, 1);
});

test("totalOfferEscrow acompanha oferta, substituição, cancelamento e aceite", async () => {
  const ctx = await setup();
  const [tokenId] = await aliceMints(ctx, 1);
  await approveMarket(ctx, alice);
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), 0n);
  await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(50_000), 60n]);
  await mWrite(ctx, carol, "makeOffer", [tokenId, LIGHT(30_000), BigInt(DAY)]);
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), LIGHT(80_000));
  await increaseTime(61);
  await mWrite(ctx, bob, "makeOffer", [tokenId, LIGHT(60_000), BigInt(DAY)]); // substitui expirada
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), LIGHT(90_000));
  await mWrite(ctx, carol, "cancelOffer", [tokenId]);
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), LIGHT(60_000));
  await mWrite(ctx, alice, "acceptOffer", [tokenId, bob]);
  assert.equal(await mRead(ctx, "totalOfferEscrow", []), 0n);
});
