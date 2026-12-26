// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {SupplyChain} from "../src/SupplyChain.sol";
import {FoodTraceability} from "../src/FoodTraceability.sol";

/// @notice Los 42 tests que pide el TFM 1, con sus nombres exactos, aplicados a la cadena de los hongos.
/// @dev Producer = proveedor de insumos; Processor = granja y planta (Factory); Transporter y Exporter =
///      distribuidor (Retailer); Authority = laboratorio.
contract FoodTraceabilityTest is Base {
    event BatchStatusChanged(uint256 indexed batchId, FoodTraceability.BatchStatus newStatus);

    uint256 internal constant ONE_YEAR = 365 days;

    // Setup y configuración inicial
    function setUp() public override {
        super.setUp();
        vm.warp(1_800_000_000);
        _register(producer, "Micoinsumos del Bajio", FoodTraceability.ActorRole.Producer, "Leon, Gto");
        _register(factory, "Granja Hifa", FoodTraceability.ActorRole.Processor, "Texcoco, Mex");
        _register(retailer, "Distribuidora Sombrero", FoodTraceability.ActorRole.Transporter, "CDMX");
        _register(authority, "Laboratorio Micologico", FoodTraceability.ActorRole.Authority, "Puebla");
    }

    function _register(address who, string memory name, FoodTraceability.ActorRole role, string memory loc) internal {
        vm.prank(who);
        ft.registerActor(name, role, loc);
    }

    function _batch(uint256 qty) internal returns (uint256 id) {
        vm.prank(producer);
        id = ft.createBatch("Jeringa de esporas Hericium erinaceus", "Cepa HE-03, Leon", qty);
    }

    /// @dev Lote en la granja: el proveedor envía y la granja acepta.
    function _batchAtFarm() internal returns (uint256 id) {
        id = _batch(100);
        _accept(factory, _send(producer, factory, id, 40));
    }

    function _event(address who, uint256 id, string memory kind) internal returns (uint256) {
        vm.prank(who);
        return ft.recordEvent(id, kind, "Texcoco, Mex", '{"humedad":91,"ph":6.2}');
    }

    function _cert(uint256 id, string memory kind) internal returns (uint256 c) {
        vm.prank(authority);
        c = ft.issueCertificate(id, kind, "Laboratorio Micologico", "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi", block.timestamp + ONE_YEAR);
    }

    // ------------------------------------------------------------ gestión de actores

    function testRegisterProducer() public view {
        FoodTraceability.Actor memory a = ft.getActor(producer);
        assertEq(uint256(a.role), uint256(FoodTraceability.ActorRole.Producer));
        assertTrue(a.isActive);
    }

    function testRegisterProcessor() public view {
        assertEq(uint256(ft.getActor(factory).role), uint256(FoodTraceability.ActorRole.Processor));
    }

    function testRegisterTransporter() public {
        assertEq(uint256(ft.getActor(retailer).role), uint256(FoodTraceability.ActorRole.Transporter));
        // el rol del perfil debe coincidir con el aprobado en SupplyChain
        vm.prank(consumer);
        vm.expectRevert(FoodTraceability.WrongRole.selector);
        ft.registerActor("Restaurante", FoodTraceability.ActorRole.Transporter, "CDMX");
    }

    function testGetActor() public view {
        FoodTraceability.Actor memory a = ft.getActor(factory);
        assertEq(a.actorAddress, factory);
        assertEq(a.name, "Granja Hifa");
        assertEq(a.location, "Texcoco, Mex");
    }

    function testDeactivateActor() public {
        vm.prank(admin);
        ft.deactivateActor(factory);
        assertFalse(ft.getActor(factory).isActive);
    }

    function testOnlyAdminCanDeactivateActors() public {
        vm.prank(producer);
        vm.expectRevert(FoodTraceability.NotAdmin.selector);
        ft.deactivateActor(factory);
    }

    // ------------------------------------------------------------ creación de lotes

    function testCreateBatch() public {
        uint256 id = _batch(100);
        FoodTraceability.Batch memory b = ft.getBatch(id);
        assertEq(b.creator, producer);
        assertEq(b.product, "Jeringa de esporas Hericium erinaceus");
        assertEq(b.origin, "Cepa HE-03, Leon");
        assertEq(b.quantity, 100);
        assertEq(sc.getTokenBalance(id, producer), 100); // el lote es un token de SupplyChain
    }

    function testCreateBatchOnlyByProducer() public {
        vm.prank(factory);
        vm.expectRevert(FoodTraceability.WrongRole.selector);
        ft.createBatch("x", "y", 1);
        vm.prank(stranger);
        vm.expectRevert(FoodTraceability.InactiveActor.selector);
        ft.createBatch("x", "y", 1);
    }

    function testBatchIdIncrementation() public {
        assertEq(_batch(1), 1);
        assertEq(_batch(1), 2);
        assertEq(sc.nextTokenId(), 3);
    }

    function testGetBatch() public {
        uint256 id = _batch(100);
        FoodTraceability.Batch memory b = ft.getBatch(id);
        assertEq(b.id, id);
        assertEq(b.dateCreated, block.timestamp);
        vm.expectRevert(FoodTraceability.BatchNotFound.selector);
        ft.getBatch(99);
    }

    function testBatchInitialStatus() public {
        uint256 id = _batch(100);
        assertEq(uint256(ft.getBatch(id).status), uint256(FoodTraceability.BatchStatus.Created));
        assertEq(ft.getBatch(id).eventIds.length, 0);
    }

    // ------------------------------------------------------------ eventos del lote

    function testRecordHarvestEvent() public {
        uint256 id = _batchAtFarm();
        uint256 e = _event(factory, id, "Cosecha");
        FoodTraceability.BatchEvent memory ev = ft.getEvent(e);
        assertEq(ev.eventType, "Cosecha");
        assertEq(ev.actor, factory);
        assertEq(ev.batchId, id);
    }

    function testRecordProcessingEvent() public {
        uint256 id = _batchAtFarm();
        _event(factory, id, "Secado");
        assertEq(ft.getBatchTimeline(id)[0].eventType, "Secado");
    }

    function testRecordTransportEvent() public {
        uint256 id = _batchAtFarm();
        uint256 prod = _create(factory, "Bandejas", 20, id);
        _accept(retailer, _send(factory, retailer, prod, 20));
        uint256 e = _event(retailer, prod, "Transporte refrigerado");
        assertEq(ft.getEvent(e).actor, retailer);
    }

    function testRecordExportEvent() public {
        uint256 id = _batchAtFarm();
        uint256 prod = _create(factory, "Capsulas", 20, id);
        _accept(retailer, _send(factory, retailer, prod, 20));
        vm.prank(retailer);
        ft.recordEvent(prod, "Exportacion", "Puerto de Veracruz", '{"pais":"ES"}');
        assertEq(ft.getBatchTimeline(prod)[0].location, "Puerto de Veracruz");
    }

    function testGetBatchTimeline() public {
        uint256 id = _batchAtFarm();
        _event(factory, id, "Inoculacion");
        _event(factory, id, "Incubacion");
        _event(factory, id, "Fructificacion");
        FoodTraceability.BatchEvent[] memory tl = ft.getBatchTimeline(id);
        assertEq(tl.length, 3);
        assertEq(tl[2].eventType, "Fructificacion");
    }

    function testEventIdIncrementation() public {
        uint256 id = _batchAtFarm();
        assertEq(_event(factory, id, "a"), 1);
        assertEq(_event(factory, id, "b"), 2);
        assertEq(ft.nextEventId(), 3);
    }

    // ------------------------------------------------------------ actualización de estado

    function testUpdateBatchStatusToInTransit() public {
        uint256 id = _batch(100);
        vm.prank(producer);
        ft.updateBatchStatus(id, FoodTraceability.BatchStatus.InTransit);
        assertEq(uint256(ft.getBatch(id).status), uint256(FoodTraceability.BatchStatus.InTransit));
    }

    function testUpdateBatchStatusToProcessing() public {
        uint256 id = _batchAtFarm();
        vm.prank(factory);
        ft.updateBatchStatus(id, FoodTraceability.BatchStatus.Processing);
        assertEq(uint256(ft.getBatch(id).status), uint256(FoodTraceability.BatchStatus.Processing));
    }

    function testUpdateBatchStatusToExported() public {
        uint256 id = _batchAtFarm();
        vm.prank(admin);
        ft.updateBatchStatus(id, FoodTraceability.BatchStatus.Exported);
        assertEq(uint256(ft.getBatch(id).status), uint256(FoodTraceability.BatchStatus.Exported));
        // quien no participa en el lote no puede cambiarlo
        vm.prank(retailer);
        vm.expectRevert(FoodTraceability.NotHolder.selector);
        ft.updateBatchStatus(id, FoodTraceability.BatchStatus.Delivered);
    }

    function testStatusUpdateEmitsEvent() public {
        uint256 id = _batch(100);
        vm.expectEmit(true, false, false, true, address(ft));
        emit BatchStatusChanged(id, FoodTraceability.BatchStatus.QualityCheck);
        vm.prank(authority);
        ft.updateBatchStatus(id, FoodTraceability.BatchStatus.QualityCheck);
    }

    // ------------------------------------------------------------ certificados

    function testIssueSanitaryCertificate() public {
        uint256 id = _batch(100);
        uint256 c = _cert(id, "Sanitario");
        FoodTraceability.Certificate memory cert = ft.getCertificate(c);
        assertEq(cert.certificateType, "Sanitario");
        assertEq(cert.batchId, id);
        assertEq(uint256(cert.status), uint256(FoodTraceability.CertificateStatus.Valid));
    }

    function testIssueQualityCertificate() public {
        uint256 c = _cert(_batch(100), "Calidad");
        assertEq(ft.getCertificate(c).certificateType, "Calidad");
    }

    function testIssueOriginCertificate() public {
        uint256 c = _cert(_batch(100), "Origen");
        assertEq(ft.getCertificate(c).issuer, "Laboratorio Micologico");
        assertEq(ft.certificateIssuer(c), authority);
    }

    function testOnlyAuthorityCanIssueCertificates() public {
        uint256 id = _batch(100);
        vm.prank(producer);
        vm.expectRevert(FoodTraceability.WrongRole.selector);
        ft.issueCertificate(id, "Sanitario", "yo", "hash", block.timestamp + 1 days);
    }

    function testRevokeCertificate() public {
        uint256 c = _cert(_batch(100), "Sanitario");
        vm.prank(authority);
        ft.revokeCertificate(c, "Muestra contaminada");
        assertEq(uint256(ft.getCertificate(c).status), uint256(FoodTraceability.CertificateStatus.Revoked));
        vm.prank(producer);
        vm.expectRevert(FoodTraceability.NotAdmin.selector);
        ft.revokeCertificate(c, "x");
    }

    function testVerifyValidCertificate() public {
        assertTrue(ft.verifyCertificate(_cert(_batch(100), "Sanitario")));
    }

    function testVerifyRevokedCertificate() public {
        uint256 c = _cert(_batch(100), "Sanitario");
        vm.prank(admin);
        ft.revokeCertificate(c, "Retirada");
        assertFalse(ft.verifyCertificate(c));
    }

    function testVerifyExpiredCertificate() public {
        uint256 c = _cert(_batch(100), "Sanitario");
        vm.warp(block.timestamp + ONE_YEAR + 1);
        assertFalse(ft.verifyCertificate(c));
        assertEq(uint256(ft.getCertificate(c).status), uint256(FoodTraceability.CertificateStatus.Expired));
    }

    function testGetBatchCertificates() public {
        uint256 id = _batch(100);
        uint256 a = _cert(id, "Sanitario");
        uint256 b = _cert(id, "Calidad");
        uint256[] memory list = ft.getBatchCertificates(id);
        assertEq(list.length, 2);
        assertEq(list[0], a);
        assertEq(list[1], b);
    }

    // ------------------------------------------------------------ validaciones y permisos

    function testInactiveActorCannotCreateBatch() public {
        vm.prank(admin);
        ft.deactivateActor(producer);
        vm.prank(producer);
        vm.expectRevert(FoodTraceability.InactiveActor.selector);
        ft.createBatch("x", "y", 1);
    }

    function testCannotUpdateNonExistentBatch() public {
        vm.prank(producer);
        vm.expectRevert(FoodTraceability.BatchNotFound.selector);
        ft.updateBatchStatus(77, FoodTraceability.BatchStatus.InTransit);
    }

    function testCannotIssueOCertificateForNonExistentBatch() public {
        vm.prank(authority);
        vm.expectRevert(FoodTraceability.BatchNotFound.selector);
        ft.issueCertificate(77, "Sanitario", "Lab", "h", block.timestamp + 1 days);
    }

    function testCannotRecordEventForNonExistentBatch() public {
        vm.prank(factory);
        vm.expectRevert(FoodTraceability.BatchNotFound.selector);
        ft.recordEvent(77, "Cosecha", "x", "");
    }

    // ------------------------------------------------------------ casos edge

    function testCreateBatchWithZeroQuantity() public {
        vm.prank(producer);
        vm.expectRevert(SupplyChain.ZeroAmount.selector);
        ft.createBatch("x", "y", 0);
    }

    function testRecordEventWithEmptyMetadata() public {
        uint256 id = _batchAtFarm();
        vm.prank(factory);
        uint256 e = ft.recordEvent(id, "Inspeccion visual", "Texcoco", "");
        assertEq(bytes(ft.getEvent(e).metadata).length, 0);
    }

    function testMultipleCertificatesForSameBatch() public {
        uint256 id = _batch(100);
        _cert(id, "Sanitario");
        _cert(id, "Calidad");
        _cert(id, "Organico");
        assertEq(ft.getBatch(id).certificateIds.length, 3);
    }

    function testBatchTimelineOrder() public {
        uint256 id = _batchAtFarm();
        _event(factory, id, "Inoculacion");
        vm.warp(block.timestamp + 14 days);
        _event(factory, id, "Colonizacion");
        vm.warp(block.timestamp + 7 days);
        _event(factory, id, "Cosecha");
        FoodTraceability.BatchEvent[] memory tl = ft.getBatchTimeline(id);
        for (uint256 i = 1; i < tl.length; ++i) {
            assertGt(tl[i].timestamp, tl[i - 1].timestamp);
            assertGt(tl[i].id, tl[i - 1].id);
        }
    }

    // ------------------------------------------------------------ flujo completo

    function testCompleteSupplyChainFlow() public {
        uint256 id = _batchAtFarm();
        _event(factory, id, "Inoculacion");
        uint256 cosecha = _create(factory, "Cosecha fresca", 30, id);
        _event(factory, cosecha, "Cosecha");
        _cert(cosecha, "Sanitario");
        _accept(retailer, _send(factory, retailer, cosecha, 30));
        _event(retailer, cosecha, "Transporte");
        _accept(consumer, _send(retailer, consumer, cosecha, 3));
        vm.prank(retailer);
        ft.updateBatchStatus(cosecha, FoodTraceability.BatchStatus.Delivered);
        FoodTraceability.Batch memory b = ft.getBatch(cosecha);
        assertEq(b.eventIds.length, 2);
        assertEq(b.certificateIds.length, 1);
        assertEq(uint256(b.status), uint256(FoodTraceability.BatchStatus.Delivered));
        assertEq(sc.getTokenBalance(cosecha, consumer), 3);
    }

    /// @dev El nombre lo fija el TFM 1; aquí la «semilla de café» es la espora.
    function testCoffeeBeanToExportFlow() public {
        uint256 esporas = _batchAtFarm();
        uint256 seco = _create(factory, "Melena de leon deshidratada", 8, esporas);
        _event(factory, seco, "Secado a 45 C");
        _accept(retailer, _send(factory, retailer, seco, 8));
        vm.prank(retailer);
        ft.updateBatchStatus(seco, FoodTraceability.BatchStatus.Exported);
        _event(retailer, seco, "Exportacion");
        assertEq(uint256(ft.getBatch(seco).status), uint256(FoodTraceability.BatchStatus.Exported));
    }

    function testTraceabilityFromOriginToExport() public {
        uint256 esporas = _batchAtFarm();
        uint256 polvo = _create(factory, "Polvo de reishi", 5, esporas);
        _accept(retailer, _send(factory, retailer, polvo, 5));
        uint256 origin = ft.getBatch(polvo).id;
        while (sc.getToken(origin).parentId != 0) origin = sc.getToken(origin).parentId;
        assertEq(origin, esporas);
        assertEq(ft.getBatch(origin).origin, "Cepa HE-03, Leon");
        assertEq(ft.getActorBatches(retailer)[0], polvo);
    }
}
