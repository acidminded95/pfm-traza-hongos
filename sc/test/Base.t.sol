// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {SupplyChain} from "../src/SupplyChain.sol";
import {FoodTraceability} from "../src/FoodTraceability.sol";

/// @notice Montaje común: contratos desplegados y un actor aprobado por rol.
abstract contract Base is Test {
    SupplyChain internal sc;
    FoodTraceability internal ft;

    address internal admin = makeAddr("admin");
    address internal producer = makeAddr("proveedor");
    address internal factory = makeAddr("granja");
    address internal retailer = makeAddr("distribuidor");
    address internal consumer = makeAddr("restaurante");
    address internal authority = makeAddr("laboratorio");
    address internal auditor = makeAddr("auditor");
    address internal stranger = makeAddr("desconocido");

    function setUp() public virtual {
        vm.startPrank(admin);
        sc = new SupplyChain();
        ft = new FoodTraceability(sc);
        sc.setTraceModule(address(ft));
        vm.stopPrank();
        _approve(producer, "Producer");
        _approve(factory, "Factory");
        _approve(retailer, "Retailer");
        _approve(consumer, "Consumer");
        _approve(authority, "Authority");
        _approve(auditor, "Auditor");
    }

    function _request(address who, string memory role) internal {
        vm.prank(who);
        sc.requestUserRole(role);
    }

    function _approve(address who, string memory role) internal {
        _request(who, role);
        vm.prank(admin);
        sc.changeStatusUser(who, SupplyChain.UserStatus.Approved);
    }

    function _create(address who, string memory name, uint256 supply, uint256 parentId) internal returns (uint256 id) {
        id = sc.nextTokenId();
        vm.prank(who);
        sc.createToken(name, supply, '{"especie":"Hericium erinaceus"}', parentId);
    }

    function _send(address from, address to, uint256 tokenId, uint256 amount) internal returns (uint256 id) {
        id = sc.nextTransferId();
        vm.prank(from);
        sc.transfer(to, tokenId, amount);
    }

    function _accept(address who, uint256 transferId) internal {
        vm.prank(who);
        sc.acceptTransfer(transferId);
    }

    /// @dev Insumo del proveedor ya aceptado por la granja.
    function _rawAtFactory(uint256 amount) internal returns (uint256 raw) {
        raw = _create(producer, "Sustrato de encino", 1000, 0);
        _accept(factory, _send(producer, factory, raw, amount));
    }
}
