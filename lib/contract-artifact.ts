// GERADO por scripts/compile-contracts.mjs — não editar na mão.
// Fonte: contracts/src/LightDeFiGame.sol (solc 0.8.39+commit.ce47f2c8.Emscripten.clang, optimizer 200 runs, evm paris).
// Pra regenerar: npm run compile:contracts
//
// Coleção gigante: 16 tipos de lote (typeId 0..15, ordem das casas
// 1,2,4,6,8,10,11,13,15,16,18,20,22,24,25,27) e supply por tipo
// (comum 1.500, raro 800, épico 300, lendário 100) = 9400 lotes.
// Preços on-chain padrão: preço do jogo × 1.000 LIGHT reais
// (ex.: 120 no jogo → 120.000 LIGHT). LIGHT tem 9 decimais, então
// pricesWei/baseRentsWei = valorDoJogo × 1.000 × 10^9 = valorDoJogo × 10^12.
// Depois do deploy o dono ajusta via setTypePrice/setTypeSupply/setBaseRent.
// tokenURI é por tipo: baseURI + casaDoTipo + ".json".

export const BSC_CHAIN_ID = 56 as const;

/** LIGHT real na BNB Chain (BEP-20, 9 decimais, deflacionário). */
export const LIGHT_TOKEN_ADDRESS = "0x842668E2B9A73240aBF6532DEdC89c9c3e050C98" as const;
export const LIGHT_DECIMALS = 9 as const;

/** Queima = transferir pra cá (upgrade). Não assumimos burn() no token. */
export const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD" as const;

export const DEFAULT_BASE_URI = "https://game.lightdefi.org/nfts/metadata/" as const;

/** Arrays dos 16 tipos do constructor (typeId 0..15). */
export const TYPE_SETUP = {
  rarities: [0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,3],
  pricesWei: ["120000000000000","140000000000000","160000000000000","220000000000000","260000000000000","280000000000000","300000000000000","380000000000000","420000000000000","450000000000000","500000000000000","620000000000000","680000000000000","720000000000000","800000000000000","900000000000000"],
  baseRentsWei: ["14000000000000","17000000000000","19000000000000","26000000000000","31000000000000","34000000000000","36000000000000","46000000000000","50000000000000","54000000000000","60000000000000","74000000000000","82000000000000","86000000000000","96000000000000","108000000000000"],
  supplies: [1500,1500,1500,800,800,800,800,300,300,300,300,100,100,100,100,100],
  boardPositions: [1,2,4,6,8,10,11,13,15,16,18,20,22,24,25,27],
} as const;

export const GAME_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "lightToken_",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "treasury_",
        "type": "address"
      },
      {
        "internalType": "string",
        "name": "baseURI_",
        "type": "string"
      },
      {
        "internalType": "uint8[]",
        "name": "rarities",
        "type": "uint8[]"
      },
      {
        "internalType": "uint256[]",
        "name": "prices",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256[]",
        "name": "baseRents",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256[]",
        "name": "supplies",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "approved",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Approval",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "ApprovalForAll",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "baseRent",
        "type": "uint256"
      }
    ],
    "name": "BaseRentUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "string",
        "name": "baseURI",
        "type": "string"
      }
    ],
    "name": "BaseURIUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "payer",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "energyUntil",
        "type": "uint256"
      }
    ],
    "name": "EnergyPaid",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "feeBps",
        "type": "uint256"
      }
    ],
    "name": "FeeUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "seller",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      }
    ],
    "name": "Listed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "seller",
        "type": "address"
      }
    ],
    "name": "ListingCancelled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "seller",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "buyer",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "fee",
        "type": "uint256"
      }
    ],
    "name": "ListingSold",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint8",
        "name": "newLevel",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "burned",
        "type": "uint256"
      }
    ],
    "name": "LotUpgraded",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "buyer",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "firstTokenId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "quantity",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalPaid",
        "type": "uint256"
      }
    ],
    "name": "LotsMinted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "previousOwner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "address",
        "name": "account",
        "type": "address"
      }
    ],
    "name": "Paused",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "payer",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "RentPaid",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Transfer",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "treasury",
        "type": "address"
      }
    ],
    "name": "TreasuryUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      }
    ],
    "name": "TypePriceUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "supply",
        "type": "uint256"
      }
    ],
    "name": "TypeSupplyUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "address",
        "name": "account",
        "type": "address"
      }
    ],
    "name": "Unpaused",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "BURN_ADDRESS",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "ENERGY_PERIOD",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_BATCH",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_FEE_BPS",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_LEVEL",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "TYPE_COUNT",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "approve",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "who",
        "type": "address"
      }
    ],
    "name": "balanceOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "baseURI",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      }
    ],
    "name": "boardPositionOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "buyListing",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "cancelListing",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "energyActive",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "energyCost",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "energyUntilOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "feeBps",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "getApproved",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "getLot",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "internalType": "uint8",
        "name": "rarity",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "baseRent",
        "type": "uint256"
      },
      {
        "internalType": "uint8",
        "name": "level",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "energyUntil",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "exists",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      }
    ],
    "name": "getType",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "rarity",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "baseRent",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "supply",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "minted",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "who",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "isApprovedForAll",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "levelOf",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lightToken",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      }
    ],
    "name": "listForSale",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "listingOf",
    "outputs": [
      {
        "internalType": "address",
        "name": "seller",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "lotType",
    "outputs": [
      {
        "internalType": "uint8",
        "name": "",
        "type": "uint8"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "quantity",
        "type": "uint256"
      }
    ],
    "name": "mintLots",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "firstTokenId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "name",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "ownerOf",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "pause",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "paused",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "payEnergy",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "payRent",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "rentAmount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "data",
        "type": "bytes"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "setApprovalForAll",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "rent",
        "type": "uint256"
      }
    ],
    "name": "setBaseRent",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "uri",
        "type": "string"
      }
    ],
    "name": "setBaseURI",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "bps",
        "type": "uint256"
      }
    ],
    "name": "setFeeBps",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "treasury_",
        "type": "address"
      }
    ],
    "name": "setTreasury",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "price",
        "type": "uint256"
      }
    ],
    "name": "setTypePrice",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint8",
        "name": "typeId",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "supply",
        "type": "uint256"
      }
    ],
    "name": "setTypeSupply",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes4",
        "name": "interfaceId",
        "type": "bytes4"
      }
    ],
    "name": "supportsInterface",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "symbol",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "tokenURI",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "who",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "offset",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "limit",
        "type": "uint256"
      }
    ],
    "name": "tokensOfOwner",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "page",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256",
        "name": "total",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalSupply",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "transferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "treasury",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "unpause",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "upgrade",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "upgradeCost",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

