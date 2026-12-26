// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {Base} from "./Base.t.sol";
import {SupplyChain} from "../src/SupplyChain.sol";

/// @notice Tests de lo que el proyecto añade al esqueleto: balance de masas, alertas sanitarias,
///         roles Authority y Auditor, y propiedades con fuzzing.
contract MejorasTest is Base {
    function _derive(address who, string memory name, uint256 supply, uint256[] memory ps, uint256[] memory amts)
        internal
        returns (uint256 id)
    {
        vm.prank(who);
        id = sc.createDerivedToken(name, supply, '{"etapa":"inoculacion"}', ps, amts);
    }

    function _pair(uint256 a, uint256 b) internal pure returns (uint256[] memory r) {
        r = new uint256[](2);
        r[0] = a;
        r[1] = b;
    }

    function _one(uint256 a) internal pure returns (uint256[] memory r) {
        r = new uint256[](1);
        r[0] = a;
    }

    /// @dev Esporas y sustrato en la granja.
    function _inputs() internal returns (uint256 esporas, uint256 sustrato) {
        esporas = _create(producer, "Jeringa de esporas", 20, 0);
        sustrato = _create(producer, "Sustrato de encino (kg)", 1000, 0);
        _accept(factory, _send(producer, factory, esporas, 5));
        _accept(factory, _send(producer, factory, sustrato, 300));
    }

    // ------------------------------------------------------------ balance de masas

    function testDerivedTokenConsumesInputs() public {
        (uint256 e, uint256 s) = _inputs();
        uint256 bolsas = _derive(factory, "Bolsas inoculadas", 60, _pair(e, s), _pair(2, 180));
        assertEq(sc.getTokenBalance(e, factory), 3);
        assertEq(sc.getTokenBalance(s, factory), 120);
        assertEq(sc.getTokenBalance(bolsas, factory), 60);
        (uint256[] memory ps, uint256[] memory amts) = sc.getTokenParents(bolsas);
        assertEq(ps[1], s);
        assertEq(amts[1], 180);
        assertEq(sc.getToken(bolsas).parentId, e);
    }

    function testDerivedTokenNeedsEnoughInput() public {
        (uint256 e, uint256 s) = _inputs();
        vm.prank(factory);
        vm.expectRevert(SupplyChain.InsufficientBalance.selector);
        sc.createDerivedToken("x", 1, "{}", _pair(e, s), _pair(2, 301));
    }

    function testFarmStagesAsDerivedLots() public {
        (uint256 e, uint256 s) = _inputs();
        uint256 bolsas = _derive(factory, "Bolsas inoculadas", 60, _pair(e, s), _pair(1, 100));
        uint256 cosecha = _derive(factory, "Cosecha fresca (kg)", 45, _one(bolsas), _one(60));
        uint256 seco = _derive(factory, "Seco (kg)", 4, _one(cosecha), _one(45));
        uint256 capsulas = _derive(factory, "Capsulas 500 mg (frascos)", 80, _one(seco), _one(4));
        assertEq(sc.getTokenBalance(cosecha, factory), 0);
        assertEq(sc.getTokenChildren(seco)[0], capsulas);
    }

    function testDerivedTokenRejectsBadInput() public {
        (uint256 e,) = _inputs();
        vm.startPrank(factory);
        vm.expectRevert(SupplyChain.LengthMismatch.selector);
        sc.createDerivedToken("x", 1, "{}", _one(e), _pair(1, 1));
        vm.expectRevert(SupplyChain.ZeroAmount.selector);
        sc.createDerivedToken("x", 1, "{}", _one(e), _one(0));
        vm.expectRevert(SupplyChain.InvalidParent.selector);
        sc.createDerivedToken("x", 1, "{}", new uint256[](0), new uint256[](0));
        vm.stopPrank();
        vm.prank(producer);
        vm.expectRevert(SupplyChain.RoleCannotCreate.selector);
        sc.createDerivedToken("x", 1, "{}", _one(e), _one(1));
    }

    // ------------------------------------------------------------ alertas sanitarias

    function testRecallPropagatesToDerivedLots() public {
        (uint256 e, uint256 s) = _inputs();
        uint256 bolsas = _derive(factory, "Bolsas", 60, _pair(e, s), _pair(1, 100));
        uint256 cosecha = _derive(factory, "Cosecha", 45, _one(bolsas), _one(60));
        vm.prank(authority);
        sc.recallToken(s, "Sustrato con Trichoderma");
        assertTrue(sc.isRecalled(cosecha));
        assertEq(sc.recallSource(cosecha), s);
        assertFalse(sc.isRecalled(e));
        vm.prank(factory);
        vm.expectRevert(SupplyChain.TokenRecalled.selector);
        sc.transfer(retailer, cosecha, 1);
        vm.prank(factory); // la granja no puede retirarla
        vm.expectRevert(SupplyChain.NotAuthority.selector);
        sc.liftRecall(s);
    }

    /// @dev Una genealogía muy ramificada no puede esconder una alerta: o cabe entera o no se crea.
    function testRecallCannotBeHiddenByLargeLineage() public {
        uint256 raw = _rawAtFactory(1000);
        uint256 last = _derive(factory, "gen 0", 1000, _one(raw), _one(1)); // recorrido 2
        for (uint256 g; g < 5; ++g) {
            last = _derive(factory, "gen", 1000, _pair(last, last), _pair(1, 1)); // 5, 11, 23, 47, 95
        }
        vm.prank(factory);
        vm.expectRevert(SupplyChain.LineageTooLarge.selector);
        sc.createDerivedToken("gen 6", 1, "{}", _pair(last, last), _pair(1, 1));
        assertFalse(sc.isRecalled(last));
        vm.prank(authority);
        sc.recallToken(raw, "Contaminado");
        assertEq(sc.recallSource(last), raw);
    }

    function testRecalledInTransitCanOnlyBeRejected() public {
        uint256 id = _create(producer, "Esporas", 10, 0);
        uint256 tr = _send(producer, factory, id, 4);
        vm.prank(authority);
        sc.recallToken(id, "Contaminado");
        vm.startPrank(factory);
        vm.expectRevert(SupplyChain.TokenRecalled.selector);
        sc.acceptTransfer(tr);
        sc.rejectTransfer(tr);
        vm.stopPrank();
        assertEq(sc.getTokenBalance(id, producer), 10);
    }

    function testOnlyAuthorityCanRecall() public {
        uint256 id = _create(producer, "Esporas", 10, 0);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.NotAuthority.selector);
        sc.recallToken(id, "x");
    }

    function testLiftRecall() public {
        uint256 id = _create(producer, "Esporas", 10, 0);
        vm.prank(authority);
        sc.recallToken(id, "Analisis pendiente");
        vm.prank(admin);
        sc.liftRecall(id);
        assertFalse(sc.isRecalled(id));
        _send(producer, factory, id, 1);
    }

    function testAuditorCannotOperate() public {
        vm.startPrank(auditor);
        vm.expectRevert(SupplyChain.InvalidParent.selector);
        sc.createToken("x", 1, "{}", 0);
        vm.stopPrank();
        uint256 id = _create(producer, "Esporas", 10, 0);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.InvalidRoleTransfer.selector);
        sc.transfer(auditor, id, 1);
    }

    function testAdminCannotRequestRoleAndInvalidRole() public {
        vm.prank(admin);
        vm.expectRevert(SupplyChain.InvalidRole.selector);
        sc.requestUserRole("Producer");
        vm.prank(stranger);
        vm.expectRevert(SupplyChain.InvalidRole.selector);
        sc.requestUserRole("Granjero");
        _request(stranger, "Producer");
        vm.prank(stranger);
        vm.expectRevert(SupplyChain.AlreadyRegistered.selector);
        sc.requestUserRole("Factory");
    }

    function testOnlyModuleCreatesFor() public {
        vm.expectRevert(SupplyChain.NotModule.selector);
        sc.createTokenFor(producer, "x", 1, "{}");
    }

    // ------------------------------------------------------------ fuzzing

    function testFuzzTransferConservesSupply(uint96 supply, uint96 amount, bool accept) public {
        vm.assume(supply > 0 && amount > 0 && amount <= supply);
        uint256 id = _create(producer, "Esporas", supply, 0);
        uint256 tr = _send(producer, factory, id, amount);
        if (accept) _accept(factory, tr);
        else {
            vm.prank(factory);
            sc.rejectTransfer(tr);
        }
        uint256 total = sc.getTokenBalance(id, producer) + sc.getTokenBalance(id, factory);
        assertEq(total, supply);
    }

    function testFuzzCannotOverspend(uint96 supply, uint96 a, uint96 b) public {
        vm.assume(supply > 0 && a > 0 && b > 0 && a <= supply && uint256(a) + b > supply);
        uint256 id = _create(producer, "Esporas", supply, 0);
        _send(producer, factory, id, a);
        vm.prank(producer);
        vm.expectRevert(SupplyChain.InsufficientBalance.selector);
        sc.transfer(factory, id, b);
    }
}

