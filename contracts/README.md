# Contratos — LightDeFiGame (coleção gigante, BNB Chain)

`src/LightDeFiGame.sol` é o contrato único do jogo on-chain: **16 tipos de
lote** (as 16 artes/cidades) e **milhares de lotes NFT** ERC-721, pagos em
LIGHT real. Sem dependências externas (ERC-721, Ownable, Pausable e
ReentrancyGuard implementados na mão), compila standalone com solc ^0.8.20.

**Nada foi deployado por aqui.** O deploy é do dono, pela página `/admin`,
assinando com a carteira dele. Sem chave privada em código, nunca.

## Os 16 tipos e o supply padrão (9.400 lotes)

`typeId` 0..15 na ordem das casas do tabuleiro. Preço on-chain padrão =
preço do jogo × 1.000 LIGHT reais (LIGHT tem 9 decimais; ex.: 120 no jogo →
120.000 LIGHT = `120000000000000`). Aluguel base na mesma escala.

| typeId | casa | raridade | preço (LIGHT) | aluguel base (LIGHT) | supply |
|---|---|---|---|---|---|
| 0 | 1 | comum | 120.000 | 14.000 | 1.500 |
| 1 | 2 | comum | 140.000 | 17.000 | 1.500 |
| 2 | 4 | comum | 160.000 | 19.000 | 1.500 |
| 3 | 6 | raro | 220.000 | 26.000 | 800 |
| 4 | 8 | raro | 260.000 | 31.000 | 800 |
| 5 | 10 | raro | 280.000 | 34.000 | 800 |
| 6 | 11 | raro | 300.000 | 36.000 | 800 |
| 7 | 13 | épico | 380.000 | 46.000 | 300 |
| 8 | 15 | épico | 420.000 | 50.000 | 300 |
| 9 | 16 | épico | 450.000 | 54.000 | 300 |
| 10 | 18 | épico | 500.000 | 60.000 | 300 |
| 11 | 20 | lendário | 620.000 | 74.000 | 100 |
| 12 | 22 | lendário | 680.000 | 82.000 | 100 |
| 13 | 24 | lendário | 720.000 | 86.000 | 100 |
| 14 | 25 | lendário | 800.000 | 96.000 | 100 |
| 15 | 27 | lendário | 900.000 | 108.000 | 100 |

Total: **9.400 lotes**. Supply é configurável no constructor e depois via
`setTypeSupply` (aumentar, ou diminuir até o já mintado). Preço/aluguel via
`setTypePrice`/`setBaseRent`.

> Conta honesta: vender os 9.400 lotes nesses preços somaria **2,375 bilhões
> de LIGHT**. Antes de publicar, o dono deve conferir se preço × supply cabe
> na economia real do token e ajustar preço/supply no deploy se precisar.

## O que o contrato faz

- **Mint em lote** `mintLots(typeId, quantity)` — 1 a 50 por tx (`MAX_BATCH`),
  paga `price × quantity` em LIGHT pro treasury numa transferência só
  (exige `approve` prévio). Lazy ownership estilo ERC721A: só o primeiro
  token do lote grava o dono, `ownerOf` resolve varrendo pra trás e
  transferir inicializa o vizinho. tokenId sequencial a partir de 1.
  Gas medido nos testes: mint unitário ≈ **116.282 gas**; lote de 50 ≈
  **251.121 gas (≈5.022/lote)**. Deploy estimado ≈ **4,71 milhões de gas**.
- **Upgrade** `upgrade(tokenId)` — só o dono, nível 0→3
  (terreno→casa→mansão→prédio), custo `preçoDoTipo × (level+1) / 2`
  **queimado** (transferido pra `0x000000000000000000000000000000000000dEaD`;
  não assumimos `burn()` no token).
- **Energia** `payEnergy(tokenId)` — `aluguelBase / 2` pro treasury, +30 dias
  (estende do vencimento atual se ainda ativa). Qualquer um pode pagar.
- **Aluguel** `payRent(tokenId)` — `aluguelBase × (level+1)` direto pro dono
  do NFT, só com energia ativa; dono não paga pra si mesmo.
