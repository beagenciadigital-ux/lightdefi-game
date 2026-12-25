// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title MockLIGHT — token de TESTE LOCAL, NÃO vai pra mainnet.
/// @notice Imita o LIGHT real só no que o jogo usa: BEP-20/ERC-20 com
///         9 decimais e transferFrom. O mint é livre (qualquer um cria)
///         justamente porque é mock — nunca deployar isto na BNB Chain
///         nem usar como se fosse o LIGHT de verdade
///         (real: 0x842668E2B9A73240aBF6532DEdC89c9c3e050C98).
contract MockLIGHT {
    string public constant name = "Mock LIGHT (TEST ONLY - DO NOT DEPLOY)";
    string public constant symbol = "mLIGHT";
    uint8 public constant decimals = 9;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    /// Mint livre — só pra teste local.
    function mint(address to, uint256 amount) external {
        require(to != address(0), "zero address");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "insufficient allowance");
        if (allowed != type(uint256).max) {
            allowance[from][msg.sender] = allowed - amount;
        }
        _transfer(from, to, amount);
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        require(to != address(0), "zero address");
        require(balanceOf[from] >= amount, "insufficient balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }
}
