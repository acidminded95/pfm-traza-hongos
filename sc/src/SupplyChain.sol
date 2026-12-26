// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SupplyChain: tokens de trazabilidad para la cadena de los hongos
/// @notice Implementa al pie de la letra la interfaz del README «Supply Chain Tracker» del curso
///         (enums, structs, mappings, eventos y funciones con sus nombres) y añade, sin cambiar nada
///         de lo anterior: lotes derivados con balance de masas, roles Authority y Auditor, y alertas
///         sanitarias que alcanzan a todos los productos derivados de un lote.
/// @dev Flujo obligatorio: Producer (proveedor de insumos) -> Factory (granja y planta)
///      -> Retailer (distribuidor) -> Consumer (restaurante o cliente).
///      La cantidad de una transferencia queda bloqueada al pedirla y se devuelve si se rechaza,
///      así dos transferencias pendientes no pueden gastar el mismo saldo.
contract SupplyChain {
    // ------------------------------------------------------------------ tipos del README

    enum UserStatus { Pending, Approved, Rejected, Canceled }
    enum TransferStatus { Pending, Accepted, Rejected }

    struct Token {
        uint256 id;
        address creator;
        string name;
        uint256 totalSupply;
        string features; // JSON string
        uint256 parentId;
        uint256 dateCreated;
        mapping(address => uint256) balance;
    }

    struct Transfer {
        uint256 id;
        address from;
        address to;
        uint256 tokenId;
        uint256 dateCreated;
        uint256 amount;
        TransferStatus status;
    }

    struct User {
        uint256 id;
        address userAddress;
        string role;
        UserStatus status;
    }

    /// @notice Copia de `Token` sin el mapping, que Solidity no puede devolver.
    struct TokenView {
        uint256 id;
        address creator;
        string name;
        uint256 totalSupply;
        string features;
        uint256 parentId;
        uint256 dateCreated;
    }

    /// @notice Alerta sanitaria emitida por una autoridad sobre un lote.
    struct Recall {
        bool active;
        address authority;
        uint256 date;
        string reason;
    }

    // ------------------------------------------------------------------ estado del README

    address public admin;
    uint256 public nextTokenId = 1;
    uint256 public nextTransferId = 1;
    uint256 public nextUserId = 1;
    mapping(uint256 => Token) public tokens;
    mapping(uint256 => Transfer) public transfers;
    mapping(uint256 => User) public users;
    mapping(address => uint256) public addressToUserId;

    // ------------------------------------------------------------------ estado añadido

    /// @notice Contrato `FoodTraceability` autorizado a crear lotes en nombre de un productor.
    address public traceModule;
    mapping(uint256 => uint256[]) private _parentIds;
    mapping(uint256 => uint256[]) private _parentAmounts;
    mapping(uint256 => uint256[]) private _childIds;
    /// @dev Pasos que cuesta recorrer la genealogía entera de un lote (él mismo más cada camino a un
    ///      antecesor). Se acota al crear el lote para que `recallSource` nunca se quede a medias.
    mapping(uint256 => uint256) private _lineage;
    mapping(uint256 => Recall) private _recalls;
    mapping(address => uint256[]) private _userTokens;
    mapping(address => mapping(uint256 => bool)) private _hasToken;
    mapping(address => uint256[]) private _userTransfers;
    uint256 public pendingUsers;

    uint256 private constant MAX_PARENTS = 16;
    uint256 private constant MAX_WALK = 128;

    bytes32 private constant PRODUCER = keccak256("Producer");
    bytes32 private constant FACTORY = keccak256("Factory");
    bytes32 private constant RETAILER = keccak256("Retailer");
    bytes32 private constant CONSUMER = keccak256("Consumer");
    bytes32 private constant AUTHORITY = keccak256("Authority");
    bytes32 private constant AUDITOR = keccak256("Auditor");

    // ------------------------------------------------------------------ eventos del README

    event TokenCreated(uint256 indexed tokenId, address indexed creator, string name, uint256 totalSupply);
    event TransferRequested(uint256 indexed transferId, address indexed from, address indexed to, uint256 tokenId, uint256 amount);
    event TransferAccepted(uint256 indexed transferId);
    event TransferRejected(uint256 indexed transferId);
    event UserRoleRequested(address indexed user, string role);
    event UserStatusChanged(address indexed user, UserStatus status);

    // ------------------------------------------------------------------ eventos añadidos

    /// @notice Un lote derivado consumió materia prima de sus padres.
    event InputsConsumed(uint256 indexed tokenId, uint256[] parentIds, uint256[] amounts);
    event RecallIssued(uint256 indexed tokenId, address indexed authority, string reason);
    event RecallLifted(uint256 indexed tokenId, address indexed authority);
    event TraceModuleSet(address indexed module);

    // ------------------------------------------------------------------ errores

    error NotAdmin();
    error NotApproved();
    error InvalidRole();
    error AlreadyRegistered();
    error UserNotFound();
    error RoleCannotCreate();
    error InvalidParent();
    error ZeroAmount();
    error EmptyName();
    error TokenNotFound();
    error TransferNotFound();
    error InsufficientBalance();
    error InvalidRecipient();
    error InvalidRoleTransfer();
    error NotRecipient();
    error TransferNotPending();
    error NotModule();
    error TokenRecalled();
    error LengthMismatch();
    error LineageTooLarge();
    error NotAuthority();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyApproved() {
        if (!_isApproved(msg.sender)) revert NotApproved();
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ================================================================== usuarios

    /// @notice Pide un rol. Queda en Pending hasta que el admin lo apruebe.
    /// @dev Roles válidos: Producer, Factory, Retailer, Consumer, Authority, Auditor.
    ///      Se puede volver a pedir tras un rechazo o una cancelación.
    /// @param role Nombre exacto del rol.
    function requestUserRole(string memory role) public {
        if (msg.sender == admin) revert InvalidRole();
        if (!_validRole(keccak256(bytes(role)))) revert InvalidRole();
        uint256 uid = addressToUserId[msg.sender];
        if (uid == 0) {
            uid = nextUserId++;
            addressToUserId[msg.sender] = uid;
            users[uid] = User(uid, msg.sender, role, UserStatus.Pending);
        } else {
            User storage u = users[uid];
            if (u.status == UserStatus.Pending || u.status == UserStatus.Approved) revert AlreadyRegistered();
            u.role = role;
            u.status = UserStatus.Pending;
        }
        pendingUsers++;
        emit UserRoleRequested(msg.sender, role);
    }

    /// @notice El admin aprueba, rechaza o cancela a un usuario.
    function changeStatusUser(address userAddress, UserStatus newStatus) public onlyAdmin {
        uint256 uid = addressToUserId[userAddress];
        if (uid == 0) revert UserNotFound();
        User storage u = users[uid];
        if (u.status == UserStatus.Pending && newStatus != UserStatus.Pending) pendingUsers--;
        else if (u.status != UserStatus.Pending && newStatus == UserStatus.Pending) pendingUsers++;
        u.status = newStatus;
        emit UserStatusChanged(userAddress, newStatus);
    }

    /// @notice Datos de un usuario; id 0 si no está registrado.
    function getUserInfo(address userAddress) public view returns (User memory) {
        return users[addressToUserId[userAddress]];
    }

    /// @notice true si la dirección es el admin (la cuenta que desplegó el contrato).
    function isAdmin(address userAddress) public view returns (bool) {
        return userAddress == admin;
    }

    // ================================================================== tokens

    /// @notice Crea un token. Producer crea materias primas (parentId 0); Factory y Retailer
    ///         crean productos que derivan de un token que poseen.
    /// @dev No descuenta saldo del padre, como en el esqueleto. Para el balance de masas usar
    ///      `createDerivedToken`.
    /// @param features JSON con las características del producto.
    function createToken(string memory name, uint256 totalSupply, string memory features, uint256 parentId) public onlyApproved {
        bytes32 r = _roleOf(msg.sender);
        if (parentId == 0) {
            if (r != PRODUCER) revert InvalidParent();
        } else {
            if (r != FACTORY && r != RETAILER) revert RoleCannotCreate();
            _checkParent(parentId, msg.sender);
        }
        uint256 id = _mint(msg.sender, name, totalSupply, features, parentId);
        if (parentId != 0) {
            _parentIds[id].push(parentId);
            _parentAmounts[id].push(0);
            _childIds[parentId].push(id);
            _setLineage(id);
        }
    }

    /// @notice Crea un lote derivado consumiendo cantidades de uno o varios tokens propios
    ///         (balance de masas). Ejemplo: 3 kg de sustrato + 1 jeringa de esporas -> 20 bolsas.
    /// @param parentIds Tokens de entrada; el primero queda como `parentId`.
    /// @param amounts Cantidad que se consume de cada entrada; se resta del saldo del creador.
    function createDerivedToken(
        string memory name,
        uint256 totalSupply,
        string memory features,
        uint256[] memory parentIds,
        uint256[] memory amounts
    ) public onlyApproved returns (uint256 id) {
        bytes32 r = _roleOf(msg.sender);
        if (r != FACTORY && r != RETAILER) revert RoleCannotCreate();
        uint256 n = parentIds.length;
        if (n == 0 || n > MAX_PARENTS) revert InvalidParent();
        if (n != amounts.length) revert LengthMismatch();
        for (uint256 i; i < n; ++i) {
            _checkParent(parentIds[i], msg.sender);
            if (amounts[i] == 0) revert ZeroAmount();
            Token storage p = tokens[parentIds[i]];
            if (p.balance[msg.sender] < amounts[i]) revert InsufficientBalance();
            p.balance[msg.sender] -= amounts[i];
        }
        id = _mint(msg.sender, name, totalSupply, features, parentIds[0]);
        for (uint256 i; i < n; ++i) {
            _parentIds[id].push(parentIds[i]);
            _parentAmounts[id].push(amounts[i]);
            _childIds[parentIds[i]].push(id);
        }
        _setLineage(id);
        emit InputsConsumed(id, parentIds, amounts);
    }

    /// @notice Crea un lote de materia prima en nombre de un Producer aprobado.
    /// @dev Solo lo llama `FoodTraceability.createBatch`, para que lote y token compartan id.
    function createTokenFor(address creator, string memory name, uint256 totalSupply, string memory features)
        external
        returns (uint256)
    {
        if (msg.sender != traceModule) revert NotModule();
        if (!_isApproved(creator)) revert NotApproved();
        if (_roleOf(creator) != PRODUCER) revert RoleCannotCreate();
        return _mint(creator, name, totalSupply, features, 0);
    }

    /// @notice Datos de un token (sin el mapping de balances).
    function getToken(uint256 tokenId) public view returns (TokenView memory) {
        Token storage t = tokens[tokenId];
        if (t.id == 0) revert TokenNotFound();
        return TokenView(t.id, t.creator, t.name, t.totalSupply, t.features, t.parentId, t.dateCreated);
    }

    /// @notice Saldo disponible de un usuario en un token (no incluye lo bloqueado en envíos pendientes).
    function getTokenBalance(uint256 tokenId, address userAddress) public view returns (uint256) {
        return tokens[tokenId].balance[userAddress];
    }

    /// @notice Entradas de un lote y la cantidad consumida de cada una (0 = solo referencia).
    function getTokenParents(uint256 tokenId) external view returns (uint256[] memory ids, uint256[] memory amounts) {
        return (_parentIds[tokenId], _parentAmounts[tokenId]);
    }

    /// @notice Lotes que se hicieron con este token.
    function getTokenChildren(uint256 tokenId) external view returns (uint256[] memory) {
        return _childIds[tokenId];
    }

    // ================================================================== transferencias

    /// @notice Pide enviar `amount` unidades a `to`. La cantidad queda bloqueada hasta que el
    ///         receptor acepte o rechace.
    /// @dev Solo Producer -> Factory, Factory -> Retailer y Retailer -> Consumer.
    function transfer(address to, uint256 tokenId, uint256 amount) public onlyApproved {
        if (amount == 0) revert ZeroAmount();
        if (to == msg.sender || to == address(0)) revert InvalidRecipient();
        Token storage t = tokens[tokenId];
        if (t.id == 0) revert TokenNotFound();
        if (!_isApproved(to)) revert InvalidRecipient();
        if (!_canSend(_roleOf(msg.sender), _roleOf(to))) revert InvalidRoleTransfer();
        if (isRecalled(tokenId)) revert TokenRecalled();
        if (t.balance[msg.sender] < amount) revert InsufficientBalance();
        t.balance[msg.sender] -= amount;
        uint256 id = nextTransferId++;
        transfers[id] = Transfer(id, msg.sender, to, tokenId, block.timestamp, amount, TransferStatus.Pending);
        _userTransfers[msg.sender].push(id);
        _userTransfers[to].push(id);
        emit TransferRequested(id, msg.sender, to, tokenId, amount);
    }

    /// @notice El receptor acepta una transferencia pendiente y recibe las unidades.
    /// @dev Si el lote se retiró mientras viajaba solo se puede rechazar.
    function acceptTransfer(uint256 transferId) public onlyApproved {
        Transfer storage tr = _pendingFor(transferId);
        if (isRecalled(tr.tokenId)) revert TokenRecalled();
        tr.status = TransferStatus.Accepted;
        tokens[tr.tokenId].balance[tr.to] += tr.amount;
        _track(tr.to, tr.tokenId);
        emit TransferAccepted(transferId);
    }

    /// @notice El receptor rechaza una transferencia; las unidades vuelven al emisor.
    function rejectTransfer(uint256 transferId) public onlyApproved {
        Transfer storage tr = _pendingFor(transferId);
        tr.status = TransferStatus.Rejected;
        tokens[tr.tokenId].balance[tr.from] += tr.amount;
        emit TransferRejected(transferId);
    }

    /// @notice Datos de una transferencia.
    function getTransfer(uint256 transferId) public view returns (Transfer memory) {
        if (transfers[transferId].id == 0) revert TransferNotFound();
        return transfers[transferId];
    }

    // ================================================================== auxiliares del README

    /// @notice Tokens que el usuario creó o recibió alguna vez.
    function getUserTokens(address userAddress) public view returns (uint256[] memory) {
        return _userTokens[userAddress];
    }

    /// @notice Transferencias en las que el usuario es emisor o receptor.
    function getUserTransfers(address userAddress) public view returns (uint256[] memory) {
        return _userTransfers[userAddress];
    }

    // ================================================================== alertas sanitarias

    /// @notice Una autoridad aprobada marca un lote. La alerta alcanza a todo lo que derive de él.
    function recallToken(uint256 tokenId, string memory reason) external {
        if (!_isApproved(msg.sender) || _roleOf(msg.sender) != AUTHORITY) revert NotAuthority();
        if (tokens[tokenId].id == 0) revert TokenNotFound();
        _recalls[tokenId] = Recall(true, msg.sender, block.timestamp, reason);
        emit RecallIssued(tokenId, msg.sender, reason);
    }

    /// @notice Retira una alerta (autoridad o admin).
    function liftRecall(uint256 tokenId) external {
        bool auth = _isApproved(msg.sender) && _roleOf(msg.sender) == AUTHORITY;
        if (!auth && msg.sender != admin) revert NotAuthority();
        _recalls[tokenId].active = false;
        emit RecallLifted(tokenId, msg.sender);
    }

    /// @notice Alerta propia del lote (no la heredada).
    function getRecall(uint256 tokenId) external view returns (Recall memory) {
        return _recalls[tokenId];
    }

    /// @notice true si el lote o cualquiera de sus antecesores tiene una alerta activa.
    function isRecalled(uint256 tokenId) public view returns (bool) {
        return recallSource(tokenId) != 0;
    }

    /// @notice Lote con la alerta que afecta a `tokenId` (él mismo o un antecesor); 0 si ninguno.
    /// @dev Recorre siempre la genealogía completa: `_setLineage` impide crear lotes que no quepan.
    function recallSource(uint256 tokenId) public view returns (uint256) {
        uint256[] memory stack = new uint256[](MAX_WALK);
        uint256 top;
        stack[top++] = tokenId;
        while (top > 0) {
            uint256 id = stack[--top];
            if (_recalls[id].active) return id;
            uint256[] storage ps = _parentIds[id];
            for (uint256 i; i < ps.length; ++i) stack[top++] = ps[i];
        }
        return 0;
    }

    // ================================================================== admin

    /// @notice Autoriza el contrato `FoodTraceability`.
    function setTraceModule(address module) external onlyAdmin {
        traceModule = module;
        emit TraceModuleSet(module);
    }

    /// @notice Rol del usuario si está aprobado; cadena vacía si no.
    function approvedRole(address userAddress) external view returns (string memory) {
        return _isApproved(userAddress) ? users[addressToUserId[userAddress]].role : "";
    }

    // ================================================================== internas

    function _mint(address creator, string memory name, uint256 totalSupply, string memory features, uint256 parentId)
        internal
        returns (uint256 id)
    {
        if (totalSupply == 0) revert ZeroAmount();
        if (bytes(name).length == 0) revert EmptyName();
        id = nextTokenId++;
        Token storage t = tokens[id];
        t.id = id;
        t.creator = creator;
        t.name = name;
        t.totalSupply = totalSupply;
        t.features = features;
        t.parentId = parentId;
        t.dateCreated = block.timestamp;
        t.balance[creator] = totalSupply;
        _lineage[id] = 1;
        _track(creator, id);
        emit TokenCreated(id, creator, name, totalSupply);
    }

    function _setLineage(uint256 id) internal {
        uint256[] storage ps = _parentIds[id];
        uint256 total = 1;
        for (uint256 i; i < ps.length; ++i) total += _lineage[ps[i]];
        if (total > MAX_WALK) revert LineageTooLarge();
        _lineage[id] = total;
    }

    function _checkParent(uint256 parentId, address who) internal view {
        if (tokens[parentId].id == 0) revert InvalidParent();
        if (!_hasToken[who][parentId]) revert InvalidParent();
        if (isRecalled(parentId)) revert TokenRecalled();
    }

    function _pendingFor(uint256 transferId) internal view returns (Transfer storage tr) {
        tr = transfers[transferId];
        if (tr.id == 0) revert TransferNotFound();
        if (tr.to != msg.sender) revert NotRecipient();
        if (tr.status != TransferStatus.Pending) revert TransferNotPending();
    }

    function _track(address who, uint256 id) internal {
        if (!_hasToken[who][id]) {
            _hasToken[who][id] = true;
            _userTokens[who].push(id);
        }
    }

    function _isApproved(address a) internal view returns (bool) {
        uint256 uid = addressToUserId[a];
        return uid != 0 && users[uid].status == UserStatus.Approved;
    }

    function _roleOf(address a) internal view returns (bytes32) {
        return keccak256(bytes(users[addressToUserId[a]].role));
    }

    function _validRole(bytes32 r) internal pure returns (bool) {
        return r == PRODUCER || r == FACTORY || r == RETAILER || r == CONSUMER || r == AUTHORITY || r == AUDITOR;
    }

    function _canSend(bytes32 from, bytes32 to) internal pure returns (bool) {
        return (from == PRODUCER && to == FACTORY) || (from == FACTORY && to == RETAILER)
            || (from == RETAILER && to == CONSUMER);
    }
}
