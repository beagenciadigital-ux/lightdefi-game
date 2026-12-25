// SPDX-License-Identifier: MIT
// Compilador PINADO em 0.8.39 (último estável da série 0.8, 19/11/2026):
// corrige 9 dos 12 bugs conhecidos que o BscScan aponta no 0.8.28 do
// contrato publicado. Os 3 restantes na lista do 0.8.39 exigem condições
// que este código/settings não têm (ABI coder v1 — usamos o v2 padrão;
// viaIR — compilamos evmasm; padrão incomum do UnusedStoreEliminator sem
// assembly). O 0.9.0 (08/12/2026) é breaking, incompatível com o pragma
// do NFT publicado e ainda lista 2 bugs (correção no 0.9.1, não lançado).
pragma solidity 0.8.39;

/// @title LightDeFiMarketplace — marketplace complementar do LightDeFi Game
/// @notice Contrato standalone, SEM dependências externas (Ownable, Pausable
///         e ReentrancyGuard na mão, mesmo padrão do LightDeFiGame), feito
///         pra vender/comprar/ofertar os NFTs da coleção v1 já publicada
///         SEM trocar o contrato do NFT.
///
///         Modelo NÃO-CUSTODIAL: anunciar não transfere o NFT — ele fica na
///         carteira do vendedor, que precisa aprovar este marketplace no
///         contrato do NFT (approve por token ou setApprovalForAll). Se o
///         vendedor transferir o NFT por fora ou revogar a aprovação, o
///         anúncio fica obsoleto e a compra reverte (sem mover fundos);
///         o novo dono pode relistar por cima (atualiza vendedor/preço) e
///         o vendedor original pode cancelar.
///
///         Divisão de cada venda (compra direta ou oferta aceita), em LIGHT:
///         - platformFeeBps pro treasury (taxa da plataforma/jogo);
///         - royaltyBps pro royaltyReceiver (começa = treasury);
///         - o resto pro vendedor.
///         Cada taxa tem teto de 10% (MAX_FEE_BPS) e a soma teto de 20%
///         (MAX_TOTAL_BPS). As taxas são as vigentes NO MOMENTO da venda
///         (quoteFees mostra a divisão atual). Arredondamento: fee e
///         royalty truncam (floor) e o vendedor fica com o resto, então a
///         soma fecha exatamente no preço.
///
///         Ofertas ficam em ESCROW neste contrato: makeOffer puxa o LIGHT
///         do ofertante, cancelOffer devolve integral e acceptOffer divide
///         o escrow igual à compra direta. Não existe função de saque do
///         dono sobre o escrow alheio. Pause bloqueia list/buy/makeOffer/
///         acceptOffer/payRent, mas NUNCA cancelListing/cancelOffer/
///         convertPending — devolver fundos, desfazer anúncio e converter
///         o pendente do treasury sempre funciona.
///
///         ERC-2981: o NFT v1 não expõe royaltyInfo, então quem expõe é
///         este marketplace (royaltyInfo + supportsInterface 0x2a55205a),
///         apontando pro royaltyReceiver/royaltyBps daqui. Marketplace de
///         terceiros que honre ERC-2981 pode consultar aqui.
///
///         ALUGUEL COM TAXA DO JOGO: payRent(tokenId) aqui lê rentAmount e
///         energyActive do NFT v1, manda (100% - rentFeeBps) em LIGHT
///         DIRETO pra carteira do dono do lote e retém rentFeeBps (padrão
///         5%, teto 20%) como taxa do jogo, convertida pra BNB no mesmo
///         fluxo. O payRent do contrato v1 continua existindo SEM taxa
///         (não dá pra alterar contrato publicado): o jogo/frontend usa
///         este aqui; quem chamar o v1 direto não paga a taxa.
///
///         CONVERSÃO AUTOMÁTICA LIGHT -> BNB: tudo que é do treasury
///         (taxa da plataforma + royalty enquanto royaltyReceiver ==
///         treasury + taxa de aluguel) é convertido NA HORA pra BNB via
///         PancakeSwap V2 (swapExactTokensForETH, path [LIGHT, WBNB],
///         minOut = getAmountsOut x (1 - slippageBps), deadline +300s) e
///         o BNB vai pro treasury. Motivo: a carteira treasury/deploy é
///         WHITELIST do token LIGHT (não paga taxa de transferência do
///         token), então realizar em BNB na hora preserva o valor em vez
///         de acumular LIGHT taxável. Se o swap falhar ou autoConvert
///         estiver desligado, o LIGHT fica retido (pendingTreasuryLight)
///         e NUNCA trava a venda/aluguel do jogador; convertPending()
///         (pública, BNB sempre pro treasury) converte depois. Royalty
///         com royaltyReceiver != treasury vai em LIGHT direto pro
///         receiver (não é dinheiro do treasury).
///
///         LIQUIDEZ OPCIONAL (addToLiquidity, padrão DESLIGADO até o dono
///         aprovar): em vez de BNB puro pro treasury, metade do LIGHT da
///         taxa vira BNB e entra com a outra metade via addLiquidityETH,
///         LP tokens pro treasury. Se falhar, cai pro fluxo normal
///         (BNB pro treasury ou LIGHT retido).
///
///         RESGATE TOTAL (só dono, destino sempre o owner chamador): BNB,
///         LIGHT, qualquer token ou NFT do jogo que estiver no contrato
///         pode ser resgatado pelo saldo inteiro (rescueBNB/rescueTokens/
///         rescueNFT), por decisão expressa do dono. RISCO REGISTRADO:
///         isso inclui até o escrow de ofertas ativas e o
///         pendingTreasuryLight — o dono pode, tecnicamente, retirar
///         fundos em custódia de terceiros. O uso esperado é só pra
///         fundos enviados por engano; totalOfferEscrow e
///         pendingTreasuryLight ficam expostos pra tela do admin mostrar
///         quanto do saldo é custódia antes de qualquer resgate.
///
/// @dev AVISOS:
///      - Transferência direta do NFT fora deste marketplace NÃO paga taxa
///        nem royalty: o ERC-721 v1 não tem como forçar isso (sem hook de
///        transferência cobrando). Taxa só existe em venda por aqui (ou
///        em marketplace terceiro que honre o ERC-2981 daqui).
///      - O LIGHT é deflacionário e pode cobrar taxa de transferência: o
///        destino pode receber menos que o valor nominal. Na compra
///        direta cada parte é puxada direto do comprador (cada destino
///        pode receber menos). No escrow de oferta, o crédito é pelo
///        valor EFETIVAMENTE recebido (saldo antes/depois), então
///        offerOf/acceptOffer/cancelOffer trabalham sobre o escrow real
///        e o contrato nunca fica devendo mais do que recebeu; o
///        reembolso/pagamento de saída também pode chegar menor no
///        destino se o token taxar a saída.
///      - Se o contrato do NFT estiver pausado, as transferências dele
///        revertem e buy/acceptOffer falham junto (cancelamentos daqui
///        continuam funcionando).
///      - Este contrato em si pode NÃO ser whitelist do LIGHT: ao receber
///        a taxa ele pode ser taxado pelo token. Por isso o crédito da
///        taxa é medido por saldo antes/depois (pendingTreasuryLight é o
///        que entrou de verdade) e a conversão trabalha sobre o valor
///        real. Na saída pro par da Pancake, se o token taxar a
///        transferência, swapExactTokensForETH (variante sem suporte a
///        fee-on-transfer) pode reverter ou entregar menos: nesse caso o
///        LIGHT fica retido em pendingTreasuryLight sem travar o jogador,
///        e a saída é whitelistar este contrato no token ou converter
///        depois com convertPending(). O minOut de slippage protege o
///        preço da conversão, não a taxa do token.
///      - setRouter é onlyOwner e existe pra teste (mock) e emergência:
///        em produção o router é o oficial da PancakeSwap V2
///        (PANCAKE_ROUTER). Um router malicioso poderia drenar o
///        pendingTreasuryLight aprovado pra conversão — trocar o router
///        é decisão crítica do dono, registrada em RouterUpdated.
///      - Auditoria recomendada antes de valores altos.

