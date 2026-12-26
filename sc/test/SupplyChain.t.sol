// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {SupplyChain} from "../src/SupplyChain.sol";

/// @notice Los 45 tests que pide el README «Supply Chain Tracker», con sus nombres exactos.
contract SupplyChainTest is Base {
    event TokenCreated(uint256 indexed tokenId, address indexed creator, string name, uint256 totalSupply);
    event TransferRequested(uint256 indexed transferId, address indexed from, address indexed to, uint256 tokenId, uint256 amount);
    event TransferAccepted(uint256 indexed transferId);
    event TransferRejected(uint256 indexed transferId);
    event UserRoleRequested(address indexed user, string role);
    event UserStatusChanged(address indexed user, SupplyChain.UserStatus status);

    // Setup y configuración inicial
    function setUp() public override {
        super.setUp();
    }

    // ------------------------------------------------------------ gestión de usuarios

    function testUserRegistration() public {
        _request(stranger, "Producer");
        SupplyChain.User memory u = sc.getUserInfo(stranger);
        assertEq(u.userAddress, stranger);
        assertEq(u.role, "Producer");
        assertEq(uint256(u.status), uint256(SupplyChain.UserStatus.Pending));
        assertEq(sc.addressToUserId(stranger), u.id);
    }

    function testAdminApproveUser() public {
        _request(stranger, "Factory");
        vm.prank(admin);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Approved);
        assertEq(uint256(sc.getUserInfo(stranger).status), uint256(SupplyChain.UserStatus.Approved));
    }

    function testAdminRejectUser() public {
        _request(stranger, "Factory");
        vm.prank(admin);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Rejected);
        assertEq(uint256(sc.getUserInfo(stranger).status), uint256(SupplyChain.UserStatus.Rejected));
    }

    function testUserStatusChanges() public {
        _request(stranger, "Retailer");
        assertEq(sc.pendingUsers(), 1);
        vm.startPrank(admin);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Approved);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Canceled);
        vm.stopPrank();
        assertEq(uint256(sc.getUserInfo(stranger).status), uint256(SupplyChain.UserStatus.Canceled));
        assertEq(sc.pendingUsers(), 0);
        // tras cancelar puede volver a pedir rol
        _request(stranger, "Consumer");
        assertEq(sc.getUserInfo(stranger).role, "Consumer");
        assertEq(sc.pendingUsers(), 1);
    }

    function testOnlyApprovedUsersCanOperate() public {
        _request(stranger, "Producer");
        vm.prank(stranger);
        vm.expectRevert(SupplyChain.NotApproved.selector);
        sc.createToken("Esporas", 10, "{}", 0);
        vm.prank(admin);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Approved);
        vm.prank(stranger);
        sc.createToken("Esporas", 10, "{}", 0);
        assertEq(sc.getTokenBalance(1, stranger), 10);
    }

    function testGetUserInfo() public view {
        SupplyChain.User memory u = sc.getUserInfo(factory);
        assertEq(u.id, 2);
        assertEq(u.role, "Factory");
        assertEq(uint256(u.status), uint256(SupplyChain.UserStatus.Approved));
        assertEq(sc.getUserInfo(stranger).id, 0);
    }

    function testIsAdmin() public view {
        assertTrue(sc.isAdmin(admin));
        assertFalse(sc.isAdmin(producer));
        assertEq(sc.admin(), admin);
    }

    // ------------------------------------------------------------ creación de tokens

    function testCreateTokenByProducer() public {
        uint256 id = _create(producer, "Jeringa de esporas", 50, 0);
        SupplyChain.TokenView memory t = sc.getToken(id);
        assertEq(t.creator, producer);
        assertEq(t.totalSupply, 50);
        assertEq(t.parentId, 0);
    }

    function testCreateTokenByFactory() public {
        uint256 raw = _rawAtFactory(100);
        uint256 id = _create(factory, "Cosecha de melena de leon", 40, raw);
        assertEq(sc.getToken(id).creator, factory);
        assertEq(sc.getTokenBalance(id, factory), 40);
    }

    function testCreateTokenByRetailer() public {
        uint256 raw = _rawAtFactory(100);
        uint256 prod = _create(factory, "Bandeja 250 g", 40, raw);
        _accept(retailer, _send(factory, retailer, prod, 10));
        uint256 id = _create(retailer, "Caja mixta para restaurante", 5, prod);
        assertEq(sc.getToken(id).parentId, prod);
    }

    function testTokenWithParentId() public {
        uint256 raw = _rawAtFactory(100);
        uint256 id = _create(factory, "Bolsas inoculadas", 20, raw);
        assertEq(sc.getToken(id).parentId, raw);
        (uint256[] memory ps,) = sc.getTokenParents(id);
        assertEq(ps.length, 1);
        assertEq(ps[0], raw);
        assertEq(sc.getTokenChildren(raw)[0], id);
        // un productor no puede declarar padre, y nadie puede usar un padre que no posee
        vm.prank(producer);
        vm.expectRevert(SupplyChain.RoleCannotCreate.selector);
        sc.createToken("x", 1, "{}", raw);
        vm.prank(retailer);
        vm.expectRevert(SupplyChain.InvalidParent.selector);
        sc.createToken("x", 1, "{}", raw);
    }

    function testTokenMetadata() public {
        string memory json = '{"especie":"Ganoderma lucidum","cepa":"GL-07","humedad":92}';
        vm.prank(producer);
        sc.createToken("Cultivo liquido de reishi", 10, json, 0);
        assertEq(sc.getToken(1).features, json);
        assertEq(sc.getToken(1).name, "Cultivo liquido de reishi");
    }

    function testTokenBalance() public {
        uint256 id = _create(producer, "Sustrato", 1000, 0);
        assertEq(sc.getTokenBalance(id, producer), 1000);
        assertEq(sc.getTokenBalance(id, factory), 0);
    }

    function testGetToken() public {
        vm.warp(1_800_000_000);
        uint256 id = _create(producer, "Bolsas de cultivo", 500, 0);
        SupplyChain.TokenView memory t = sc.getToken(id);
        assertEq(t.id, id);
        assertEq(t.dateCreated, 1_800_000_000);
        vm.expectRevert(SupplyChain.TokenNotFound.selector);
        sc.getToken(99);
    }

    function testGetUserTokens() public {
        uint256 a = _create(producer, "Esporas", 10, 0);
        uint256 b = _create(producer, "Sustrato", 10, 0);
        uint256[] memory list = sc.getUserTokens(producer);
        assertEq(list.length, 2);
        assertEq(list[0], a);
        assertEq(list[1], b);
        _accept(factory, _send(producer, factory, a, 5));
        assertEq(sc.getUserTokens(factory)[0], a);
    }

    // ------------------------------------------------------------ transferencias

    function testTransferFromProducerToFactory() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 30);
        assertEq(sc.getTokenBalance(id, producer), 70); // bloqueado hasta aceptar
        _accept(factory, tr);
        assertEq(sc.getTokenBalance(id, factory), 30);
    }

    function testTransferFromFactoryToRetailer() public {
        uint256 raw = _rawAtFactory(100);
        uint256 prod = _create(factory, "Bandeja", 40, raw);
        _accept(retailer, _send(factory, retailer, prod, 15));
        assertEq(sc.getTokenBalance(prod, retailer), 15);
        assertEq(sc.getTokenBalance(prod, factory), 25);
    }

    function testTransferFromRetailerToConsumer() public {
        uint256 raw = _rawAtFactory(100);
        uint256 prod = _create(factory, "Bandeja", 40, raw);
        _accept(retailer, _send(factory, retailer, prod, 15));
        _accept(consumer, _send(retailer, consumer, prod, 2));
        assertEq(sc.getTokenBalance(prod, consumer), 2);
    }

    function testAcceptTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        _accept(factory, tr);
        assertEq(uint256(sc.getTransfer(tr).status), uint256(SupplyChain.TransferStatus.Accepted));
    }

    function testRejectTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        vm.prank(factory);
        sc.rejectTransfer(tr);
        assertEq(uint256(sc.getTransfer(tr).status), uint256(SupplyChain.TransferStatus.Rejected));
        assertEq(sc.getTokenBalance(id, producer), 100); // devuelto
        assertEq(sc.getTokenBalance(id, factory), 0);
    }

    function testTransferInsufficientBalance() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        _send(producer, factory, id, 80);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.InsufficientBalance.selector);
        sc.transfer(factory, id, 30); // solo quedan 20 libres
    }

    function testGetTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        SupplyChain.Transfer memory t = sc.getTransfer(tr);
        assertEq(t.from, producer);
        assertEq(t.to, factory);
        assertEq(t.tokenId, id);
        assertEq(t.amount, 10);
        assertEq(uint256(t.status), uint256(SupplyChain.TransferStatus.Pending));
    }

    function testGetUserTransfers() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 a = _send(producer, factory, id, 10);
        uint256 b = _send(producer, factory, id, 5);
        assertEq(sc.getUserTransfers(producer).length, 2);
        assertEq(sc.getUserTransfers(factory)[1], b);
        assertEq(sc.getUserTransfers(factory)[0], a);
    }

    // ------------------------------------------------------------ validaciones y permisos

    function testInvalidRoleTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        vm.startPrank(producer);
        vm.expectRevert(SupplyChain.InvalidRoleTransfer.selector);
        sc.transfer(retailer, id, 1);
        vm.expectRevert(SupplyChain.InvalidRoleTransfer.selector);
        sc.transfer(consumer, id, 1);
        vm.expectRevert(SupplyChain.InvalidRoleTransfer.selector);
        sc.transfer(authority, id, 1);
        vm.stopPrank();
    }

    function testUnapprovedUserCannotCreateToken() public {
        vm.prank(stranger);
        vm.expectRevert(SupplyChain.NotApproved.selector);
        sc.createToken("x", 1, "{}", 0);
    }

    function testUnapprovedUserCannotTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        vm.prank(admin);
        sc.changeStatusUser(producer, SupplyChain.UserStatus.Canceled);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.NotApproved.selector);
        sc.transfer(factory, id, 1);
        // y tampoco se puede enviar a quien no está aprobado
        _request(stranger, "Factory");
        vm.prank(admin);
        sc.changeStatusUser(producer, SupplyChain.UserStatus.Approved);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.InvalidRecipient.selector);
        sc.transfer(stranger, id, 1);
    }

    function testOnlyAdminCanChangeStatus() public {
        _request(stranger, "Producer");
        vm.prank(producer);
        vm.expectRevert(SupplyChain.NotAdmin.selector);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Approved);
    }

    function testConsumerCannotTransfer() public {
        uint256 raw = _rawAtFactory(100);
        uint256 prod = _create(factory, "Bandeja", 40, raw);
        _accept(retailer, _send(factory, retailer, prod, 15));
        _accept(consumer, _send(retailer, consumer, prod, 2));
        vm.prank(consumer);
        vm.expectRevert(SupplyChain.InvalidRoleTransfer.selector);
        sc.transfer(retailer, prod, 1);
    }

    function testTransferToSameAddress() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.InvalidRecipient.selector);
        sc.transfer(producer, id, 1);
    }

    // ------------------------------------------------------------ casos edge

    function testTransferZeroAmount() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.ZeroAmount.selector);
        sc.transfer(factory, id, 0);
    }

    function testTransferNonExistentToken() public {
        vm.prank(producer);
        vm.expectRevert(SupplyChain.TokenNotFound.selector);
        sc.transfer(factory, 42, 1);
    }

    function testAcceptNonExistentTransfer() public {
        vm.prank(factory);
        vm.expectRevert(SupplyChain.TransferNotFound.selector);
        sc.acceptTransfer(7);
    }

    function testDoubleAcceptTransfer() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        _accept(factory, tr);
        vm.prank(factory);
        vm.expectRevert(SupplyChain.TransferNotPending.selector);
        sc.acceptTransfer(tr);
        assertEq(sc.getTokenBalance(id, factory), 10);
    }

    function testTransferAfterRejection() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 100);
        vm.prank(factory);
        sc.rejectTransfer(tr);
        vm.prank(factory);
        vm.expectRevert(SupplyChain.TransferNotPending.selector);
        sc.acceptTransfer(tr);
        // el saldo devuelto se puede volver a enviar entero
        _accept(factory, _send(producer, factory, id, 100));
        assertEq(sc.getTokenBalance(id, factory), 100);
    }

    // ------------------------------------------------------------ eventos

    function testUserRegisteredEvent() public {
        vm.expectEmit(true, false, false, true, address(sc));
        emit UserRoleRequested(stranger, "Producer");
        _request(stranger, "Producer");
    }

    function testUserStatusChangedEvent() public {
        _request(stranger, "Producer");
        vm.expectEmit(true, false, false, true, address(sc));
        emit UserStatusChanged(stranger, SupplyChain.UserStatus.Approved);
        vm.prank(admin);
        sc.changeStatusUser(stranger, SupplyChain.UserStatus.Approved);
    }

    function testTokenCreatedEvent() public {
        vm.expectEmit(true, true, false, true, address(sc));
        emit TokenCreated(1, producer, "Esporas", 100);
        _create(producer, "Esporas", 100, 0);
    }

    function testTransferInitiatedEvent() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        vm.expectEmit(true, true, true, true, address(sc));
        emit TransferRequested(1, producer, factory, id, 10);
        _send(producer, factory, id, 10);
    }

    function testTransferAcceptedEvent() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        vm.expectEmit(true, false, false, false, address(sc));
        emit TransferAccepted(tr);
        _accept(factory, tr);
    }

    function testTransferRejectedEvent() public {
        uint256 id = _create(producer, "Esporas", 100, 0);
        uint256 tr = _send(producer, factory, id, 10);
        vm.expectEmit(true, false, false, false, address(sc));
        emit TransferRejected(tr);
        vm.prank(factory);
        sc.rejectTransfer(tr);
    }

    // ------------------------------------------------------------ flujo completo

    function testCompleteSupplyChainFlow() public {
        uint256 esporas = _create(producer, "Jeringa de esporas de melena de leon", 10, 0);
        _accept(factory, _send(producer, factory, esporas, 2));
        uint256 cosecha = _create(factory, "Cosecha 2026-12", 30, esporas);
        _accept(retailer, _send(factory, retailer, cosecha, 30));
        _accept(consumer, _send(retailer, consumer, cosecha, 4));
        assertEq(sc.getTokenBalance(cosecha, consumer), 4);
        assertEq(sc.getTokenBalance(cosecha, retailer), 26);
        assertEq(sc.getToken(cosecha).parentId, esporas);
        assertEq(sc.getToken(esporas).creator, producer);
    }

    function testMultipleTokensFlow() public {
        uint256 a = _create(producer, "Esporas", 10, 0);
        uint256 b = _create(producer, "Sustrato", 500, 0);
        _accept(factory, _send(producer, factory, a, 2));
        _accept(factory, _send(producer, factory, b, 100));
        uint256 p1 = _create(factory, "Fresco", 40, a);
        uint256 p2 = _create(factory, "Seco", 10, b);
        _accept(retailer, _send(factory, retailer, p1, 40));
        _accept(retailer, _send(factory, retailer, p2, 10));
        assertEq(sc.getUserTokens(retailer).length, 2);
        assertEq(sc.getUserTokens(factory).length, 4);
    }

    function testTraceabilityFlow() public {
        uint256 esporas = _create(producer, "Esporas", 10, 0);
        _accept(factory, _send(producer, factory, esporas, 2));
        uint256 cosecha = _create(factory, "Cosecha", 30, esporas);
        uint256 polvo = _create(factory, "Polvo de reishi", 5, cosecha);
        _accept(retailer, _send(factory, retailer, polvo, 5));
        _accept(consumer, _send(retailer, consumer, polvo, 1));
        // el consumidor sube por la cadena hasta el proveedor
        uint256 cur = polvo;
        address[] memory path = new address[](3);
        uint256 n;
        while (cur != 0) {
            SupplyChain.TokenView memory t = sc.getToken(cur);
            path[n++] = t.creator;
            cur = t.parentId;
        }
        assertEq(n, 3);
        assertEq(path[0], factory);
        assertEq(path[2], producer);
        // y ve quién se lo vendió
        uint256[] memory trs = sc.getUserTransfers(consumer);
        assertEq(sc.getTransfer(trs[0]).from, retailer);
    }
}
