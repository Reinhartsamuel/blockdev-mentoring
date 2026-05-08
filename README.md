# 🏛️ Tokenized Vault — DeFi Engineering Demo

A complete educational project for teaching Web2 developers how to enter Web3 and DeFi engineering.

## Project Structure

```
blockdev-assignment/
├── defi-vault-presentation.html    # Interactive HTML presentation
├── vault-project/                  # Foundry project (smart contracts)
│   ├── src/
│   │   └── Vault.sol              # ERC-4626-style tokenized vault
│   ├── test/
│   │   ├── Vault.t.sol            # Comprehensive test suite
│   │   └── MockERC20.sol          # Mock USDC for testing
│   ├── script/
│   │   └── Deploy.s.sol           # Deployment script for Anvil
│   └── foundry.toml
└── vault-dashboard/               # Frontend dashboard (Vite + Wagmi)
    ├── src/
    │   ├── App.jsx                # Main React app
    │   ├── App.css                # Dashboard styling
    │   └── main.jsx               # Entry point + Wagmi config
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## What You'll Learn

1. **What is a Token (ERC-20)** — Fungible digital assets on blockchain
2. **What is DeFi** — Decentralized Finance without intermediaries
3. **Tokenized Vault (ERC-4626)** — Deposit assets, receive shares representing proportional ownership
4. **Shares Distribution Math** — How shares are calculated proportionally when users deposit/withdraw
5. **Yield Distribution** — How yield increases price per share, benefiting all shareholders
6. **Public Company Stock Analogy** — Understanding vault shares through traditional finance concepts

## Presentation

Open `defi-vault-presentation.html` in your browser. Navigate with:
- **Arrow keys** or **Space** to move between slides
- **F** for fullscreen mode

## Quick Start

### 1. Install Foundry

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 2. Install Dependencies

```bash
cd vault-project
forge install OpenZeppelin/openzeppelin-contracts@v5.0.0 --no-commit
forge install foundry-rs/forge-std --no-commit
```

### 3. Run Tests

```bash
cd vault-project
forge test -vvv
```

### 4. Deploy to Base Sepolia

```bash
cd vault-project

# Set your Base Sepolia deployer private key
export PRIVATE_KEY=0xYOUR_PRIVATE_KEY

forge script script/DeployBaseSepolia.s.sol \
  --rpc-url https://sepolia.base.org \
  --broadcast \
  --verify
```

Copy the deployed addresses (USDC and Vault) from the output.

### 5. Run Frontend Dashboard

```bash
cd vault-dashboard

# Create .env file with deployed addresses
echo "VITE_VAULT_ADDRESS=0x..." > .env
echo "VITE_USDC_ADDRESS=0x..." >> .env

# Install and run
npm install
npm run dev
```

Open `http://localhost:3000` and connect MetaMask on Base Sepolia.

### 5b. Setup MetaMask for Base Sepolia

1. Add Base Sepolia network to MetaMask:
   - **Network Name:** Base Sepolia
   - **RPC URL:** `https://sepolia.base.org`
   - **Chain ID:** `84532`
   - **Currency Symbol:** ETH
   - **Block Explorer:** `https://sepolia.basescan.org`
2. Get test ETH from [Base Sepolia Faucet](https://faucet.quicknode.com/base/sepolia)
3. Connect MetaMask to Base Sepolia and click **Connect MetaMask** on the dashboard

## Vault Math

### Deposit
```
shares = (amount × totalShares) / totalAssets
```

First depositor gets 1:1 ratio (shares = amount).

### Withdraw
```
amount = (shares × totalAssets) / totalShares
```

### Price Per Share
```
pricePerShare = (totalAssets × 1e6) / totalShares
```

### Yield Distribution
Yield is sent directly to the vault address. No new shares are minted — the price per share increases automatically, benefiting all existing shareholders proportionally.

## Public Company Analogy

| Traditional Finance | DeFi Vault |
|---|---|
| Company | Vault contract |
| Company Cash | Vault's USDC balance |
| Company Shares | Vault shares (ERC-20) |
| Company Profit | Yield deposited into vault |
| Book Value per Share | Price per Share |

When a company makes profit:
- Total assets increase, shares stay the same
- Each share is now worth more
- All shareholders benefit without doing anything

This is exactly how ERC-4626 vaults work!

## Test Cases

The Foundry test suite covers:
- ✅ Initial state validation
- ✅ First deposit — 1:1 shares ratio
- ✅ Second deposit — proportional shares calculation
- ✅ Yield increases price per share
- ✅ Yield benefits all shareholders proportionally
- ✅ Withdraw returns correct amount
- ✅ Withdraw with yield — profit realization
- ✅ Partial withdrawal
- ✅ Multiple deposits and withdrawals
- ✅ Convert functions accuracy
- ✅ Revert on insufficient allowance
- ✅ Revert on insufficient balance

## Key Takeaways

1. **Tokens are programmable money** — ERC-20 is the standard interface
2. **Vault shares = proportional ownership** — your share % = yourShares / totalShares
3. **Yield increases price/share, not number of shares** — this is the key insight
4. **DeFi is composable** — vaults can integrate with lending protocols, DEXs, and more
5. **Smart contracts are immutable** — test thoroughly before deploying to mainnet

## Next Steps

- Implement full ERC-4626 compliance (previewRedeem, maxDeposit, etc.)
- Add a strategy layer (lend to Aave, provide LP liquidity, stake)
- Implement fees (performance fee, management fee)
- Security audit before mainnet deployment
