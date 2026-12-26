// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {SupplyChain} from "./SupplyChain.sol";

/// @title FoodTraceability: lotes, etapas y certificados de la cadena de los hongos
/// @notice Implementa la interfaz del TFM 1 del curso (enums, structs, eventos y funciones con sus
///         nombres) sobre los tokens de `SupplyChain`: el id de un lote es el id de su token, así que
///         hay un solo registro de usuarios y una sola genealogía.
/// @dev Equivalencia de roles: Producer = Producer (proveedor de insumos), Processor = Factory
///      (granja y planta), Transporter y Exporter = Retailer (distribuidor), Authority = Authority
///      (laboratorio o sanidad). Un actor solo opera si además está aprobado en `SupplyChain`.
///      Las etapas del cultivo se registran con `recordEvent`; `metadata` es un JSON con lecturas,
///      la raíz de Merkle de los sensores y los CID de IPFS de las fotos.
contract FoodTraceability {
    // ------------------------------------------------------------------ tipos del TFM 1

    enum BatchStatus { Created, InTransit, Processing, QualityCheck, Exported, Delivered }
    enum ActorRole { None, Producer, Processor, Transporter, Exporter, Authority }
    enum CertificateStatus { Valid, Expired, Revoked }

    struct Batch {
        uint256 id;
        address creator;
        string product;
        string origin;
        uint256 quantity;
        uint256 dateCreated;
        BatchStatus status;
        uint256[] certificateIds;
        uint256[] eventIds;
    }

    struct BatchEvent {
        uint256 id;
        uint256 batchId;
        string eventType;
        address actor;
        string location;
        uint256 timestamp;
        string metadata;
    }

    struct Certificate {
        uint256 id;
        uint256 batchId;
        string certificateType;
        string issuer;
        string documentHash;
        uint256 issuedDate;
        uint256 expiryDate;
        CertificateStatus status;
    }

    struct Actor {
        address actorAddress;
        string name;
        ActorRole role;
        string location;
        bool isActive;
    }

    // ------------------------------------------------------------------ estado del TFM 1

    SupplyChain public immutable supplyChain;
    uint256 public nextEventId = 1;
    uint256 public nextCertificateId = 1;

    mapping(uint256 => BatchEvent) public batchEvents;
    mapping(uint256 => Certificate) public certificates;
    mapping(address => Actor) public actors;

    /// @dev Datos propios del lote; el resto (producto, cantidad, creador, fecha) vive en el token.
    struct BatchExtra {
        string origin;
        BatchStatus status;
        uint256[] certificateIds;
        uint256[] eventIds;
    }

    mapping(uint256 => BatchExtra) private _extra;
    mapping(uint256 => address) public certificateIssuer;

    // ------------------------------------------------------------------ eventos del TFM 1

    event BatchCreated(uint256 indexed batchId, address indexed creator, string product, string origin);
    event BatchEventRecorded(uint256 indexed eventId, uint256 indexed batchId, string eventType, address actor);
    event BatchStatusChanged(uint256 indexed batchId, BatchStatus newStatus);
    event CertificateIssued(uint256 indexed certificateId, uint256 indexed batchId, string certificateType, string issuer);
    event CertificateRevoked(uint256 indexed certificateId, string reason);
    event ActorRegistered(address indexed actorAddress, string name, ActorRole role);
    event ActorDeactivated(address indexed actorAddress);

    error NotAdmin();
    error InactiveActor();
    error WrongRole();
    error BatchNotFound();
    error CertificateNotFound();
    error NotHolder();
    error InvalidExpiry();
    error EmptyField();
    error AlreadyRevoked();

    constructor(SupplyChain _supplyChain) {
        supplyChain = _supplyChain;
    }

    /// @notice El admin es el de `SupplyChain`.
    function admin() public view returns (address) {
        return supplyChain.admin();
    }

    // ================================================================== actores

    /// @notice Registra el perfil del llamante (nombre, rol y ubicación).
    /// @dev Exige estar aprobado en `SupplyChain` con el rol equivalente.
    function registerActor(string memory _name, ActorRole _role, string memory _location) public {
        if (_role == ActorRole.None) revert WrongRole();
        if (bytes(_name).length == 0) revert EmptyField();
        bytes32 r = keccak256(bytes(supplyChain.approvedRole(msg.sender)));
        if (r != _equivalent(_role)) revert WrongRole();
        actors[msg.sender] = Actor(msg.sender, _name, _role, _location, true);
        emit ActorRegistered(msg.sender, _name, _role);
    }

    /// @notice Perfil de un actor.
    function getActor(address _actorAddress) public view returns (Actor memory) {
        return actors[_actorAddress];
    }

    /// @notice Solo el admin desactiva un actor.
    function deactivateActor(address _actorAddress) public {
        if (msg.sender != admin()) revert NotAdmin();
        actors[_actorAddress].isActive = false;
        emit ActorDeactivated(_actorAddress);
    }

    // ================================================================== lotes

    /// @notice Un Producer activo crea un lote de materia prima (un token en `SupplyChain`).
    /// @return El id del lote, igual al del token.
    function createBatch(string memory _product, string memory _origin, uint256 _quantity) public returns (uint256) {
        _requireActive(msg.sender, ActorRole.Producer);
        string memory features = string.concat('{"origin":"', _origin, '"}');
        uint256 id = supplyChain.createTokenFor(msg.sender, _product, _quantity, features);
        _extra[id].origin = _origin;
        emit BatchCreated(id, msg.sender, _product, _origin);
        return id;
    }

    /// @notice Lote completo: datos del token más estado, eventos y certificados.
    function getBatch(uint256 _batchId) public view returns (Batch memory b) {
        SupplyChain.TokenView memory t = _token(_batchId);
        BatchExtra storage e = _extra[_batchId];
        b = Batch(t.id, t.creator, t.name, e.origin, t.totalSupply, t.dateCreated, e.status, e.certificateIds, e.eventIds);
    }

    /// @notice Cambia el estado del lote: su creador, quien tenga saldo, una autoridad activa o el admin.
    function updateBatchStatus(uint256 _batchId, BatchStatus _newStatus) public {
        _token(_batchId);
        _requireParticipant(_batchId);
        _extra[_batchId].status = _newStatus;
        emit BatchStatusChanged(_batchId, _newStatus);
    }

    /// @notice Eventos del lote en el orden en que se registraron.
    function getBatchTimeline(uint256 _batchId) public view returns (BatchEvent[] memory list) {
        _token(_batchId);
        uint256[] storage ids = _extra[_batchId].eventIds;
        list = new BatchEvent[](ids.length);
        for (uint256 i; i < ids.length; ++i) list[i] = batchEvents[ids[i]];
    }

    // ================================================================== eventos

    /// @notice Registra una etapa (inoculación, cosecha, secado, transporte...).
    /// @param _metadata JSON libre: lecturas, raíz de Merkle, CID de fotos. Puede ir vacío.
    function recordEvent(uint256 _batchId, string memory _eventType, string memory _location, string memory _metadata)
        public
        returns (uint256 id)
    {
        _token(_batchId);
        if (bytes(_eventType).length == 0) revert EmptyField();
        _requireParticipant(_batchId);
        id = nextEventId++;
        batchEvents[id] = BatchEvent(id, _batchId, _eventType, msg.sender, _location, block.timestamp, _metadata);
        _extra[_batchId].eventIds.push(id);
        emit BatchEventRecorded(id, _batchId, _eventType, msg.sender);
    }

    /// @notice Un evento por id.
    function getEvent(uint256 _eventId) public view returns (BatchEvent memory) {
        return batchEvents[_eventId];
    }

    // ================================================================== certificados

    /// @notice Una autoridad activa emite un certificado con la huella del documento.
    /// @param _docHash SHA-256 o CID de IPFS del PDF.
    /// @param _expiryDate Fecha de caducidad (timestamp futuro).
    function issueCertificate(
        uint256 _batchId,
        string memory _certType,
        string memory _issuer,
        string memory _docHash,
        uint256 _expiryDate
    ) public returns (uint256 id) {
        _requireActive(msg.sender, ActorRole.Authority);
        _token(_batchId);
        if (_expiryDate <= block.timestamp) revert InvalidExpiry();
        id = nextCertificateId++;
        certificates[id] =
            Certificate(id, _batchId, _certType, _issuer, _docHash, block.timestamp, _expiryDate, CertificateStatus.Valid);
        certificateIssuer[id] = msg.sender;
        _extra[_batchId].certificateIds.push(id);
        emit CertificateIssued(id, _batchId, _certType, _issuer);
    }

    /// @notice Revoca un certificado (la autoridad que lo emitió o el admin).
    function revokeCertificate(uint256 _certificateId, string memory _reason) public {
        Certificate storage c = certificates[_certificateId];
        if (c.id == 0) revert CertificateNotFound();
        if (msg.sender != certificateIssuer[_certificateId] && msg.sender != admin()) revert NotAdmin();
        if (c.status == CertificateStatus.Revoked) revert AlreadyRevoked();
        c.status = CertificateStatus.Revoked;
        emit CertificateRevoked(_certificateId, _reason);
    }

    /// @notice true si no está revocado ni caducado.
    function verifyCertificate(uint256 _certificateId) public view returns (bool isValid) {
        Certificate storage c = certificates[_certificateId];
        return c.id != 0 && c.status == CertificateStatus.Valid && block.timestamp <= c.expiryDate;
    }

    /// @notice Certificado con su estado al día (Expired si pasó la fecha).
    function getCertificate(uint256 _certificateId) public view returns (Certificate memory c) {
        c = certificates[_certificateId];
        if (c.id == 0) revert CertificateNotFound();
        if (c.status == CertificateStatus.Valid && block.timestamp > c.expiryDate) c.status = CertificateStatus.Expired;
    }

    // ================================================================== auxiliares

    /// @notice Lotes que el actor creó o recibió.
    function getActorBatches(address _actor) public view returns (uint256[] memory) {
        return supplyChain.getUserTokens(_actor);
    }

    /// @notice Certificados de un lote.
    function getBatchCertificates(uint256 _batchId) public view returns (uint256[] memory) {
        return _extra[_batchId].certificateIds;
    }

    // ================================================================== internas

    function _token(uint256 id) internal view returns (SupplyChain.TokenView memory) {
        try supplyChain.getToken(id) returns (SupplyChain.TokenView memory t) {
            return t;
        } catch {
            revert BatchNotFound();
        }
    }

    function _isActive(address a) internal view returns (bool) {
        Actor storage ac = actors[a];
        return ac.isActive && keccak256(bytes(supplyChain.approvedRole(a))) == _equivalent(ac.role);
    }

    function _requireActive(address a, ActorRole role) internal view {
        if (!_isActive(a)) revert InactiveActor();
        if (actors[a].role != role) revert WrongRole();
    }

    function _requireParticipant(uint256 batchId) internal view {
        if (msg.sender == admin()) return;
        if (!_isActive(msg.sender)) revert InactiveActor();
        if (actors[msg.sender].role == ActorRole.Authority) return;
        SupplyChain.TokenView memory t = supplyChain.getToken(batchId);
        if (t.creator != msg.sender && supplyChain.getTokenBalance(batchId, msg.sender) == 0) revert NotHolder();
    }

    function _equivalent(ActorRole r) internal pure returns (bytes32) {
        if (r == ActorRole.Producer) return keccak256("Producer");
        if (r == ActorRole.Processor) return keccak256("Factory");
        if (r == ActorRole.Transporter || r == ActorRole.Exporter) return keccak256("Retailer");
        if (r == ActorRole.Authority) return keccak256("Authority");
        return bytes32(0);
    }
}
