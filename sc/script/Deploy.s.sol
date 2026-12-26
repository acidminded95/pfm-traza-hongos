// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {SupplyChain} from "../src/SupplyChain.sol";
import {FoodTraceability} from "../src/FoodTraceability.sol";

/// @notice Despliega SupplyChain y FoodTraceability y los enlaza.
/// @dev forge script script/Deploy.s.sol --rpc-url $RPC --private-key $PK --broadcast
contract Deploy is Script {
    function run() external returns (SupplyChain sc, FoodTraceability ft) {
        vm.startBroadcast();
        sc = new SupplyChain();
        ft = new FoodTraceability(sc);
        sc.setTraceModule(address(ft));
        vm.stopBroadcast();
        console.log("SupplyChain", address(sc));
        console.log("FoodTraceability", address(ft));
    }
}
