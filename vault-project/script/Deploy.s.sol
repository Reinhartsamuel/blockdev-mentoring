// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {Vault} from "../src/Vault.sol";
import {MockERC20} from "../test/MockERC20.sol";
import {console} from "forge-std/console.sol";

contract DeployScript is Script {
    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        console.log("Deployer address:", vm.addr(deployerPrivateKey));

        MockERC20 usdc = new MockERC20("USD Coin", "USDC");
        console.log("MockUSDC deployed at:", address(usdc));

        Vault vault = new Vault(address(usdc));
        console.log("Vault deployed at:", address(vault));

        address account3 = 0x753dFC03b4d37B3a316D0Fe5aB9F677C0D3C20f8;
        address account6 = 0x7c355d2d0b6749bd3AC573Efce0A5f86fB5e822e;
        usdc.mint(account3, 10000 * 1e6);
        usdc.mint(account6, 10000 * 1e6);

        vm.stopBroadcast();

        console.log("\n=== Deployment Summary ===");
        console.log("USDC:", address(usdc));
        console.log("Vault:", address(vault));
        console.log("=========================\n");
        console.log("Now run the demo script or interact with the frontend!");
    }
}
