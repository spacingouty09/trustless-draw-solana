// Shared helpers for the ChainDraw ops scripts (devnet-demo, close-entries,
// verify-campaign). Plain @solana/web3.js, no Anchor TS SDK, like the rest of
// scripts/. Mirrors programs/chaindraw/src — keep the decoders in step with
// state.rs / events.rs field order and the builders with each instruction's
// account list.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
} from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey("mVfGuxEb9jWRWpf2n7wzRmEESqdvCWaBx9zQCALuJWz");

// RPC_URL overrides the cluster (e.g. http://127.0.0.1:8899 for a local
// solana-test-validator). Reading a closed entry's record means reading
// transaction history, so use an RPC that keeps full history for old campaigns.
export const DEVNET_RPC = "https://api.devnet.solana.com";
export const RPC_URL = process.env.RPC_URL || DEVNET_RPC;
export const conn = new Connection(RPC_URL, "confirmed");

// Default close grace period for new campaigns, overridable with
// ENTRY_CLOSE_GRACE_PERIOD: a number and a unit — s, m, h or d (30d, 12h, 1m).
// Each campaign stores its own value at creation, so changing this only
// affects campaigns created afterwards. The program enforces the minimum
// (MIN_CLOSE_GRACE_PERIOD_SECS: 2 days, or 60s in short-grace testing builds)
// and rejects anything shorter with GracePeriodTooShort.
export const DEFAULT_CLOSE_GRACE_PERIOD = "30d";
const UNIT_SECS = { s: 1, m: 60, h: 60 * 60, d: 24 * 60 * 60 };

export function closeGracePeriodSecs(env = process.env) {
  const raw = env.ENTRY_CLOSE_GRACE_PERIOD || DEFAULT_CLOSE_GRACE_PERIOD;
  const match = /^(\d+(?:\.\d+)?)([smhd])$/.exec(raw.trim());
  if (!match || Number(match[1]) <= 0) {
    throw new Error(
      `ENTRY_CLOSE_GRACE_PERIOD must be a number and a unit (s, m, h or d), e.g. 30d or 1m (got "${raw}")`,
    );
  }
  return Math.round(Number(match[1]) * UNIT_SECS[match[2]]);
}

/** 2592000 → "30 days", 60 → "1 minute". */
export function fmtDuration(secs) {
  const n = Number(secs);
  const units = [
    ["day", UNIT_SECS.d],
    ["hour", UNIT_SECS.h],
    ["minute", UNIT_SECS.m],
    ["second", 1],
  ];
  const [unit, size] = units.find(([, size]) => n >= size && n % size === 0) ?? ["second", 1];
  return `${n / size} ${unit}${n / size === 1 ? "" : "s"}`;
}

const sha256 = (s) => createHash("sha256").update(s).digest();
const ixDisc = (name) => sha256(`global:${name}`).subarray(0, 8);
const eventDisc = (name) => sha256(`event:${name}`).subarray(0, 8);

export const DISC = Object.fromEntries(
  [
    "create_campaign",
    "join_campaign",
    "request_draw",
    "resolve_draw",
    "claim_prize",
    "close_entry",
  ].map((n) => [n, ixDisc(n)]),
);
const EVENT_DISC = {
  EntryCreated: eventDisc("EntryCreated"),
  DrawResolved: eventDisc("DrawResolved"),
};
// anchor_lang::event::EVENT_IX_TAG (0x1d9acb512ea545e4), little-endian — the
// prefix of every emit_cpi! self-CPI's instruction data.
const EVENT_IX_TAG_LE = Buffer.from("e445a52e51cb9a1d", "hex");

const SEED_CAMPAIGN = Buffer.from("campaign");
const SEED_ENTRY = Buffer.from("entry");
export const SLOT_HASHES_SYSVAR = new PublicKey("SysvarS1otHashes111111111111111111111111111");
export const EVENT_AUTHORITY = PublicKey.findProgramAddressSync(
  [Buffer.from("__event_authority")],
  PROGRAM_ID,
)[0];

