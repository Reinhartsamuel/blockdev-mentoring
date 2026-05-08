import { useState, useEffect, useCallback, useRef } from 'react'
import { useAccount, useConnect, useDisconnect, useWriteContract, useWaitForTransactionReceipt, useSwitchChain } from 'wagmi'
import { parseUnits, formatUnits, keccak256, toBytes } from 'viem'
import { baseSepolia } from 'wagmi/chains'
import './App.css'

const VAULT_ADDRESS = import.meta.env.VITE_VAULT_ADDRESS || ''
const USDC_ADDRESS = import.meta.env.VITE_USDC_ADDRESS || ''
const BASE_SEPOLIA_RPC = 'https://sepolia.base.org'

const VAULT_ABI = [
  { name: 'usdc', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'deposit', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'amount', type: 'uint256' }], outputs: [] },
  { name: 'withdraw', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'shares', type: 'uint256' }], outputs: [] },
  { name: 'distributeYield', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'amount', type: 'uint256' }], outputs: [] },
  { name: 'pricePerShare', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'totalAssets', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'totalSupply', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'convertToShares', type: 'function', stateMutability: 'view', inputs: [{ name: '_amount', type: 'uint256' }], outputs: [{ type: 'uint256' }] },
  { name: 'convertToAssets', type: 'function', stateMutability: 'view', inputs: [{ name: '_shares', type: 'uint256' }], outputs: [{ type: 'uint256' }] },
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { name: 'name', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { name: 'symbol', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
]

const ERC20_ABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { name: 'approve', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { name: 'allowance', type: 'function', stateMutability: 'view', inputs: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }], outputs: [{ type: 'uint256' }] },
  { name: 'mint', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }], outputs: [] },
  { name: 'name', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { name: 'symbol', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'string' }] },
  { name: 'transfer', type: 'function', stateMutability: 'nonpayable', inputs: [{ name: 'to', type: 'address' }, { name: 'value', type: 'uint256' }], outputs: [{ type: 'bool' }] },
]

function encodeFunctionData(abi, functionName, args) {
  const func = abi.find(f => f.name === functionName && f.type === 'function')
  if (!func) throw new Error(`Function ${functionName} not found in ABI`)

  let data = ''

  if (func.inputs.length > 0 && args) {
    args.forEach((arg, i) => {
      const input = func.inputs[i]
      if (input.type === 'address') {
        data += arg.toLowerCase().replace('0x', '').padStart(64, '0')
      } else if (input.type === 'uint256') {
        data += BigInt(arg).toString(16).padStart(64, '0')
      }
    })
  }

  return '0x' + data
}

function getFunctionSelector(abi, functionName) {
  const func = abi.find(f => f.name === functionName && f.type === 'function')
  if (!func) throw new Error(`Function ${functionName} not found in ABI`)

  const sig = `${functionName}(${func.inputs.map(i => i.type).join(',')})`

  return keccak256(toBytes(sig)).slice(0, 10)
}

async function rpcCall(method, params) {
  const response = await fetch(BASE_SEPOLIA_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params,
    }),
  })
  const result = await response.json()
  if (result.error) throw new Error(result.error.message)
  return result.result
}

async function callContract(address, data) {
  return rpcCall('eth_call', [{ to: address, data }, 'latest'])
}

function StatCard({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
      </div>
    </div>
  )
}

function WalletBar() {
  const { address, isConnected, chain } = useAccount()
  const { connectors, connect } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain } = useSwitchChain()
  const isBaseSepolia = chain?.id === baseSepolia.id

  const handleConnect = () => {
    connect({ connector: connectors[0] })
  }

  const handleSwitch = () => {
    switchChain({ chainId: baseSepolia.id })
  }

  if (!isConnected) {
    return (
      <div className="wallet-bar">
        <p className="connect-prompt">Connect MetaMask to Base Sepolia</p>
        <button onClick={handleConnect} className="btn-primary">
          Connect MetaMask
        </button>
      </div>
    )
  }

  return (
    <div className="wallet-bar connected">
      {!isBaseSepolia ? (
        <button onClick={handleSwitch} className="chain-badge chain-wrong">
          Switch to Base Sepolia (Chain 84532)
        </button>
      ) : (
        <span className="chain-badge">Base Sepolia</span>
      )}
      <span className="address-badge">{address?.slice(0, 6)}...{address?.slice(-4)}</span>
      <button onClick={() => disconnect()} className="btn-secondary btn-sm">Disconnect</button>
    </div>
  )
}

