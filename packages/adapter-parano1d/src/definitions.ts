import { requireO1Address } from "./address.js";
import { parseU64 } from "./amount.js";
import type { ObjectDefinition, U64Input } from "./types.js";

export interface AllowanceDefinitionInput {
  spendingKey: string;
  recoveryKey: string;
  payoutRecipient?: string | null;
  recoverAt: U64Input;
  maxFeeMicronoid: U64Input;
  maxPayoutMicronoid: U64Input;
  minRetainedMicronoid: U64Input;
}

export interface PeriodBudgetDefinitionInput extends AllowanceDefinitionInput {
  startHeight: U64Input;
  periodBlocks: U64Input;
  budgetMicronoid: U64Input;
}

function validateAuthorityKeys(input: AllowanceDefinitionInput): void {
  if (input.spendingKey === input.recoveryKey)
    throw new TypeError("spending and recovery keys must be distinct");
}

function positive(value: bigint, name: string): bigint {
  if (value === 0n) throw new RangeError(`${name} must be positive`);
  return value;
}

export function allowanceWalletDefinition(
  input: AllowanceDefinitionInput,
): ObjectDefinition {
  validateAuthorityKeys(input);
  return {
    kind: "allowance_wallet",
    spending_key: requireO1Address(input.spendingKey, "spending key"),
    recovery_key: requireO1Address(input.recoveryKey, "recovery key"),
    payout_recipient:
      input.payoutRecipient == null
        ? null
        : requireO1Address(input.payoutRecipient, "payout recipient"),
    recover_at: parseU64(input.recoverAt, "recover_at"),
    max_fee_micronoid: parseU64(input.maxFeeMicronoid, "max_fee_micronoid"),
    max_payout_micronoid: parseU64(
      input.maxPayoutMicronoid,
      "max_payout_micronoid",
    ),
    min_retained_micronoid: parseU64(
      input.minRetainedMicronoid,
      "min_retained_micronoid",
    ),
  };
}

export function periodBudgetWalletDefinition(
  input: PeriodBudgetDefinitionInput,
): ObjectDefinition {
  validateAuthorityKeys(input);
  return {
    kind: "period_budget_wallet",
    spending_key: requireO1Address(input.spendingKey, "spending key"),
    recovery_key: requireO1Address(input.recoveryKey, "recovery key"),
    payout_recipient:
      input.payoutRecipient == null
        ? null
        : requireO1Address(input.payoutRecipient, "payout recipient"),
    start_height: parseU64(input.startHeight, "start_height"),
    period_blocks: positive(
      parseU64(input.periodBlocks, "period_blocks"),
      "period_blocks",
    ),
    budget_micronoid: positive(
      parseU64(input.budgetMicronoid, "budget_micronoid"),
      "budget_micronoid",
    ),
    recover_at: parseU64(input.recoverAt, "recover_at"),
    max_fee_micronoid: parseU64(input.maxFeeMicronoid, "max_fee_micronoid"),
    max_payout_micronoid: parseU64(
      input.maxPayoutMicronoid,
      "max_payout_micronoid",
    ),
    min_retained_micronoid: parseU64(
      input.minRetainedMicronoid,
      "min_retained_micronoid",
    ),
  };
}