// Entry::SPACE in state.rs; `campaign` sits after the discriminator and participant.
export const ENTRY_SPACE = 118;
const ENTRY_CAMPAIGN_OFFSET = 8 + 32;

export function loadKeypair(
  p = process.env.KEYPAIR || path.join(os.homedir(), ".config/solana/id.json"),
) {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
}

export function u64le(n) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
}
export function i64le(n) {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return b;
}
export function u32le(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}

export function campaignPda(authority, campaignId) {
  return PublicKey.findProgramAddressSync(
    [SEED_CAMPAIGN, authority.toBuffer(), u64le(campaignId)],
    PROGRAM_ID,
  )[0];
}
export function entryPda(campaign, participant) {
  return PublicKey.findProgramAddressSync(
    [SEED_ENTRY, campaign.toBuffer(), participant.toBuffer()],
    PROGRAM_ID,
  )[0];
}

// EndingTrigger::ResponseCount { target_entry_count } — variant index 1.
export function encodeResponseCountTrigger(targetEntryCount) {
  return Buffer.concat([Buffer.from([1]), u32le(targetEntryCount)]);
}

const w = (pubkey) => ({ pubkey, isSigner: false, isWritable: true });
const r = (pubkey) => ({ pubkey, isSigner: false, isWritable: false });
const ws = (pubkey) => ({ pubkey, isSigner: true, isWritable: true });
const rs = (pubkey) => ({ pubkey, isSigner: true, isWritable: false });
const ix = (keys, data) => new TransactionInstruction({ programId: PROGRAM_ID, keys, data });
const eventCpiKeys = () => [r(EVENT_AUTHORITY), r(PROGRAM_ID)];

export function createCampaignIx({
  campaign,
  authority,
  campaignId,
  verifier,
  prizeAmount,
  startTime,
  endingTrigger,
  numWinners,
  closeGracePeriod,
}) {
  return ix(
    [w(campaign), ws(authority), r(SystemProgram.programId)],
    Buffer.concat([
      DISC.create_campaign,
      u64le(campaignId),
      verifier.toBuffer(),
      u64le(prizeAmount),
      i64le(startTime),
      endingTrigger,
      Buffer.from([numWinners]),
      i64le(closeGracePeriod),
    ]),
  );
}
export function joinCampaignIx({ campaign, entry, verifier, participant, verificationHash }) {
  return ix(
    [
      w(campaign),
      w(entry),
      ws(verifier),
      rs(participant),
      r(SystemProgram.programId),
      ...eventCpiKeys(),
    ],
    Buffer.concat([DISC.join_campaign, verificationHash]),
  );
}
export function requestDrawIx({ campaign, caller }) {
  return ix([w(campaign), rs(caller)], DISC.request_draw);
}
export function resolveDrawIx({ campaign }) {
  return ix([w(campaign), r(SLOT_HASHES_SYSVAR), ...eventCpiKeys()], DISC.resolve_draw);
}
export function claimPrizeIx({ campaign, entry, participant, caller }) {
  return ix([w(campaign), w(entry), w(participant), ws(caller)], DISC.claim_prize);
}
export function closeEntryIx({ campaign, entry, verifier, caller }) {
  return ix([r(campaign), w(entry), w(verifier), rs(caller)], DISC.close_entry);
}