interface IERC20Minimal {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

interface IERC721Minimal {
    function ownerOf(uint256 tokenId) external view returns (address);
    function getApproved(uint256 tokenId) external view returns (address);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function rentAmount(uint256 tokenId) external view returns (uint256);
    function energyActive(uint256 tokenId) external view returns (bool);
}

/// PancakeSwap V2 Router (BNB Chain). Só o que a conversão usa.
interface IPancakeRouter {
    function getAmountsOut(uint256 amountIn, address[] calldata path)
        external
        view
        returns (uint256[] memory amounts);
    function swapExactTokensForETH(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);
    function addLiquidityETH(
        address token,
        uint256 amountTokenDesired,
        uint256 amountTokenMin,
        uint256 amountETHMin,
        address to,
        uint256 deadline
    ) external payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity);
}

contract LightDeFiMarketplace {
    // ------------------------------------------------------------------
    // Constantes
    // ------------------------------------------------------------------
    uint256 public constant MAX_FEE_BPS = 1000; // teto de cada taxa: 10%
    uint256 public constant MAX_TOTAL_BPS = 2000; // teto da soma: 20%
    uint256 public constant MAX_RENT_FEE_BPS = 2000; // teto da taxa de aluguel: 20%
    uint256 public constant MAX_SLIPPAGE_BPS = 2000; // teto do slippage: 20%
    /// PancakeSwap V2 Router oficial na BNB Chain (router padrão).
    address public constant PANCAKE_ROUTER = 0x10ED43C718714eb63d5aA57B78B54704E256024E;
    /// WBNB na BNB Chain (ponta do path LIGHT -> WBNB).
    address public constant WBNB = 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c;
    uint256 private constant MAX_DURATION = 180 days; // anúncio/oferta
    uint256 private constant MAX_PAGE = 100; // teto de página do getActiveListings
    uint256 private constant BPS_DENOMINATOR = 10000;
    uint256 private constant SWAP_DEADLINE = 300; // segundos

    // ------------------------------------------------------------------
    // Estado principal
    // ------------------------------------------------------------------
    address public owner;
    address public immutable nft;
    address public immutable lightToken;
    address public treasury;
    address public royaltyReceiver;
    uint256 public platformFeeBps;
    uint256 public royaltyBps;
    bool public paused;

    // Aluguel + conversão automática LIGHT -> BNB (ver topo do arquivo).
    uint256 public rentFeeBps = 500; // 5% do aluguel pro jogo/treasury
    bool public autoConvert = true; // converter taxa pra BNB na hora
    uint256 public slippageBps = 300; // 3% de tolerância na conversão
    bool public addToLiquidity = false; // DESLIGADO até o dono aprovar
    address public router = PANCAKE_ROUTER; // setRouter: teste/emergência
    /// LIGHT do treasury retido no contrato aguardando conversão
    /// (autoConvert desligado ou swap falhou). Não inclui escrow de ofertas.
    uint256 public pendingTreasuryLight;
    /// Soma do escrow de todas as ofertas ativas. É custódia de terceiros
    /// exposta pra transparência (admin/resgate) — ver risco do resgate
    /// total no topo do arquivo.
    uint256 public totalOfferEscrow;

    struct Listing {
        address seller;
        uint256 price;
        uint256 expiresAt;
        bool active;
    }

    struct Offer {
        uint256 amount; // escrow efetivamente recebido (ver aviso deflacionário)
        uint256 expiresAt;
        bool active;
    }

    mapping(uint256 => Listing) private _listings;
    mapping(uint256 => mapping(address => Offer)) private _offers;

    // Enumeração on-chain dos anúncios ativos (array + índice, swap-pop).
    // Anúncio expirado continua no array até cancelar/vender/relistar —
    // quem lê filtra por expiresAt (e por seller == ownerOf, pra obsoleto).
    uint256[] private _listedTokenIds;
    mapping(uint256 => uint256) private _listingIndexPlusOne; // 0 = fora do array

    // ReentrancyGuard
    uint256 private _reentrancyStatus = 1; // 1 = livre, 2 = dentro de função guardada

    // ------------------------------------------------------------------
    // Eventos (indexáveis: tokenId/vendedor/comprador/ofertante)
    // ------------------------------------------------------------------
    event Listed(uint256 indexed tokenId, address indexed seller, uint256 price, uint256 expiresAt);
    event ListingCancelled(uint256 indexed tokenId, address indexed seller);
    event Sold(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 price,
        uint256 platformFee,
        uint256 royalty
    );
    event OfferMade(uint256 indexed tokenId, address indexed bidder, uint256 amount, uint256 expiresAt);
    event OfferCancelled(uint256 indexed tokenId, address indexed bidder, uint256 amount);
    event OfferAccepted(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed bidder,
        uint256 amount,
        uint256 platformFee,
        uint256 royalty
    );
    event PlatformFeeUpdated(uint256 platformFeeBps);
    event RoyaltyUpdated(uint256 royaltyBps);
    event TreasuryUpdated(address indexed treasury);
    event RoyaltyReceiverUpdated(address indexed royaltyReceiver);
    event RentPaidWithFee(
        uint256 indexed tokenId,
        address indexed payer,
        address indexed lotOwner,
        uint256 amount,
        uint256 ownerAmount,
        uint256 fee,
        uint256 feeBnbOut
    );
    event TreasuryConverted(uint256 lightAmount, uint256 bnbOut);
    event TreasuryLightRetained(uint256 amount, uint256 pendingTotal);
    event LiquidityAdded(uint256 lightAmount, uint256 bnbAmount, uint256 liquidity);
    event RentFeeUpdated(uint256 rentFeeBps);
    event AutoConvertUpdated(bool autoConvert);
    event SlippageUpdated(uint256 slippageBps);
    event AddToLiquidityUpdated(bool addToLiquidity);
    event RouterUpdated(address indexed router);
    event TokensRescued(address indexed token, uint256 amount, address indexed to);
    event BNBRescued(uint256 amount, address indexed to);
    event NFTRescued(uint256 indexed tokenId, address indexed to);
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
    // Constructor
    // ------------------------------------------------------------------
    /// @param nft_ Coleção LightDeFiGame v1 já publicada (não é trocada).
    /// @param lightToken_ LIGHT real (BEP-20, 9 decimais).
    /// @param treasury_ Recebe a taxa da plataforma; royaltyReceiver começa igual.
    /// @param platformFeeBps_ Taxa inicial da plataforma (<= 1000).
    /// @param royaltyBps_ Royalty inicial (<= 1000, soma <= 2000).
    constructor(
        address nft_,
        address lightToken_,
        address treasury_,
        uint256 platformFeeBps_,
        uint256 royaltyBps_
    ) {
        require(nft_ != address(0), "zero nft");
        require(lightToken_ != address(0), "zero token");
        require(treasury_ != address(0), "zero treasury");
        require(platformFeeBps_ <= MAX_FEE_BPS, "fee too high");
        require(royaltyBps_ <= MAX_FEE_BPS, "royalty too high");
        require(platformFeeBps_ + royaltyBps_ <= MAX_TOTAL_BPS, "fees too high");

        owner = msg.sender;
        nft = nft_;
        lightToken = lightToken_;
        treasury = treasury_;
        royaltyReceiver = treasury_;
        platformFeeBps = platformFeeBps_;
        royaltyBps = royaltyBps_;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    /// Recebe BNB do router (swap pra liquidez / reembolso de
    /// addLiquidityETH). BNB parado aqui é varrido pro treasury na
    /// próxima conversão com liquidez ou no convertPending().
    receive() external payable {}

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------
    function listingOf(uint256 tokenId)
        external
        view
        returns (address seller, uint256 price, uint256 expiresAt, bool active)
    {
        Listing storage listing = _listings[tokenId];
        return (listing.seller, listing.price, listing.expiresAt, listing.active);
    }

    function offerOf(uint256 tokenId, address bidder)
        external
        view
        returns (uint256 amount, uint256 expiresAt, bool active)
    {
        Offer storage offer = _offers[tokenId][bidder];
        return (offer.amount, offer.expiresAt, offer.active);
    }

    /// Anúncios ativos paginados, direto do array on-chain. Expirados podem
    /// aparecer (expiresAt no passado) — o frontend filtra. `total` é o
    /// tamanho do array. `limit` é limitado a 100 por página.
    function getActiveListings(uint256 offset, uint256 limit)
        external
        view
        returns (
            uint256[] memory tokenIds,
            address[] memory sellers,
            uint256[] memory prices,
            uint256[] memory expiresAts,
            uint256 total
        )
    {
        total = _listedTokenIds.length;
        if (limit > MAX_PAGE) limit = MAX_PAGE;
        if (limit == 0 || offset >= total) {
            return (new uint256[](0), new address[](0), new uint256[](0), new uint256[](0), total);
        }
        uint256 pageSize = total - offset;
        if (pageSize > limit) pageSize = limit;
        tokenIds = new uint256[](pageSize);
        sellers = new address[](pageSize);
        prices = new uint256[](pageSize);
        expiresAts = new uint256[](pageSize);
        for (uint256 i = 0; i < pageSize; i++) {
            uint256 tokenId = _listedTokenIds[offset + i];
            Listing storage listing = _listings[tokenId];
            tokenIds[i] = tokenId;
            sellers[i] = listing.seller;
            prices[i] = listing.price;
            expiresAts[i] = listing.expiresAt;
        }
        return (tokenIds, sellers, prices, expiresAts, total);
    }

    /// Divisão atual de um preço: taxa da plataforma, royalty e vendedor.
    function quoteFees(uint256 price)
        public
        view
        returns (uint256 platformFee, uint256 royalty, uint256 sellerAmount)
    {
        platformFee = (price * platformFeeBps) / BPS_DENOMINATOR;
        royalty = (price * royaltyBps) / BPS_DENOMINATOR;
        sellerAmount = price - platformFee - royalty;
    }

    /// ERC-2981: royalty da coleção (o NFT v1 não expõe; expomos aqui).
    /// Vale pra qualquer tokenId da coleção — royalty é da coleção, não
    /// por lote — então não valida existência.
    function royaltyInfo(uint256 tokenId, uint256 salePrice)
        external
        view
        returns (address receiver, uint256 royaltyAmount)
    {
        tokenId; // royalty da coleção: independe do lote (ver acima)
        return (royaltyReceiver, (salePrice * royaltyBps) / BPS_DENOMINATOR);
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 // ERC-165
            || interfaceId == 0x2a55205a; // ERC-2981
    }

    // ------------------------------------------------------------------
    // Anúncio / compra direta (não-custodial)
    // ------------------------------------------------------------------
    /// Anuncia (ou relista: atualiza preço/expiração/vendedor) sem custodiar
    /// o NFT. Exige marketplace aprovado no NFT (approve ou operator).
    function list(uint256 tokenId, uint256 price, uint256 durationSeconds)
        external
        whenNotPaused
        nonReentrant
    {
        require(IERC721Minimal(nft).ownerOf(tokenId) == msg.sender, "not token owner");
        require(price > 0, "price zero");
        require(durationSeconds > 0 && durationSeconds <= MAX_DURATION, "bad duration");
        require(_isApproved(msg.sender, tokenId), "marketplace not approved");

        uint256 expiresAt = block.timestamp + durationSeconds;
        if (!_listings[tokenId].active) {
            _listingIndexPlusOne[tokenId] = _listedTokenIds.length + 1;
            _listedTokenIds.push(tokenId);
        }
        _listings[tokenId] = Listing({seller: msg.sender, price: price, expiresAt: expiresAt, active: true});
        emit Listed(tokenId, msg.sender, price, expiresAt);
    }

    /// Cancela o anúncio. Funciona mesmo pausado.
    function cancelListing(uint256 tokenId) external nonReentrant {
        Listing storage listing = _listings[tokenId];
        require(listing.active, "not listed");
        require(listing.seller == msg.sender, "not seller");
        _removeListing(tokenId);
        emit ListingCancelled(tokenId, msg.sender);
    }

    /// Compra pelo preço anunciado: divide o LIGHT (vendedor direto;
    /// royalty direto se royaltyReceiver != treasury; parte do treasury
    /// retida e convertida pra BNB no mesmo fluxo, sem travar a venda se
    /// o swap falhar), transfere o NFT vendedor -> comprador (safe:
    /// contrato comprador precisa aceitar ERC-721) e limpa o anúncio.
    /// Comprador aprova o LIGHT antes (allowance do preço inteiro).
    function buy(uint256 tokenId) external whenNotPaused nonReentrant {
        Listing storage listing = _listings[tokenId];
        require(listing.active, "not listed");
        require(listing.expiresAt > block.timestamp, "listing expired");
        address seller = listing.seller;
        uint256 price = listing.price;
        require(msg.sender != seller, "seller cannot buy");
        require(IERC721Minimal(nft).ownerOf(tokenId) == seller, "seller no longer owns");
        require(_isApproved(seller, tokenId), "marketplace not approved");
        (uint256 platformFee, uint256 royalty, uint256 sellerAmount) = quoteFees(price);

        // Efeitos antes das chamadas externas.
        _removeListing(tokenId);

        uint256 treasuryLight = _pullTreasuryLight(msg.sender, platformFee, royalty);
        if (royaltyReceiver != treasury) _pullLight(msg.sender, royaltyReceiver, royalty);
        _pullLight(msg.sender, seller, sellerAmount);
        IERC721Minimal(nft).safeTransferFrom(seller, msg.sender, tokenId);
        emit Sold(tokenId, seller, msg.sender, price, platformFee, royalty);
        _processTreasuryLight(treasuryLight);
    }

    // ------------------------------------------------------------------
    // Ofertas com escrow
    // ------------------------------------------------------------------
    /// Faz oferta com escrow: puxa `amount` em LIGHT pro contrato (aprovar
    /// antes). Uma oferta ativa por ofertante/token: se já tem ativa não
    /// expirada, reverte; se a anterior expirou, ela é reembolsada na
    /// mesma transação e substituída. O crédito é o valor efetivamente
    /// recebido (token deflacionário pode entregar menos — ver topo).
    function makeOffer(uint256 tokenId, uint256 amount, uint256 durationSeconds)
        external
        whenNotPaused
        nonReentrant
    {
        require(amount > 0, "amount zero");
        require(durationSeconds > 0 && durationSeconds <= MAX_DURATION, "bad duration");
        require(IERC721Minimal(nft).ownerOf(tokenId) != msg.sender, "cannot offer on own token");

        Offer storage existing = _offers[tokenId][msg.sender];
        uint256 refundAmount = 0;
        if (existing.active) {
            require(existing.expiresAt <= block.timestamp, "offer already active");
            refundAmount = existing.amount;
            delete _offers[tokenId][msg.sender];
            totalOfferEscrow -= refundAmount;
        }

        // Reembolso da expirada ANTES de puxar a nova: o ofertante pode
        // reusar os fundos. Se o pull falhar, a tx inteira reverte e o
        // reembolso é desfeito junto (atomicidade) — nada se perde.
        if (refundAmount > 0) {
            _sendLight(msg.sender, refundAmount);
            emit OfferCancelled(tokenId, msg.sender, refundAmount);
        }

        uint256 received = _pullLightEscrow(msg.sender, amount);
        uint256 expiresAt = block.timestamp + durationSeconds;
        _offers[tokenId][msg.sender] = Offer({amount: received, expiresAt: expiresAt, active: true});
        totalOfferEscrow += received;
        emit OfferMade(tokenId, msg.sender, received, expiresAt);
    }

    /// Cancela a própria oferta e recebe o escrow integral de volta.
    /// Funciona mesmo pausado e mesmo expirada.
    function cancelOffer(uint256 tokenId) external nonReentrant {
        Offer storage offer = _offers[tokenId][msg.sender];
        require(offer.active, "no active offer");
        uint256 amount = offer.amount;
        delete _offers[tokenId][msg.sender];
        totalOfferEscrow -= amount;
        _sendLight(msg.sender, amount);
        emit OfferCancelled(tokenId, msg.sender, amount);
    }

    /// Dono atual aceita a oferta: divide o escrow (vendedor direto;
    /// royalty direto se royaltyReceiver != treasury; parte do treasury
    /// fica retida do escrow e é convertida pra BNB no mesmo fluxo, sem
    /// travar a venda se o swap falhar), transfere o NFT dono ->
    /// ofertante (safe) e limpa anúncio e oferta. Exige marketplace
    /// aprovado no NFT, igual ao anúncio.
    function acceptOffer(uint256 tokenId, address bidder) external whenNotPaused nonReentrant {
        require(IERC721Minimal(nft).ownerOf(tokenId) == msg.sender, "not token owner");
        require(bidder != msg.sender, "cannot accept own offer");
        Offer storage offer = _offers[tokenId][bidder];
        require(offer.active, "no active offer");
        require(offer.expiresAt > block.timestamp, "offer expired");
        require(_isApproved(msg.sender, tokenId), "marketplace not approved");
        uint256 amount = offer.amount;
        (uint256 platformFee, uint256 royalty, uint256 sellerAmount) = quoteFees(amount);

        // Efeitos antes das chamadas externas. A parte do treasury já está
        // no contrato (escrow): só muda de bolso, de escrow pra pendente.
        delete _offers[tokenId][bidder];
        totalOfferEscrow -= amount;
        if (_listings[tokenId].active) _removeListing(tokenId);
        uint256 treasuryLight = platformFee + (royaltyReceiver == treasury ? royalty : 0);
        pendingTreasuryLight += treasuryLight;

        if (royaltyReceiver != treasury) _sendLight(royaltyReceiver, royalty);
        _sendLight(msg.sender, sellerAmount);
        IERC721Minimal(nft).safeTransferFrom(msg.sender, bidder, tokenId);
        emit OfferAccepted(tokenId, msg.sender, bidder, amount, platformFee, royalty);
        _processTreasuryLight(treasuryLight);
    }

    // ------------------------------------------------------------------
    // Aluguel com taxa do jogo + conversão LIGHT -> BNB
    // ------------------------------------------------------------------
    /// Paga o aluguel do lote: (100% - rentFeeBps) em LIGHT DIRETO pra
    /// carteira do dono do lote e rentFeeBps de taxa do jogo retida e
    /// convertida pra BNB pro treasury no mesmo fluxo (se a conversão
    /// falhar ou autoConvert estiver desligado, a taxa fica em
    /// pendingTreasuryLight e o aluguel vale do mesmo jeito). Exige
    /// energia ativa no NFT v1. Pagador aprova o LIGHT antes (allowance
    /// do aluguel inteiro). O payRent do v1 segue existindo sem taxa —
    /// o jogo usa este aqui.
    function payRent(uint256 tokenId) external whenNotPaused nonReentrant {
        address lotOwner = IERC721Minimal(nft).ownerOf(tokenId);
        require(msg.sender != lotOwner, "owner cannot pay rent");
        require(IERC721Minimal(nft).energyActive(tokenId), "energy inactive");
        uint256 amount = IERC721Minimal(nft).rentAmount(tokenId);
        require(amount > 0, "rent zero");
        uint256 fee = (amount * rentFeeBps) / BPS_DENOMINATOR;
        uint256 ownerAmount = amount - fee;

        _pullLight(msg.sender, lotOwner, ownerAmount);
        uint256 treasuryLight = fee == 0 ? 0 : _pullLightEscrow(msg.sender, fee);
        pendingTreasuryLight += treasuryLight;
        uint256 feeBnbOut = _processTreasuryLight(treasuryLight);
        emit RentPaidWithFee(tokenId, msg.sender, lotOwner, amount, ownerAmount, fee, feeBnbOut);
    }

    /// Converte o LIGHT do treasury retido (pendingTreasuryLight) pra BNB
    /// pro treasury — ou pra liquidez, se addToLiquidity estiver ligado.
    /// Qualquer um pode chamar; o BNB/LP vai sempre pro treasury. Reverte
    /// se não há nada pendente ou se a conversão não progredir (swap
    /// falhando): o pendente continua retido pra tentar depois.
    /// @return bnbOut BNB entregue ao treasury (0 se foi tudo pra liquidez).
    function convertPending() external nonReentrant returns (uint256 bnbOut) {
        uint256 amount = pendingTreasuryLight;
        require(amount > 0, "nothing pending");
        bnbOut = _attemptConvert(amount);
        require(pendingTreasuryLight < amount || bnbOut > 0, "conversion failed");
        bnbOut += _sweepBnbToTreasury();
    }

    // ------------------------------------------------------------------
    // Resgate total (onlyOwner, destino = owner chamador)
    // Decisão expressa do dono: saldo inteiro resgatável, sem trava de
    // custódia. Risco: inclui escrow de ofertas ativas e
    // pendingTreasuryLight — usar só pra fundos enviados por engano e
    // conferir totalOfferEscrow/pendingTreasuryLight antes (ver topo).
    // ------------------------------------------------------------------
    /// Saldo integral de LIGHT no contrato (inclui escrow + pendente).
    function rescuableLight() external view returns (uint256) {
        return IERC20Minimal(lightToken).balanceOf(address(this));
    }

    /// Saldo integral de BNB no contrato (conversão manda direto pro
    /// treasury, então BNB aqui é excedente/enviado por engano).
    function rescuableBNB() external view returns (uint256) {
        return address(this).balance;
    }

    /// Resgata qualquer ERC-20/BEP-20 do contrato pro owner, até o saldo
    /// inteiro (inclusive LIGHT em escrow/pendente — ver risco acima).
    function rescueTokens(address token, uint256 amount) external onlyOwner nonReentrant {
        require(token != address(0), "zero token");
        require(amount > 0, "amount zero");
        _sendToken(token, msg.sender, amount);
        emit TokensRescued(token, amount, msg.sender);
    }

    /// Resgata BNB do contrato pro owner, até o saldo inteiro.
    function rescueBNB(uint256 amount) external onlyOwner nonReentrant {
        require(amount > 0, "amount zero");
        require(amount <= address(this).balance, "insufficient BNB");
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok, "BNB rescue failed");
        emit BNBRescued(amount, msg.sender);
    }

    /// Resgata NFT do jogo que estiver no contrato (enviado por engano)
    /// pro owner. Se houver anúncio ativo do token, o anúncio é limpo
    /// junto pra não ficar obsoleto na enumeração.
    function rescueNFT(uint256 tokenId) external onlyOwner nonReentrant {
        require(IERC721Minimal(nft).ownerOf(tokenId) == address(this), "nft not in contract");
        if (_listings[tokenId].active) _removeListing(tokenId);
        IERC721Minimal(nft).safeTransferFrom(address(this), msg.sender, tokenId);
        emit NFTRescued(tokenId, msg.sender);
    }

    // ------------------------------------------------------------------
    // Admin (onlyOwner) — funciona mesmo pausado.
    // Sem saque sobre escrow alheio: o dono só configura taxas/destinos.
    // ------------------------------------------------------------------
    function setPlatformFeeBps(uint256 bps) external onlyOwner {
        require(bps <= MAX_FEE_BPS, "fee too high");
        require(bps + royaltyBps <= MAX_TOTAL_BPS, "fees too high");
        platformFeeBps = bps;
        emit PlatformFeeUpdated(bps);
    }

    function setRoyaltyBps(uint256 bps) external onlyOwner {
        require(bps <= MAX_FEE_BPS, "royalty too high");
        require(platformFeeBps + bps <= MAX_TOTAL_BPS, "fees too high");
        royaltyBps = bps;
        emit RoyaltyUpdated(bps);
    }

    function setTreasury(address treasury_) external onlyOwner {
        require(treasury_ != address(0), "zero treasury");
        treasury = treasury_;
        emit TreasuryUpdated(treasury_);
    }

    function setRoyaltyReceiver(address royaltyReceiver_) external onlyOwner {
        require(royaltyReceiver_ != address(0), "zero royalty receiver");
        royaltyReceiver = royaltyReceiver_;
        emit RoyaltyReceiverUpdated(royaltyReceiver_);
    }

    function setRentFeeBps(uint256 bps) external onlyOwner {
        require(bps <= MAX_RENT_FEE_BPS, "rent fee too high");
        rentFeeBps = bps;
        emit RentFeeUpdated(bps);
    }

    function setAutoConvert(bool autoConvert_) external onlyOwner {
        autoConvert = autoConvert_;
        emit AutoConvertUpdated(autoConvert_);
    }

    function setSlippageBps(uint256 bps) external onlyOwner {
        require(bps <= MAX_SLIPPAGE_BPS, "slippage too high");
        slippageBps = bps;
        emit SlippageUpdated(bps);
    }

    /// Liquidez é opt-in do dono: padrão desligado (BNB puro pro treasury).
    function setAddToLiquidity(bool addToLiquidity_) external onlyOwner {
        addToLiquidity = addToLiquidity_;
        emit AddToLiquidityUpdated(addToLiquidity_);
    }

    /// Trocar o router é crítico (router malicioso drena o pendente
    /// aprovado): só dono, com evento. Produção = PANCAKE_ROUTER oficial;
    /// uso esperado é mock em teste e emergência.
    function setRouter(address router_) external onlyOwner {
        require(router_ != address(0), "zero router");
        router = router_;
        emit RouterUpdated(router_);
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
    // Internos
    // ------------------------------------------------------------------
    function _isApproved(address tokenOwner, uint256 tokenId) internal view returns (bool) {
        IERC721Minimal nftContract = IERC721Minimal(nft);
        return nftContract.getApproved(tokenId) == address(this)
            || nftContract.isApprovedForAll(tokenOwner, address(this));
    }

    /// Remove o anúncio do mapping e do array de enumeração (swap-pop).
    function _removeListing(uint256 tokenId) internal {
        uint256 indexPlusOne = _listingIndexPlusOne[tokenId];
        if (indexPlusOne != 0) {
            uint256 index = indexPlusOne - 1;
            uint256 lastIndex = _listedTokenIds.length - 1;
            if (index != lastIndex) {
                uint256 moved = _listedTokenIds[lastIndex];
                _listedTokenIds[index] = moved;
                _listingIndexPlusOne[moved] = index + 1;
            }
            _listedTokenIds.pop();
            delete _listingIndexPlusOne[tokenId];
        }
        delete _listings[tokenId];
    }

    /// Puxa LIGHT via transferFrom aceitando retorno bool ou sem retorno
    /// (mesmo padrão _pullLight do jogo). Com token deflacionário, o
    /// destino pode receber menos que `amount`.
    function _pullLight(address from, address to, uint256 amount) internal {
        if (amount == 0) return;
        (bool ok, bytes memory data) = lightToken.call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "LIGHT transfer failed");
    }

    /// Manda LIGHT do escrow via transfer, aceitando bool ou sem retorno.
    function _sendLight(address to, uint256 amount) internal {
        _sendToken(lightToken, to, amount);
    }

    /// Manda qualquer ERC-20 via transfer, aceitando bool ou sem retorno.
    function _sendToken(address token, address to, uint256 amount) internal {
        if (amount == 0) return;
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "token transfer failed");
    }

    /// Puxa a parte do treasury de uma venda (taxa da plataforma + royalty
    /// se royaltyReceiver == treasury) pra dentro do contrato, creditando
    /// pendingTreasuryLight pelo efetivamente recebido (saldo antes/depois:
    /// o contrato pode ser taxado pelo token ao receber). Devolve o
    /// creditado, pra converter em seguida com _processTreasuryLight.
    function _pullTreasuryLight(address from, uint256 platformFee, uint256 royalty)
        internal
        returns (uint256 received)
    {
        uint256 nominal = platformFee + (royaltyReceiver == treasury ? royalty : 0);
        if (nominal == 0) return 0;
        received = _pullLightEscrow(from, nominal);
        pendingTreasuryLight += received;
    }

    /// Converte a parte do treasury recém-creditada, se autoConvert
    /// estiver ligado. NUNCA reverte por falha de swap: o que não
    /// converter fica em pendingTreasuryLight (evento TreasuryLightRetained)
    /// pra convertPending() depois. Devolve o BNB entregue ao treasury.
    /// Só chamar de função nonReentrant (faz chamadas externas ao router).
    function _processTreasuryLight(uint256 amount) internal returns (uint256 bnbOut) {
        if (amount == 0) return 0;
        if (!autoConvert) {
            emit TreasuryLightRetained(amount, pendingTreasuryLight);
            return 0;
        }
        uint256 pendingBefore = pendingTreasuryLight;
        bnbOut = _attemptConvert(amount);
        uint256 unconvertedFloor = pendingBefore - amount;
        if (pendingTreasuryLight > unconvertedFloor) {
            emit TreasuryLightRetained(pendingTreasuryLight - unconvertedFloor, pendingTreasuryLight);
        }
    }

    /// Tenta converter `amount` do pendente (amount <= pendingTreasuryLight):
    /// liquidez se addToLiquidity, senão swap direto pra BNB no treasury.
    /// Falha de swap não reverte — pendente fica como estava (ou parcial,
    /// no caminho de liquidez) e o retorno é o BNB entregue ao treasury.
    function _attemptConvert(uint256 amount) internal returns (uint256 bnbOut) {
        if (amount == 0) return 0;
        if (addToLiquidity) return _convertViaLiquidity(amount);
        (bool ok, uint256 out) = _swapLightForBnb(amount, treasury);
        if (!ok) return 0;
        pendingTreasuryLight -= amount;
        emit TreasuryConverted(amount, out);
        return out;
    }

    /// Caminho de liquidez: metade do LIGHT vira BNB (pro contrato), a
    /// outra metade + esse BNB entram via addLiquidityETH com LP pro
    /// treasury. Se qualquer etapa falhar, cai pro fluxo normal: BNB já
    /// obtido vai pro treasury e o LIGHT restante tenta swap direto;
    /// o que nem assim converter fica pendente.
    function _convertViaLiquidity(uint256 amount) internal returns (uint256 bnbOut) {
        if (amount < 2) {
            // Poeira: não dá pra dividir — swap direto.
            (bool ok, uint256 out) = _swapLightForBnb(amount, treasury);
            if (!ok) return 0;
            pendingTreasuryLight -= amount;
            emit TreasuryConverted(amount, out);
            return out;
        }
        uint256 half = amount / 2;
        uint256 tokenSide = amount - half;
        uint256 bnbBefore = address(this).balance;
        (bool swapOk,) = _swapLightForBnb(half, address(this));
        if (!swapOk) return 0; // nada consumido, pendente intacto
        pendingTreasuryLight -= half;
        uint256 bnbReceived = address(this).balance - bnbBefore;

        bool liquidityOk = false;
        uint256 consumed = 0;
        uint256 amountETH = 0;
        uint256 liquidity = 0;
        if (bnbReceived > 0 && _approveLight(router, tokenSide)) {
            uint256 tokenBefore = IERC20Minimal(lightToken).balanceOf(address(this));
            try IPancakeRouter(router).addLiquidityETH{value: bnbReceived}(
                lightToken,
                tokenSide,
                (tokenSide * (BPS_DENOMINATOR - slippageBps)) / BPS_DENOMINATOR,
                (bnbReceived * (BPS_DENOMINATOR - slippageBps)) / BPS_DENOMINATOR,
                treasury,
                block.timestamp + SWAP_DEADLINE
            ) returns (uint256, uint256 amountETH_, uint256 liquidity_) {
                liquidityOk = true;
                amountETH = amountETH_;
                liquidity = liquidity_;
                uint256 tokenAfter = IERC20Minimal(lightToken).balanceOf(address(this));
                consumed = tokenBefore > tokenAfter ? tokenBefore - tokenAfter : 0;
                if (consumed > tokenSide) consumed = tokenSide;
            } catch {}
            _approveLight(router, 0); // não deixar aprovação aberta pro router
        }
        if (liquidityOk) {
            pendingTreasuryLight -= consumed;
            emit LiquidityAdded(consumed, amountETH, liquidity);
            // Reembolso de BNB não usado pelo router vai pro treasury.
            return _sweepBnbToTreasury();
        }

        // Fallback normal: BNB da metade pro treasury + swap do resto.
        bnbOut = _sweepBnbToTreasury();
        (bool swap2Ok, uint256 out2) = _swapLightForBnb(tokenSide, treasury);
        if (swap2Ok) {
            pendingTreasuryLight -= tokenSide;
            emit TreasuryConverted(amount, bnbOut + out2);
            return bnbOut + out2;
        }
        if (bnbOut > 0) emit TreasuryConverted(half, bnbOut);
        return bnbOut;
    }

    /// Swap LIGHT -> BNB via router, minOut = getAmountsOut x
    /// (1 - slippageBps), deadline +300s. Não reverte: devolve (false, 0)
    /// se quote/approve/swap falhar, pra conversão nunca travar o jogador.
    function _swapLightForBnb(uint256 amountIn, address to) internal returns (bool ok, uint256 bnbOut) {
        if (amountIn == 0) return (true, 0);
        address[] memory path = new address[](2);
        path[0] = lightToken;
        path[1] = WBNB;
        uint256 amountOutMin = 0;
        try IPancakeRouter(router).getAmountsOut(amountIn, path) returns (uint256[] memory amounts) {
            if (amounts.length < 2 || amounts[1] == 0) return (false, 0);
            amountOutMin = (amounts[1] * (BPS_DENOMINATOR - slippageBps)) / BPS_DENOMINATOR;
        } catch {
            return (false, 0);
        }
        if (!_approveLight(router, amountIn)) return (false, 0);
        try IPancakeRouter(router).swapExactTokensForETH(
            amountIn, amountOutMin, path, to, block.timestamp + SWAP_DEADLINE
        ) returns (uint256[] memory amounts) {
            return (true, amounts.length >= 2 ? amounts[amounts.length - 1] : 0);
        } catch {
            _approveLight(router, 0); // não deixar aprovação aberta pro router
            return (false, 0);
        }
    }

    /// Approve do LIGHT aceitando retorno bool ou sem retorno, sem reverter
    /// (falha vira false e a conversão fica pendente).
    function _approveLight(address spender, uint256 amount) internal returns (bool) {
        (bool ok, bytes memory data) = lightToken.call(
            abi.encodeWithSelector(IERC20Minimal.approve.selector, spender, amount)
        );
        if (!ok) return false;
        if (data.length == 0) return true;
        if (data.length < 32) return false;
        return abi.decode(data, (bool));
    }

    /// Manda o BNB parado no contrato pro treasury. Se o treasury recusar
    /// BNB, devolve 0 e o BNB fica aqui pra próxima tentativa.
    function _sweepBnbToTreasury() internal returns (uint256 sent) {
        uint256 balance = address(this).balance;
        if (balance == 0) return 0;
        (bool ok,) = treasury.call{value: balance}("");
        return ok ? balance : 0;
    }

    /// Puxa LIGHT pro escrow e devolve o efetivamente recebido (saldo
    /// antes/depois): se o token deflacionário taxar a transferência, o
    /// crédito é o que entrou, e o contrato nunca deve mais que o escrow.
    function _pullLightEscrow(address from, uint256 amount) internal returns (uint256 received) {
        uint256 balanceBefore = IERC20Minimal(lightToken).balanceOf(address(this));
        _pullLight(from, address(this), amount);
        uint256 balanceAfter = IERC20Minimal(lightToken).balanceOf(address(this));
        require(balanceAfter > balanceBefore, "LIGHT transfer failed");
        received = balanceAfter - balanceBefore;
    }
}
