// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title LightDeFiGame — coleção gigante de lotes solares NFT (BNB Chain, chainId 56)
/// @notice Contrato único, SEM dependências externas: ERC-721, Ownable,
///         Pausable e ReentrancyGuard implementados na mão pra compilar
///         standalone com solc (^0.8.20).
///
///         ESCALA: são 16 TIPOS de lote (as 16 artes/cidades, typeId 0..15 na
///         ordem das casas 1,2,4,6,8,10,11,13,15,16,18,20,22,24,25,27) e
///         MILHARES de lotes NFT — supply por tipo configurável no
///         constructor (padrão em lib/contract-artifact.ts: comum 1.500/tipo,
///         raro 800, épico 300, lendário 100 → 9.400 lotes no total).
///         tokenId é sequencial a partir de 1, na ordem dos mints.
///
///         MINT EM LOTE estilo ERC721A (lazy ownership): só o primeiro token
///         do lote grava o dono; ownerOf resolve varrendo pra trás até o slot
///         inicializado (no máximo MAX_BATCH=50 passos); transferir inicializa
///         o slot seguinte com o dono anterior, então vizinhos não quebram.
///         O typeId de cada lote fica empacotado (32 lotes por slot de
///         storage). mintLots paga price*quantity em LIGHT pro treasury numa
///         transferência só. Gas medido nos testes (contracts/test).
///
///         Preço on-chain padrão: preço do jogo × 1.000 LIGHT reais
///         (ex.: 120 → 120.000 LIGHT; LIGHT tem 9 decimais). Aluguel idem.
///
///         Fluxos de LIGHT (BEP-20 via transferFrom — aprovar antes):
///         - mintLots:  price*qty pro treasury, NFTs nascem pro comprador.
///         - upgrade:   custo QUEIMADO (transferido pra 0x...dEaD; não
///                      assumimos burn() no token LIGHT).
///         - payRent:   aluguel direto pro dono do NFT (exige energia ativa).
///         - payEnergy: custo pro treasury, +30 dias de energia.
///         - buyListing: feeBps (padrão 250 = 2,5%) pro treasury, resto pro vendedor.
///
///         tokenURI é POR TIPO: baseURI + casaDoTipo + ".json"
///         (ex.: typeId 0 → ".../1.json", typeId 15 → ".../27.json"), porque
///         os metadados atuais são por casa/cidade. Todos os lotes de um tipo
///         compartilham arte/metadado; nível/energia são estado on-chain que
///         o frontend exibe por cima.
///
///         Temporadas/cidades novas = NOVO deploy de coleção (sem proxy).
///
/// @dev AVISOS: o LIGHT é deflacionário e pode cobrar taxa de transferência —
///      o destino pode receber menos que o enviado. Sem promessa de retorno.
///      Auditoria recomendada antes de valores altos. Limite por carteira é
///      decisão opcional do dono e NÃO está imposto aqui (não travar holders
///      legítimos sem ordem): os limites são MAX_BATCH, supply e pause.

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

interface IERC721ReceiverMinimal {
    function onERC721Received(address operator, address from, uint256 tokenId, bytes calldata data)
        external
        returns (bytes4);
}

