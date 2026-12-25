# Verificação do LightDeFiMarketplace no BscScan

Contrato publicado pelo dono em 25/12/2026 na BNB Chain.

- **Endereço:** `0xb7a24ddba9da935910f85375497c157096397b78`
- **BscScan:** https://bscscan.com/address/0xb7a24ddba9da935910f85375497c157096397b78
- **Link direto de verificação:** https://bscscan.com/verifyContract?a=0xb7a24ddba9da935910f85375497c157096397b78
- **Código-fonte (arquivo único, sem imports):** `contracts/src/LightDeFiMarketplace.sol`
  - Raw no GitHub: https://raw.githubusercontent.com/beagenciadigital-ux/lightdefi-game/main/contracts/src/LightDeFiMarketplace.sol

## Valores exatos do formulário

1. Abra o link direto de verificação acima (logado na conta do BscScan).
2. Preencha:
   - **Contract Address:** `0xb7a24ddba9da935910f85375497c157096397b78`
   - **Compiler Type:** Solidity (Single file)
   - **Compiler Version:** `v0.8.39+commit.ce47f2c8`
   - **Open Source License Type:** MIT License (MIT)
3. Continue e preencha:
   - **Optimization:** Yes, **200** runs
   - **EVM Version:** paris
   - **Solidity Contract Code:** conteúdo inteiro de `contracts/src/LightDeFiMarketplace.sol`
   - **Constructor Arguments ABI-encoded:** o bloco hex abaixo, inteiro, sem espaços e sem `0x`
4. Clique em **Verify and Publish**. Pronto: código e ABI ficam públicos no BscScan.

## Argumentos do construtor

Constructor: `(address nft_, address lightToken_, address treasury_, uint256 platformFeeBps_, uint256 royaltyBps_)`

- `nft_` = `0x2ad5338a0cd2335456dd909b1a2ebb67e1cff77c` (LightDeFiGame publicado)
- `lightToken_` = `0x842668E2B9A73240aBF6532DEdC89c9c3e050C98` (LIGHT)
- `treasury_` = `0xD2dF59511805C5d832284b81CfD210CcA122DEF0` (carteira do dono)
- `platformFeeBps_` = `250` (2,5%)
- `royaltyBps_` = `250` (2,5%)

```text
0000000000000000000000002ad5338a0cd2335456dd909b1a2ebb67e1cff77c000000000000000000000000842668e2b9a73240abf6532dedc89c9c3e050c98000000000000000000000000d2df59511805c5d832284b81cfd210cca122def000000000000000000000000000000000000000000000000000000000000000fa00000000000000000000000000000000000000000000000000000000000000fa
```

## Conferência on-chain (25/12/2026)

- Bytecode deployado: 18.221 bytes.
- `owner` = `treasury` = `royaltyReceiver` = `0xD2dF59511805C5d832284b81CfD210CcA122DEF0`
- `platformFeeBps` = 250 · `royaltyBps` = 250 · `rentFeeBps` = 500
- `autoConvert` = true · `slippageBps` = 300 · `addToLiquidity` = false · `paused` = false
- `router` = `0x10ED43C718714eb63d5aA57B78B54704E256024E` (PancakeSwap V2)

## ⚠️ Correção 25/12/2026 — por que a verificação falhou 2x

Investigado byte a byte: **o fonte atual está certo**. Recompilar
`contracts/src/LightDeFiMarketplace.sol` com solc `0.8.39+commit.ce47f2c8`,
otimização **200 runs** e **EVM paris** gera exatamente o bytecode embutido
no /admin (`lib/marketplace-artifact.ts`, criação 19.228 bytes) e o runtime
deployado (18.221 bytes, idêntico exceto os immutables nft/LIGHT/treasury;
até o hash de metadados IPFS no fim do bytecode é o mesmo,
`...64736f6c63430008270033` = solc 0.8.39).

A causa das falhas: **EVM Version fora de `paris`**. Com a EVM padrão do
formulário (cancun), o mesmo fonte compila menor (17.862 bytes) e não bate
com o deployado — foi o sintoma visto ("deployado maior"). viaIR também
encolhe (14.691) e otimização desligada estoura (31.989): nenhum serve.

### Rota recomendada (sem campo pra errar): Standard JSON Input

1. Link direto: https://bscscan.com/verifyContract?a=0xb7a24ddba9da935910f85375497c157096397b78
2. **Compiler Type:** `Solidity (Standard-Json-Input)`
3. **Compiler Version:** `v0.8.39+commit.ce47f2c8`
4. **Open Source License Type:** MIT License (MIT)
5. Envie/cole o arquivo `contracts/verify/marketplace-standard-input.json`
   (já traz fonte + otimização 200 + EVM paris embutidos; provado local:
   compila byte a byte igual ao artefato deployado).
6. **Constructor Arguments ABI-encoded:** bloco hex acima (ou
   `contracts/verify/marketplace-constructor-args.txt`), sem `0x`.
7. **Verify and Publish.**

Se usar Single file mesmo assim: **EVM Version = paris** é obrigatório
(não deixar no padrão), otimização Yes/200, fonte de
`contracts/verify/LightDeFiMarketplace.sol` (cópia idêntica do fonte).
