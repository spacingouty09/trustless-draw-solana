pub const SEED_CAMPAIGN: &[u8] = b"campaign";
pub const SEED_ENTRY: &[u8] = b"entry";

/// Matches the existing Postgres schema's num_winners cap (events table) —
/// keeps the N-winner draw's collision-rejection scan bounded and cheap.
pub const MAX_WINNERS: u8 = 50;

/// How many slots ahead `request_draw` commits to. The draw uses the
/// blockhash of this future slot (read from the SlotHashes sysvar once it
/// passes) as its randomness source — unknown to anyone, including the
/// campaign's own authority, at request time. ~40 slots is roughly
/// 15-20 seconds on Solana, long enough that the slot can't be predicted
/// when committed, short enough for a live demo not to feel stalled.
pub const DRAW_DELAY_SLOTS: u64 = 40;

/// Shortest grace period a campaign may set between its draw completing and
/// its entry accounts becoming closable (see close_entry). Right after
/// results is when a draw gets the most scrutiny, so entries stay live
/// lookups for at least this long. Each campaign picks its own value at
/// creation; this is only the floor the program enforces.
#[cfg(not(feature = "short-grace"))]
pub const MIN_CLOSE_GRACE_PERIOD_SECS: i64 = 2 * 24 * 60 * 60;

/// Testing builds only (`anchor build -- --features short-grace`, used for
/// the devnet deployment): a one-minute floor, so the whole entry lifecycle
/// including close_entry can be exercised in one sitting. Never deploy a
/// build with this feature to mainnet.
#[cfg(feature = "short-grace")]
pub const MIN_CLOSE_GRACE_PERIOD_SECS: i64 = 60;

/// Well-known address of the SlotHashes sysvar.
pub const SLOT_HASHES_SYSVAR_ID: &str = "SysvarS1otHashes111111111111111111111111111";