contract LightDeFiGame {
    // ------------------------------------------------------------------
    // Constantes / metadados ERC-721
    // ------------------------------------------------------------------
    string public constant name = unicode"LightDeFi Game — Terrenos Solares";
    string public constant symbol = "LDLAND";

    /// Endereço de queima padrão (upgrade manda LIGHT pra cá).
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    uint256 public constant MAX_BATCH = 50;
    uint8 public constant MAX_LEVEL = 3;
    uint256 public constant TYPE_COUNT = 16;
    uint256 public constant ENERGY_PERIOD = 30 days;
    uint256 public constant MAX_FEE_BPS = 1000; // teto de 10%
    uint256 private constant MAX_PAGE = 1000; // teto de página do tokensOfOwner

    // ------------------------------------------------------------------
    // Estado principal
    // ------------------------------------------------------------------
    address public owner;
    address public lightToken;
    address public treasury;
    string public baseURI;
    uint256 public feeBps = 250; // 2,5%
    bool public paused;

    struct LotType {
        uint8 rarity; // 0 comum, 1 raro, 2 épico, 3 lendário
        uint256 price; // preço de mint em LIGHT (9 decimais)
        uint256 baseRent; // aluguel base em LIGHT (9 decimais)
        uint256 supply; // supply máximo do tipo
        uint256 minted; // já mintados do tipo
    }

    struct Listing {
        address seller;
        uint256 price;
        bool active;
    }

    LotType[16] private _types;
    uint256 private _totalMinted; // totalSupply; próximo tokenId = _totalMinted + 1
    mapping(uint256 => Listing) private _listings;

    // ERC-721 com lazy ownership (ERC721A): _owners só é gravado no primeiro
    // token de cada lote de mint e inicializado nos vizinhos ao transferir.
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    // typeId empacotado: 32 lotes por slot (1 byte por lote, índice tokenId-1).
    mapping(uint256 => uint256) private _typePacked;
    mapping(uint256 => uint8) private _levels; // 0 terreno..3 prédio (default 0)
    mapping(uint256 => uint256) private _energyUntil;

    // ReentrancyGuard
    uint256 private _reentrancyStatus = 1; // 1 = livre, 2 = dentro de função guardada

    // ------------------------------------------------------------------
    // Eventos (pensados pra indexação fora da chain: ranking/donos)
    // ------------------------------------------------------------------
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);

    event LotsMinted(
        address indexed buyer, uint8 indexed typeId, uint256 firstTokenId, uint256 quantity, uint256 totalPaid
    );
    event LotUpgraded(uint256 indexed tokenId, address indexed owner, uint8 newLevel, uint256 burned);
    event RentPaid(uint256 indexed tokenId, address indexed payer, address indexed owner, uint256 amount);
    event EnergyPaid(uint256 indexed tokenId, address indexed payer, uint256 amount, uint256 energyUntil);
    event Listed(uint256 indexed tokenId, address indexed seller, uint256 price);
    event ListingCancelled(uint256 indexed tokenId, address indexed seller);
    event ListingSold(
        uint256 indexed tokenId, address indexed seller, address indexed buyer, uint256 price, uint256 fee
    );
    event TypePriceUpdated(uint8 indexed typeId, uint256 price);
    event TypeSupplyUpdated(uint8 indexed typeId, uint256 supply);
    event BaseRentUpdated(uint8 indexed typeId, uint256 baseRent);
    event TreasuryUpdated(address indexed treasury);
    event FeeUpdated(uint256 feeBps);
    event BaseURIUpdated(string baseURI);
    event Paused(address account);
    event Unpaused(address account);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // ------------------------------------------------------------------
    // Modificadores
    // ------------------------------------------------------------------
    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "paused");
        _;
    }

    modifier nonReentrant() {
        require(_reentrancyStatus == 1, "reentrant call");
        _reentrancyStatus = 2;
        _;
        _reentrancyStatus = 1;
    }

    // ------------------------------------------------------------------
    // Constructor — arrays paralelos dos 16 tipos (typeId 0..15)
    // ------------------------------------------------------------------
    /// @param lightToken_ LIGHT real (BEP-20, 9 decimais).
    /// @param treasury_ Carteira que recebe mint, energia e taxa do marketplace.
    /// @param baseURI_ Ex.: "https://game.lightdefi.org/nfts/metadata/"
    /// @param rarities Raridade de cada tipo (0 comum..3 lendário).
    /// @param prices Preço de mint de cada tipo, em LIGHT com 9 decimais.
    /// @param baseRents Aluguel base de cada tipo, em LIGHT com 9 decimais.
    /// @param supplies Supply máximo de cada tipo (milhares de lotes no total).
    constructor(
        address lightToken_,
        address treasury_,
        string memory baseURI_,
        uint8[] memory rarities,
        uint256[] memory prices,
        uint256[] memory baseRents,
        uint256[] memory supplies
    ) {
        require(lightToken_ != address(0), "zero token");
        require(treasury_ != address(0), "zero treasury");
        require(
            rarities.length == TYPE_COUNT && prices.length == TYPE_COUNT && baseRents.length == TYPE_COUNT
                && supplies.length == TYPE_COUNT,
            "need 16 types"
        );

        owner = msg.sender;
        lightToken = lightToken_;
        treasury = treasury_;
        baseURI = baseURI_;

        for (uint256 i = 0; i < TYPE_COUNT; i++) {
            require(rarities[i] <= 3, "bad rarity");
            require(prices[i] > 0, "price zero");
            require(baseRents[i] > 0, "rent zero");
            // supply pode ser 0 (tipo fechado), mas nunca negativo por definição.
            _types[i] = LotType({
                rarity: rarities[i],
                price: prices[i],
                baseRent: baseRents[i],
                supply: supplies[i],
                minted: 0
            });
        }
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // ------------------------------------------------------------------
    // Views do jogo
    // ------------------------------------------------------------------
    function totalSupply() external view returns (uint256) {
        return _totalMinted;
    }

    function getType(uint8 typeId)
        external
        view
        returns (uint8 rarity, uint256 price, uint256 baseRent, uint256 supply, uint256 minted)
    {
        LotType storage t = _requireType(typeId);
        return (t.rarity, t.price, t.baseRent, t.supply, t.minted);
    }

    function getLot(uint256 tokenId)
        external
        view
        returns (
            uint8 typeId,
            uint8 rarity,
            uint256 price,
            uint256 baseRent,
            uint8 level,
            uint256 energyUntil,
            bool exists
        )
    {
        if (!_exists(tokenId)) return (0, 0, 0, 0, 0, 0, false);
        typeId = _typeOf(tokenId);
        LotType storage t = _types[typeId];
        return (typeId, t.rarity, t.price, t.baseRent, _levels[tokenId], _energyUntil[tokenId], true);
    }

    function lotType(uint256 tokenId) public view returns (uint8) {
        require(_exists(tokenId), "nonexistent token");
        return _typeOf(tokenId);
    }

    function levelOf(uint256 tokenId) external view returns (uint8) {
        require(_exists(tokenId), "nonexistent token");
        return _levels[tokenId];
    }

    function energyUntilOf(uint256 tokenId) external view returns (uint256) {
        require(_exists(tokenId), "nonexistent token");
        return _energyUntil[tokenId];
    }

    function energyActive(uint256 tokenId) public view returns (bool) {
        require(_exists(tokenId), "nonexistent token");
        return _energyUntil[tokenId] > block.timestamp;
    }

    /// Casa do tabuleiro do tipo (metadado/arte): typeId 0→1, 1→2, ..., 15→27.
    function boardPositionOf(uint8 typeId) public pure returns (uint256) {
        require(typeId < TYPE_COUNT, "bad type");
        uint256[16] memory positions = [uint256(1), 2, 4, 6, 8, 10, 11, 13, 15, 16, 18, 20, 22, 24, 25, 27];
        return positions[typeId];
    }

    /// Custo pra subir de nível: preçoDoTipo * (level + 1) / 2. Zero no máximo.
    function upgradeCost(uint256 tokenId) public view returns (uint256) {
        require(_exists(tokenId), "nonexistent token");
        uint8 level = _levels[tokenId];
        if (level >= MAX_LEVEL) return 0;
        return (_types[_typeOf(tokenId)].price * (uint256(level) + 1)) / 2;
    }

    /// Aluguel atual: aluguelBaseDoTipo * (level + 1).
    function rentAmount(uint256 tokenId) public view returns (uint256) {
        require(_exists(tokenId), "nonexistent token");
        return _types[_typeOf(tokenId)].baseRent * (uint256(_levels[tokenId]) + 1);
    }

    /// Custo de 30 dias de energia: aluguelBaseDoTipo / 2 (mínimo 1).
    function energyCost(uint256 tokenId) public view returns (uint256) {
        require(_exists(tokenId), "nonexistent token");
        uint256 cost = _types[_typeOf(tokenId)].baseRent / 2;
        return cost == 0 ? 1 : cost;
    }

    function listingOf(uint256 tokenId) external view returns (address seller, uint256 price, bool active) {
        Listing storage listing = _listings[tokenId];
        return (listing.seller, listing.price, listing.active);
    }

    /// Lotes de uma carteira, paginado. Varre a coleção uma vez (dono
    /// corrente do lazy ownership) — é view (eth_call), mas com milhares de
    /// lotes o caminho certo pra ranking/lista completa é o indexador de
    /// eventos fora da chain. `limit` é limitado a 1000 por página.
    function tokensOfOwner(address who, uint256 offset, uint256 limit)
        external
        view
        returns (uint256[] memory page, uint256 total)
    {
        require(who != address(0), "zero address");
        total = _balances[who];
        if (limit > MAX_PAGE) limit = MAX_PAGE;
        if (limit == 0 || offset >= total) return (new uint256[](0), total);

        uint256[] memory all = new uint256[](total);
        uint256 found = 0;
        address currentOwner = address(0);
        for (uint256 tokenId = 1; tokenId <= _totalMinted; tokenId++) {
            address slotOwner = _owners[tokenId];
            if (slotOwner != address(0)) currentOwner = slotOwner;
            if (currentOwner == who) {
                all[found] = tokenId;
                found++;
            }
        }

        uint256 pageSize = total - offset;
        if (pageSize > limit) pageSize = limit;
        page = new uint256[](pageSize);
        for (uint256 i = 0; i < pageSize; i++) {
            page[i] = all[offset + i];
        }
        return (page, total);
    }

    // ------------------------------------------------------------------
    // Mint em lote (lazy ownership estilo ERC721A)
    // ------------------------------------------------------------------
    /// Minta `quantity` lotes do tipo (1..MAX_BATCH) pagando price*quantity
    /// em LIGHT pro treasury numa transferência só. Exige approve prévio.
    /// Não é safeMint: carteira-contrato que chama deve saber receber ERC-721.
    /// @return firstTokenId Primeiro tokenId do lote (sequencial).
    function mintLots(uint8 typeId, uint256 quantity)
        external
        whenNotPaused
        nonReentrant
        returns (uint256 firstTokenId)
    {
        LotType storage t = _requireType(typeId);
        require(quantity > 0 && quantity <= MAX_BATCH, "bad quantity");
        require(t.minted + quantity <= t.supply, "supply exhausted");
        uint256 totalPaid = t.price * quantity;

        // Efeitos antes da chamada externa.
        firstTokenId = _totalMinted + 1;
        t.minted += quantity;
        _totalMinted += quantity;
        _balances[msg.sender] += quantity;
        _owners[firstTokenId] = msg.sender; // lazy: só o primeiro grava dono
        for (uint256 i = 0; i < quantity; i++) {
            uint256 tokenId = firstTokenId + i;
            _setType(tokenId, typeId);
            emit Transfer(address(0), msg.sender, tokenId);
        }

        _pullLight(msg.sender, treasury, totalPaid);
        emit LotsMinted(msg.sender, typeId, firstTokenId, quantity, totalPaid);
    }

    // ------------------------------------------------------------------
    // Ações do jogo
    // ------------------------------------------------------------------
    /// Evolui o lote (terreno → casa → mansão → prédio) queimando LIGHT
    /// (custo vai pra 0x...dEaD). Só o dono do NFT.
    function upgrade(uint256 tokenId) external whenNotPaused nonReentrant {
        require(_exists(tokenId), "nonexistent token");
        require(ownerOf(tokenId) == msg.sender, "not lot owner");
        require(_levels[tokenId] < MAX_LEVEL, "max level");
        uint256 cost = upgradeCost(tokenId);

        _levels[tokenId] += 1;
        uint8 newLevel = _levels[tokenId];

        _pullLight(msg.sender, BURN_ADDRESS, cost);
        emit LotUpgraded(tokenId, msg.sender, newLevel, cost);
    }

    /// Paga o aluguel pro dono do NFT. Só com energia ativa; dono não paga
    /// aluguel pra si mesmo.
    function payRent(uint256 tokenId) external whenNotPaused nonReentrant {
        require(_exists(tokenId), "nonexistent token");
        address lotOwner = ownerOf(tokenId);
        require(msg.sender != lotOwner, "owner cannot pay rent");
        require(_energyUntil[tokenId] > block.timestamp, "energy inactive");
        uint256 amount = rentAmount(tokenId);

        _pullLight(msg.sender, lotOwner, amount);
        emit RentPaid(tokenId, msg.sender, lotOwner, amount);
    }

    /// Paga 30 dias de energia pro treasury. Qualquer um pode pagar.
    /// Estende do maior entre agora e o vencimento atual (não perde dias).
    function payEnergy(uint256 tokenId) external whenNotPaused nonReentrant {
        require(_exists(tokenId), "nonexistent token");
        uint256 cost = energyCost(tokenId);

        uint256 current = _energyUntil[tokenId];
        uint256 start = current > block.timestamp ? current : block.timestamp;
        _energyUntil[tokenId] = start + ENERGY_PERIOD;
        uint256 until = _energyUntil[tokenId];

        _pullLight(msg.sender, treasury, cost);
        emit EnergyPaid(tokenId, msg.sender, cost, until);
    }

    // ------------------------------------------------------------------
    // Marketplace
    // ------------------------------------------------------------------
    function listForSale(uint256 tokenId, uint256 price) external whenNotPaused nonReentrant {
        require(_exists(tokenId), "nonexistent token");
        require(ownerOf(tokenId) == msg.sender, "not lot owner");
        require(price > 0, "price zero");
        _listings[tokenId] = Listing({seller: msg.sender, price: price, active: true});
        emit Listed(tokenId, msg.sender, price);
    }

    function cancelListing(uint256 tokenId) external whenNotPaused nonReentrant {
        Listing storage listing = _listings[tokenId];
        require(listing.active, "not listed");
        require(listing.seller == msg.sender, "not seller");
        delete _listings[tokenId];
        emit ListingCancelled(tokenId, msg.sender);
    }

    /// Compra um lote listado: feeBps pro treasury, resto pro vendedor,
    /// NFT troca de dono. Listagem limpa antes dos pagamentos.
    function buyListing(uint256 tokenId) external whenNotPaused nonReentrant {
        Listing storage listing = _listings[tokenId];
        require(listing.active, "not listed");
        address seller = listing.seller;
        uint256 price = listing.price;
        require(msg.sender != seller, "seller cannot buy");
        require(ownerOf(tokenId) == seller, "seller no longer owns");
        uint256 fee = (price * feeBps) / 10000;
        uint256 sellerAmount = price - fee;

        delete _listings[tokenId];
        _transfer(seller, msg.sender, tokenId);

        if (fee > 0) _pullLight(msg.sender, treasury, fee);
        if (sellerAmount > 0) _pullLight(msg.sender, seller, sellerAmount);
        _checkReceiver(seller, msg.sender, tokenId, "");
        emit ListingSold(tokenId, seller, msg.sender, price, fee);
    }

    // ------------------------------------------------------------------
    // Admin (onlyOwner) — funciona mesmo pausado
    // ------------------------------------------------------------------
    /// Preço do tipo vale pros próximos mints (e pro custo de upgrade, que é
    /// derivado do preço atual do tipo).
    function setTypePrice(uint8 typeId, uint256 price) external onlyOwner {
        LotType storage t = _requireType(typeId);
        require(price > 0, "price zero");
        t.price = price;
        emit TypePriceUpdated(typeId, price);
    }

    /// Supply pode aumentar, ou diminuir até o já mintado (nunca abaixo).
    function setTypeSupply(uint8 typeId, uint256 supply) external onlyOwner {
        LotType storage t = _requireType(typeId);
        require(supply >= t.minted, "supply below minted");
        t.supply = supply;
        emit TypeSupplyUpdated(typeId, supply);
    }

    function setBaseRent(uint8 typeId, uint256 rent) external onlyOwner {
        LotType storage t = _requireType(typeId);
        require(rent > 0, "rent zero");
        t.baseRent = rent;
        emit BaseRentUpdated(typeId, rent);
    }

    function setTreasury(address treasury_) external onlyOwner {
        require(treasury_ != address(0), "zero treasury");
        treasury = treasury_;
        emit TreasuryUpdated(treasury_);
    }

    function setFeeBps(uint256 bps) external onlyOwner {
        require(bps <= MAX_FEE_BPS, "fee too high");
        feeBps = bps;
        emit FeeUpdated(bps);
    }

    function setBaseURI(string calldata uri) external onlyOwner {
        baseURI = uri;
        emit BaseURIUpdated(uri);
    }

    function pause() external onlyOwner {
        require(!paused, "already paused");
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        require(paused, "not paused");
        paused = false;
        emit Unpaused(msg.sender);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "zero address");
        address previous = owner;
        owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }

    // ------------------------------------------------------------------
    // ERC-721
    // ------------------------------------------------------------------
    function balanceOf(address who) external view returns (uint256) {
        require(who != address(0), "zero address");
        return _balances[who];
    }

    /// Dono do lote resolvendo o lazy ownership: varre pra trás até o slot
    /// inicializado (cabeça do lote de mint ou vizinho inicializado numa
    /// transferência). Limitado porque lotes de mint têm no máx. MAX_BATCH.
    function ownerOf(uint256 tokenId) public view returns (address) {
        require(_exists(tokenId), "nonexistent token");
        // tokenId 1 sempre é cabeça de lote, então o loop sempre encontra dono.
        for (uint256 id = tokenId; id >= 1; id--) {
            address slotOwner = _owners[id];
            if (slotOwner != address(0)) return slotOwner;
        }
        revert("nonexistent token"); // inalcançável
    }

    function approve(address to, uint256 tokenId) external whenNotPaused {
        address lotOwner = ownerOf(tokenId);
        require(to != lotOwner, "approve to owner");
        require(msg.sender == lotOwner || _operatorApprovals[lotOwner][msg.sender], "not authorized");
        _tokenApprovals[tokenId] = to;
        emit Approval(lotOwner, to, tokenId);
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        require(_exists(tokenId), "nonexistent token");
        return _tokenApprovals[tokenId];
    }

    function setApprovalForAll(address operator, bool approved) external whenNotPaused {
        require(operator != msg.sender, "approve to self");
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function isApprovedForAll(address who, address operator) external view returns (bool) {
        return _operatorApprovals[who][operator];
    }

    function transferFrom(address from, address to, uint256 tokenId) public whenNotPaused nonReentrant {
        require(_isAuthorized(from, msg.sender, tokenId), "not authorized");
        _transfer(from, to, tokenId);
    }

    function safeTransferFrom(address from, address to, uint256 tokenId) public whenNotPaused nonReentrant {
        require(_isAuthorized(from, msg.sender, tokenId), "not authorized");
        _transfer(from, to, tokenId);
        _checkReceiver(from, to, tokenId, "");
    }

    function safeTransferFrom(address from, address to, uint256 tokenId, bytes calldata data)
        public
        whenNotPaused
        nonReentrant
    {
        require(_isAuthorized(from, msg.sender, tokenId), "not authorized");
        _transfer(from, to, tokenId);
        _checkReceiver(from, to, tokenId, data);
    }

    /// Metadado por tipo: baseURI + casaDoTipo + ".json" (ver topo do arquivo).
    function tokenURI(uint256 tokenId) external view returns (string memory) {
        require(_exists(tokenId), "nonexistent token");
        return string(abi.encodePacked(baseURI, _toString(boardPositionOf(_typeOf(tokenId))), ".json"));
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 // ERC-165
            || interfaceId == 0x80ac58cd // ERC-721
            || interfaceId == 0x5b5e139f; // ERC-721 Metadata
    }

    // ------------------------------------------------------------------
    // Internos
    // ------------------------------------------------------------------
    function _exists(uint256 tokenId) internal view returns (bool) {
        return tokenId >= 1 && tokenId <= _totalMinted;
    }

    function _requireType(uint8 typeId) internal view returns (LotType storage) {
        require(typeId < TYPE_COUNT, "bad type");
        return _types[typeId];
    }

    function _typeOf(uint256 tokenId) internal view returns (uint8) {
        uint256 idx = tokenId - 1;
        uint256 packed = _typePacked[idx / 32];
        return uint8((packed >> ((idx % 32) * 8)) & 0xff);
    }

    function _setType(uint256 tokenId, uint8 typeId) internal {
        uint256 idx = tokenId - 1;
        uint256 slot = idx / 32;
        uint256 shift = (idx % 32) * 8;
        _typePacked[slot] = (_typePacked[slot] & ~(uint256(0xff) << shift)) | (uint256(typeId) << shift);
    }

    function _isAuthorized(address from, address spender, uint256 tokenId) internal view returns (bool) {
        address lotOwner = ownerOf(tokenId);
        require(from == lotOwner, "from not owner");
        return spender == lotOwner || _tokenApprovals[tokenId] == spender
            || _operatorApprovals[lotOwner][spender];
    }

    function _transfer(address from, address to, uint256 tokenId) internal {
        require(to != address(0), "zero address");
        require(ownerOf(tokenId) == from, "from not owner");

        // Transferir fora do marketplace cancela a listagem.
        if (_listings[tokenId].active) {
            address seller = _listings[tokenId].seller;
            delete _listings[tokenId];
            emit ListingCancelled(tokenId, seller);
        }

        // Lazy ownership: inicializa o slot seguinte com o dono anterior,
        // senão os vizinhos do lote passariam a apontar pro novo dono.
        uint256 nextId = tokenId + 1;
        if (nextId <= _totalMinted && _owners[nextId] == address(0)) {
            _owners[nextId] = from;
        }

        delete _tokenApprovals[tokenId];
        _balances[from] -= 1;
        _balances[to] += 1;
        _owners[tokenId] = to;
        emit Transfer(from, to, tokenId);
    }

    /// Puxa LIGHT via transferFrom aceitando retorno bool ou sem retorno.
    /// Com token deflacionário, o destino pode receber menos que `amount`.
    function _pullLight(address from, address to, uint256 amount) internal {
        if (amount == 0) return;
        (bool ok, bytes memory data) = lightToken.call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "LIGHT transfer failed");
    }

    function _checkReceiver(address from, address to, uint256 tokenId, bytes memory data) internal {
        if (to.code.length == 0) return;
        try IERC721ReceiverMinimal(to).onERC721Received(msg.sender, from, tokenId, data) returns (bytes4 retval) {
            require(retval == IERC721ReceiverMinimal.onERC721Received.selector, "receiver rejected");
        } catch {
            revert("receiver rejected");
        }
    }

    function _toString(uint256 value) internal pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits = 0;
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