function useVaultRead(functionName, args, enabled = true) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  const fetchData = useCallback(async () => {
    if (!enabledRef.current) return
    setLoading(true)
    setError(null)
    try {
      const data = encodeFunctionData(VAULT_ABI, functionName, args)
      const selector = getFunctionSelector(VAULT_ABI, functionName)
      const result = await callContract(VAULT_ADDRESS, selector + data.slice(2))
      if (result && result !== '0x') {
        setData(BigInt('0x' + result.slice(2).padStart(64, '0')))
      } else {
        setData(null)
      }
    } catch (e) {
      console.error('[VaultRead Error]', e)
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [functionName, stringifyArgs(args)])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const refetch = fetchData

  return { data, loading, error, refetch }
}

const stringifyArgs = (args) =>
  JSON.stringify(args, (_, v) => (typeof v === 'bigint' ? v.toString() : v))

function useERC20Read(functionName, args, enabled = true) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  const fetchData = useCallback(async () => {
    if (!enabledRef.current) return
    setLoading(true)
    setError(null)
    try {
      const data = encodeFunctionData(ERC20_ABI, functionName, args)
      const selector = getFunctionSelector(ERC20_ABI, functionName)
      const result = await callContract(USDC_ADDRESS, selector + data.slice(2))
      if (result && result !== '0x') {
        setData(BigInt('0x' + result.slice(2).padStart(64, '0')))
      } else {
        setData(null)
      }
    } catch (e) {
      console.error('[ERC20Read Error]', e)
      setError(e)
    } finally {
      setLoading(false)
    }
  }, [functionName, stringifyArgs(args)])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const refetch = fetchData

  return { data, loading, error, refetch }
}

