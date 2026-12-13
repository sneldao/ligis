#!/usr/bin/env tsx
/**
 * Issues one `kyc.basic` credential to a fresh test sender on Atlantic.
 * Used to produce the live GO leg of the Build Gasless boundary matrix:
 * after this runs, call LigisSponsor.syncEligibility(sender) and
 * grantBudget(sender, ...), then the driver with LIGIS_SPONSOR_SENDER=<sender>
 * reads checkPayment[baseline] = Approved once the vault is funded.
 *
 * Env: PRIVATE_KEY (issuer/submitter, funded), LIGIS_NETWORK (default
 * atlantic-testnet), LIGIS_SPONSOR_CAPABILITY (default kyc.basic).
 * Prints: sender address + issue tx hash. Exit codes: 2 config, 3 RPC/chain.
 */
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { loadConfig } from "@ligis/core";
import { buildClientContext } from "../packages/adapter-evm/src/client.js";
import {
  signCredential,
  submitCredential,
} from "../packages/adapter-evm/src/operations.js";

async function main(): Promise<void> {
  const network = process.env.LIGIS_NETWORK ?? "atlantic-testnet";
  const capability = process.env.LIGIS_SPONSOR_CAPABILITY ?? "kyc.basic";
  const issuerKey = process.env.PRIVATE_KEY;
  if (!issuerKey) {
    console.error("ERROR: PRIVATE_KEY is not set.");
    process.exit(2);
  }
  const loaded = loadConfig();
  if (loaded.networkName !== network) {
    console.error(
      `ERROR: loadConfig resolved ${loaded.networkName}, want ${network}.`,
    );
    process.exit(2);
  }
  const ctx = buildClientContext(loaded);
  const chainId = await ctx.publicClient.getChainId();
  if (chainId !== loaded.network.chainId) {
    console.error(`ERROR: RPC chain ${chainId} != ${loaded.network.chainId}.`);
    process.exit(3);
  }
  const sender = privateKeyToAccount(generatePrivateKey()).address;
  const signed = await signCredential(ctx, {
    issuerKey,
    subject: sender,
    capability,
  });
  const res = await submitCredential(ctx, {
    issuer: signed.issuer,
    subject: signed.subject,
    capabilityHash: signed.capabilityHash,
    issuedAt: signed.issuedAt,
    expiresAt: signed.expiresAt,
    nonce: signed.nonce,
    signature: signed.signature,
  });
  console.log(`SENDER=${sender}`);
  console.log(`ISSUE_TX=${res.txHash}`);
  console.log(`EXPLORER=${res.explorer}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
