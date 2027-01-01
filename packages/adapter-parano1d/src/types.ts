export type JsonObject = Record<string, unknown>;

/** Canonical unsigned 64-bit input. Strings must be decimal with no leading zeroes. */
export type U64Input = bigint | string;

export type ObjectDefinition = JsonObject & { kind: string };

export interface ObjectProgramStep {
  opcode: string;
  destination: string;
  left: unknown;
  right: unknown;
  predicate: unknown;
  /** Lossless canonical decimal u64 string in the Parano1d ABI. */
  immediate: string;
}

export interface ObjectInfo {
  abi_version: number;
  state: [string, string];
  address: string;
  opening_hex: string;
  code_id: string;
  state_hex: string;
  program: ObjectProgramStep[];
  claim_authority: string;
  recovery_authority: string;
  claim_recipient: string;
  recovery_recipient: string;
  deadline_height: number | bigint;
  max_fee_micronoid: number | bigint;
  max_payout_micronoid: number | bigint;
  min_retained_micronoid: number | bigint;
  claim_can_continue: boolean;
  claim_can_close: boolean;
  recovery_can_continue: boolean;
  recovery_can_close: boolean;
  unrestricted_payout_recipient: boolean;
  [key: string]: unknown;
}

export interface ObjectProtocolInfo {
  tip_height: number | bigint;
  activation_height: number | bigint;
  active_at_next_block: boolean;
  runtime_available: boolean;
  next_block_time_seconds: number | bigint;
  abi_version: number | bigint;
  instructions: number | bigint;
  persistent_registers: number | bigint;
  classes: unknown[];
  [key: string]: unknown;
}

export interface ObjectSlotInfo {
  slot_index: number;
  value: number | bigint;
  creation_id: number | bigint;
  owner: string;
  empty: boolean;
  [key: string]: unknown;
}

export interface ObjectStatus {
  object: ObjectInfo;
  slot: ObjectSlotInfo;
  matches_opening: boolean;
  tip_height: number | bigint;
  next_call_height: number | bigint;
  active_authority: string;
  [key: string]: unknown;
}

export interface ObjectInstances {
  address: string;
  height: number | bigint;
  tip_hash: string;
  slots: ObjectSlotInfo[];
  next_slot: number | null;
  [key: string]: unknown;
}

export interface ObjectKnownState {
  object: ObjectInfo;
  has_balance: boolean;
  [key: string]: unknown;
}

export interface ObjectKnownStates {
  states: ObjectKnownState[];
  height: number | bigint;
  tip_hash: string;
  next_root: string | null;
  [key: string]: unknown;
}

export interface ObjectPayout {
  address: string;
  amount_micronoid: bigint;
}

export interface ObjectCallRequest {
  opening_hex: string;
  slot_index: number;
  creation_id: bigint;
  terminal: boolean;
  payout: ObjectPayout | null;
  fee_micronoid: bigint;
  expected_recovery?: boolean;
  expected_authority?: string;
  expected_call_height?: bigint;
  expected_txid?: string;
}

export interface ObjectCallPreview {
  txid: string;
  call_height: number | bigint;
  authority: string;
  recovery: boolean;
  terminal: boolean;
  successor: unknown;
  [key: string]: unknown;
}

export interface ObjectCallResult {
  transaction: { txid: string; [key: string]: unknown };
  call_height: number | bigint;
  successor: unknown;
  output_slot?: number;
  [key: string]: unknown;
}

export interface WalletAddressInfo {
  address: string;
  key_index: number;
  is_active: boolean;
  [key: string]: unknown;
}

export interface WalletSendPlan {
  amount_micronoid: number | bigint;
  fee_micronoid: number | bigint;
  total_spend_micronoid: number | bigint;
  input_count: number;
  output_count: number;
  change_micronoid: number | bigint;
  fee_breakdown?: unknown;
  [key: string]: unknown;
}

export interface WalletSendResult {
  txid: string;
  amount_micronoid?: number | bigint;
  fee_micronoid?: number | bigint;
  input_count?: number;
  output_count?: number;
  [key: string]: unknown;
}

export interface ObjectReceiptResult {
  valid: boolean;
  height?: number | bigint;
  txid?: string;
  terminal?: boolean;
  authority?: string;
  original?: unknown;
  successor?: unknown;
  input_micronoid?: number | bigint;
  fee_micronoid?: number | bigint;
  retained_micronoid?: number | bigint;
  payout?: unknown;
  [key: string]: unknown;
}
