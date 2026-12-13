// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../packages/contracts-evm/src/CredentialRegistry.sol";
import "../packages/contracts-evm/src/LigisSponsor.sol";

contract LigisSponsorTest is Test {
    CredentialRegistry internal registry;
    LigisSponsor internal sponsor;

    address internal sender = makeAddr("sender");
    address internal target = makeAddr("target");
    address internal stranger = makeAddr("stranger");

    bytes32 internal constant CAP = keccak256("kyc.basic");
    bytes4 internal constant RUN = bytes4(keccak256("run(uint256)"));
    uint64 internal constant MAX_GAS = 150_000;
    uint256 internal constant MAX_FEE = 10 gwei;

    uint64 internal constant ISSUED = 1_700_000_000;
    uint64 internal constant EXPIRES = 1_800_000_000;

    function setUp() public {
        registry = new CredentialRegistry();
        sponsor = new LigisSponsor(
            address(0xBEEF), address(registry), target, RUN, MAX_GAS, CAP
        );
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    function _issueFor(address subject, uint256 issuerKey, bytes32 cap) internal {
        address issuer = vm.addr(issuerKey);
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "Credential(address issuer,address subject,bytes32 capabilityHash,uint256 issuedAt,uint256 expiresAt,uint256 nonce)"
                ),
                issuer,
                subject,
                cap,
                uint256(ISSUED),
                uint256(EXPIRES),
                registry.issuerNonce(issuer)
            )
        );
        bytes32 digest =
            keccak256(abi.encodePacked("\x19\x01", registry.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(issuerKey, digest);
        registry.issue(
            issuer, subject, cap, ISSUED, EXPIRES, registry.issuerNonce(issuer), abi.encodePacked(r, s, v)
        );
    }

    function _eligibleSender(uint256 issuerKey) internal {
        _issueFor(sender, issuerKey, CAP);
        sponsor.syncEligibility(sender);
        sponsor.grantBudget(sender, 1 ether);
    }

    function _ctx(address ctxSender) internal view returns (ISponsor.PaymentContext memory ctx) {
        ISponsor.Call[] memory calls = new ISponsor.Call[](1);
        calls[0] = ISponsor.Call({to: target, value: 0, data: abi.encodeWithSelector(RUN, 1)});
        ctx = ISponsor.PaymentContext({
            chainId: block.chainid,
            sender: ctxSender,
            nonce: 0,
            gasLimit: 60_000,
            maxFeePerGas: MAX_FEE,
            effectivePriorityFeePerGas: 0,
            calls: calls,
            payerData: ""
        });
    }

    function _reserve() internal pure returns (uint256) {
        return uint256(60_000) * MAX_FEE;
    }

    // ------------------------------------------------------------------
    // Approval
    // ------------------------------------------------------------------

    function test_GO_whenEligibleAndBudgeted() public {
        _eligibleSender(0xA11CE);
        ISponsor.PaymentContext memory ctx = _ctx(sender);

        vm.prank(sender);
        assertTrue(sponsor.willPay(ctx));
        assertEq(sponsor.remainingBudgetWei(sender), 1 ether - _reserve());
    }

    function test_STOP_notEligible() public {
        sponsor.grantBudget(sender, 1 ether);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_afterRegistryRevoke() public {
        uint256 key = 0xE0E;
        _eligibleSender(key);
        assertTrue(sponsor.eligible(sender));

        vm.prank(vm.addr(key));
        registry.revoke(sender, CAP, 0);
        sponsor.syncEligibility(sender);

        assertFalse(sponsor.eligible(sender));
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_paused() public {
        _eligibleSender(0xB0B);
        sponsor.setPaused(true);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_senderMismatch() public {
        _eligibleSender(0xC0C);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(stranger);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_wrongChain() public {
        _eligibleSender(0xD0D);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ctx.chainId = block.chainid + 1;
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_multipleCalls() public {
        _eligibleSender(0x111);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ISponsor.Call[] memory calls = new ISponsor.Call[](2);
        calls[0] = ctx.calls[0];
        calls[1] = ctx.calls[0];
        ctx.calls = calls;
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_wrongTarget() public {
        _eligibleSender(0x222);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ctx.calls[0].to = stranger;
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_nonZeroValue() public {
        _eligibleSender(0x333);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ctx.calls[0].value = 1;
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_wrongSelector() public {
        _eligibleSender(0x444);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ctx.calls[0].data = abi.encodeWithSelector(bytes4(0xdeadbeef));
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_gasLimitTooHigh() public {
        _eligibleSender(0x555);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        ctx.gasLimit = MAX_GAS + 1;
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_zeroBudget() public {
        _issueFor(sender, 0x666, CAP);
        sponsor.syncEligibility(sender);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_STOP_insufficientBudget() public {
        _issueFor(sender, 0x777, CAP);
        sponsor.syncEligibility(sender);
        sponsor.grantBudget(sender, _reserve() - 1);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    // ------------------------------------------------------------------
    // Quota accounting
    // ------------------------------------------------------------------

    function test_secondCallReservesAgain() public {
        _eligibleSender(0x888);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertTrue(sponsor.willPay(ctx));
        vm.prank(sender);
        assertTrue(sponsor.willPay(ctx));
        assertEq(sponsor.remainingBudgetWei(sender), 1 ether - 2 * _reserve());
    }

    function test_STOP_whenBudgetExhausted() public {
        _issueFor(sender, 0x999, CAP);
        sponsor.syncEligibility(sender);
        sponsor.grantBudget(sender, _reserve());
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertTrue(sponsor.willPay(ctx));
        vm.prank(sender);
        assertFalse(sponsor.willPay(ctx));
    }

    function test_grantOnceDoesNotRestoreSpentQuota() public {
        _eligibleSender(0xAAA);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        vm.prank(sender);
        assertTrue(sponsor.willPay(ctx));

        sponsor.grantBudget(sender, 5 ether);
        assertEq(sponsor.remainingBudgetWei(sender), 1 ether - _reserve());
    }

    function test_topUpAndRevoke() public {
        _eligibleSender(0xBBB);
        sponsor.topUp(sender, 0.5 ether);
        assertEq(sponsor.remainingBudgetWei(sender), 1.5 ether);
        sponsor.revokeBudget(sender);
        assertEq(sponsor.remainingBudgetWei(sender), 0);
    }

    // ------------------------------------------------------------------
    // Preview and access control
    // ------------------------------------------------------------------

    function test_checkPaymentPreview() public {
        _eligibleSender(0xCCC);
        ISponsor.PaymentContext memory ctx = _ctx(sender);
        (LigisSponsor.Decision decision, uint256 reserveWei, uint256 remainingWei) =
            sponsor.checkPayment(ctx);
        assertEq(uint256(decision), uint256(LigisSponsor.Decision.Approved));
        assertEq(reserveWei, _reserve());
        assertEq(remainingWei, 1 ether);
    }

    function test_syncEligibilityIsPermissionless() public {
        _issueFor(sender, 0xDDD, CAP);
        vm.prank(stranger);
        assertTrue(sponsor.syncEligibility(sender));
        assertTrue(sponsor.eligible(sender));
    }

    function test_RevertWhen_grantByNonOperator() public {
        vm.prank(stranger);
        vm.expectRevert(LigisSponsor.NotOperator.selector);
        sponsor.grantBudget(sender, 1 ether);
    }

    function test_pauseOperatorCanPauseOnlyOwnerResumes() public {
        sponsor.setOperator(stranger);
        vm.prank(stranger);
        sponsor.setPaused(true);

        vm.prank(stranger);
        vm.expectRevert(LigisSponsor.NotOwner.selector);
        sponsor.setPaused(false);

        sponsor.setPaused(false);
        assertFalse(sponsor.paused());
    }
}
