// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title LightDeFiLand — terrenos NFT do LightDeFi Game (FASE 2, rascunho)
/// @notice NÃO deployado e NÃO auditado. Esqueleto ERC-721 mínimo, sem
/// dependências, pra fase 2 na BNB Chain: cada token é um terreno do
/// tabuleiro, com raridade (0 comum, 1 raro, 2 épico, 3 lendário) e nível
/// de evolução (0 terreno, 1 casa, 2 mansão, 3 prédio). A evolução com
/// queima real de LIGHT e o marketplace entram junto, com auditoria antes
/// de qualquer deploy em mainnet.
contract LightDeFiLand {
    string public constant name = "LightDeFi Land";
    string public constant symbol = "LDLAND";
    address public owner;
    string public baseURI;

    struct Land {
        uint8 rarity; // 0 comum, 1 raro, 2 épico, 3 lendário
        uint8 level; // 0 terreno, 1 casa, 2 mansão, 3 prédio
        uint16 tileId; // casa correspondente no tabuleiro
    }

    mapping(uint256 => Land) public lands;
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _approvals;
    mapping(address => mapping(address => bool)) private _operators;
    uint256 public totalSupply;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner_, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner_, address indexed operator, bool approved);
    event LandMinted(uint256 indexed tokenId, address indexed to, uint8 rarity, uint16 tileId);
    event LandEvolved(uint256 indexed tokenId, uint8 level);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    constructor(string memory baseURI_) {
        owner = msg.sender;
        baseURI = baseURI_;
    }

    function setBaseURI(string calldata uri) external onlyOwner {
        baseURI = uri;
    }

    function transferOwnership(address next) external onlyOwner {
        require(next != address(0), "zero address");
        owner = next;
    }

    /// Mint inicial (pré-venda/lootbox da fase 2 decide quem recebe).
    function mint(address to, uint8 rarity, uint16 tileId) external onlyOwner returns (uint256 tokenId) {
        require(to != address(0), "zero address");
        require(rarity <= 3, "bad rarity");
        tokenId = ++totalSupply;
        lands[tokenId] = Land({rarity: rarity, level: 0, tileId: tileId});
        _owners[tokenId] = to;
        _balances[to] += 1;
        emit Transfer(address(0), to, tokenId);
        emit LandMinted(tokenId, to, rarity, tileId);
    }

    /// Sobe o nível. Na fase 2, só o contrato do jogo chama isto depois de
    /// confirmar a queima de LIGHT do jogador (nunca direto pelo jogador).
    function evolve(uint256 tokenId) external onlyOwner {
        require(_owners[tokenId] != address(0), "nonexistent");
        require(lands[tokenId].level < 3, "max level");
        lands[tokenId].level += 1;
        emit LandEvolved(tokenId, lands[tokenId].level);
    }

    // --- ERC-721 mínimo ---
    function balanceOf(address who) external view returns (uint256) {
        require(who != address(0), "zero address");
        return _balances[who];
    }

    function ownerOf(uint256 tokenId) public view returns (address) {
        address o = _owners[tokenId];
        require(o != address(0), "nonexistent");
        return o;
    }

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        require(_owners[tokenId] != address(0), "nonexistent");
        return string(abi.encodePacked(baseURI, _toString(tokenId), ".json"));
    }

    function approve(address to, uint256 tokenId) external {
        address o = ownerOf(tokenId);
        require(msg.sender == o || _operators[o][msg.sender], "not authorized");
        _approvals[tokenId] = to;
        emit Approval(o, to, tokenId);
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        require(_owners[tokenId] != address(0), "nonexistent");
        return _approvals[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) external {
        _operators[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address who, address operator) external view returns (bool) {
        return _operators[who][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public {
        address o = ownerOf(tokenId);
        require(o == from, "wrong from");
        require(to != address(0), "zero address");
        require(
            msg.sender == o || msg.sender == _approvals[tokenId] || _operators[o][msg.sender],
            "not authorized"
        );
        _approvals[tokenId] = address(0);
        _balances[from] -= 1;
        _balances[to] += 1;
        _owners[tokenId] = to;
        emit Transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) external {
        transferFrom(from, to, tokenId);
        if (to.code.length > 0) {
            (bool ok, bytes memory data) = to.call(
                abi.encodeWithSignature("onERC721Received(address,address,uint256,bytes)", msg.sender, from, tokenId, "")
            );
            require(ok && data.length == 32 && abi.decode(data, (bytes4)) == 0x150b7a02, "unsafe recipient");
        }
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 || interfaceId == 0x80ac58cd || interfaceId == 0x5b5e139f;
    }

    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) {
            digits++;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