/// @notice Actor aleatorio para el test de invariantes.
contract Handler is Test {
    SupplyChain public sc;
    address public producer;
    address public factory;
    uint256 public tokenId;
    uint256[] public pending;

    constructor(SupplyChain _sc, address _p, address _f, uint256 _id) {
        sc = _sc;
        producer = _p;
        factory = _f;
        tokenId = _id;
    }

    function send(uint256 amount) external {
        uint256 bal = sc.getTokenBalance(tokenId, producer);
        if (bal == 0) return;
        amount = bound(amount, 1, bal);
        uint256 id = sc.nextTransferId();
        vm.prank(producer);
        sc.transfer(factory, tokenId, amount);
        pending.push(id);
    }

    function resolve(uint256 seed, bool accept) external {
        if (pending.length == 0) return;
        uint256 i = seed % pending.length;
        uint256 id = pending[i];
        pending[i] = pending[pending.length - 1];
        pending.pop();
        vm.prank(factory);
        if (accept) sc.acceptTransfer(id);
        else sc.rejectTransfer(id);
    }

    function locked() external view returns (uint256 sum) {
        for (uint256 i; i < pending.length; ++i) sum += sc.getTransfer(pending[i]).amount;
    }
}

contract InvariantSupplyTest is StdInvariant, Base {
    Handler internal h;
    uint256 internal id;

    function setUp() public override {
        super.setUp();
        id = _create(producer, "Sustrato", 10_000, 0);
        h = new Handler(sc, producer, factory, id);
        targetContract(address(h));
    }

    /// @notice Lo disponible más lo bloqueado en envíos pendientes siempre suma el total emitido.
    function invariant_supplyIsConserved() public view {
        uint256 total = sc.getTokenBalance(id, producer) + sc.getTokenBalance(id, factory) + h.locked();
        assertEq(total, 10_000);
    }
}
