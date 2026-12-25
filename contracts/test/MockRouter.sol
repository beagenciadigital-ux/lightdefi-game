// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title MockRouter — PancakeSwap V2 Router de TESTE LOCAL, NÃO vai pra mainnet.
/// @notice Imita só o que o LightDeFiMarketplace usa: getAmountsOut,
///         swapExactTokensForETH (paga BNB de verdade, do saldo do mock) e
///         addLiquidityETH (puxa o token, credita LP interno pro `to` e
///         reembolsa o BNB não usado). Preço configurável e separado pra
///         quote e swap, pra testar slippage/minOut; flags pra forçar
///         falha de quote/swap/liquidez. Nunca deployar isto na BNB Chain
///         (router real: 0x10ED43C718714eb63d5aA57B78B54704E256024E).

interface IMockERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract MockRouter {
    // BNB (wei) por unidade mínima de LIGHT. Padrão: 1 LIGHT (10^9 unid.)
    // = 0,001 BNB (10^15 wei) -> multiplicador 10^6.
    uint256 public quoteMultiplier = 1_000_000;
    uint256 public swapMultiplier = 1_000_000;
    bool public failQuote;
    bool public failSwap;
    bool public failLiquidity;
    // Quanto do desejado o addLiquidityETH realmente usa (bps); o resto
    // do token fica com o chamador e o BNB não usado é reembolsado.
    uint256 public liquidityUseBps = 10000;

    // Registro da última chamada, pros testes conferirem minOut/deadline.
    uint256 public lastAmountIn;
    uint256 public lastAmountOutMin;
    uint256 public lastDeadline;
    address public lastSwapTo;
    uint256 public swapCount;
    uint256 public liquidityCount;
    address public lastLiquidityTo;
    uint256 public lastLiquidityTokenDesired;
    uint256 public lastLiquidityEthSent;

    mapping(address => uint256) public lpBalanceOf;

    receive() external payable {}

    function setQuoteMultiplier(uint256 multiplier) external {
        quoteMultiplier = multiplier;
    }

    function setSwapMultiplier(uint256 multiplier) external {
        swapMultiplier = multiplier;
    }

    function setFailQuote(bool fail) external {
        failQuote = fail;
    }

    function setFailSwap(bool fail) external {
        failSwap = fail;
    }

    function setFailLiquidity(bool fail) external {
        failLiquidity = fail;
    }

    function setLiquidityUseBps(uint256 bps) external {
        require(bps <= 10000, "bps too high");
        liquidityUseBps = bps;
    }

    function getAmountsOut(uint256 amountIn, address[] calldata path)
        external
        view
        returns (uint256[] memory amounts)
    {
        require(!failQuote, "mock quote failed");
        require(path.length == 2, "bad path");
        amounts = new uint256[](2);
        amounts[0] = amountIn;
        amounts[1] = amountIn * quoteMultiplier;
    }

    function swapExactTokensForETH(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts) {
        require(!failSwap, "mock swap failed");
        require(deadline >= block.timestamp, "expired");
        require(path.length == 2, "bad path");
        uint256 amountOut = amountIn * swapMultiplier;
        require(amountOut >= amountOutMin, "insufficient output amount");
        require(address(this).balance >= amountOut, "mock router sem BNB");
        require(IMockERC20(path[0]).transferFrom(msg.sender, address(this), amountIn), "token pull failed");

        lastAmountIn = amountIn;
        lastAmountOutMin = amountOutMin;
        lastDeadline = deadline;
        lastSwapTo = to;
        swapCount += 1;

        (bool ok,) = to.call{value: amountOut}("");
        require(ok, "bnb send failed");
        amounts = new uint256[](2);
        amounts[0] = amountIn;
        amounts[1] = amountOut;
    }

    function addLiquidityETH(
        address token,
        uint256 amountTokenDesired,
        uint256 amountTokenMin,
        uint256 amountETHMin,
        address to,
        uint256 deadline
    ) external payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity) {
        require(!failLiquidity, "mock liquidity failed");
        require(deadline >= block.timestamp, "expired");
        amountToken = (amountTokenDesired * liquidityUseBps) / 10000;
        amountETH = (msg.value * liquidityUseBps) / 10000;
        require(amountToken >= amountTokenMin, "insufficient token amount");
        require(amountETH >= amountETHMin, "insufficient ETH amount");
        if (amountToken > 0) {
            require(IMockERC20(token).transferFrom(msg.sender, address(this), amountToken), "token pull failed");
        }
        liquidity = amountETH; // LP fictício: 1 LP por wei pareado
        lpBalanceOf[to] += liquidity;
        lastLiquidityTo = to;
        lastLiquidityTokenDesired = amountTokenDesired;
        lastLiquidityEthSent = msg.value;
        liquidityCount += 1;

        uint256 refund = msg.value - amountETH;
        if (refund > 0) {
            (bool ok,) = msg.sender.call{value: refund}("");
            require(ok, "refund failed");
        }
    }
}
