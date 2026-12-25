#!/usr/bin/env node
// Compila contracts/src/LightDeFiGame.sol + LightDeFiMarketplace.sol
// (+ mock de teste) com solc-js e gera lib/contract-artifact.ts
// (ABI + bytecode + setup dos 16 tipos), lib/marketplace-artifact.ts
// (MARKETPLACE_ABI + MARKETPLACE_BYTECODE) e
// contracts/LightDeFiMarketplace.abi.json.
//
// Uso:  npm install            (uma vez, instala solc como devDependency)
//       npm run compile:contracts
//
// Não deploya nada e não usa chave privada: o deploy é feito pelo dono,
// pela página /admin, assinando com a carteira dele.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BURN_ADDRESS,
  BSC_CHAIN_ID,
  DEFAULT_BASE_URI,
  LIGHT_DECIMALS,
  LIGHT_TOKEN_ADDRESS,
  compileContracts,
  loadTypeSetup,
} from "./contracts-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const { solcVersion, warnings, game, marketplace } = compileContracts();
for (const w of warnings) console.warn("aviso solc:", w);

const setup = loadTypeSetup();
const totalSupply = setup.supplies.reduce((a, b) => a + b, 0);
const deployedBytes = (game.deployedBytecode.length - 2) / 2;
if (deployedBytes > 24576) {
  throw new Error(`bytecode deployado ${deployedBytes} bytes passa do limite EIP-170 (24576)`);
}

const artifact = `// GERADO por scripts/compile-contracts.mjs — não editar na mão.
// Fonte: contracts/src/LightDeFiGame.sol (solc ${solcVersion}, optimizer 200 runs, evm paris).
// Pra regenerar: npm run compile:contracts
//
// Coleção gigante: 16 tipos de lote (typeId 0..15, ordem das casas
// 1,2,4,6,8,10,11,13,15,16,18,20,22,24,25,27) e supply por tipo
// (comum 1.500, raro 800, épico 300, lendário 100) = ${totalSupply} lotes.
// Preços on-chain padrão: preço do jogo × 1.000 LIGHT reais
// (ex.: 120 no jogo → 120.000 LIGHT). LIGHT tem 9 decimais, então
// pricesWei/baseRentsWei = valorDoJogo × 1.000 × 10^9 = valorDoJogo × 10^12.
// Depois do deploy o dono ajusta via setTypePrice/setTypeSupply/setBaseRent.
// tokenURI é por tipo: baseURI + casaDoTipo + ".json".

export const BSC_CHAIN_ID = ${BSC_CHAIN_ID} as const;

/** LIGHT real na BNB Chain (BEP-20, 9 decimais, deflacionário). */
export const LIGHT_TOKEN_ADDRESS = "${LIGHT_TOKEN_ADDRESS}" as const;
export const LIGHT_DECIMALS = ${LIGHT_DECIMALS} as const;

/** Queima = transferir pra cá (upgrade). Não assumimos burn() no token. */
export const BURN_ADDRESS = "${BURN_ADDRESS}" as const;

export const DEFAULT_BASE_URI = "${DEFAULT_BASE_URI}" as const;

/** Arrays dos 16 tipos do constructor (typeId 0..15). */
export const TYPE_SETUP = {
  rarities: ${JSON.stringify(setup.rarities)},
  pricesWei: ${JSON.stringify(setup.pricesWei)},
  baseRentsWei: ${JSON.stringify(setup.baseRentsWei)},
  supplies: ${JSON.stringify(setup.supplies)},
  boardPositions: ${JSON.stringify(setup.boardPositions)},
} as const;

export const GAME_ABI = ${JSON.stringify(game.abi, null, 2)} as const;

export const GAME_BYTECODE = "${game.bytecode}" as const;
`;

const out = path.join(root, "lib", "contract-artifact.ts");
writeFileSync(out, artifact);
console.log(`solc ${solcVersion}`);
console.log(`LightDeFiGame: bytecode de criação ${(game.bytecode.length - 2) / 2} bytes, deployado ${deployedBytes} bytes (limite 24576)`);
console.log(`tipos: 16, supply total padrão: ${totalSupply} lotes`);
console.log(`gerado: ${path.relative(root, out)}`);

// Marketplace complementar (contrato separado; o NFT v1 não é trocado).
const marketplaceDeployedBytes = (marketplace.deployedBytecode.length - 2) / 2;
if (marketplaceDeployedBytes > 24576) {
  throw new Error(
    `bytecode deployado do marketplace ${marketplaceDeployedBytes} bytes passa do limite EIP-170 (24576)`,
  );
}

const marketplaceArtifact = `// GERADO por scripts/compile-contracts.mjs — não editar na mão.
// Fonte: contracts/src/LightDeFiMarketplace.sol (solc ${solcVersion}, optimizer 200 runs, evm paris).
// Pra regenerar: npm run compile:contracts
//
// Marketplace complementar NÃO-CUSTODIAL dos NFTs LightDeFiGame v1 já
// publicados (o contrato do NFT não é trocado): anunciar/vender/comprar/
// ofertar com escrow, taxa da plataforma pro treasury + royalty pro
// royaltyReceiver (ERC-2981 exposto aqui), taxas administráveis com
// teto de 10% cada / 20% na soma. Constructor:
// (nft, lightToken, treasury, platformFeeBps, royaltyBps).

export const MARKETPLACE_ABI = ${JSON.stringify(marketplace.abi, null, 2)} as const;

export const MARKETPLACE_BYTECODE = "${marketplace.bytecode}" as const;
`;

const marketplaceOut = path.join(root, "lib", "marketplace-artifact.ts");
writeFileSync(marketplaceOut, marketplaceArtifact);

const marketplaceAbiOut = path.join(root, "contracts", "LightDeFiMarketplace.abi.json");
writeFileSync(marketplaceAbiOut, JSON.stringify(marketplace.abi, null, 2) + "\n");

console.log(
  `LightDeFiMarketplace: bytecode de criação ${(marketplace.bytecode.length - 2) / 2} bytes, deployado ${marketplaceDeployedBytes} bytes (limite 24576)`,
);
console.log(`gerado: ${path.relative(root, marketplaceOut)}`);
console.log(`gerado: ${path.relative(root, marketplaceAbiOut)}`);
