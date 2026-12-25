// GERADO por scripts/compile-contracts.mjs — não editar na mão.
// Fonte: contracts/src/LightDeFiMarketplace.sol (solc 0.8.39+commit.ce47f2c8.Emscripten.clang, optimizer 200 runs, evm paris).
// Pra regenerar: npm run compile:contracts
//
// Marketplace complementar NÃO-CUSTODIAL dos NFTs LightDeFiGame v1 já
// publicados (o contrato do NFT não é trocado): anunciar/vender/comprar/
// ofertar com escrow, taxa da plataforma pro treasury + royalty pro
// royaltyReceiver (ERC-2981 exposto aqui), taxas administráveis com
// teto de 10% cada / 20% na soma. Constructor:
// (nft, lightToken, treasury, platformFeeBps, royaltyBps).

export const MARKETPLACE_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "nft_",
        "type": "address"
      },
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
        "internalType": "uint256",
        "name": "platformFeeBps_",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "royaltyBps_",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "bool",
        "name": "addToLiquidity",
        "type": "bool"
      }
    ],
    "name": "AddToLiquidityUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "bool",
        "name": "autoConvert",
        "type": "bool"
      }
    ],
    "name": "AutoConvertUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      }
    ],
    "name": "BNBRescued",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "lightAmount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "bnbAmount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "liquidity",
        "type": "uint256"
      }
    ],
    "name": "LiquidityAdded",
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
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "expiresAt",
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
        "name": "to",
        "type": "address"
      }
    ],
    "name": "NFTRescued",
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
        "name": "bidder",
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
        "name": "platformFee",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "royalty",
        "type": "uint256"
      }
    ],
    "name": "OfferAccepted",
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
        "name": "bidder",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "OfferCancelled",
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
        "name": "bidder",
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
        "name": "expiresAt",
        "type": "uint256"
      }
    ],
    "name": "OfferMade",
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
        "indexed": false,
        "internalType": "uint256",
        "name": "platformFeeBps",
        "type": "uint256"
      }
    ],
    "name": "PlatformFeeUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "rentFeeBps",
        "type": "uint256"
      }
    ],
    "name": "RentFeeUpdated",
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
        "name": "lotOwner",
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
        "name": "ownerAmount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "fee",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "feeBnbOut",
        "type": "uint256"
      }
    ],
    "name": "RentPaidWithFee",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "router",
        "type": "address"
      }
    ],
    "name": "RouterUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "royaltyReceiver",
        "type": "address"
      }
    ],
    "name": "RoyaltyReceiverUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "royaltyBps",
        "type": "uint256"
      }
    ],
    "name": "RoyaltyUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "slippageBps",
        "type": "uint256"
      }
    ],
    "name": "SlippageUpdated",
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
        "name": "platformFee",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "royalty",
        "type": "uint256"
      }
    ],
    "name": "Sold",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "token",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      }
    ],
    "name": "TokensRescued",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "lightAmount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "bnbOut",
        "type": "uint256"
      }
    ],
    "name": "TreasuryConverted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "pendingTotal",
        "type": "uint256"
      }
    ],
    "name": "TreasuryLightRetained",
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
    "name": "MAX_RENT_FEE_BPS",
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
    "name": "MAX_SLIPPAGE_BPS",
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
    "name": "MAX_TOTAL_BPS",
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
    "name": "PANCAKE_ROUTER",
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
    "name": "WBNB",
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
        "internalType": "address",
        "name": "bidder",
        "type": "address"
      }
    ],
    "name": "acceptOffer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "addToLiquidity",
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
    "inputs": [],
    "name": "autoConvert",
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
    "name": "buy",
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
    "name": "cancelOffer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "convertPending",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "bnbOut",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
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
    "name": "getActiveListings",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "tokenIds",
        "type": "uint256[]"
      },
      {
        "internalType": "address[]",
        "name": "sellers",
        "type": "address[]"
      },
      {
        "internalType": "uint256[]",
        "name": "prices",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256[]",
        "name": "expiresAts",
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
      },
      {
        "internalType": "uint256",
        "name": "durationSeconds",
        "type": "uint256"
      }
    ],
    "name": "list",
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
        "internalType": "uint256",
        "name": "expiresAt",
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
      },
      {
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "durationSeconds",
        "type": "uint256"
      }
    ],
    "name": "makeOffer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "nft",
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
        "internalType": "address",
        "name": "bidder",
        "type": "address"
      }
    ],
    "name": "offerOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "expiresAt",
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
    "name": "payRent",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "pendingTreasuryLight",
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
    "name": "platformFeeBps",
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
        "name": "price",
        "type": "uint256"
      }
    ],
    "name": "quoteFees",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "platformFee",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "royalty",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "sellerAmount",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "rentFeeBps",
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
    "name": "rescuableBNB",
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
    "name": "rescuableLight",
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
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "rescueBNB",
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
    "name": "rescueNFT",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "token",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "rescueTokens",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "router",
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
    "name": "royaltyBps",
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
      },
      {
        "internalType": "uint256",
        "name": "salePrice",
        "type": "uint256"
      }
    ],
    "name": "royaltyInfo",
    "outputs": [
      {
        "internalType": "address",
        "name": "receiver",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "royaltyAmount",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "royaltyReceiver",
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
        "internalType": "bool",
        "name": "addToLiquidity_",
        "type": "bool"
      }
    ],
    "name": "setAddToLiquidity",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bool",
        "name": "autoConvert_",
        "type": "bool"
      }
    ],
    "name": "setAutoConvert",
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
    "name": "setPlatformFeeBps",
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
    "name": "setRentFeeBps",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "router_",
        "type": "address"
      }
    ],
    "name": "setRouter",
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
    "name": "setRoyaltyBps",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "royaltyReceiver_",
        "type": "address"
      }
    ],
    "name": "setRoyaltyReceiver",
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
    "name": "setSlippageBps",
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
    "inputs": [],
    "name": "slippageBps",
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
    "name": "totalOfferEscrow",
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
    "stateMutability": "payable",
    "type": "receive"
  }
] as const;

