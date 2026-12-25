# LightDeFi Game — MVP

Jogo de tabuleiro solar estilo Banco Imobiliário do **Light DeFi**, a partir da
proposta `Proposal_lightDefi_final.pdf`: terrenos com raridades, 2 dados,
comprar terreno vazio, pagar aluguel, evoluir casas → mansões → prédios
queimando créditos, custo de energia fotovoltaica, lançamentos por dia
conforme as posses, jogador grátis prestando serviços, comércios de
patrocinadores e ranking de maiores produtores de energia limpa.

> **Dois modos.** **Treino grátis:** créditos internos “LIGHT do jogo” (sem
> valor, sem promessa de retorno), visitante ou carteira só como identidade.
> **Jogar valendo LIGHT:** lotes NFT e LIGHT de verdade na BNB Chain (compra
> em lote, evolução com queima, aluguel, energia, marketplace), com risco —
> **ativo**: contrato publicado na BNB Chain em 25/12/2026 —
> `0x2ad5338a0cd2335456dd909b1a2ebb67e1cff77c`, endereço fixado no código
> (`lib/game-config.ts`). O `/admin` é restrito à carteira dona do contrato
> (trava por `owner()` on-chain); visitante e outra carteira só veem
> "Acesso restrito".

## Como joga

1. **Entre grátis** como visitante ou conecte a carteira (BNB Chain). Saldo de
   boas-vindas: **1.000 LIGHT do jogo**. O progresso fica salvo no navegador
   (`localStorage`), separado por identidade (endereço ou id de visitante).
2. **Role 2 dados** e ande pelo tabuleiro de 28 casas (cantos: Início, Central
   de Energia, Sorte/Evento, Descanso Solar). O peão anda casa a casa.
3. **Lançamentos por dia:** 10 de base + 2 por propriedade + 1 por nível
   somado — quanto mais posses e maior o nível, mais você joga. Dupla nos
   dados dá lançamento extra grátis. Dá pra recarregar +3 por 50 créditos
   (pra teste). O limite reseta no dia seguinte (data local).
4. **Terreno vazio:** modal de compra (preço, aluguel base, energia).
   Raridades: **comum, raro, épico, lendário** (cor na casa) — mais raro, mais
   caro e maior o aluguel. **Terreno de outro produtor:** aluguel automático.
   Quatro bots (Maria do Sol, Zé da Placa, Luzia Energia, Rei do Telhado) já
   têm terrenos, evoluem e às vezes caem nas suas propriedades pagando aluguel.
5. **Evoluir** terreno → casa → mansão → prédio custa 60% / 100% / 160% do
   preço do terreno, **queimado** do saldo do jogo. Aluguel multiplica por
   1× / 2,5× / 5× / 9×. Vender de volta ao banco rende 60% do investido.
6. **Energia fotovoltaica:** ao completar a volta (passar pelo Início), você
   ganha bônus de 200 e paga a energia de todas as suas propriedades
   (10–36 + 8/nível, por raridade). **Sem saldo pra energia, a propriedade
   desliga: fica inútil e não cobra aluguel** até pagar a conta (botão
   “Pagar conta de energia”). Sem energia também não dá pra evoluir.
7. **Jogador grátis / serviços:** cair em comércio de patrocinador ou casa de
   serviço abre uma mini-missão (entrega certa, quiz solar…) que paga
   créditos. O botão “Missões de serviço” fica disponível sempre — é o caminho
   de recuperação quando o saldo acaba.
8. **Painéis:** saldo/lançamentos/volta/patrimônio/queimado, suas propriedades
   (nível, aluguel, energia, evoluir/vender), ranking de maiores produtores
   (você + bots) e histórico dos últimos 30 eventos. Botão de reiniciar jogo
   no topo.

## Estrutura

- `lib/game-engine.ts` — engine pura e testável (tabuleiro, bots, rolar,
  mover, comprar, aluguel, evoluir/queimar, energia, lançamentos, missões,
  eventos, ranking). Sem UI, sem rede.
- `tests/game-engine.test.mjs` — testes da engine (`npm test`, Node ≥ 22).
- `app/page.tsx` — tela do jogo (dados animados, peão passo a passo,
  `prefers-reduced-motion` respeitado, modais de compra/missão, painéis).
- `components/board.tsx` — tabuleiro em grid 8×8 (28 casas), responsivo
  (legível em 390px), claro/escuro, identidade dourado/preto da DEX.
- `components/connect-button.tsx` + `lib/wagmi.ts` — mesmo padrão da DEX:
  carteira injetada na BNB Chain, deep links universais MetaMask/Trust/
  Phantom no celular, “Injected” escondido sem provider.
- `contracts/` — rascunho ERC-721 dos terrenos (fase 2, **não deployado**).

## Rodar / buildar

```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes da engine
npm run typecheck  # tsc --noEmit
npm run build      # static export em out/
```

## Deploy (Pages) — quando o dono mandar

O build é estático (`output: "export"`), pronto pra Cloudflare Pages, no
mesmo padrão da DEX. Domínio previsto: **game.lightdefi.org** (criar o projeto
Pages apontando pra este repo, build `npm run build`, saída `out/`). Este MVP
foi entregue **sem deploy e sem mexer em DNS** — publicar é decisão do dono.

## Escala (milhares de lotes)

O desenho on-chain não é 16 terrenos únicos: são **16 cidades/tipos** (as
artes atuais) com **supply por tipo — 9.400 lotes NFT** no total, tokenId
sequencial, mint em lote de até **50 por transação** (um approve do total) e
listas paginadas no contrato (`tokensOfOwner` offset/limit), sem varrer a
chain no navegador. A chain guarda só NFT/LIGHT/marketplace; o jogo rápido
(dados, turnos, salas) é desenho de servidor Cloudflare (D1 + tempo real),
com indexação de eventos pra marketplace global e ranking. Temporadas/cidades
novas entram como coleções novas. Detalhes, custos e próximos passos:
**[docs/ESCALA.md](docs/ESCALA.md)**. Publicação do contrato em 1 clique:
`/admin`.

## Fase 2 (fora deste MVP)

- Terrenos como **NFT ERC-721 na BNB Chain** (`contracts/src/LightDeFiGame.sol`
  é o rascunho; falta auditoria, testes e definição de mint/lootbox).
- **Queima real de LIGHT** ao evoluir, aluguel e energia em LIGHT on-chain.
- **Marketplace** entre jogadores (comprar/vender terrenos NFT).
- **Patrocinadores reais** nos comércios (mini-games, bônus por interação/
  compartilhamento social), conforme a proposta.
- **Persistência/multiplayer** de verdade (ex.: Cloudflare D1 + Workers),
  turnos entre jogadores reais em vez de bots locais.
- WalletConnect (projectId) além do injected/deep links, se o dono quiser.

## Links

- DEX: https://dex.lightdefi.org
- Auditoria CertiK do token: https://dex.lightdefi.org/certik-audit-light-defi.pdf

Cripto envolve risco; nada aqui é promessa de retorno nem recomendação de
investimento.