function DepositPanel() {
  const { address, isConnected, chain } = useAccount()
  const ready = !!chain && chain.id === baseSepolia.id
  const { writeContract, data: hash, isPending, isError, error, reset } = useWriteContract()
  const { isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash })
  const [amount, setAmount] = useState('')
  const [lastAction, setLastAction] = useState(null)
  const [depositTx, setDepositTx] = useState(null)

  const { data: allowance, refetch: refetchAllowance } = useERC20Read(
    'allowance',
    [address, VAULT_ADDRESS],
    ready && isConnected && !!address
  )

  const { data: usdcBalance, refetch: refetchBalance } = useERC20Read(
    'balanceOf',
    [address],
    ready && isConnected && !!address
  )

  const { data: sharesPreview } = useVaultRead(
    'convertToShares',
    amount && !isNaN(parseFloat(amount)) ? [parseUnits(amount, 6)] : undefined,
    ready && amount && !isNaN(parseFloat(amount))
  )

  const handleMint = () => {
    if (!address || !USDC_ADDRESS) return
    setLastAction('mint')
    writeContract({
      chainId: baseSepolia.id,
      address: USDC_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [address, parseUnits('10000', 6)],
    })
  }

  const doDeposit = useCallback(() => {
    if (!amount) return
    setLastAction('deposit')
    writeContract({
      chainId: baseSepolia.id,
      address: VAULT_ADDRESS,
      abi: VAULT_ABI,
      functionName: 'deposit',
      args: [parseUnits(amount, 6)],
    })
  }, [amount, writeContract])

  useEffect(() => {
    if (!isConfirmed) return
    if (lastAction === 'mint') {
      refetchBalance()
      reset()
      setLastAction(null)
    } else if (lastAction === 'approve') {
      refetchAllowance().then(() => {
        // chain into deposit after approval confirms
        reset()
        doDeposit()
      })
    } else if (lastAction === 'deposit') {
      setDepositTx(hash)
      refetchBalance()
      refetchAllowance()
      reset()
      setLastAction(null)
      setAmount('')
    }
  }, [isConfirmed, lastAction, refetchBalance, refetchAllowance, reset, doDeposit])

  const parsedAmount = amount && parseFloat(amount) > 0 ? parseUnits(amount, 6) : 0n
  const isApproved = allowance !== undefined && allowance !== null && BigInt(allowance) >= parsedAmount && parsedAmount > 0n

  const handleDeposit = () => {
    if (!amount || parsedAmount === 0n) return
    if (isApproved) {
      doDeposit()
    } else {
      setLastAction('approve')
      writeContract({
        chainId: baseSepolia.id,
        address: USDC_ADDRESS,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [VAULT_ADDRESS, parseUnits(amount, 6)],
      })
    }
  }

  const depositLabel =
    isPending && lastAction === 'approve' ? 'Approving...'
    : isPending && lastAction === 'deposit' ? 'Depositing...'
    : !isApproved && parsedAmount > 0n ? 'Approve & Deposit'
    : 'Deposit'

  return (
    <div className="action-card">
      <h2>💰 Deposit USDC</h2>
      <p className="action-desc">Deposit USDC into the vault and receive shares</p>
      <div className="form-group">
        <label>Amount (USDC)</label>
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
        {usdcBalance !== undefined && usdcBalance !== null && (
          <span className="input-hint">
            Balance: {Number(formatUnits(usdcBalance, 6)).toLocaleString()} USDC
            {' '}
            <button
              type="button"
              onClick={() => setAmount(formatUnits(usdcBalance, 6))}
              className="btn-sm"
              style={{ marginLeft: '6px' }}
            >
              Max
            </button>
          </span>
        )}
      </div>
      {sharesPreview && amount && (
        <div className="preview">You will receive approx {formatUnits(sharesPreview, 6)} vault shares</div>
      )}
      {isError && <div className="error">Error: {error?.shortMessage || error?.message || 'Transaction failed'}</div>}
      <button
        onClick={handleDeposit}
        disabled={isPending || !amount || parsedAmount === 0n}
        className="btn-primary"
        style={{ width: '100%' }}
      >
        {depositLabel}
      </button>
      <div className="mint-section">
        <button onClick={handleMint} disabled={isPending || !address || !USDC_ADDRESS} className="btn-mint">
          {isPending && lastAction === 'mint' ? 'Minting...' : '🚰 Faucet: Mint 10,000 USDC'}
        </button>
        {isConfirmed && lastAction === 'mint' && <div className="success">✅ Minted 10,000 USDC!</div>}
      </div>
      {depositTx && (
        <div className="success">
          ✅ Deposit confirmed!
          <div style={{ marginTop: '6px', fontSize: '0.85em' }}>
            Tx:{' '}
            <a
              href={`https://sepolia.basescan.org/tx/${depositTx}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'inherit', textDecoration: 'underline' }}
            >
              {depositTx.slice(0, 10)}...{depositTx.slice(-8)}
            </a>
            <button onClick={() => setDepositTx(null)} className="btn-sm" style={{ marginLeft: '10px' }}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function WithdrawPanel() {
  const { address, isConnected, chain } = useAccount()
  const ready = !!chain && chain.id === baseSepolia.id
  const { writeContract, data: hash, isPending, reset } = useWriteContract()
  const { isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash })
  const [shares, setShares] = useState('')
  const [withdrawTx, setWithdrawTx] = useState(null)

  const { data: userShares, refetch: refetchShares } = useVaultRead(
    'balanceOf',
    [address],
    ready && isConnected && !!address
  )

  useEffect(() => {
    if (isConfirmed && hash) {
      setWithdrawTx(hash)
      refetchShares()
      setShares('')
      reset()
    }
  }, [isConfirmed, hash, refetchShares, reset])

  const { data: assetsPreview } = useVaultRead(
    'convertToAssets',
    shares ? [parseUnits(shares, 6)] : undefined,
    ready && !!shares
  )

  const handleWithdraw = () => {
    if (!shares) return
    writeContract({
      chainId: baseSepolia.id,
      address: VAULT_ADDRESS,
      abi: VAULT_ABI,
      functionName: 'withdraw',
      args: [parseUnits(shares, 6)],
    })
  }

  return (
    <div className="action-card">
      <h2>📤 Withdraw USDC</h2>
      <p className="action-desc">Burn vault shares to receive USDC back</p>
      <div className="form-group">
        <label>Shares to Burn</label>
        <input type="number" value={shares} onChange={(e) => setShares(e.target.value)} placeholder="500" />
        {userShares && (
          <span className="input-hint">Available: {formatUnits(userShares, 6)} shares</span>
        )}
      </div>
      {assetsPreview && shares && (
        <div className="preview">You will receive approx {formatUnits(assetsPreview, 6)} USDC</div>
      )}
      <button onClick={handleWithdraw} disabled={isPending || !shares} className="btn-primary">
        {isPending ? 'Withdrawing...' : 'Withdraw'}
      </button>
      {withdrawTx && (
        <div className="success">
          ✅ Withdrawal confirmed!
          <div style={{ marginTop: '6px', fontSize: '0.85em' }}>
            Tx:{' '}
            <a
              href={`https://sepolia.basescan.org/tx/${withdrawTx}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'inherit', textDecoration: 'underline' }}
            >
              {withdrawTx.slice(0, 10)}...{withdrawTx.slice(-8)}
            </a>
            <button onClick={() => setWithdrawTx(null)} className="btn-sm" style={{ marginLeft: '10px' }}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function YieldPanel() {
  const { address, isConnected, chain } = useAccount()
  const ready = !!chain && chain.id === baseSepolia.id
  const { writeContract, data: hash, isPending, isError, error, reset } = useWriteContract()
  const { isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash })
  const [amount, setAmount] = useState('')

  const { data: userUsdcBalance } = useERC20Read(
    'balanceOf',
    [address],
    ready && isConnected && !!address
  )

  const { data: allowance, refetch: refetchAllowance } = useERC20Read(
    'allowance',
    [address, VAULT_ADDRESS],
    ready && isConnected && !!address
  )

  const handleApprove = () => {
    if (!amount || parseFloat(amount) <= 0) return
    writeContract({
      chainId: baseSepolia.id,
      address: USDC_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [VAULT_ADDRESS, parseUnits(amount, 6)],
    })
  }

  const handleDistribute = () => {
    if (!amount) return
    writeContract({
      chainId: baseSepolia.id,
      address: USDC_ADDRESS,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [VAULT_ADDRESS, parseUnits(amount, 6)],
    })
  }

  const parsedAmount = amount && parseFloat(amount) > 0 ? parseUnits(amount, 6) : 0n
  const isApproved = allowance !== undefined && allowance !== null && BigInt(allowance) >= parsedAmount && parsedAmount > 0n

  return (
    <div className="action-card">
      <h2>📈 Simulate Distribute Yield</h2>
      <p className="action-desc">Mint USDC to the vault - all share prices update automatically</p>
      <div className="form-group">
        <label>Yield Amount (USDC)</label>
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="200" />
        {userUsdcBalance && (
          <span className="input-hint">Balance: {formatUnits(userUsdcBalance, 6)} USDC</span>
        )}
      </div>
      {isError && <div className="error">Error: {error?.shortMessage || error?.message || 'Transaction failed'}</div>}
      <div className="btn-group">
        {/* <button onClick={handleApprove} disabled={isPending || !amount || parsedAmount === 0n || isApproved} className="btn-secondary">
          {isPending ? 'Approving...' : isApproved ? '✓ Approved' : '1. Approve USDC'}
        </button> */}
        <button onClick={handleDistribute} disabled={isPending || !amount} className="btn-primary">
          {isPending ? 'Distributing...' : 'Simulate Distribute Yield'}
        </button>
      </div>
      {isConfirmed && (
        <div className="success">
          Yield distributed! Price per share increased.
          <button onClick={() => { refetchAllowance(); setAmount(''); reset(); }} className="btn-sm" style={{ marginLeft: '10px' }}>Reset</button>
        </div>
      )}
    </div>
  )
}

function Dashboard() {
  const { address, isConnected, chain } = useAccount()
  const ready = !!chain && chain.id === baseSepolia.id

  const { data: totalAssets } = useVaultRead('totalAssets', [], ready)
  const { data: pricePerShare } = useVaultRead('pricePerShare', [], ready)
  const { data: totalSupply } = useVaultRead('totalSupply', [], ready)
  const { data: userVaultBalance } = useVaultRead('balanceOf', [address], ready && isConnected && !!address)
  const { data: usdcBalance } = useERC20Read('balanceOf', [address], ready && isConnected && !!address)

  // if (!ready) {
  //   return (
  //     <div className="setup-screen">
  //       <h1>Tokenized Vault</h1>
  //       <div className="setup-step">
  //         <h3>Switch MetaMask to Base Sepolia</h3>
  //         <p style={{ color: 'var(--text-secondary)', marginBottom: '15px' }}>
  //           Make sure MetaMask is set to the Base Sepolia network (Chain ID: 84532).
  //         </p>
  //         <pre>RPC: https://sepolia.base.org</pre>
  //       </div>
  //     </div>
  //   )
  // }

  const totalAssetsFormatted = totalAssets ? Number(formatUnits(totalAssets, 6)).toLocaleString() : '0'
  const pricePerShareFormatted = pricePerShare ? (Number(pricePerShare) / 1e6).toFixed(4) : '1.0000'
  const totalSupplyFormatted = totalSupply ? Number(formatUnits(totalSupply, 6)).toLocaleString() : '0'
  const userSharesFormatted = userVaultBalance ? Number(formatUnits(userVaultBalance, 6)).toLocaleString() : '0'
  const usdcBalanceFormatted = usdcBalance ? Number(formatUnits(usdcBalance, 6)).toLocaleString() : '0'
  const userAssetsValue = userVaultBalance && pricePerShare
    ? (Number(userVaultBalance) * Number(pricePerShare) / 1e12).toFixed(2)
    : '0.00'

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Tokenized Vault</h1>
        <WalletBar />
      </header>

      {isConnected && (
        <>
          <div className="stats-grid">
            <StatCard icon="💰" label="Total Assets" value={`${totalAssetsFormatted} USDC`} />
            <StatCard icon="📊" label="Price/Share" value={`$${pricePerShareFormatted}`} />
            <StatCard icon="📄" label="Total Shares" value={totalSupplyFormatted} />
            <StatCard icon="👤" label="Your Shares" value={userSharesFormatted} />
            <StatCard icon="💵" label="Your USDC" value={`${usdcBalanceFormatted}`} />
            <StatCard icon="💎" label="Your Value" value={`$${Number(userAssetsValue).toLocaleString()}`} />
          </div>

          <div className="actions-grid">
            <DepositPanel />
            <WithdrawPanel />
            <YieldPanel />
          </div>
        </>
      )}
    </div>
  )
}

export default function App() {
  return <Dashboard />
}
