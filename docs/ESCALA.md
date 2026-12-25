# Escala — arquitetura gigante do LightDeFi Game

O jogo tem muitos holders, então a arquitetura é: **a chain guarda o que é
dinheiro e propriedade; o jogo rápido roda fora da chain.** Tentar rodar
tabuleiro, dado, missões e ranking em transação seria lento, caro e travaria
com milhares de jogadores. Este documento desenha o caminho honesto pra
escalar — sem promessa de retorno pra ninguém.

## O que fica ON-CHAIN (BNB Chain, chainId 56)

Contrato `LightDeFiGame` (`contracts/src/LightDeFiGame.sol`), coleção de
**9.400 lotes** em 16 tipos (supply configurável):

- Propriedade dos lotes NFT (ERC-721, mint em lote até 50/tx, lazy ownership
  estilo ERC721A).
- Pagamentos em LIGHT real: mint pro treasury, upgrade com queima
  (pra `0x...dEaD`), energia pro treasury, aluguel pro dono, marketplace com
  taxa de 2,5% pro treasury.
- Estado que precisa ser verdade pública: dono, nível, energia até quando,
  listagem/preço, supply mintado por tipo.
- Eventos de tudo (`LotsMinted`, `LotUpgraded`, `RentPaid`, `EnergyPaid`,
  `Listed`, `ListingCancelled`, `ListingSold`, `Transfer`) — são a fonte do
  indexador.

Gas medido nos testes locais (ganache): mint unitário ≈ 116.282 gas; lote de
50 ≈ 251.121 gas (**≈5.022 gas/lote**, ~23× mais barato por lote). Deploy
≈ 4,71 milhões de gas. Custo em BNB = gas × preço do gas na hora; exemplos
hipotéticos a 1 gwei: lote de 50 ≈ 0,000251 BNB, deploy ≈ 0,0047 BNB
(a 3 gwei, multiplica por 3). Mintar os 9.400 lotes em lotes de 50 são
188 transações no total, pagas por quem minta — não é custo do dono.

## O que fica OFF-CHAIN (jogo rápido)

Desenho na Cloudflare (mesma casa dos outros produtos):

- **Workers + D1** (SQLite): contas/perfil, estado das partidas, missões,
  inventário de treino, ranking, histórico. Leitura/escrita barata e rápida,
  sem gas por jogada.
- **Durable Objects + WebSocket por sala/cidade**: cada sala de jogo (ou
  cidade) é um objeto com estado próprio e conexões ao vivo — dado, turno,
  chat e presença em tempo real. Escala horizontal: sala nova = objeto novo,
  sem gargalo central. Um objeto aguenta a sala dele; milhares de salas são
  milhares de objetos independentes.
- **Pages/Workers servindo o frontend** e os metadados dos NFTs
  (`/nfts/metadata/<casa>.json`).
- Regra de ouro: o off-chain **lê** a verdade on-chain (quem é dono de qual
  lote, nível, energia) e nunca inventa propriedade. Se o D1 cair, o NFT
  continua do jogador na chain.

## Indexação de eventos (ranking e donos)

Varrer `tokensOfOwner` pra milhares de carteiras não escala (é view paginada
pra uso pontual). O caminho certo:

1. Um **Worker com cron** (ou subgraph, se um dia fizer sentido pagar por ele)
   lê os Logs do contrato na BSC a cada poucos segundos/minutos, a partir do
   último bloco processado (checkpoint no D1).
2. Aplica os eventos em tabelas D1: `lots(tokenId, typeId, owner, level,
   energyUntil)`, `listings`, `sales`, `rent_events`, `players` agregados.
3. Ranking, "meus lotes", vitrine do marketplace e histórico saem do D1 em
   milissegundos. Reorg curta da BSC: processar com alguns blocos de atraso
   e tratar evento repetido como idempotente (chave = txHash + logIndex).

Custo: um Worker + D1 nesse volume é troco perto de qualquer RPC pago —
começa no plano que o dono já tem e só sobe se o tráfego pedir. O gargalo
real é o RPC da BSC pra ler logs (usar endpoint confiável e paginar por
faixa de blocos).

## Temporadas e cidades novas

Temporada/cidade nova = **novo deploy de coleção** (novo contrato, novos
tipos/artes/supply), sem proxy e sem mexer na coleção anterior. O indexador
passa a ouvir mais um endereço; o frontend lista as coleções. Coleção antiga
continua válida e negociável — ninguém perde lote porque abriu temporada nova.

## Quantos lotes/jogadores aguenta

- **Lotes**: 9.400 nesta coleção; o contrato aguenta supply bem maior por
  tipo (o limite prático é economia, não código). Mint em lote de 50 mantém
  o gas por lote baixo mesmo com fila de holders.
- **Jogadores simultâneos**: quem limita é o off-chain. Com Durable Objects
  por sala, o desenho aguenta de centenas a milhares de salas em paralelo;
  o número exato depende de tamanho de sala e frequência de jogada, e só
  teste de carga prova — não prometer número sem medir.
- **Leituras**: ranking/vitrine no D1 (indexado), não na chain. Chain só pra
  escrever valor (mint/upgrade/aluguel/energia/compra) e conferir dono.

## Anti-bot e limites justos

Hoje: `MAX_BATCH` 50/tx, supply por tipo e `pause` de emergência. Limite por
carteira é **opcional do dono** e não está imposto — holder legítimo comprando
muito não deve ser travado sem ordem. Se um dia houver abuso, as alavancas
são: pausar, ajustar preço/supply dos tipos restantes e, numa próxima
coleção, limite por carteira desenhado desde o início.

## Próximos passos (ordem sugerida)

1. Dono confere preço × supply (9.400 lotes nos preços padrão = 2,375 bilhões
   de LIGHT se vender tudo) e ajusta no `/admin` antes de publicar.
2. Auditoria/revisão externa do contrato antes de valores altos.
3. Deploy pelo `/admin` na BSC + teste com 1 lote real (approve + mint).
4. Indexador de eventos (Worker + D1) ligado desde o bloco do deploy.
5. Salas em tempo real (Durable Objects/WebSocket) quando o multiplayer
   sair do treino contra bots.
6. Temporada 2 só depois de medir a 1: quantos mintaram, gas real pago,
   salas simultâneas.

## Avisos

- LIGHT deflacionário pode cobrar taxa de transferência: destinos podem
  receber menos que o enviado; o contrato não compensa isso.
- Lote NFT é item de jogo. Aluguel depende de jogadores pagando; revenda é
  mercado. **Sem promessa de retorno.**
