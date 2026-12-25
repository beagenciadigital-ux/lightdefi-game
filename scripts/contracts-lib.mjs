// Biblioteca compartilhada de compilação dos contratos do LightDeFi Game.
// Usada por scripts/compile-contracts.mjs (gera lib/contract-artifact.ts
// e lib/marketplace-artifact.ts) e pelos testes em contracts/test/*.test.mjs.
//
// Sem chave privada, sem deploy: só compila Solidity localmente com solc-js.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const LIGHT_TOKEN_ADDRESS = "0x842668E2B9A73240aBF6532DEdC89c9c3e050C98";
export const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
export const DEFAULT_BASE_URI = "https://game.lightdefi.org/nfts/metadata/";
export const LIGHT_DECIMALS = 9;
export const BSC_CHAIN_ID = 56;

// 16 TIPOS de lote (typeId 0..15), na ordem das casas do tabuleiro.
export const BOARD_POSITIONS = [1, 2, 4, 6, 8, 10, 11, 13, 15, 16, 18, 20, 22, 24, 25, 27];

// Supply padrão por raridade: comum 1.500/tipo (3 tipos), raro 800 (4),
// épico 300 (4), lendário 100 (5) → 4.500+3.200+1.200+500 = 9.400 lotes.
export const SUPPLY_BY_RARITY = [1500, 800, 300, 100];

const RARITY_CODE = { comum: 0, raro: 1, epico: 2, lendario: 3 };

// Preço on-chain padrão: preço do jogo × 1.000 LIGHT reais.
// Ex.: 120 (jogo) → 120.000 LIGHT → 120_000 * 10^9 = 120 * 10^12 (9 decimais).
// O aluguel base segue a mesma escala (14 → 14.000 LIGHT).
const GAME_TO_LIGHT = 1000n;
const LIGHT_UNIT = 10n ** BigInt(LIGHT_DECIMALS);

/**
 * Lê raridade/preço/aluguel de public/nfts/metadata/<casa>.json e monta os
 * arrays dos 16 tipos do constructor (typeId 0..15, ordem das casas).
 * pricesWei/baseRentsWei são strings (inteiros com 9 decimais).
 */
export function loadTypeSetup() {
  const rarities = [];
  const pricesWei = [];
  const baseRentsWei = [];
  const supplies = [];
  for (const casa of BOARD_POSITIONS) {
    const file = path.join(root, "public", "nfts", "metadata", `${casa}.json`);
    const meta = JSON.parse(readFileSync(file, "utf8"));
    const attr = Object.fromEntries(meta.attributes.map((a) => [a.trait_type, a.value]));
    const rarity = RARITY_CODE[attr["Raridade"]];
    const price = attr["Preço inicial (LIGHT do jogo)"];
    const rent = attr["Aluguel base (LIGHT do jogo)"];
    if (rarity === undefined || typeof price !== "number" || typeof rent !== "number") {
      throw new Error(`metadado incompleto em ${file}`);
    }
    if (attr["Casa do tabuleiro"] !== casa) {
      throw new Error(`casa do tabuleiro divergente em ${file}`);
    }
    rarities.push(rarity);
    pricesWei.push((BigInt(price) * GAME_TO_LIGHT * LIGHT_UNIT).toString());
    baseRentsWei.push((BigInt(rent) * GAME_TO_LIGHT * LIGHT_UNIT).toString());
    supplies.push(SUPPLY_BY_RARITY[rarity]);
  }
  return { rarities, pricesWei, baseRentsWei, supplies, boardPositions: [...BOARD_POSITIONS] };
}

/**
 * Carrega uma ferramenta de dev (solc, ganache) do node_modules da raiz.
 * Fallback: contracts/node_modules — útil neste ambiente, onde o
 * node_modules da raiz é compartilhado (symlink) e as ferramentas de
 * contrato foram instaladas isoladas em contracts/ pra não mexer nele.
 * Num clone normal, `npm install` na raiz resolve pelo caminho principal.
 */
export function loadTool(name) {
  try {
    return require(name);
  } catch {
    return require(path.join(root, "contracts", "node_modules", name));
  }
}

const SOURCES = {
  "LightDeFiGame.sol": path.join(root, "contracts", "src", "LightDeFiGame.sol"),
  "LightDeFiMarketplace.sol": path.join(root, "contracts", "src", "LightDeFiMarketplace.sol"),
  "MockLIGHT.sol": path.join(root, "contracts", "test", "MockLIGHT.sol"),
  "MockRouter.sol": path.join(root, "contracts", "test", "MockRouter.sol"),
};

/** Compila LightDeFiGame + LightDeFiMarketplace + mocks e devolve ABI/bytecode. */
export function compileContracts() {
  const solc = loadTool("solc");
  const input = {
    language: "Solidity",
    sources: Object.fromEntries(
      Object.entries(SOURCES).map(([name, file]) => [name, { content: readFileSync(file, "utf8") }]),
    ),
    settings: {
      optimizer: { enabled: true, runs: 200 },
      // Paris: sem PUSH0/MCOPY/TSTORE — bytecode conservador pra BNB Chain.
      evmVersion: "paris",
      outputSelection: {
        "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] },
      },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors ?? []).filter((e) => e.severity === "error");
  const warnings = (output.errors ?? []).filter((e) => e.severity !== "error");
  if (errors.length > 0) {
    throw new Error("solc falhou:\n" + errors.map((e) => e.formattedMessage).join("\n"));
  }
  const game = output.contracts["LightDeFiGame.sol"].LightDeFiGame;
  const marketplace = output.contracts["LightDeFiMarketplace.sol"].LightDeFiMarketplace;
  const mock = output.contracts["MockLIGHT.sol"].MockLIGHT;
  const mockRouter = output.contracts["MockRouter.sol"].MockRouter;
  return {
    solcVersion: solc.version(),
    warnings: warnings.map((w) => w.formattedMessage.trim()),
    game: {
      abi: game.abi,
      bytecode: "0x" + game.evm.bytecode.object,
      deployedBytecode: "0x" + game.evm.deployedBytecode.object,
    },
    marketplace: {
      abi: marketplace.abi,
      bytecode: "0x" + marketplace.evm.bytecode.object,
      deployedBytecode: "0x" + marketplace.evm.deployedBytecode.object,
    },
    mock: {
      abi: mock.abi,
      bytecode: "0x" + mock.evm.bytecode.object,
      deployedBytecode: "0x" + mock.evm.deployedBytecode.object,
    },
    mockRouter: {
      abi: mockRouter.abi,
      bytecode: "0x" + mockRouter.evm.bytecode.object,
      deployedBytecode: "0x" + mockRouter.evm.deployedBytecode.object,
    },
  };
}
