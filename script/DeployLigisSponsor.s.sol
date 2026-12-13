// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../packages/contracts-evm/src/LigisSponsor.sol";

/// @notice Deploys LigisSponsor (Build Gasless willPay policy contract).
/// @dev Defaults target the live Atlantic deployments: SponsorRegistry,
///      CredentialRegistry, and the challenge ReferenceApp (`run(uint256)`).
///      Every value is overridable by env. Existing Deploy.s.sol untouched.
contract DeployLigisSponsor is Script {
    address internal constant ATLANTIC_CREDENTIALS = 0x9E6eC93200E185c11423eb3A5150449D49d3473A;
    address internal constant ATLANTIC_VAULT = 0x6971878D08a820dCd2ac83a879752788aDE4F6C5;
    address internal constant ATLANTIC_TARGET = 0x8C8bd92385A2945b1C9Dc3e6E33b4b24E09c0983;
    bytes4 internal constant RUN_UINT256 = 0xa444f5e9;
    bytes32 internal constant KYC_BASIC =
        0x71389c3c607929c3bacb18fee6a304d8e2f68a55746507b46d1b9529064596d5;

    function run() external {
        uint256 deployerKey;
        try vm.envUint("PRIVATE_KEY") returns (uint256 k) {
            deployerKey = k;
        } catch {
            try vm.envUint("DEPLOYER_KEY") returns (uint256 k) {
                deployerKey = k;
            } catch {
                try vm.envUint("PHAROS_DEPLOYER_KEY") returns (uint256 k) {
                    deployerKey = k;
                } catch {
                    revert("set PRIVATE_KEY, DEPLOYER_KEY, or PHAROS_DEPLOYER_KEY");
                }
            }
        }
        address deployer = vm.addr(deployerKey);

        address vault = vm.envOr("SPONSOR_REGISTRY", ATLANTIC_VAULT);
        address credentials = vm.envOr("CREDENTIAL_REGISTRY", ATLANTIC_CREDENTIALS);
        address target = vm.envOr("ALLOWED_TARGET", ATLANTIC_TARGET);
        bytes4 selector =
            bytes4(uint32(vm.envOr("ALLOWED_SELECTOR_UINT", uint256(uint32(RUN_UINT256)))));
        uint64 maxGas = uint64(vm.envOr("MAX_GAS_LIMIT_PER_TX", uint256(150_000)));
        bytes32 capability = vm.envOr("REQUIRED_CAPABILITY", KYC_BASIC);

        console.log("Deploying LigisSponsor (willPay policy)");
        console.log("  Deployer:    ", deployer);
        console.log("  Chain ID:    ", block.chainid);
        console.log("  Vault:       ", vault);
        console.log("  Credentials: ", credentials);
        console.log("  Target:      ", target);

        vm.startBroadcast(deployerKey);
        LigisSponsor sponsor = new LigisSponsor(
            vault, credentials, target, selector, maxGas, capability
        );
        vm.stopBroadcast();

        console.log("  LigisSponsor:", address(sponsor));

        string memory networkKey;
        if (block.chainid == 688_689) {
            networkKey = "atlantic-testnet";
        } else if (block.chainid == 31_337) {
            networkKey = "local-anvil";
        } else {
            revert("Unsupported deployment chain");
        }

        string memory obj = "sponsor";
        vm.serializeString(obj, "network", networkKey);
        vm.serializeAddress(obj, "ligisSponsor", address(sponsor));
        vm.serializeAddress(obj, "sponsorRegistry", vault);
        vm.serializeAddress(obj, "credentialRegistry", credentials);
        vm.serializeAddress(obj, "allowedTarget", target);
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeAddress(obj, "deployer", deployer);
        string memory dep = vm.serializeUint(obj, "deployedAt", block.timestamp);

        string memory path = vm.envOr("DEPLOYMENT_OUT", string("./.deployment-sponsor.json"));
        vm.writeJson(dep, path);
        console.log("  Manifest:   ", path);
    }
}
