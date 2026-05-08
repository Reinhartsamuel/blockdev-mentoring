// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Test} from "forge-std/Test.sol";
import {Vault} from "../src/Vault.sol";
import {MockERC20} from "./MockERC20.sol";

contract VaultTest is Test {
    Vault vault;
    MockERC20 usdc;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address charlie = makeAddr("charlie");

    function setUp() public {
        usdc = new MockERC20("USD Coin", "USDC");
        vault = new Vault(address(usdc));
    }

    function testInitialState() public view {
        assertEq(vault.name(), "Vault");
        assertEq(vault.symbol(), "VAULT");
        assertEq(vault.totalSupply(), 0);
        assertEq(vault.totalAssets(), 0);
        assertEq(vault.pricePerShare(), 1e6);
        assertEq(vault.usdc(), address(usdc));
    }

    function test_FirstDeposit_OneToOneShares() public {
        uint256 amount = 1000 * 1e6;
        usdc.mint(alice, amount);

        vm.startPrank(alice);
        usdc.approve(address(vault), amount);
        vault.deposit(amount);
        vm.stopPrank();

        assertEq(vault.balanceOf(alice), amount);
        assertEq(vault.totalSupply(), amount);
        assertEq(vault.totalAssets(), amount);
        assertEq(vault.pricePerShare(), 1e6);
        assertEq(usdc.balanceOf(address(vault)), amount);
        assertEq(usdc.balanceOf(alice), 0);
    }

    function test_SecondDeposit_ProportionalShares() public {
        uint256 aliceAmount = 1000 * 1e6;
        usdc.mint(alice, aliceAmount);

        vm.startPrank(alice);
        usdc.approve(address(vault), aliceAmount);
        vault.deposit(aliceAmount);
        vm.stopPrank();

        uint256 bobAmount = 500 * 1e6;
        usdc.mint(bob, bobAmount);

        vm.startPrank(bob);
        usdc.approve(address(vault), bobAmount);
        vault.deposit(bobAmount);
        vm.stopPrank();

        uint256 aliceShares = vault.balanceOf(alice);
        uint256 bobShares = vault.balanceOf(bob);

        assertEq(aliceShares, aliceAmount);
        assertEq(bobShares, (bobAmount * aliceShares) / aliceAmount);
        assertEq(vault.totalSupply(), aliceShares + bobShares);
        assertEq(vault.totalAssets(), aliceAmount + bobAmount);
    }

    function test_YieldIncreasesPricePerShare() public {
        uint256 aliceAmount = 1000 * 1e6;
        usdc.mint(alice, aliceAmount);

        vm.startPrank(alice);
        usdc.approve(address(vault), aliceAmount);
        vault.deposit(aliceAmount);
        vm.stopPrank();

        uint256 initialPrice = vault.pricePerShare();
        assertEq(initialPrice, 1e6);

        uint256 yieldAmount = 200 * 1e6;
        usdc.mint(address(this), yieldAmount);
        usdc.approve(address(vault), yieldAmount);
        vault.distributeYield(yieldAmount);

        uint256 newPrice = vault.pricePerShare();
        assertTrue(newPrice > initialPrice);

        assertEq(vault.totalAssets(), aliceAmount + yieldAmount);
        assertEq(vault.totalSupply(), aliceAmount);
    }

    function test_YieldBenefitsAllShareholders() public {
        uint256 aliceAmount = 1000 * 1e6;
        usdc.mint(alice, aliceAmount);

        vm.startPrank(alice);
        usdc.approve(address(vault), aliceAmount);
        vault.deposit(aliceAmount);
        vm.stopPrank();

        uint256 bobAmount = 500 * 1e6;
        usdc.mint(bob, bobAmount);

        vm.startPrank(bob);
        usdc.approve(address(vault), bobAmount);
        vault.deposit(bobAmount);
        vm.stopPrank();

        uint256 yieldAmount = 300 * 1e6;
        usdc.mint(charlie, yieldAmount);

        vm.startPrank(charlie);
        usdc.approve(address(vault), yieldAmount);
        vault.distributeYield(yieldAmount);
        vm.stopPrank();

        uint256 aliceWithdrawal = vault.convertToAssets(vault.balanceOf(alice));
        uint256 bobWithdrawal = vault.convertToAssets(vault.balanceOf(bob));

        assertTrue(aliceWithdrawal > aliceAmount);
        assertTrue(bobWithdrawal > bobAmount);

        uint256 totalProfit = (aliceWithdrawal - aliceAmount) + (bobWithdrawal - bobAmount);
        assertApproxEqAbs(totalProfit, yieldAmount, 1e4);
    }

    function test_WithdrawReturnsCorrectAmount() public {
        uint256 amount = 1000 * 1e6;
        usdc.mint(alice, amount);

        vm.startPrank(alice);
        usdc.approve(address(vault), amount);
        vault.deposit(amount);

        uint256 shares = vault.balanceOf(alice);
        vault.withdraw(shares);
        vm.stopPrank();

        assertEq(usdc.balanceOf(alice), amount);
        assertEq(vault.balanceOf(alice), 0);
        assertEq(vault.totalSupply(), 0);
        assertEq(vault.totalAssets(), 0);
    }

    function test_WithdrawWithYield() public {
        uint256 aliceAmount = 1000 * 1e6;
        usdc.mint(alice, aliceAmount);

        vm.startPrank(alice);
        usdc.approve(address(vault), aliceAmount);
        vault.deposit(aliceAmount);
        vm.stopPrank();

        uint256 yieldAmount = 200 * 1e6;
        usdc.mint(address(this), yieldAmount);
        usdc.approve(address(vault), yieldAmount);
        vault.distributeYield(yieldAmount);

        uint256 aliceShares = vault.balanceOf(alice);
        vm.prank(alice);
        vault.withdraw(aliceShares);

        uint256 aliceReceived = usdc.balanceOf(alice);
        assertTrue(aliceReceived > aliceAmount);
        assertApproxEqAbs(aliceReceived, aliceAmount + yieldAmount, 1e4);
    }

    function test_PartialWithdraw() public {
        uint256 amount = 1000 * 1e6;
        usdc.mint(alice, amount);

        vm.startPrank(alice);
        usdc.approve(address(vault), amount);
        vault.deposit(amount);

        uint256 halfShares = vault.balanceOf(alice) / 2;
        vault.withdraw(halfShares);
        vm.stopPrank();

        assertEq(vault.balanceOf(alice), halfShares);
        assertEq(vault.totalSupply(), halfShares);
    }

    function test_MultipleDepositsAndWithdrawals() public {
        usdc.mint(alice, 2000 * 1e6);
        usdc.mint(bob, 1500 * 1e6);

        vm.startPrank(alice);
        usdc.approve(address(vault), 2000 * 1e6);
        vault.deposit(1000 * 1e6);
        vm.stopPrank();

        vm.startPrank(bob);
        usdc.approve(address(vault), 1500 * 1e6);
        vault.deposit(1500 * 1e6);
        vm.stopPrank();

        vm.startPrank(alice);
        vault.deposit(1000 * 1e6);
        vm.stopPrank();

        assertEq(vault.totalAssets(), 3500 * 1e6);

        uint256 yieldAmount = 500 * 1e6;
        usdc.mint(charlie, yieldAmount);
        vm.startPrank(charlie);
        usdc.approve(address(vault), yieldAmount);
        vault.distributeYield(yieldAmount);
        vm.stopPrank();

        assertEq(vault.totalAssets(), 4000 * 1e6);

        uint256 aliceShares = vault.balanceOf(alice);
        uint256 bobShares = vault.balanceOf(bob);
        uint256 totalShares = vault.totalSupply();

        assertEq(aliceShares + bobShares, totalShares);

        vm.prank(alice);
        uint256 aliceWithdraw = vault.convertToAssets(aliceShares);

        vm.prank(bob);
        uint256 bobWithdraw = vault.convertToAssets(bobShares);

        assertApproxEqAbs(aliceWithdraw + bobWithdraw, vault.totalAssets(), 1e4);
    }

    function test_ConvertFunctions() public {
        uint256 amount = 1000 * 1e6;
        usdc.mint(alice, amount);

        vm.startPrank(alice);
        usdc.approve(address(vault), amount);
        vault.deposit(amount);
        vm.stopPrank();

        assertEq(vault.convertToShares(100 * 1e6), 100 * 1e6);
        assertEq(vault.convertToAssets(100 * 1e6), 100 * 1e6);

        usdc.mint(address(this), 200 * 1e6);
        usdc.approve(address(vault), 200 * 1e6);
        vault.distributeYield(200 * 1e6);

        assertEq(vault.convertToAssets(100 * 1e6), 120 * 1e6);
    }

    function test_RevertOnInsufficientAllowance() public {
        usdc.mint(alice, 1000 * 1e6);

        vm.prank(alice);
        vm.expectRevert();
        vault.deposit(1000 * 1e6);
    }

    function test_RevertOnInsufficientBalance() public {
        usdc.mint(alice, 1000 * 1e6);

        vm.startPrank(alice);
        usdc.approve(address(vault), 1000 * 1e6);
        vault.deposit(1000 * 1e6);

        vm.expectRevert();
        vault.withdraw(1001 * 1e6);
        vm.stopPrank();
    }
}