export const MARKETPLACE_BYTECODE = "0x60c06040526101f460065560078054600160ff19909116811790915561012c600855600980546001600160a81b0319167410ed43c718714eb63d5aa57b78b54704e256024e0017905560105534801561005757600080fd5b50604051614b1c380380614b1c833981016040819052610076916102b3565b6001600160a01b0385166100bc5760405162461bcd60e51b81526020600482015260086024820152671e995c9bc81b999d60c21b60448201526064015b60405180910390fd5b6001600160a01b0384166100ff5760405162461bcd60e51b815260206004820152600a6024820152693d32b937903a37b5b2b760b11b60448201526064016100b3565b6001600160a01b0383166101455760405162461bcd60e51b815260206004820152600d60248201526c7a65726f20747265617375727960981b60448201526064016100b3565b6103e88211156101865760405162461bcd60e51b815260206004820152600c60248201526b0cccaca40e8dede40d0d2ced60a31b60448201526064016100b3565b6103e88111156101cb5760405162461bcd60e51b815260206004820152601060248201526f0e4def2c2d8e8f240e8dede40d0d2ced60831b60448201526064016100b3565b6107d06101d88284610309565b11156102165760405162461bcd60e51b815260206004820152600d60248201526c0cccacae640e8dede40d0d2ced609b1b60448201526064016100b3565b60008054336001600160a01b0319918216811783556001600160a01b0388811660805287811660a05260018054841691881691821790556002805490931617909155600384905560048390556040519091907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a35050505050610330565b80516001600160a01b03811681146102ae57600080fd5b919050565b600080600080600060a086880312156102cb57600080fd5b6102d486610297565b94506102e260208701610297565b93506102f060408701610297565b6060870151608090970151959894975095949392505050565b8082018082111561032a57634e487b7160e01b600052601160045260246000fd5b92915050565b60805160a05161472d6103ef60003960008181610a060152818161135701528181613425015281816135aa015281816136ff0152818161378f01528181613932015281816139ce01528181613b1101528181613d6f015261403601526000818161056d01528181610ad20152818161177c0152818161186d0152818161197701528181611c7101528181612371015281816124f10152818161260c015281816126e7015281816127b101528181612a160152612fc6015261472d6000f3fe6080604052600436106103035760003560e01c80638456cb5911610190578063d55be8c6116100dc578063e314c30411610095578063f0f442601161006f578063f0f442601461098f578063f2fde38b146109af578063f887ea40146109cf578063fe97a6c0146109f457600080fd5b8063e314c304146108d3578063e3404981146108f3578063ef706adf1461096f57600080fd5b8063d55be8c614610835578063d96a094a1461084b578063d9e8843f1461086b578063e08836dd1461088b578063e210a72d146108b3578063e229cd76146104d057600080fd5b80639ecba4cb11610149578063c128b23111610123578063c128b231146107ae578063c2826198146107df578063c580c942146107ff578063c63adb2b1461081f57600080fd5b80639ecba4cb1461075b5780639fbc87131461076e578063c0d786551461078e57600080fd5b80638456cb591461069e5780638da5cb5b146106b35780638dc251e3146106d35780638dd95002146106f35780638f78e6a11461071b578063918d407d1461073b57600080fd5b8063441b1d301161024f578063578c71d91161020857806361d027b3116101e257806361d027b3146106235780636bcb2280146106435780637401c0aa146104d057806383d1db331461066357600080fd5b8063578c71d9146105dd5780635c975abb146105f3578063607855511461060d57600080fd5b8063441b1d3014610510578063461de33214610530578063467973741461054657806347ccca021461055b57806354da8aec146105a757806357376198146105bd57600080fd5b80631f72d831116102bc578063305a67a811610296578063305a67a8146104b0578063353c0970146104d05780633f366c65146104e65780633f4ba83a146104fb57600080fd5b80631f72d8311461042d57806322dcd13e1461044d5780632a55205a1461047157600080fd5b806301ffc9a71461030f57806303da22711461034457806308e673411461035e578063104c2c031461037857806319aeb490146103eb5780631a3ce4e61461040d57600080fd5b3661030a57005b600080fd5b34801561031b57600080fd5b5061032f61032a36600461415f565b610a28565b60405190151581526020015b60405180910390f35b34801561035057600080fd5b5060075461032f9060ff1681565b34801561036a57600080fd5b5060095461032f9060ff1681565b34801561038457600080fd5b506103ce6103933660046141a1565b6000918252600d602090815260408084206001600160a01b03939093168452919052902080546001820154600290920154909260ff90911690565b60408051938452602084019290925215159082015260600161033b565b3480156103f757600080fd5b5061040b6104063660046141d1565b610a5f565b005b34801561041957600080fd5b5061040b6104283660046141fd565b610d63565b34801561043957600080fd5b5061040b6104483660046141fd565b610e0f565b34801561045957600080fd5b5061046360035481565b60405190815260200161033b565b34801561047d57600080fd5b5061049161048c366004614216565b610f02565b604080516001600160a01b03909316835260208301919091520161033b565b3480156104bc57600080fd5b5061040b6104cb3660046141fd565b610f3d565b3480156104dc57600080fd5b506104636107d081565b3480156104f257600080fd5b50610463611038565b34801561050757600080fd5b5061040b61111b565b34801561051c57600080fd5b5061040b61052b3660046141fd565b6111c4565b34801561053c57600080fd5b50610463600b5481565b34801561055257600080fd5b5061046361133f565b34801561056757600080fd5b5061058f7f000000000000000000000000000000000000000000000000000000000000000081565b6040516001600160a01b03909116815260200161033b565b3480156105b357600080fd5b50610463600a5481565b3480156105c957600080fd5b5061040b6105d8366004614238565b6113cf565b3480156105e957600080fd5b5061046360085481565b3480156105ff57600080fd5b5060055461032f9060ff1681565b34801561061957600080fd5b5061046360065481565b34801561062f57600080fd5b5060015461058f906001600160a01b031681565b34801561064f57600080fd5b5061040b61065e366004614272565b6114d7565b34801561066f57600080fd5b5061068361067e3660046141fd565b611542565b6040805193845260208401929092529082015260600161033b565b3480156106aa57600080fd5b5061040b61159e565b3480156106bf57600080fd5b5060005461058f906001600160a01b031681565b3480156106df57600080fd5b5061040b6106ee36600461428f565b611649565b3480156106ff57600080fd5b5061058f73bb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c81565b34801561072757600080fd5b5061040b6107363660046141fd565b61170b565b34801561074757600080fd5b5061040b6107563660046141a1565b61190d565b34801561076757600080fd5b5047610463565b34801561077a57600080fd5b5060025461058f906001600160a01b031681565b34801561079a57600080fd5b5061040b6107a936600461428f565b611d46565b3480156107ba57600080fd5b506107ce6107c9366004614216565b611e06565b60405161033b959493929190614323565b3480156107eb57600080fd5b5061040b6107fa3660046141fd565b61209c565b34801561080b57600080fd5b5061040b61081a3660046141fd565b612141565b34801561082b57600080fd5b5061046360045481565b34801561084157600080fd5b506104636103e881565b34801561085757600080fd5b5061040b6108663660046141fd565b612230565b34801561087757600080fd5b5061040b6108863660046141fd565b6125a9565b34801561089757600080fd5b5061058f7310ed43c718714eb63d5aa57b78b54704e256024e81565b3480156108bf57600080fd5b5061040b6108ce3660046141d1565b612941565b3480156108df57600080fd5b5061040b6108ee366004614272565b612caf565b3480156108ff57600080fd5b5061094361090e3660046141fd565b6000908152600c602052604090208054600182015460028301546003909301546001600160a01b039092169390929160ff1690565b604080516001600160a01b0390951685526020850193909352918301521515606082015260800161033b565b34801561097b57600080fd5b5061040b61098a3660046141fd565b612d1a565b34801561099b57600080fd5b5061040b6109aa36600461428f565b612e34565b3480156109bb57600080fd5b5061040b6109ca36600461428f565b612eee565b3480156109db57600080fd5b5060095461058f9061010090046001600160a01b031681565b348015610a0057600080fd5b5061058f7f000000000000000000000000000000000000000000000000000000000000000081565b60006301ffc9a760e01b6001600160e01b031983161480610a59575063152a902d60e11b6001600160e01b03198316145b92915050565b60055460ff1615610a8b5760405162461bcd60e51b8152600401610a8290614383565b60405180910390fd5b601054600114610aad5760405162461bcd60e51b8152600401610a82906143a3565b60026010556040516331a9108f60e11b81526004810184905233906001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001690636352211e90602401602060405180830381865afa158015610b19573d6000803e3d6000fd5b505050506040513d601f19601f82011682018060405250810190610b3d91906143cb565b6001600160a01b031614610b855760405162461bcd60e51b815260206004820152600f60248201526e3737ba103a37b5b2b71037bbb732b960891b6044820152606401610a82565b60008211610bc25760405162461bcd60e51b815260206004820152600a6024820152697072696365207a65726f60b01b6044820152606401610a82565b600081118015610bd5575062ed4e008111155b610c105760405162461bcd60e51b815260206004820152600c60248201526b3130b210323ab930ba34b7b760a11b6044820152606401610a82565b610c1a3384612fad565b610c365760405162461bcd60e51b8152600401610a82906143e8565b6000610c428242614435565b6000858152600c602052604090206003015490915060ff16610cb057600e54610c6c906001614435565b6000858152600f6020526040812091909155600e805460018101825591527fbb7b4a454dc3493923482f07822329ed19e8244eff582cc204f8554c3620c3fd018490555b6040805160808101825233808252602080830187815283850186815260016060860181815260008c8152600c8652889020965187546001600160a01b0319166001600160a01b03909116178755925190860155516002850155516003909301805460ff19169315159390931790925582518681529182018490529186917f98868c46d49b200d82c273c9f28d73265826ca6567690262736450563dfff64c910160405180910390a3505060016010555050565b6000546001600160a01b03163314610d8d5760405162461bcd60e51b8152600401610a8290614448565b6107d0811115610dd35760405162461bcd60e51b81526020600482015260116024820152700e6d8d2e0e0c2ceca40e8dede40d0d2ced607b1b6044820152606401610a82565b60088190556040518181527ff5a802650e0a86db227cc342f06327d2ca0ff5cf2b12e0084fc5d8a7db2c54fd906020015b60405180910390a150565b6000546001600160a01b03163314610e395760405162461bcd60e51b8152600401610a8290614448565b6103e8811115610e7e5760405162461bcd60e51b815260206004820152601060248201526f0e4def2c2d8e8f240e8dede40d0d2ced60831b6044820152606401610a82565b6107d081600354610e8f9190614435565b1115610ecd5760405162461bcd60e51b815260206004820152600d60248201526c0cccacae640e8dede40d0d2ced609b1b6044820152606401610a82565b60048190556040518181527f244ea8d7627f5a08f4299862bd5a45752842c183aee5b0fb0d1e4887bfa605b390602001610e04565b60025460045460009182916001600160a01b039091169061271090610f27908661446b565b610f319190614482565b915091505b9250929050565b601054600114610f5f5760405162461bcd60e51b8152600401610a82906143a3565b60026010556000818152600c60205260409020600381015460ff16610fb35760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081b1a5cdd195960b21b6044820152606401610a82565b80546001600160a01b03163314610ff95760405162461bcd60e51b815260206004820152600a6024820152693737ba1039b2b63632b960b11b6044820152606401610a82565b611002826130c5565b604051339083907f8e25282255ab31897df2b0456bb993ac7f84d376861aefd84901d2d63a7428a290600090a350506001601055565b600060105460011461105c5760405162461bcd60e51b8152600401610a82906143a3565b6002601055600a54806110a35760405162461bcd60e51b815260206004820152600f60248201526e6e6f7468696e672070656e64696e6760881b6044820152606401610a82565b6110ac816131d7565b915080600a5410806110be5750600082115b6110fe5760405162461bcd60e51b815260206004820152601160248201527018dbdb9d995c9cda5bdb8819985a5b1959607a1b6044820152606401610a82565b611106613283565b6111109083614435565b600160105592915050565b6000546001600160a01b031633146111455760405162461bcd60e51b8152600401610a8290614448565b60055460ff166111845760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081c185d5cd95960b21b6044820152606401610a82565b6005805460ff191690556040513381527f5db9ee0a495bf2e6ff9c91a7834c1ba4fdd244a5e8aa4e537bd38aeae4b073aa906020015b60405180910390a1565b6000546001600160a01b031633146111ee5760405162461bcd60e51b8152600401610a8290614448565b6010546001146112105760405162461bcd60e51b8152600401610a82906143a3565b6002601055806112325760405162461bcd60e51b8152600401610a82906144a4565b478111156112755760405162461bcd60e51b815260206004820152601060248201526f34b739bab33334b1b4b2b73a1021272160811b6044820152606401610a82565b604051600090339083908381818185875af1925050503d80600081146112b7576040519150601f19603f3d011682016040523d82523d6000602084013e6112bc565b606091505b50509050806113015760405162461bcd60e51b8152602060048201526011602482015270109390881c995cd8dd594819985a5b1959607a1b6044820152606401610a82565b60405182815233907f820407a3129097cf7a456d8319d69a8f30a3d6d46862e82094124940930a31429060200160405180910390a250506001601055565b6040516370a0823160e01b81523060048201526000907f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316906370a0823190602401602060405180830381865afa1580156113a6573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906113ca91906144c9565b905090565b6000546001600160a01b031633146113f95760405162461bcd60e51b8152600401610a8290614448565b60105460011461141b5760405162461bcd60e51b8152600401610a82906143a3565b60026010556001600160a01b0382166114635760405162461bcd60e51b815260206004820152600a6024820152693d32b937903a37b5b2b760b11b6044820152606401610a82565b600081116114835760405162461bcd60e51b8152600401610a82906144a4565b61148e823383613300565b60405181815233906001600160a01b038416907ffb475a842bad10d3800b61bd1a92e716051afba979b124b583bd99a2d1d7bfd59060200160405180910390a350506001601055565b6000546001600160a01b031633146115015760405162461bcd60e51b8152600401610a8290614448565b6009805460ff19168215159081179091556040519081527fc82b16781f01dfae1ba1b3b5fb574ecffc824cd3e63563567f3cb9a2597194db90602001610e04565b600080600061271060035485611558919061446b565b6115629190614482565b925061271060045485611575919061446b565b61157f9190614482565b91508161158c84866144e2565b61159691906144e2565b929491935050565b6000546001600160a01b031633146115c85760405162461bcd60e51b8152600401610a8290614448565b60055460ff161561160c5760405162461bcd60e51b815260206004820152600e60248201526d185b1c9958591e481c185d5cd95960921b6044820152606401610a82565b6005805460ff191660011790556040513381527f62e78cea01bee320cd4e420270b5ea74000d11b0c9f74754ebdbfc544b05a258906020016111ba565b6000546001600160a01b031633146116735760405162461bcd60e51b8152600401610a8290614448565b6001600160a01b0381166116c15760405162461bcd60e51b81526020600482015260156024820152743d32b937903937bcb0b63a3c903932b1b2b4bb32b960591b6044820152606401610a82565b600280546001600160a01b0319166001600160a01b0383169081179091556040517fc3696c23bd17454d95c44cb489c7a0db717d6d809e238813932720cc785ad53590600090a250565b6000546001600160a01b031633146117355760405162461bcd60e51b8152600401610a8290614448565b6010546001146117575760405162461bcd60e51b8152600401610a82906143a3565b60026010556040516331a9108f60e11b81526004810182905230906001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001690636352211e90602401602060405180830381865afa1580156117c3573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906117e791906143cb565b6001600160a01b0316146118335760405162461bcd60e51b81526020600482015260136024820152721b999d081b9bdd081a5b8818dbdb9d1c9858dd606a1b6044820152606401610a82565b6000818152600c602052604090206003015460ff161561185657611856816130c5565b604051632142170760e11b81526001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016906342842e0e906118a6903090339086906004016144f5565b600060405180830381600087803b1580156118c057600080fd5b505af11580156118d4573d6000803e3d6000fd5b50506040513392508391507feccdff28b1824324624669d909f6fa5aebbba1c6aa516fe26d48920b430396af90600090a3506001601055565b60055460ff16156119305760405162461bcd60e51b8152600401610a8290614383565b6010546001146119525760405162461bcd60e51b8152600401610a82906143a3565b60026010556040516331a9108f60e11b81526004810183905233906001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001690636352211e90602401602060405180830381865afa1580156119be573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906119e291906143cb565b6001600160a01b031614611a2a5760405162461bcd60e51b815260206004820152600f60248201526e3737ba103a37b5b2b71037bbb732b960891b6044820152606401610a82565b336001600160a01b03821603611a825760405162461bcd60e51b815260206004820152601760248201527f63616e6e6f7420616363657074206f776e206f666665720000000000000000006044820152606401610a82565b6000828152600d602090815260408083206001600160a01b03851684529091529020600281015460ff16611aea5760405162461bcd60e51b815260206004820152600f60248201526e37379030b1ba34bb329037b33332b960891b6044820152606401610a82565b42816001015411611b2d5760405162461bcd60e51b815260206004820152600d60248201526c1bd999995c88195e1c1a5c9959609a1b6044820152606401610a82565b611b373384612fad565b611b535760405162461bcd60e51b8152600401610a82906143e8565b805460008080611b6284611542565b60008a8152600d602090815260408083206001600160a01b038d168452909152812081815560018101829055600201805460ff19169055600b80549497509295509093508692611bb39084906144e2565b90915550506000878152600c602052604090206003015460ff1615611bdb57611bdb876130c5565b6001546002546000916001600160a01b03918216911614611bfd576000611bff565b825b611c099085614435565b905080600a6000828254611c1d9190614435565b90915550506001546002546001600160a01b03908116911614611c5057600254611c50906001600160a01b031684613420565b611c5a3383613420565b604051632142170760e11b81526001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016906342842e0e90611caa9033908b908d906004016144f5565b600060405180830381600087803b158015611cc457600080fd5b505af1158015611cd8573d6000803e3d6000fd5b505060408051888152602081018890529081018690526001600160a01b038a1692503391508a907fc383951144737203fd210a6c718fe525672cd654d1daca911af3e9a6594a6ea8906060015b60405180910390a4611d368161344f565b5050600160105550505050505050565b6000546001600160a01b03163314611d705760405162461bcd60e51b8152600401610a8290614448565b6001600160a01b038116611db45760405162461bcd60e51b815260206004820152600b60248201526a3d32b937903937baba32b960a91b6044820152606401610a82565b60098054610100600160a81b0319166101006001600160a01b038416908102919091179091556040517f7aed1d3e8155a07ccf395e44ea3109a0e2d6c9b29bbbe9f142d9790596f4dc8090600090a250565b600e546060908190819081906064861115611e2057606495505b851580611e2d5750808710155b15611e66576040805160008082526020820181815282840182815260608401928352608084019094529197509095509093509150612092565b6000611e7288836144e2565b905086811115611e7f5750855b8067ffffffffffffffff811115611e9857611e98614519565b604051908082528060200260200182016040528015611ec1578160200160208202803683370190505b5095508067ffffffffffffffff811115611edd57611edd614519565b604051908082528060200260200182016040528015611f06578160200160208202803683370190505b5094508067ffffffffffffffff811115611f2257611f22614519565b604051908082528060200260200182016040528015611f4b578160200160208202803683370190505b5093508067ffffffffffffffff811115611f6757611f67614519565b604051908082528060200260200182016040528015611f90578160200160208202803683370190505b50925060005b8181101561208f576000600e611fac838c614435565b81548110611fbc57611fbc61452f565b906000526020600020015490506000600c6000838152602001908152602001600020905081898481518110611ff357611ff361452f565b6020908102919091010152805488516001600160a01b03909116908990859081106120205761202061452f565b60200260200101906001600160a01b031690816001600160a01b03168152505080600101548784815181106120575761205761452f565b602002602001018181525050806002015486848151811061207a5761207a61452f565b60209081029190910101525050600101611f96565b50505b9295509295909350565b6000546001600160a01b031633146120c65760405162461bcd60e51b8152600401610a8290614448565b6107d081111561210c5760405162461bcd60e51b81526020600482015260116024820152700e4cadce840cccaca40e8dede40d0d2ced607b1b6044820152606401610a82565b60068190556040518181527f13dbfba6cd67068b13de2e0fc3d484642c6f133610f36717d764358a8ce32ee490602001610e04565b6000546001600160a01b0316331461216b5760405162461bcd60e51b8152600401610a8290614448565b6103e88111156121ac5760405162461bcd60e51b815260206004820152600c60248201526b0cccaca40e8dede40d0d2ced60a31b6044820152606401610a82565b6107d0600454826121bd9190614435565b11156121fb5760405162461bcd60e51b815260206004820152600d60248201526c0cccacae640e8dede40d0d2ced609b1b6044820152606401610a82565b60038190556040518181527f45610d581145924dd7090a5017e5f2b1d6f42213bb2e95707ff86846bbfcb1ca90602001610e04565b60055460ff16156122535760405162461bcd60e51b8152600401610a8290614383565b6010546001146122755760405162461bcd60e51b8152600401610a82906143a3565b60026010556000818152600c60205260409020600381015460ff166122c95760405162461bcd60e51b815260206004820152600a6024820152691b9bdd081b1a5cdd195960b21b6044820152606401610a82565b4281600201541161230e5760405162461bcd60e51b815260206004820152600f60248201526e1b1a5cdd1a5b99c8195e1c1a5c9959608a1b6044820152606401610a82565b805460018201546001600160a01b0390911690338290036123655760405162461bcd60e51b815260206004820152601160248201527073656c6c65722063616e6e6f742062757960781b6044820152606401610a82565b816001600160a01b03167f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316636352211e866040518263ffffffff1660e01b81526004016123bd91815260200190565b602060405180830381865afa1580156123da573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906123fe91906143cb565b6001600160a01b03161461244c5760405162461bcd60e51b815260206004820152601560248201527473656c6c6572206e6f206c6f6e676572206f776e7360581b6044820152606401610a82565b6124568285612fad565b6124725760405162461bcd60e51b8152600401610a82906143e8565b600080600061248084611542565b92509250925061248f876130c5565b600061249c338585613528565b6001546002549192506001600160a01b039182169116146124cf576002546124cf9033906001600160a01b031685613598565b6124da338784613598565b604051632142170760e11b81526001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016906342842e0e9061252a90899033908d906004016144f5565b600060405180830381600087803b15801561254457600080fd5b505af1158015612558573d6000803e3d6000fd5b505060408051888152602081018890529081018690523392506001600160a01b03891691508a907f2938a0a3a4a7c19c3a1fe6ef25340b7acd26dfac11de87836084d42fccc1865690606001611d25565b60055460ff16156125cc5760405162461bcd60e51b8152600401610a8290614383565b6010546001146125ee5760405162461bcd60e51b8152600401610a82906143a3565b60026010556040516331a9108f60e11b8152600481018290526000907f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031690636352211e90602401602060405180830381865afa15801561265b573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061267f91906143cb565b90506001600160a01b03811633036126d15760405162461bcd60e51b81526020600482015260156024820152741bdddb995c8818d85b9b9bdd081c185e481c995b9d605a1b6044820152606401610a82565b604051635d8ed51960e11b8152600481018390527f00000000000000000000000000000000000000000000000000000000000000006001600160a01b03169063bb1daa3290602401602060405180830381865afa158015612736573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061275a9190614545565b6127985760405162461bcd60e51b815260206004820152600f60248201526e656e6572677920696e61637469766560881b6044820152606401610a82565b60405163901ac15960e01b8152600481018390526000907f00000000000000000000000000000000000000000000000000000000000000006001600160a01b03169063901ac15990602401602060405180830381865afa158015612800573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061282491906144c9565b9050600081116128625760405162461bcd60e51b815260206004820152600960248201526872656e74207a65726f60b81b6044820152606401610a82565b600061271060065483612875919061446b565b61287f9190614482565b9050600061288d82846144e2565b905061289a338583613598565b600082156128b1576128ac33846136dd565b6128b4565b60005b905080600a60008282546128c89190614435565b90915550600090506128d98261344f565b6040805187815260208101869052908101869052606081018290529091506001600160a01b03871690339089907f3f200c6ed15f34b0d209c07ddaad2bb1005eb6a79fe4bd028d83bfe990ba76e19060800160405180910390a4505060016010555050505050565b60055460ff16156129645760405162461bcd60e51b8152600401610a8290614383565b6010546001146129865760405162461bcd60e51b8152600401610a82906143a3565b6002601055816129a85760405162461bcd60e51b8152600401610a82906144a4565b6000811180156129bb575062ed4e008111155b6129f65760405162461bcd60e51b815260206004820152600c60248201526b3130b210323ab930ba34b7b760a11b6044820152606401610a82565b6040516331a9108f60e11b81526004810184905233906001600160a01b037f00000000000000000000000000000000000000000000000000000000000000001690636352211e90602401602060405180830381865afa158015612a5d573d6000803e3d6000fd5b505050506040513d601f19601f82011682018060405250810190612a8191906143cb565b6001600160a01b031603612ad75760405162461bcd60e51b815260206004820152601960248201527f63616e6e6f74206f66666572206f6e206f776e20746f6b656e000000000000006044820152606401610a82565b6000838152600d602090815260408083203384529091528120600281015490919060ff1615612b94574282600101541115612b4b5760405162461bcd60e51b81526020600482015260146024820152736f6666657220616c72656164792061637469766560601b6044820152606401610a82565b5080546000858152600d60209081526040808320338452909152812081815560018101829055600201805460ff19169055600b8054839290612b8e9084906144e2565b90915550505b8015612bdc57612ba43382613420565b604051818152339086907fe2dc0bfd2fc658db980184c3f7c091c2f886874e896043b562d5099c8d95b1dd9060200160405180910390a35b6000612be833866136dd565b90506000612bf68542614435565b604080516060810182528481526020808201848152600183850181815260008e8152600d85528681203382529094529483209351845590519083015591516002909101805460ff1916911515919091179055600b80549293508492909190612c5f908490614435565b90915550506040805183815260208101839052339189917fd7df0c72641d362ea57ecc9cab99c77f936e36bb826f096258c3404196b26d6a910160405180910390a3505060016010555050505050565b6000546001600160a01b03163314612cd95760405162461bcd60e51b8152600401610a8290614448565b6007805460ff19168215159081179091556040519081527f54584f2b2a945f7554bba8896abdda61850e6d5ca1868c1a0d681da9669183bf90602001610e04565b601054600114612d3c5760405162461bcd60e51b8152600401610a82906143a3565b600260108190556000828152600d6020908152604080832033845290915290209081015460ff16612da15760405162461bcd60e51b815260206004820152600f60248201526e37379030b1ba34bb329037b33332b960891b6044820152606401610a82565b80546000838152600d60209081526040808320338452909152812081815560018101829055600201805460ff19169055600b8054839290612de39084906144e2565b90915550612df390503382613420565b604051818152339084907fe2dc0bfd2fc658db980184c3f7c091c2f886874e896043b562d5099c8d95b1dd9060200160405180910390a35050600160105550565b6000546001600160a01b03163314612e5e5760405162461bcd60e51b8152600401610a8290614448565b6001600160a01b038116612ea45760405162461bcd60e51b815260206004820152600d60248201526c7a65726f20747265617375727960981b6044820152606401610a82565b600180546001600160a01b0319166001600160a01b0383169081179091556040517f7dae230f18360d76a040c81f050aa14eb9d6dc7901b20fc5d855e2a20fe814d190600090a250565b6000546001600160a01b03163314612f185760405162461bcd60e51b8152600401610a8290614448565b6001600160a01b038116612f5d5760405162461bcd60e51b815260206004820152600c60248201526b7a65726f206164647265737360a01b6044820152606401610a82565b600080546001600160a01b038381166001600160a01b0319831681178455604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a35050565b60405163020604bf60e21b8152600481018290526000907f00000000000000000000000000000000000000000000000000000000000000009030906001600160a01b0383169063081812fc90602401602060405180830381865afa158015613019573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061303d91906143cb565b6001600160a01b031614806130bd575060405163e985e9c560e01b81526001600160a01b03858116600483015230602483015282169063e985e9c590604401602060405180830381865afa158015613099573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906130bd9190614545565b949350505050565b6000818152600f6020526040902054801561319e5760006130e76001836144e2565b600e549091506000906130fc906001906144e2565b9050808214613163576000600e828154811061311a5761311a61452f565b9060005260206000200154905080600e848154811061313b5761313b61452f565b600091825260209091200155613152836001614435565b6000918252600f6020526040909120555b600e80548061317457613174614562565b600082815260208082208301600019908101839055909201909255858252600f9052604081205550505b506000908152600c6020526040812080546001600160a01b0319168155600181018290556002810191909155600301805460ff19169055565b6000816000036131e957506000919050565b60095460ff16156131fd57610a598261385e565b60015460009081906132199085906001600160a01b0316613d35565b915091508161322c575060009392505050565b83600a600082825461323e91906144e2565b909155505060408051858152602081018390527f03f50b61c9c4e8441e54a3deadfbf33519192858e8321601a1c7a0f243809fc0910160405180910390a19392505050565b60004780820361329557600091505090565b6001546040516000916001600160a01b03169083908381818185875af1925050503d80600081146132e2576040519150601f19603f3d011682016040523d82523d6000602084013e6132e7565b606091505b50509050806132f75760006132f9565b815b9250505090565b8060000361330d57505050565b604080516001600160a01b038481166024830152604480830185905283518084039091018152606490920183526020820180516001600160e01b031663a9059cbb60e01b17905291516000928392908716916133699190614578565b6000604051808303816000865af19150503d80600081146133a6576040519150601f19603f3d011682016040523d82523d6000602084013e6133ab565b606091505b50915091508180156133d55750805115806133d55750808060200190518101906133d59190614545565b6134195760405162461bcd60e51b81526020600482015260156024820152741d1bdad95b881d1c985b9cd9995c8819985a5b1959605a1b6044820152606401610a82565b5050505050565b61344b7f00000000000000000000000000000000000000000000000000000000000000008383613300565b5050565b60008160000361346157506000919050565b60075460ff166134b057600a546040805184815260208101929092527fe2b76ba715f36ac08779be77050d07731866cb53f210c69514ea04e06c63e364910160405180910390a1506000919050565b600a546134bc836131d7565b915060006134ca84836144e2565b905080600a541115613521577fe2b76ba715f36ac08779be77050d07731866cb53f210c69514ea04e06c63e36481600a5461350591906144e2565b600a546040805192835260208301919091520160405180910390a15b5050919050565b60015460025460009182916001600160a01b0390811691161461354c57600061354e565b825b6135589085614435565b90508060000361356c576000915050613591565b61357685826136dd565b915081600a600082825461358a9190614435565b9091555050505b9392505050565b806000036135a557505050565b6000807f00000000000000000000000000000000000000000000000000000000000000006001600160a01b03166323b872dd60e01b8686866040516024016135ef939291906144f5565b60408051601f198184030181529181526020820180516001600160e01b03166001600160e01b031990941693909317909252905161362d9190614578565b6000604051808303816000865af19150503d806000811461366a576040519150601f19603f3d011682016040523d82523d6000602084013e61366f565b606091505b50915091508180156136995750805115806136995750808060200190518101906136999190614545565b6134195760405162461bcd60e51b8152602060048201526015602482015274131251d215081d1c985b9cd9995c8819985a5b1959605a1b6044820152606401610a82565b6040516370a0823160e01b815230600482015260009081906001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016906370a0823190602401602060405180830381865afa158015613746573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061376a91906144c9565b9050613777843085613598565b6040516370a0823160e01b81523060048201526000907f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316906370a0823190602401602060405180830381865afa1580156137de573d6000803e3d6000fd5b505050506040513d601f19601f8201168201806040525081019061380291906144c9565b905081811161384b5760405162461bcd60e51b8152602060048201526015602482015274131251d215081d1c985b9cd9995c8819985a5b1959605a1b6044820152606401610a82565b61385582826144e2565b95945050505050565b600060028210156138855760015460009081906132199085906001600160a01b0316613d35565b6000613892600284614482565b905060006138a082856144e2565b90504760006138af8430613d35565b509050806138c35750600095945050505050565b83600a60008282546138d591906144e2565b90915550600090506138e783476144e2565b905060008060008060008511801561391557506009546139159061010090046001600160a01b03168961402f565b15613bc8576040516370a0823160e01b81523060048201526000907f00000000000000000000000000000000000000000000000000000000000000006001600160a01b0316906370a0823190602401602060405180830381865afa158015613981573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906139a591906144c9565b9050600960019054906101000a90046001600160a01b03166001600160a01b031663f305d719877f00000000000000000000000000000000000000000000000000000000000000008c612710600854612710613a0191906144e2565b8f613a0c919061446b565b613a169190614482565b612710600854612710613a2991906144e2565b613a33908e61446b565b613a3d9190614482565b6001546001600160a01b0316613a5561012c42614435565b60405160e089901b6001600160e01b03191681526001600160a01b039687166004820152602481019590955260448501939093526064840191909152909216608482015260a481019190915260c40160606040518083038185885af193505050508015613adf575060408051601f3d908101601f19168201909252613adc918101906145a7565b60015b15613ba9576040516370a0823160e01b8152306004820152600198509195509350849084906000906001600160a01b037f000000000000000000000000000000000000000000000000000000000000000016906370a0823190602401602060405180830381865afa158015613b58573d6000803e3d6000fd5b505050506040513d601f19601f82011682018060405250810190613b7c91906144c9565b9050808511613b8c576000613b96565b613b9681866144e2565b97508c881115613ba4578c97505b505050505b600954613bc59061010090046001600160a01b0316600061402f565b50505b8315613c3d5782600a6000828254613be091906144e2565b909155505060408051848152602081018490529081018290527fd7f28048575eead8851d024ead087913957dfb4fd1a02b4d1573f5352a5a2be39060600160405180910390a1613c2e613283565b9b9a5050505050505050505050565b613c45613283565b600154909a506000908190613c64908b906001600160a01b0316613d35565b915091508115613ce55789600a6000828254613c8091906144e2565b909155507f03f50b61c9c4e8441e54a3deadfbf33519192858e8321601a1c7a0f243809fc090508d613cb2838f614435565b6040805192835260208301919091520160405180910390a1613cd4818d614435565b9d9c50505050505050505050505050565b8b15613d2557604080518c8152602081018e90527f03f50b61c9c4e8441e54a3deadfbf33519192858e8321601a1c7a0f243809fc0910160405180910390a15b5050505050505050505050919050565b60008083600003613d4c5750600190506000610f36565b6040805160028082526060820183526000926020830190803683370190505090507f000000000000000000000000000000000000000000000000000000000000000081600081518110613da157613da161452f565b60200260200101906001600160a01b031690816001600160a01b03168152505073bb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c81600181518110613de957613de961452f565b6001600160a01b03928316602091820292909201015260095460405163d06ca61f60e01b81526000926101009092049091169063d06ca61f90613e3290899086906004016145d5565b600060405180830381865afa925050508015613e7057506040513d6000823e601f3d908101601f19168201604052613e6d91908101906145ee565b60015b613e8257600080935093505050610f36565b600281511080613eac575080600181518110613ea057613ea061452f565b60200260200101516000145b15613ec05760008094509450505050610f36565b612710600854612710613ed391906144e2565b82600181518110613ee657613ee661452f565b6020026020010151613ef8919061446b565b613f029190614482565b915050600954613f21906001600160a01b03610100909104168761402f565b613f3357600080935093505050610f36565b60095461010090046001600160a01b03166318cbafe587838589613f5961012c42614435565b6040518663ffffffff1660e01b8152600401613f799594939291906146bb565b6000604051808303816000875af1925050508015613fb957506040513d6000823e601f3d908101601f19168201604052613fb691908101906145ee565b60015b613fe857600954613fd99061010090046001600160a01b0316600061402f565b50600080935093505050610f36565b6001600282511015613ffb576000614023565b816001835161400a91906144e2565b8151811061401a5761401a61452f565b60200260200101515b94509450505050610f36565b60008060007f00000000000000000000000000000000000000000000000000000000000000006001600160a01b031663095ea7b360e01b868660405160240161408d9291906001600160a01b03929092168252602082015260400190565b60408051601f198184030181529181526020820180516001600160e01b03166001600160e01b03199094169390931790925290516140cb9190614578565b6000604051808303816000865af19150503d8060008114614108576040519150601f19603f3d011682016040523d82523d6000602084013e61410d565b606091505b50915091508161412257600092505050610a59565b805160000361413657600192505050610a59565b60208151101561414b57600092505050610a59565b808060200190518101906138559190614545565b60006020828403121561417157600080fd5b81356001600160e01b03198116811461359157600080fd5b6001600160a01b038116811461419e57600080fd5b50565b600080604083850312156141b457600080fd5b8235915060208301356141c681614189565b809150509250929050565b6000806000606084860312156141e657600080fd5b505081359360208301359350604090920135919050565b60006020828403121561420f57600080fd5b5035919050565b6000806040838503121561422957600080fd5b50508035926020909101359150565b6000806040838503121561424b57600080fd5b823561425681614189565b946020939093013593505050565b801515811461419e57600080fd5b60006020828403121561428457600080fd5b813561359181614264565b6000602082840312156142a157600080fd5b813561359181614189565b600081518084526020840193506020830160005b828110156142de5781518652602095860195909101906001016142c0565b5093949350505050565b600081518084526020840193506020830160005b828110156142de5781516001600160a01b03168652602095860195909101906001016142fc565b60a08152600061433660a08301886142ac565b828103602084015261434881886142e8565b9050828103604084015261435c81876142ac565b9050828103606084015261437081866142ac565b9150508260808301529695505050505050565b6020808252600690820152651c185d5cd95960d21b604082015260600190565b6020808252600e908201526d1c99595b9d1c985b9d0818d85b1b60921b604082015260600190565b6000602082840312156143dd57600080fd5b815161359181614189565b60208082526018908201527f6d61726b6574706c616365206e6f7420617070726f7665640000000000000000604082015260600190565b634e487b7160e01b600052601160045260246000fd5b80820180821115610a5957610a5961441f565b6020808252600990820152683737ba1037bbb732b960b91b604082015260600190565b8082028115828204841417610a5957610a5961441f565b60008261449f57634e487b7160e01b600052601260045260246000fd5b500490565b6020808252600b908201526a616d6f756e74207a65726f60a81b604082015260600190565b6000602082840312156144db57600080fd5b5051919050565b81810381811115610a5957610a5961441f565b6001600160a01b039384168152919092166020820152604081019190915260600190565b634e487b7160e01b600052604160045260246000fd5b634e487b7160e01b600052603260045260246000fd5b60006020828403121561455757600080fd5b815161359181614264565b634e487b7160e01b600052603160045260246000fd5b6000825160005b81811015614599576020818601810151858301520161457f565b506000920191825250919050565b6000806000606084860312156145bc57600080fd5b5050815160208301516040909301519094929350919050565b8281526040602082015260006130bd60408301846142e8565b60006020828403121561460057600080fd5b815167ffffffffffffffff81111561461757600080fd5b8201601f8101841361462857600080fd5b805167ffffffffffffffff81111561464257614642614519565b8060051b604051601f19603f830116810181811067ffffffffffffffff8211171561466f5761466f614519565b60405291825260208184018101929081018784111561468d57600080fd5b6020850194505b838510156146b057845180825260209586019590935001614694565b509695505050505050565b85815284602082015260a0604082015260006146da60a08301866142e8565b6001600160a01b039490941660608301525060800152939250505056fea26469706673582212201bcabb2532486ba1d4c0d7d129304cd76b971c5e9aa7b3c35f63799ec33107f664736f6c63430008270033" as const;