export const GAME_BYTECODE = "0x608060405260fa6004556001605f5534801561001a57600080fd5b50604051613ee0380380613ee083398101604081905261003991610598565b6001600160a01b0387166100815760405162461bcd60e51b815260206004820152600a6024820152693d32b937903a37b5b2b760b11b60448201526064015b60405180910390fd5b6001600160a01b0386166100c75760405162461bcd60e51b815260206004820152600d60248201526c7a65726f20747265617375727960981b6044820152606401610078565b601084511480156100d9575060108351145b80156100e6575060108251145b80156100f3575060108151145b61012f5760405162461bcd60e51b815260206004820152600d60248201526c6e65656420313620747970657360981b6044820152606401610078565b60008054336001600160a01b0319918216179091556001805482166001600160a01b038a811691909117909155600280549092169088161790556003610175868261073f565b5060005b601081101561037a57600385828151811061019657610196610801565b602002602001015160ff1611156101dc5760405162461bcd60e51b815260206004820152600a6024820152696261642072617269747960b01b6044820152606401610078565b60008482815181106101f0576101f0610801565b6020026020010151116102325760405162461bcd60e51b815260206004820152600a6024820152697072696365207a65726f60b01b6044820152606401610078565b600083828151811061024657610246610801565b6020026020010151116102875760405162461bcd60e51b815260206004820152600960248201526872656e74207a65726f60b81b6044820152606401610078565b6040518060a001604052808683815181106102a4576102a4610801565b602002602001015160ff1681526020018583815181106102c6576102c6610801565b602002602001015181526020018483815181106102e5576102e5610801565b6020026020010151815260200183838151811061030457610304610801565b6020026020010151815260200160008152506006826010811061032957610329610801565b825160059190910291909101805460ff191660ff9092169190911781556020820151600180830191909155604083015160028301556060830151600383015560809092015160049091015501610179565b5060405133906000907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a350505050505050610817565b80516001600160a01b03811681146103cb57600080fd5b919050565b634e487b7160e01b600052604160045260246000fd5b604051601f8201601f191681016001600160401b038111828210171561040e5761040e6103d0565b604052919050565b600082601f83011261042757600080fd5b81516001600160401b03811115610440576104406103d0565b610453601f8201601f19166020016103e6565b81815284602083860101111561046857600080fd5b60005b828110156104875760208186018101518383018201520161046b565b506000918101602001919091529392505050565b60006001600160401b038211156104b4576104b46103d0565b5060051b60200190565b600082601f8301126104cf57600080fd5b81516104e26104dd8261049b565b6103e6565b8082825260208201915060208360051b86010192508583111561050457600080fd5b602085015b8381101561053057805160ff8116811461052257600080fd5b835260209283019201610509565b5095945050505050565b600082601f83011261054b57600080fd5b81516105596104dd8261049b565b8082825260208201915060208360051b86010192508583111561057b57600080fd5b602085015b83811015610530578051835260209283019201610580565b600080600080600080600060e0888a0312156105b357600080fd5b6105bc886103b4565b96506105ca602089016103b4565b60408901519096506001600160401b038111156105e657600080fd5b6105f28a828b01610416565b60608a015190965090506001600160401b0381111561061057600080fd5b61061c8a828b016104be565b60808a015190955090506001600160401b0381111561063a57600080fd5b6106468a828b0161053a565b60a08a015190945090506001600160401b0381111561066457600080fd5b6106708a828b0161053a565b60c08a015190935090506001600160401b0381111561068e57600080fd5b61069a8a828b0161053a565b91505092959891949750929550565b600181811c908216806106bd57607f821691505b6020821081036106dd57634e487b7160e01b600052602260045260246000fd5b50919050565b601f82111561073a578282111561073a57806000526020600020601f840160051c6020851015610711575060005b90810190601f840160051c0360005b8181101561073657600083820155600101610720565b5050505b505050565b81516001600160401b03811115610758576107586103d0565b61076c8161076684546106a9565b846106e3565b6020601f8211600181146107a057600083156107885750848201515b600019600385901b1c1916600184901b1784556107fa565b600084815260208120601f198516915b828110156107d057878501518255602094850194600190920191016107b0565b50848210156107ee5786840151600019600387901b60f8161c191681555b505060018360011b0184555b5050505050565b634e487b7160e01b600052603260045260246000fd5b6136ba806108266000396000f3fe608060405234801561001057600080fd5b50600436106103425760003560e01c8063901ac159116101b8578063c87b56dd11610104578063f263f0e3116100a2578063f7ea92091161007c578063f7ea9209146107e5578063fccc2813146107f8578063fe97a6c014610801578063ff0c2be61461081457600080fd5b8063f263f0e3146107ac578063f2fde38b146107bf578063f3e4df06146107d257600080fd5b8063e3404981116100de578063e3404981146106e6578063e80d7fec1461074a578063e985e9c51461075d578063f0f442601461079957600080fd5b8063c87b56dd146106b7578063d55be8c6146106ca578063d9e8843f146106d357600080fd5b8063a22cb46511610171578063b88d4fde1161014b578063b88d4fde1461065d578063bb1daa3214610670578063c0aa0a6414610683578063c839fe941461069657600080fd5b8063a22cb465146105ee578063a49062d414610601578063ab995d121461060957600080fd5b8063901ac15914610575578063950bff9f1461058857806395d89b41146105905780639b8d3321146105b55780639dc4dc25146105c8578063a0b4952b146105db57600080fd5b80633f4ba83a116102925780636352211e1161023057806370a082311161020a57806370a082311461053457806372c27b62146105475780638456cb591461055a5780638da5cb5b1461056257600080fd5b80636352211e146104f45780636c0360eb146105075780636d5e30321461050f57600080fd5b80634884f4591161026c5780634884f459146104ae57806355f804b3146104c15780635c975abb146104d457806361d027b3146104e157600080fd5b80633f4ba83a1461048057806342842e0e1461048857806345977d031461049b57600080fd5b806318160ddd116102ff57806323b872dd116102d957806323b872dd1461043e57806324a9d85314610451578063305a67a81461045a5780633629948d1461046d57600080fd5b806318160ddd1461041b57806319d2392e146104235780631f4fde3f1461042b57600080fd5b806301ffc9a71461034757806306fdde031461036f578063081812fc14610384578063095ea7b3146103af57806310c8a270146103c4578063122093e3146103dc575b600080fd5b61035a610355366004612e36565b610827565b60405190151581526020015b60405180910390f35b610377610879565b6040516103669190612ea3565b610397610392366004612eb6565b610895565b6040516001600160a01b039091168152602001610366565b6103c26103bd366004612eeb565b6108e1565b005b6103ce62278d0081565b604051908152602001610366565b6103ef6103ea366004612f26565b610a17565b6040805160ff90961686526020860194909452928401919091526060830152608082015260a001610366565b6056546103ce565b6103ce601081565b6103c2610439366004612f41565b610a56565b6103c261044c366004612f5d565b610b0e565b6103ce60045481565b6103c2610468366004612eb6565b610b94565b6103ce61047b366004612eb6565b610cd5565b6103c2610d0f565b6103c2610496366004612f5d565b610db8565b6103c26104a9366004612eb6565b610e4f565b6103c26104bc366004612eb6565b611012565b6103c26104cf366004612fe3565b61126a565b60055461035a9060ff1681565b600254610397906001600160a01b031681565b610397610502366004612eb6565b6112df565b610377611361565b61052261051d366004612eb6565b6113ef565b60405160ff9091168152602001610366565b6103ce610542366004613025565b61142c565b6103c2610555366004612eb6565b611470565b6103c2611516565b600054610397906001600160a01b031681565b6103ce610583366004612eb6565b6115c1565b6103ce603281565b6103776040518060400160405280600681526020016513111310539160d21b81525081565b6103ce6105c3366004612f26565b611635565b6103ce6105d6366004612eb6565b611714565b6103c26105e9366004612f41565b611787565b6103c26105fc36600461304e565b611844565b610522600381565b61061c610617366004612eb6565b61191d565b6040805160ff988916815296881660208801528601949094526060850192909252909316608083015260a082019290925290151560c082015260e001610366565b6103c261066b366004613085565b6119c3565b61035a61067e366004612eb6565b611a8d565b6103c2610691366004612f41565b611ac9565b6106a96106a43660046130f4565b611b79565b604051610366929190613127565b6103776106c5366004612eb6565b611d85565b6103ce6103e881565b6103c26106e1366004612eb6565b611de9565b6107236106f4366004612eb6565b6000908152605760205260409020805460018201546002909201546001600160a01b039091169260ff90911690565b604080516001600160a01b0390941684526020840192909252151590820152606001610366565b6103c2610758366004613174565b611f74565b61035a61076b366004613196565b6001600160a01b039182166000908152605b6020908152604080832093909416825291909152205460ff1690565b6103c26107a7366004613025565b61210d565b6103ce6107ba366004612f41565b6121c7565b6103c26107cd366004613025565b612423565b6103ce6107e0366004612eb6565b6124c3565b6103c26107f3366004612eb6565b612557565b61039761dead81565b600154610397906001600160a01b031681565b610522610822366004612eb6565b612673565b60006301ffc9a760e01b6001600160e01b03198316148061085857506380ac58cd60e01b6001600160e01b03198316145b806108735750635b5e139f60e01b6001600160e01b03198316145b92915050565b6040518060600160405280602381526020016136626023913981565b60006108a0826126a3565b6108c55760405162461bcd60e51b81526004016108bc906131c9565b60405180910390fd5b506000908152605a60205260409020546001600160a01b031690565b60055460ff16156109045760405162461bcd60e51b81526004016108bc906131f4565b600061090f826112df565b9050806001600160a01b0316836001600160a01b0316036109655760405162461bcd60e51b815260206004820152601060248201526f30b8383937bb32903a379037bbb732b960811b60448201526064016108bc565b336001600160a01b038216148061099f57506001600160a01b0381166000908152605b6020908152604080832033845290915290205460ff165b6109bb5760405162461bcd60e51b81526004016108bc90613214565b6000828152605a602052604080822080546001600160a01b0319166001600160a01b0387811691821790925591518593918516917f8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b92591a4505050565b600080600080600080610a29876126ba565b805460018201546002830154600384015460049094015460ff9093169b919a509850919650945092505050565b6000546001600160a01b03163314610a805760405162461bcd60e51b81526004016108bc9061323c565b6000610a8b836126ba565b905060008211610ac95760405162461bcd60e51b815260206004820152600960248201526872656e74207a65726f60b81b60448201526064016108bc565b6002810182905560405182815260ff8416907f3fd489660b1401e9afe323dc3eecbd24f8a28592bad691bc95150badffc695bd906020015b60405180910390a2505050565b60055460ff1615610b315760405162461bcd60e51b81526004016108bc906131f4565b605f54600114610b535760405162461bcd60e51b81526004016108bc9061325f565b6002605f55610b6383338361271a565b610b7f5760405162461bcd60e51b81526004016108bc90613214565b610b8a8383836127ec565b50506001605f5550565b60055460ff1615610bb75760405162461bcd60e51b81526004016108bc906131f4565b605f54600114610bd95760405162461bcd60e51b81526004016108bc9061325f565b6002605f81905560008281526057602052604090209081015460ff16610c2e5760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081b1a5cdd195960b21b60448201526064016108bc565b80546001600160a01b03163314610c745760405162461bcd60e51b815260206004820152600a6024820152693737ba1039b2b63632b960b11b60448201526064016108bc565b60008281526057602052604080822080546001600160a01b031916815560018101839055600201805460ff1916905551339184917f8e25282255ab31897df2b0456bb993ac7f84d376861aefd84901d2d63a7428a29190a350506001605f55565b6000610ce0826126a3565b610cfc5760405162461bcd60e51b81526004016108bc906131c9565b506000908152605e602052604090205490565b6000546001600160a01b03163314610d395760405162461bcd60e51b81526004016108bc9061323c565b60055460ff16610d785760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081c185d5cd95960b21b60448201526064016108bc565b6005805460ff191690556040513381527f5db9ee0a495bf2e6ff9c91a7834c1ba4fdd244a5e8aa4e537bd38aeae4b073aa906020015b60405180910390a1565b60055460ff1615610ddb5760405162461bcd60e51b81526004016108bc906131f4565b605f54600114610dfd5760405162461bcd60e51b81526004016108bc9061325f565b6002605f55610e0d83338361271a565b610e295760405162461bcd60e51b81526004016108bc90613214565b610e348383836127ec565b610b8a83838360405180602001604052806000815250612a25565b60055460ff1615610e725760405162461bcd60e51b81526004016108bc906131f4565b605f54600114610e945760405162461bcd60e51b81526004016108bc9061325f565b6002605f55610ea2816126a3565b610ebe5760405162461bcd60e51b81526004016108bc906131c9565b33610ec8826112df565b6001600160a01b031614610f0e5760405162461bcd60e51b815260206004820152600d60248201526c3737ba103637ba1037bbb732b960991b60448201526064016108bc565b6000818152605d6020526040902054600360ff90911610610f5d5760405162461bcd60e51b81526020600482015260096024820152681b585e081b195d995b60ba1b60448201526064016108bc565b6000610f68826124c3565b6000838152605d602052604081208054929350600192909190610f8f90849060ff1661329d565b82546101009290920a60ff8181021990931691831602179091556000848152605d6020526040902054169050610fc83361dead84612b3e565b6040805160ff8316815260208101849052339185917f39718ab47252e0803f9a5802f51a94443ea581f0bbf327e6c2ae0530db075e2b910160405180910390a350506001605f5550565b60055460ff16156110355760405162461bcd60e51b81526004016108bc906131f4565b605f546001146110575760405162461bcd60e51b81526004016108bc9061325f565b6002605f81905560008281526057602052604090209081015460ff166110ac5760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081b1a5cdd195960b21b60448201526064016108bc565b805460018201546001600160a01b0390911690338290036111035760405162461bcd60e51b815260206004820152601160248201527073656c6c65722063616e6e6f742062757960781b60448201526064016108bc565b816001600160a01b0316611116856112df565b6001600160a01b0316146111645760405162461bcd60e51b815260206004820152601560248201527473656c6c6572206e6f206c6f6e676572206f776e7360581b60448201526064016108bc565b60006127106004548361117791906132b6565b61118191906132e3565b9050600061118f82846132f7565b600087815260576020526040812080546001600160a01b03191681556001810191909155600201805460ff1916905590506111cb8433886127ec565b81156111e9576002546111e99033906001600160a01b031684612b3e565b80156111fa576111fa338583612b3e565b61121584338860405180602001604052806000815250612a25565b604080518481526020810184905233916001600160a01b0387169189917f3bd542e9438f588150e97cc403322cf382f689deeeca87e4fbe5efcf8f7d2ee1910160405180910390a450506001605f5550505050565b6000546001600160a01b031633146112945760405162461bcd60e51b81526004016108bc9061323c565b60036112a18284836133b6565b507f6741b2fc379fad678116fe3d4d4b9a1a184ab53ba36b86ad0fa66340b1ab41ad82826040516112d3929190613476565b60405180910390a15050565b60006112ea826126a3565b6113065760405162461bcd60e51b81526004016108bc906131c9565b815b60018110611348576000818152605860205260409020546001600160a01b03168015611335579392505050565b5080611340816134a5565b915050611308565b5060405162461bcd60e51b81526004016108bc906131c9565b6003805461136e90613320565b80601f016020809104026020016040519081016040528092919081815260200182805461139a90613320565b80156113e75780601f106113bc576101008083540402835291602001916113e7565b820191906000526020600020905b8154815290600101906020018083116113ca57829003601f168201915b505050505081565b60006113fa826126a3565b6114165760405162461bcd60e51b81526004016108bc906131c9565b506000908152605d602052604090205460ff1690565b60006001600160a01b0382166114545760405162461bcd60e51b81526004016108bc906134bc565b506001600160a01b031660009081526059602052604090205490565b6000546001600160a01b0316331461149a5760405162461bcd60e51b81526004016108bc9061323c565b6103e88111156114db5760405162461bcd60e51b815260206004820152600c60248201526b0cccaca40e8dede40d0d2ced60a31b60448201526064016108bc565b60048190556040518181527f8c4d35e54a3f2ef1134138fd8ea3daee6a3c89e10d2665996babdf70261e2c769060200160405180910390a150565b6000546001600160a01b031633146115405760405162461bcd60e51b81526004016108bc9061323c565b60055460ff16156115845760405162461bcd60e51b815260206004820152600e60248201526d185b1c9958591e481c185d5cd95960921b60448201526064016108bc565b6005805460ff191660011790556040513381527f62e78cea01bee320cd4e420270b5ea74000d11b0c9f74754ebdbfc544b05a25890602001610dae565b60006115cc826126a3565b6115e85760405162461bcd60e51b81526004016108bc906131c9565b6000828152605d60205260409020546116059060ff1660016134e2565b600661161084612c5f565b60ff1660108110611623576116236134f5565b600502016002015461087391906132b6565b600060108260ff16106116755760405162461bcd60e51b8152602060048201526008602482015267626164207479706560c01b60448201526064016108bc565b60006040518061020001604052806001815260200160028152602001600481526020016006815260200160088152602001600a8152602001600b8152602001600d8152602001600f8152602001601081526020016012815260200160148152602001601681526020016018815260200160198152602001601b8152509050808360ff1660108110611708576117086134f5565b60200201519392505050565b600061171f826126a3565b61173b5760405162461bcd60e51b81526004016108bc906131c9565b60006002600661174a85612c5f565b60ff166010811061175d5761175d6134f5565b600502016002015461176f91906132e3565b9050801561177d5780611780565b60015b9392505050565b6000546001600160a01b031633146117b15760405162461bcd60e51b81526004016108bc9061323c565b60006117bc836126ba565b905080600401548210156118085760405162461bcd60e51b81526020600482015260136024820152721cdd5c1c1b1e4818995b1bddc81b5a5b9d1959606a1b60448201526064016108bc565b6003810182905560405182815260ff8416907f1211b213b0302cd5d012f50cbe303a6bc1b8ff5f12214e6d96f557beae57a47e90602001610b01565b60055460ff16156118675760405162461bcd60e51b81526004016108bc906131f4565b336001600160a01b038316036118b15760405162461bcd60e51b815260206004820152600f60248201526e30b8383937bb32903a379039b2b63360891b60448201526064016108bc565b336000818152605b602090815260408083206001600160a01b03871680855290835292819020805460ff191686151590811790915590519081529192917f17307eab39ab6107e8899845ad3d59bd9653f200f220920489ca2b5937696c31910160405180910390a35050565b6000806000806000806000611931886126a3565b61194f575060009550859450849350839250829150819050806119b8565b61195888612c5f565b9650600060068860ff1660108110611972576119726134f5565b60050201805460018083015460029093015460008d8152605d6020908152604080832054605e9092529091205460ff9485169c50949a5090985090911695509093509150505b919395979092949650565b60055460ff16156119e65760405162461bcd60e51b81526004016108bc906131f4565b605f54600114611a085760405162461bcd60e51b81526004016108bc9061325f565b6002605f55611a1885338561271a565b611a345760405162461bcd60e51b81526004016108bc90613214565b611a3f8585856127ec565b611a8185858585858080601f016020809104026020016040519081016040528093929190818152602001838380828437600092019190915250612a2592505050565b50506001605f55505050565b6000611a98826126a3565b611ab45760405162461bcd60e51b81526004016108bc906131c9565b506000908152605e6020526040902054421090565b6000546001600160a01b03163314611af35760405162461bcd60e51b81526004016108bc9061323c565b6000611afe836126ba565b905060008211611b3d5760405162461bcd60e51b815260206004820152600a6024820152697072696365207a65726f60b01b60448201526064016108bc565b6001810182905560405182815260ff8416907f0f9c8b455762d40853e22a624fbf618691e80c5c683c04affd17c9474be363e590602001610b01565b606060006001600160a01b038516611ba35760405162461bcd60e51b81526004016108bc906134bc565b506001600160a01b0384166000908152605960205260409020546103e8831115611bcd576103e892505b821580611bda5750808410155b15611bf5576040805160008152602081019091529150611d7d565b60008167ffffffffffffffff811115611c1057611c1061330a565b604051908082528060200260200182016040528015611c39578160200160208202803683370190505b50905060008060015b6056548111611cc5576000818152605860205260409020546001600160a01b03168015611c6d578092505b896001600160a01b0316836001600160a01b031603611cb25781858581518110611c9957611c996134f5565b602090810291909101015283611cae8161350b565b9450505b5080611cbd8161350b565b915050611c42565b506000611cd288866132f7565b905086811115611cdf5750855b8067ffffffffffffffff811115611cf857611cf861330a565b604051908082528060200260200182016040528015611d21578160200160208202803683370190505b50955060005b81811015611d775784611d3a828b6134e2565b81518110611d4a57611d4a6134f5565b6020026020010151878281518110611d6457611d646134f5565b6020908102919091010152600101611d27565b50505050505b935093915050565b6060611d90826126a3565b611dac5760405162461bcd60e51b81526004016108bc906131c9565b6003611dc2611dbd6105c385612c5f565b612cb3565b604051602001611dd3929190613524565b6040516020818303038152906040529050919050565b60055460ff1615611e0c5760405162461bcd60e51b81526004016108bc906131f4565b605f54600114611e2e5760405162461bcd60e51b81526004016108bc9061325f565b6002605f55611e3c816126a3565b611e585760405162461bcd60e51b81526004016108bc906131c9565b6000611e63826112df565b90506001600160a01b0381163303611eb55760405162461bcd60e51b81526020600482015260156024820152741bdddb995c8818d85b9b9bdd081c185e481c995b9d605a1b60448201526064016108bc565b6000828152605e60205260409020544210611f045760405162461bcd60e51b815260206004820152600f60248201526e656e6572677920696e61637469766560881b60448201526064016108bc565b6000611f0f836115c1565b9050611f1c338383612b3e565b816001600160a01b0316336001600160a01b0316847f5a1268366b022078977cedd857f45ed0fa9298dbc530d0faf77f70d07aa0a9b384604051611f6291815260200190565b60405180910390a450506001605f5550565b60055460ff1615611f975760405162461bcd60e51b81526004016108bc906131f4565b605f54600114611fb95760405162461bcd60e51b81526004016108bc9061325f565b6002605f55611fc7826126a3565b611fe35760405162461bcd60e51b81526004016108bc906131c9565b33611fed836112df565b6001600160a01b0316146120335760405162461bcd60e51b815260206004820152600d60248201526c3737ba103637ba1037bbb732b960991b60448201526064016108bc565b600081116120705760405162461bcd60e51b815260206004820152600a6024820152697072696365207a65726f60b01b60448201526064016108bc565b604080516060810182523380825260208083018581526001848601818152600089815260578552879020955186546001600160a01b0319166001600160a01b03909116178655915190850155516002909301805460ff191693151593909317909255915183815284917f50955776c5778c3b7d968d86d8c51fb6b29a7a74c20866b533268e209fc08343910160405180910390a350506001605f55565b6000546001600160a01b031633146121375760405162461bcd60e51b81526004016108bc9061323c565b6001600160a01b03811661217d5760405162461bcd60e51b815260206004820152600d60248201526c7a65726f20747265617375727960981b60448201526064016108bc565b600280546001600160a01b0319166001600160a01b0383169081179091556040517f7dae230f18360d76a040c81f050aa14eb9d6dc7901b20fc5d855e2a20fe814d190600090a250565b60055460009060ff16156121ed5760405162461bcd60e51b81526004016108bc906131f4565b605f5460011461220f5760405162461bcd60e51b81526004016108bc9061325f565b6002605f55600061221f846126ba565b9050600083118015612232575060328311155b61226d5760405162461bcd60e51b815260206004820152600c60248201526b626164207175616e7469747960a01b60448201526064016108bc565b806003015483826004015461228291906134e2565b11156122c35760405162461bcd60e51b815260206004820152601060248201526f1cdd5c1c1b1e48195e1a185d5cdd195960821b60448201526064016108bc565b60008382600101546122d591906132b6565b905060565460016122e691906134e2565b9250838260040160008282546122fc91906134e2565b92505081905550836056600082825461231591906134e2565b909155505033600090815260596020526040812080548692906123399084906134e2565b9091555050600083815260586020526040812080546001600160a01b031916331790555b848110156123b557600061237182866134e2565b905061237d8188612dbc565b604051819033906000907fddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef908290a45060010161235d565b506002546123ce9033906001600160a01b031683612b3e565b604080518481526020810186905290810182905260ff86169033907f73c25c7289d2ec786c85fc3c8b87315841fb6ab331ca2086aba54b0c4b3c93129060600160405180910390a350506001605f5592915050565b6000546001600160a01b0316331461244d5760405162461bcd60e51b81526004016108bc9061323c565b6001600160a01b0381166124735760405162461bcd60e51b81526004016108bc906134bc565b600080546001600160a01b038381166001600160a01b0319831681178455604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a35050565b60006124ce826126a3565b6124ea5760405162461bcd60e51b81526004016108bc906131c9565b6000828152605d602052604090205460ff166003811061250d5750600092915050565b600261251d60ff831660016134e2565b600661252886612c5f565b60ff166010811061253b5761253b6134f5565b600502016001015461254d91906132b6565b61178091906132e3565b60055460ff161561257a5760405162461bcd60e51b81526004016108bc906131f4565b605f5460011461259c5760405162461bcd60e51b81526004016108bc9061325f565b6002605f556125aa816126a3565b6125c65760405162461bcd60e51b81526004016108bc906131c9565b60006125d182611714565b6000838152605e60205260408120549192504282116125f057426125f2565b815b905061260162278d00826134e2565b6000858152605e6020526040902081905560025461262a9033906001600160a01b031686612b3e565b6040805185815260208101839052339187917f0ae56af147266891b251fc1a53248ba9031bc4550dd4c3bbebdb734435b56e33910160405180910390a350506001605f55505050565b600061267e826126a3565b61269a5760405162461bcd60e51b81526004016108bc906131c9565b61087382612c5f565b600060018210158015610873575050605654101590565b600060108260ff16106126fa5760405162461bcd60e51b8152602060048201526008602482015267626164207479706560c01b60448201526064016108bc565b60068260ff1660108110612710576127106134f5565b6005020192915050565b600080612726836112df565b9050806001600160a01b0316856001600160a01b03161461277a5760405162461bcd60e51b815260206004820152600e60248201526d333937b6903737ba1037bbb732b960911b60448201526064016108bc565b806001600160a01b0316846001600160a01b031614806127b357506000838152605a60205260409020546001600160a01b038581169116145b806127e357506001600160a01b038082166000908152605b602090815260408083209388168352929052205460ff165b95945050505050565b6001600160a01b0382166128125760405162461bcd60e51b81526004016108bc906134bc565b826001600160a01b0316612825826112df565b6001600160a01b03161461286c5760405162461bcd60e51b815260206004820152600e60248201526d333937b6903737ba1037bbb732b960911b60448201526064016108bc565b60008181526057602052604090206002015460ff16156128ef5760008181526057602052604080822080546001600160a01b031981168255600182018490556002909101805460ff1916905590516001600160a01b0390911691829184917f8e25282255ab31897df2b0456bb993ac7f84d376861aefd84901d2d63a7428a291a3505b60006128fc8260016134e2565b9050605654811115801561292557506000818152605860205260409020546001600160a01b0316155b1561295257600081815260586020526040902080546001600160a01b0319166001600160a01b0386161790555b6000828152605a6020908152604080832080546001600160a01b03191690556001600160a01b0387168352605990915281208054600192906129959084906132f7565b90915550506001600160a01b03831660009081526059602052604081208054600192906129c39084906134e2565b909155505060008281526058602052604080822080546001600160a01b0319166001600160a01b0387811691821790925591518593918816917fddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef91a450505050565b6001600160a01b0383163b15612b3857604051630a85bd0160e11b81526001600160a01b0384169063150b7a0290612a679033908890879087906004016135ba565b6020604051808303816000875af1925050508015612aa2575060408051601f3d908101601f19168201909252612a9f918101906135f7565b60015b612ae25760405162461bcd60e51b81526020600482015260116024820152701c9958d95a5d995c881c995a9958dd1959607a1b60448201526064016108bc565b6001600160e01b03198116630a85bd0160e11b14612b365760405162461bcd60e51b81526020600482015260116024820152701c9958d95a5d995c881c995a9958dd1959607a1b60448201526064016108bc565b505b50505050565b80600003612b4b57505050565b600154604080516001600160a01b0386811660248301528581166044830152606480830186905283518084039091018152608490920183526020820180516001600160e01b03166323b872dd60e01b179052915160009384931691612baf91613614565b6000604051808303816000865af19150503d8060008114612bec576040519150601f19603f3d011682016040523d82523d6000602084013e612bf1565b606091505b5091509150818015612c1b575080511580612c1b575080806020019051810190612c1b9190613630565b612b365760405162461bcd60e51b8152602060048201526015602482015274131251d215081d1c985b9cd9995c8819985a5b1959605a1b60448201526064016108bc565b600080612c6d6001846132f7565b90506000605c81612c7f6020856132e3565b8152602001908152602001600020549050602082612c9d919061364d565b612ca89060086132b6565b1c60ff169392505050565b606081600003612cda5750506040805180820190915260018152600360fc1b602082015290565b8160005b8115612d045780612cee8161350b565b9150612cfd9050600a836132e3565b9150612cde565b60008167ffffffffffffffff811115612d1f57612d1f61330a565b6040519080825280601f01601f191660200182016040528015612d49576020820181803683370190505b5090505b8415612db457612d5e6001836132f7565b9150612d6b600a8661364d565b612d769060306134e2565b60f81b818381518110612d8b57612d8b6134f5565b60200101906001600160f81b031916908160001a905350612dad600a866132e3565b9450612d4d565b949350505050565b6000612dc96001846132f7565b90506000612dd86020836132e3565b90506000612de760208461364d565b612df29060086132b6565b6000928352605c6020526040909220805460ff80851b1991909116951690921b939093179055505050565b6001600160e01b031981168114612e3357600080fd5b50565b600060208284031215612e4857600080fd5b813561178081612e1d565b60005b83811015612e6e578181015183820152602001612e56565b50506000910152565b60008151808452612e8f816020860160208601612e53565b601f01601f19169290920160200192915050565b6020815260006117806020830184612e77565b600060208284031215612ec857600080fd5b5035919050565b80356001600160a01b0381168114612ee657600080fd5b919050565b60008060408385031215612efe57600080fd5b612f0783612ecf565b946020939093013593505050565b803560ff81168114612ee657600080fd5b600060208284031215612f3857600080fd5b61178082612f15565b60008060408385031215612f5457600080fd5b612f0783612f15565b600080600060608486031215612f7257600080fd5b612f7b84612ecf565b9250612f8960208501612ecf565b929592945050506040919091013590565b60008083601f840112612fac57600080fd5b50813567ffffffffffffffff811115612fc457600080fd5b602083019150836020828501011115612fdc57600080fd5b9250929050565b60008060208385031215612ff657600080fd5b823567ffffffffffffffff81111561300d57600080fd5b61301985828601612f9a565b90969095509350505050565b60006020828403121561303757600080fd5b61178082612ecf565b8015158114612e3357600080fd5b6000806040838503121561306157600080fd5b61306a83612ecf565b9150602083013561307a81613040565b809150509250929050565b60008060008060006080868803121561309d57600080fd5b6130a686612ecf565b94506130b460208701612ecf565b935060408601359250606086013567ffffffffffffffff8111156130d757600080fd5b6130e388828901612f9a565b969995985093965092949392505050565b60008060006060848603121561310957600080fd5b61311284612ecf565b95602085013595506040909401359392505050565b6040808252835190820181905260009060208501906060840190835b81811015613161578351835260209384019390920191600101613143565b5050602093909301939093525092915050565b6000806040838503121561318757600080fd5b50508035926020909101359150565b600080604083850312156131a957600080fd5b6131b283612ecf565b91506131c060208401612ecf565b90509250929050565b6020808252601190820152703737b732bc34b9ba32b73a103a37b5b2b760791b604082015260600190565b6020808252600690820152651c185d5cd95960d21b604082015260600190565b6020808252600e908201526d1b9bdd08185d5d1a1bdc9a5e995960921b604082015260600190565b6020808252600990820152683737ba1037bbb732b960b91b604082015260600190565b6020808252600e908201526d1c99595b9d1c985b9d0818d85b1b60921b604082015260600190565b634e487b7160e01b600052601160045260246000fd5b60ff818116838216019081111561087357610873613287565b808202811582820484141761087357610873613287565b634e487b7160e01b600052601260045260246000fd5b6000826132f2576132f26132cd565b500490565b8181038181111561087357610873613287565b634e487b7160e01b600052604160045260246000fd5b600181811c9082168061333457607f821691505b60208210810361335457634e487b7160e01b600052602260045260246000fd5b50919050565b601f8211156133b157828211156133b157806000526020600020601f840160051c6020851015613388575060005b90810190601f840160051c0360005b818110156133ad57600083820155600101613397565b5050505b505050565b67ffffffffffffffff8311156133ce576133ce61330a565b6133e2836133dc8354613320565b8361335a565b6000601f84116001811461341657600085156133fe5750838201355b600019600387901b1c1916600186901b178355612b36565b600083815260209020601f19861690835b828110156134475786850135825560209485019460019092019101613427565b50868210156134645760001960f88860031b161c19848701351681555b505060018560011b0183555050505050565b60208152816020820152818360408301376000818301604090810191909152601f909201601f19160101919050565b6000816134b4576134b4613287565b506000190190565b6020808252600c908201526b7a65726f206164647265737360a01b604082015260600190565b8082018082111561087357610873613287565b634e487b7160e01b600052603260045260246000fd5b60006001820161351d5761351d613287565b5060010190565b600080845461353281613320565b600182168015613549576001811461355e5761358e565b60ff198316865281151582028601935061358e565b87600052602060002060005b838110156135865781548882015260019091019060200161356a565b505081860193505b50505083516135a1818360208801612e53565b64173539b7b760d91b9101908152600501949350505050565b6001600160a01b03858116825284166020820152604081018390526080606082018190526000906135ed90830184612e77565b9695505050505050565b60006020828403121561360957600080fd5b815161178081612e1d565b60008251613626818460208701612e53565b9190910192915050565b60006020828403121561364257600080fd5b815161178081613040565b60008261365c5761365c6132cd565b50069056fe4c69676874446546692047616d6520e280942054657272656e6f7320536f6c61726573a26469706673582212202842ec52c848c67929f14623aa55910adfe88a8b5577adcc80924a1cc066972b64736f6c63430008270033" as const;
