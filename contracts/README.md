# Contratos — fase 2 (não deployado)

`src/LightDeFiLand.sol` é um rascunho ERC-721 mínimo, sem dependências, dos
terrenos NFT do LightDeFi Game: raridade (comum/raro/épico/lendário), nível de
evolução (terreno → casa → mansão → prédio) e a casa do tabuleiro.

**Não foi deployado, não foi auditado e não deve ir pra mainnet assim.**
Antes de qualquer deploy na BNB Chain: revisão/auditoria, testes (Foundry),
contrato do jogo que confirma a queima de LIGHT antes de evoluir, marketplace
e definição de mint (pré-venda/lootbox) com o dono.

Compilar (exemplo, com Foundry ou solc 0.8.24+):

```bash
solc --bin --abi src/LightDeFiLand.sol
```

Compilação conferida em 25/12/2026 com `npx solc@0.8.28 --bin` (bytecode gerado, sem deploy).