// Sequential Borsh-aware decoder for the Campaign account (skips the 8-byte
// Anchor discriminator). EndingTrigger is variable-length in Borsh, so
// everything after it is read with a moving cursor, not fixed offsets.
export function decodeCampaign(data) {
  let o = 8;
  const authority = new PublicKey(data.subarray(o, o + 32));
  o += 32;
  const verifier = new PublicKey(data.subarray(o, o + 32));
  o += 32;
  const campaignId = data.readBigUInt64LE(o);
  o += 8;
  const prizeAmount = data.readBigUInt64LE(o);
  o += 8;
  const startTime = data.readBigInt64LE(o);
  o += 8;
  const triggerTag = data.readUInt8(o);
  o += 1;
  let endingTrigger;
  if (triggerTag === 0) {
    endingTrigger = { kind: "Time", endTime: data.readBigInt64LE(o) };
    o += 8;
  } else {
    endingTrigger = { kind: "ResponseCount", targetEntryCount: data.readUInt32LE(o) };
    o += 4;
  }
  const entryCount = data.readUInt32LE(o);
  o += 4;
  const numWinners = data.readUInt8(o);
  o += 1;
  const state = ["Open", "Drawing", "Completed", "Cancelled"][data.readUInt8(o)];
  o += 1;
  const randomnessTargetSlot = data.readBigUInt64LE(o);
  o += 8;
  const winnerIndices = [];
  for (let i = 0; i < 50; i++) {
    winnerIndices.push(data.readUInt32LE(o));
    o += 4;
  }
  const winnersDrawn = data.readUInt8(o);
  o += 1;
  const bump = data.readUInt8(o);
  o += 1;
  // Appended after the M1 deploy; campaigns created before it don't have them.
  const hasAuditFields = data.length >= o + 8 + 32 + 8;
  const closeGracePeriod = hasAuditFields ? data.readBigInt64LE(o) : null;
  o += 8;
  const randomness = hasAuditFields ? Buffer.from(data.subarray(o, o + 32)) : null;
  o += 32;
  const completedAt = hasAuditFields ? data.readBigInt64LE(o) : null;
  o += 8;
  return {
    authority,
    verifier,
    campaignId,
    prizeAmount,
    startTime,
    endingTrigger,
    entryCount,
    numWinners,
    state,
    randomnessTargetSlot,
    winnerIndices: winnerIndices.slice(0, winnersDrawn),
    winnersDrawn,
    bump,
    closeGracePeriod,
    randomness,
    completedAt,
  };
}

export function decodeEntry(data) {
  let o = 8;
  const participant = new PublicKey(data.subarray(o, o + 32));
  o += 32;
  const campaign = new PublicKey(data.subarray(o, o + 32));
  o += 32;
  const entryIndex = data.readUInt32LE(o);
  o += 4;
  const verificationHash = Buffer.from(data.subarray(o, o + 32));
  o += 32;
  const joinedAt = data.readBigInt64LE(o);
  o += 8;
  const claimed = data.readUInt8(o) === 1;
  o += 1;
  return { participant, campaign, entryIndex, verificationHash, joinedAt, claimed };
}

export async function fetchCampaign(campaign) {
  const info = await conn.getAccountInfo(campaign);
  if (!info) throw new Error(`No campaign account at ${campaign.toBase58()}`);
  if (!info.owner.equals(PROGRAM_ID))
    throw new Error(`${campaign.toBase58()} isn't owned by the ChainDraw program`);
  return decodeCampaign(info.data);
}

/** Live entry accounts for a campaign — closed ones no longer show up here. */
export async function fetchLiveEntries(campaign) {
  const accounts = await conn.getProgramAccounts(PROGRAM_ID, {
    filters: [
      { dataSize: ENTRY_SPACE },
      { memcmp: { offset: ENTRY_CAMPAIGN_OFFSET, bytes: campaign.toBase58() } },
    ],
  });
  return accounts.map(({ pubkey, account }) => ({
    address: pubkey,
    lamports: account.lamports,
    ...decodeEntry(account.data),
  }));
}

