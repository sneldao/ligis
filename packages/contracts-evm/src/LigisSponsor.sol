// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Pharos Atlantic 8-field sponsorship interface
///         (selector `0x1e0cf379`). The node builds the context from the
///         signed type-`0x53` transaction and calls `willPay` as the sender.
interface ISponsor {
    struct Call {
        address to;
        uint256 value;
        bytes data;
    }

    struct PaymentContext {
        uint256 chainId;
        address sender;
        uint64 nonce;
        uint64 gasLimit;
        uint256 maxFeePerGas;
        uint256 effectivePriorityFeePerGas;
        Call[] calls;
        bytes payerData;
    }

    function willPay(PaymentContext calldata ctx) external returns (bool);
}

interface ISponsorRegistry {
    function lockFor(address sponsor) external payable;
    function lockedBalanceOf(address sponsor) external view returns (uint256);
    function setMaxGasPrice(uint256 maxGasPrice) external;
    function maxGasPriceOf(address sponsor) external view returns (uint256);
    function withdraw(uint256 amount) external;
    function claim() external;
    function withdrawalOf(address sponsor)
        external
        view
        returns (uint256 amount, uint256 readyBlock);
}

interface ICredentialRegistry {
    function isCapable(address subject, bytes32 capabilityHash) external view returns (bool);
}