- **Marketplace** `listForSale` / `cancelListing` / `buyListing` — taxa
  `feeBps` (padrão 250 = 2,5%, teto 10%) pro treasury, resto pro vendedor.
  Transferir fora do marketplace cancela a listagem automaticamente.
- **ERC-721 completo** — nome `LightDeFi Game — Terrenos Solares`, símbolo
  `LDLAND`, approve/operador, `transferFrom`/`safeTransferFrom` (2 variantes),
  `supportsInterface` (ERC-165/721/721Metadata).
  `tokenURI` é **por tipo**: `baseURI + casaDoTipo + ".json"` (typeId 0 →
  `.../1.json`, typeId 15 → `.../27.json`), porque os metadados atuais são
  por casa/cidade; todos os lotes de um tipo compartilham arte/metadado e o
  frontend exibe nível/energia por cima.
- **Views** — `getType`, `getLot`, `lotType`, `levelOf`, `energyUntilOf`,
  `energyActive`, `upgradeCost`, `rentAmount`, `energyCost`, `listingOf`,
  `totalSupply`, `boardPositionOf` e `tokensOfOwner(address, offset, limit)`
  paginado (página máx. 1.000; pra lista completa/ranking use o indexador de
  eventos — ver `docs/ESCALA.md`).
- **Admin (onlyOwner)** — `setTypePrice`, `setTypeSupply`, `setBaseRent`,
  `setTreasury`, `setFeeBps` (≤1000), `setBaseURI`, `pause`/`unpause`
  (pause trava ações e transferências; views e admin continuam),
  `transferOwnership`.
- **Eventos pra indexação** — `LotsMinted`, `LotUpgraded`, `RentPaid`,
  `EnergyPaid`, `Listed`, `ListingCancelled`, `ListingSold` + ERC-721.

Segurança: checks-effects-interactions, `nonReentrant` em tudo que move
LIGHT/NFT, validações de endereço zero e de supply/quantidade. Limite por
carteira **não** está imposto (decisão opcional do dono — não travar holders
legítimos sem ordem); os limites são `MAX_BATCH`, supply e pause.
Temporadas/cidades novas = **novo deploy de coleção** (sem proxy).

## Compilar e testar

```bash
npm install                 # instala solc 0.8.28 + ganache (devDependencies)
npm run compile:contracts   # gera lib/contract-artifact.ts (ABI + bytecode + TYPE_SETUP)
npm run test:contracts      # 14 testes numa EVM local (ganache) com MockLIGHT
```

- `scripts/compile-contracts.mjs` compila e regenera
  `lib/contract-artifact.ts` (`LIGHT_TOKEN_ADDRESS`, `BURN_ADDRESS`,
  `GAME_ABI`, `GAME_BYTECODE`, `TYPE_SETUP`, `DEFAULT_BASE_URI`). Não editar
  o artefato na mão.
- `test/MockLIGHT.sol` é **só teste local** (9 decimais, mint livre) —
  **nunca deployar na mainnet**; o LIGHT real é
  `0x842668E2B9A73240aBF6532DEdC89c9c3e050C98`.
- Bytecode deployado: ~13.994 bytes (limite EIP-170: 24.576).

## Como o dono publica (página /admin)

1. Abrir `/admin` conectado com a carteira dona na **BNB Chain (chainId 56)**.
2. Conferir treasury, baseURI e os 16 tipos (preço/supply) — ajustar antes
   de publicar se a conta preço × supply não fechar.
3. Publicar assinando na carteira. O contrato nasce com `owner` = carteira
   que deployou; guardar o endereço publicado pra configurar o frontend.
4. Testar com 1 lote primeiro (approve de LIGHT + `mintLots`) antes de
   anunciar pros holders.

## Avisos

- O LIGHT é **deflacionário e pode ter taxa de transferência**: o valor que
  chega ao treasury/vendedor/dono pode ser menor que o enviado. O contrato
  não compensa taxa do token.
- **Auditoria recomendada** antes de movimentar valores altos. Os testes
  locais provam o comportamento, mas não substituem auditoria.
- **Sem promessa de retorno**: lote NFT é item de jogo; aluguel depende de
  outros jogadores pagarem, e preço de revenda é mercado.