/** Same algorithm as resolve_draw: sha256(randomness || i as u32 LE)[0..4] mod entry_count. */
export function recomputeWinners(randomness, entryCount, numWinners) {
  const picked = [];
  for (let i = 0; picked.length < numWinners; i++) {
    const h = createHash("sha256").update(randomness).update(u32le(i)).digest();
    const candidate = h.readUInt32LE(0) % entryCount;
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
}

function decodeEvent(body) {
  const name = Object.keys(EVENT_DISC).find((n) => body.subarray(0, 8).equals(EVENT_DISC[n]));
  let o = 8;
  if (name === "EntryCreated") {
    const campaign = new PublicKey(body.subarray(o, o + 32));
    o += 32;
    const entry = new PublicKey(body.subarray(o, o + 32));
    o += 32;
    const participant = new PublicKey(body.subarray(o, o + 32));
    o += 32;
    const entryIndex = body.readUInt32LE(o);
    o += 4;
    const verificationHash = Buffer.from(body.subarray(o, o + 32));
    o += 32;
    const joinedAt = body.readBigInt64LE(o);
    return { name, campaign, entry, participant, entryIndex, verificationHash, joinedAt };
  }
  if (name === "DrawResolved") {
    const campaign = new PublicKey(body.subarray(o, o + 32));
    o += 32;
    const randomnessTargetSlot = body.readBigUInt64LE(o);
    o += 8;
    const randomness = Buffer.from(body.subarray(o, o + 32));
    o += 32;
    const entryCount = body.readUInt32LE(o);
    o += 4;
    const n = body.readUInt32LE(o);
    o += 4;
    const winnerIndices = [];
    for (let i = 0; i < n; i++, o += 4) winnerIndices.push(body.readUInt32LE(o));
    const completedAt = body.readBigInt64LE(o);
    return {
      name,
      campaign,
      randomnessTargetSlot,
      randomness,
      entryCount,
      winnerIndices,
      completedAt,
    };
  }
  return null;
}

/**
 * Reads one transaction from history: which ChainDraw instructions it ran
 * and which events the program recorded. Only inner instructions invoked on
 * the ChainDraw program itself count as events — the program's event
 * handler rejects any that its own event authority didn't sign.
 */
export async function readTransaction(signature) {
  const tx = await conn.getParsedTransaction(signature, { maxSupportedTransactionVersion: 0 });
  if (!tx) return null;
  const isOurs = (i) => i.programId.equals(PROGRAM_ID) && typeof i.data === "string";
  const instructions = tx.transaction.message.instructions.filter(isOurs).map((i) => {
    const data = Buffer.from(bs58.decode(i.data));
    return Object.keys(DISC).find((n) => data.subarray(0, 8).equals(DISC[n])) ?? "unknown";
  });
  const events = (tx.meta?.innerInstructions ?? [])
    .flatMap((inner) => inner.instructions)
    .filter(isOurs)
    .map((i) => Buffer.from(bs58.decode(i.data)))
    .filter((d) => d.subarray(0, 8).equals(EVENT_IX_TAG_LE))
    .map((d) => decodeEvent(d.subarray(8)))
    .filter(Boolean);
  return {
    signature,
    slot: tx.slot,
    blockTime: tx.blockTime,
    failed: tx.meta?.err != null,
    instructions,
    events,
  };
}

/** Every successful transaction that touched `address`, oldest first. */
export async function historyOf(address) {
  const sigs = [];
  let before;
  for (;;) {
    const page = await conn.getSignaturesForAddress(address, { before, limit: 1000 });
    sigs.push(...page.filter((s) => s.err == null).map((s) => s.signature));
    if (page.length < 1000) break;
    before = page[page.length - 1].signature;
  }
  return sigs.reverse();
}

/** The cluster's current unix time, which is what the program's clock checks use. */
export async function clusterTime() {
  return BigInt(await conn.getBlockTime(await conn.getSlot("confirmed")));
}

export function explorerUrl(kind, id) {
  const cluster =
    RPC_URL === DEVNET_RPC
      ? "cluster=devnet"
      : `cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `https://explorer.solana.com/${kind}/${id}?${cluster}`;
}

export const fmtTime = (unix) => new Date(Number(unix) * 1000).toISOString().replace(".000Z", "Z");
