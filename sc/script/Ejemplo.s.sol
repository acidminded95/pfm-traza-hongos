// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {SupplyChain} from "../src/SupplyChain.sol";
import {FoodTraceability} from "../src/FoodTraceability.sol";

/// @notice Recorrido corto para una red de pruebas: dos altas, un insumo, su envío y el cultivo que sale de él.
/// @dev Lo llama scripts/sepolia.sh ejemplo. Firma el administrador; el proveedor y la granja usan claves de un solo uso.
contract Ejemplo is Script {
    function run() external {
        SupplyChain sc = SupplyChain(vm.envAddress("SUPPLY_CHAIN"));
        FoodTraceability ft = FoodTraceability(vm.envAddress("FOOD_TRACEABILITY"));
        uint256 proveedorPk = vm.envUint("CLAVE_PROVEEDOR");
        uint256 granjaPk = vm.envUint("CLAVE_GRANJA");
        address proveedor = vm.addr(proveedorPk);
        address granja = vm.addr(granjaPk);

        vm.startBroadcast();
        payable(proveedor).transfer(0.005 ether);
        payable(granja).transfer(0.005 ether);
        vm.stopBroadcast();

        vm.broadcast(proveedorPk);
        sc.requestUserRole("Producer");
        vm.broadcast(granjaPk);
        sc.requestUserRole("Factory");

        vm.startBroadcast();
        sc.changeStatusUser(proveedor, SupplyChain.UserStatus.Approved);
        sc.changeStatusUser(granja, SupplyChain.UserStatus.Approved);
        vm.stopBroadcast();

        uint256 lote = sc.nextTokenId();
        uint256 envio = sc.nextTransferId();
        vm.startBroadcast(proveedorPk);
        ft.registerActor("Esporas del Cofre", FoodTraceability.ActorRole.Producer, "Perote, Veracruz");
        ft.createBatch("Jeringas de esporas de Reishi", "Perote, Veracruz", 100);
        sc.transfer(granja, lote, 60);
        vm.stopBroadcast();

        uint256[] memory insumos = new uint256[](1);
        uint256[] memory cantidades = new uint256[](1);
        insumos[0] = lote;
        cantidades[0] = 40;
        vm.startBroadcast(granjaPk);
        ft.registerActor("Granja Micelio", FoodTraceability.ActorRole.Processor, "Cuajimoloyas, Oaxaca");
        sc.acceptTransfer(envio);
        sc.createDerivedToken("Bolsas inoculadas de Reishi", 20, '{"origin":"Cuajimoloyas, Oaxaca"}', insumos, cantidades);
        ft.recordEvent(lote + 1, "Inoculacion", "Cuajimoloyas, Oaxaca", "{}");
        vm.stopBroadcast();

        console.log("Insumo", lote);
        console.log("Cultivo", lote + 1);
    }
}
