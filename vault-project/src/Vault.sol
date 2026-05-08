// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title Vault — Simple ERC-4626-style Tokenized Vault
/// @notice Users deposit USDC and receive vault shares representing proportional ownership
contract Vault is ERC20 {

    address public usdc;

    constructor(address _usdc) ERC20("Vault", "VAULT") {
        usdc = _usdc;
    }

    /// @notice Deposit USDC and receive vault shares
    /// @param amount Amount of USDC to deposit
    function deposit(uint256 amount) public {
        uint256 totalAsset = IERC20(usdc).balanceOf(address(this));
        uint256 totalShares = totalSupply();

        uint256 shares = 0;
        if (totalShares == 0) {
            shares = amount;
        } else {
            shares = amount * totalShares / totalAsset;
        }

        _mint(msg.sender, shares);

        IERC20(usdc).transferFrom(msg.sender, address(this), amount);
    }

    /// @notice Burn vault shares to withdraw USDC
    /// @param shares Amount of shares to burn
    function withdraw(uint256 shares) public {
        uint256 totalAsset = IERC20(usdc).balanceOf(address(this));
        uint256 totalShares = totalSupply();

        uint256 amount = shares * totalAsset / totalShares;

        _burn(msg.sender, shares);

        IERC20(usdc).transfer(msg.sender, amount);
    }

    /// @notice Distribute yield by transferring USDC to the vault
    /// @notice Caller must approve this contract to spend USDC first
    /// @param amount Amount of USDC to add as yield
    function distributeYield(uint256 amount) public {
        IERC20(usdc).transferFrom(msg.sender, address(this), amount);
    }

    /// @notice Calculate current price per share (normalized to 1e6 for USDC decimals)
    function pricePerShare() public view returns (uint256) {
        uint256 totalAsset = IERC20(usdc).balanceOf(address(this));
        uint256 totalShares = totalSupply();
        if (totalShares == 0) return 1e6;
        return totalAsset * 1e6 / totalShares;
    }

    /// @notice Get total assets held by the vault
    function totalAssets() public view returns (uint256) {
        return IERC20(usdc).balanceOf(address(this));
    }

    /// @notice Convert amount of assets to equivalent shares
    function convertToShares(uint256 _amount) public view returns (uint256) {
        uint256 totalAsset = IERC20(usdc).balanceOf(address(this));
        uint256 totalShares = totalSupply();
        if (totalShares == 0) return _amount;
        return _amount * totalShares / totalAsset;
    }

    /// @notice Convert amount of shares to equivalent assets
    function convertToAssets(uint256 _shares) public view returns (uint256) {
        uint256 totalAsset = IERC20(usdc).balanceOf(address(this));
        uint256 totalShares = totalSupply();
        if (totalShares == 0) return _shares;
        return _shares * totalAsset / totalShares;
    }
}
