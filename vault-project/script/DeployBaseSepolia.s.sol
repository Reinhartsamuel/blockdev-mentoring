// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {Vault} from "../src/Vault.sol";
import {MockERC20} from "../test/MockERC20.sol";
import {console} from "forge-std/console.sol";

contract DeployBaseSepolia is Script {
    function run() public {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        console.log("Deployer address:", vm.addr(deployerPrivateKey));
        console.log("Balance:", vm.addr(deployerPrivateKey).balance);

        // Deploy MockERC20 as USDC (for demo purposes)
        // In production, use real USDC on Base Sepolia: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
        MockERC20 usdc = new MockERC20("USD Coin", "USDC");
        console.log("MockUSDC deployed at:", address(usdc));

        // Deploy Vault
        Vault vault = new Vault(address(usdc));
        console.log("Vault deployed at:", address(vault));

        vm.stopBroadcast();

        console.log("\n=== Deployment Summary ===");
        console.log("USDC:", address(usdc));
        console.log("Vault:", address(vault));
        console.log("=========================\n");

        console.log("Add these to vault-dashboard/.env:");
        console.log("VITE_VAULT_ADDRESS=", address(vault));
        console.log("VITE_USDC_ADDRESS=", address(usdc));
    }
}