/// @title LigisSponsor
/// @notice Credential-gated quota sponsor for Pharos type-`0x53` transactions.
///
///         Policy enforced inside `willPay`:
///           - exactly one call, to `allowedTarget`, zero value, `allowedSelector`;
///           - `ctx.gasLimit` at most `maxGasLimitPerTx`;
///           - sender is eligible (credential synced outside `willPay`) and has
///             per-sender budget remaining for `gasLimit * maxFeePerGas`.
///
/// @dev Reviewer invariants for Atlantic `willPay` policies:
///      - writes only the caller's own `remainingBudgetWei` slot (parallel-safe);
///      - no `block.timestamp`, `block.number`, `blockhash`, or external calls
///        inside `willPay`; the registry read happens in `syncEligibility`;
///      - declines by returning `false`, never by reverting;
///      - approved writes persist even if the target call later reverts, so the
///        budget is charged for the reserved worst case (upfront reservation).
contract LigisSponsor is ISponsor {
    /// @notice Index 0 is the only approval. Read-only previews use this shape.
    enum Decision {
        Approved,
        Paused,
        SenderMismatch,
        WrongChain,
        NotSingleCall,
        WrongTarget,
        NonZeroValue,
        WrongSelector,
        GasLimitTooHigh,
        NotEligible,
        InsufficientBudget
    }

    ISponsorRegistry public immutable vault;
    ICredentialRegistry public immutable credentials;
    address public immutable allowedTarget;
    bytes4 public immutable allowedSelector;
    uint64 public immutable maxGasLimitPerTx;
    bytes32 public immutable requiredCapability;

    address public owner;
    address public operator;
    bool public paused;

    /// @notice Upfront reservation budget per sender, in wei.
    mapping(address => uint256) public remainingBudgetWei;
    /// @notice A grant happens once per account; retries do not restore spent quota.
    mapping(address => bool) public granted;
    /// @notice Snapshot of the credential check, written by `syncEligibility`.
    mapping(address => bool) public eligible;

    event Sponsored(
        address indexed sender, uint64 indexed nonce, uint256 reservedWei, uint256 remainingWei
    );
    event BudgetGranted(address indexed account, uint256 amountWei);
    event BudgetToppedUp(address indexed account, uint256 addedWei, uint256 remainingWei);
    event BudgetRevoked(address indexed account, uint256 forfeitedWei);
    event EligibilitySynced(address indexed account, bool eligible);
    event PausedSet(bool paused);
    event OperatorSet(address indexed operator);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error NotOperator();
    error ZeroAddress();
    error InvalidConfig();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyOperator() {
        if (msg.sender != operator && msg.sender != owner) revert NotOperator();
        _;
    }

    constructor(
        address vault_,
        address credentials_,
        address allowedTarget_,
        bytes4 allowedSelector_,
        uint64 maxGasLimitPerTx_,
        bytes32 requiredCapability_
    ) {
        if (
            vault_ == address(0) || credentials_ == address(0) || allowedTarget_ == address(0)
                || allowedSelector_ == bytes4(0) || maxGasLimitPerTx_ == 0
                || requiredCapability_ == bytes32(0)
        ) revert InvalidConfig();
        vault = ISponsorRegistry(vault_);
        credentials = ICredentialRegistry(credentials_);
        allowedTarget = allowedTarget_;
        allowedSelector = allowedSelector_;
        maxGasLimitPerTx = maxGasLimitPerTx_;
        requiredCapability = requiredCapability_;
        owner = msg.sender;
        operator = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
        emit OperatorSet(msg.sender);
    }

    // ---------------------------------------------------------------------
    // Sponsorship
    // ---------------------------------------------------------------------

    /// @inheritdoc ISponsor
    function willPay(PaymentContext calldata ctx) external override returns (bool) {
        // The native frame calls as the recovered sender; direct callers may
        // only describe themselves.
        if (ctx.sender != msg.sender) return false;

        (Decision decision, uint256 reserveWei) = _evaluate(ctx);
        if (decision != Decision.Approved) return false;

        uint256 remaining = remainingBudgetWei[msg.sender] - reserveWei;
        remainingBudgetWei[msg.sender] = remaining;
        emit Sponsored(msg.sender, ctx.nonce, reserveWei, remaining);
        return true;
    }

    /// @notice Read-only preview of the decision `willPay` would make for `ctx`.
    function checkPayment(PaymentContext calldata ctx)
        external
        view
        returns (Decision decision, uint256 reserveWei, uint256 remainingWei)
    {
        (decision, reserveWei) = _evaluate(ctx);
        remainingWei = remainingBudgetWei[ctx.sender];
    }

    function _evaluate(PaymentContext calldata ctx)
        internal
        view
        returns (Decision, uint256 reserveWei)
    {
        if (paused) return (Decision.Paused, 0);
        if (ctx.chainId != block.chainid) return (Decision.WrongChain, 0);
        if (ctx.calls.length != 1) return (Decision.NotSingleCall, 0);

        Call calldata c = ctx.calls[0];
        if (c.to != allowedTarget) return (Decision.WrongTarget, 0);
        if (c.value != 0) return (Decision.NonZeroValue, 0);
        if (c.data.length < 4 || bytes4(c.data[:4]) != allowedSelector) {
            return (Decision.WrongSelector, 0);
        }
        if (ctx.gasLimit > maxGasLimitPerTx) return (Decision.GasLimitTooHigh, 0);
        if (!eligible[ctx.sender]) return (Decision.NotEligible, 0);

        reserveWei = uint256(ctx.gasLimit) * ctx.maxFeePerGas;
        uint256 available = remainingBudgetWei[ctx.sender];
        if (available == 0 || available < reserveWei) {
            return (Decision.InsufficientBudget, reserveWei);
        }
        return (Decision.Approved, reserveWei);
    }

    /// @notice Re-reads `CredentialRegistry.isCapable` and snapshots eligibility.
    /// @dev Permissionless: the write is a deterministic function of chain state,
    ///      so anyone (a keeper) can propagate a revocation immediately.
    function syncEligibility(address account) external returns (bool) {
        bool ok = credentials.isCapable(account, requiredCapability);
        eligible[account] = ok;
        emit EligibilitySynced(account, ok);
        return ok;
    }

    // ---------------------------------------------------------------------
    // Budgets
    // ---------------------------------------------------------------------

    /// @notice First and only grant for an account. Retries keep the current budget.
    function grantBudget(address account, uint256 amountWei) external onlyOperator {
        if (account == address(0)) revert ZeroAddress();
        if (granted[account]) return;
        granted[account] = true;
        remainingBudgetWei[account] = amountWei;
        emit BudgetGranted(account, amountWei);
    }

    function topUp(address account, uint256 addWei) external onlyOperator {
        uint256 remaining = remainingBudgetWei[account] + addWei;
        remainingBudgetWei[account] = remaining;
        emit BudgetToppedUp(account, addWei, remaining);
    }

    function revokeBudget(address account) external onlyOperator {
        uint256 forfeited = remainingBudgetWei[account];
        remainingBudgetWei[account] = 0;
        emit BudgetRevoked(account, forfeited);
    }

    /// @notice Operator can pause; only the owner can resume.
    function setPaused(bool paused_) external {
        if (paused_) {
            if (msg.sender != operator && msg.sender != owner) revert NotOperator();
        } else if (msg.sender != owner) {
            revert NotOwner();
        }
        paused = paused_;
        emit PausedSet(paused_);
    }

    // ---------------------------------------------------------------------
    // Administration and vault
    // ---------------------------------------------------------------------

    function setOperator(address operator_) external onlyOwner {
        if (operator_ == address(0)) revert ZeroAddress();
        operator = operator_;
        emit OperatorSet(operator_);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Set the gas-price cap before locking funds. Raising it also raises
    ///         the registry water level this sponsor must stay above.
    function setVaultMaxGasPrice(uint256 priceWei) external onlyOwner {
        vault.setMaxGasPrice(priceWei);
    }

    function fundAndLock() external payable onlyOwner {
        vault.lockFor{value: msg.value}(address(this));
    }

    function requestVaultExit() external onlyOwner {
        vault.withdraw(vault.lockedBalanceOf(address(this)));
    }

    function claimVaultExit() external onlyOwner {
        vault.claim();
        _sweep(payable(owner));
    }

    function sweep(address payable to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        _sweep(to);
    }

    function lockedBalance() external view returns (uint256) {
        return vault.lockedBalanceOf(address(this));
    }

    function vaultStatus()
        external
        view
        returns (uint256 lockedWei, uint256 maxGasPriceWei, uint256 pendingExitWei, uint256 exitReadyBlock)
    {
        lockedWei = vault.lockedBalanceOf(address(this));
        maxGasPriceWei = vault.maxGasPriceOf(address(this));
        (pendingExitWei, exitReadyBlock) = vault.withdrawalOf(address(this));
    }

    function _sweep(address payable to) internal {
        uint256 amount = address(this).balance;
        if (amount == 0) return;
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    receive() external payable {}
}
