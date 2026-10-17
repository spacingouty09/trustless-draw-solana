use anchor_lang::prelude::*;

// Both events are emitted with emit_cpi!, which records them as a self-CPI's
// instruction data rather than a log line — logs can be truncated, inner
// instructions can't. They're the permanent record once an Entry account
// has been closed (close_entry), and a second copy of the draw's inputs.

/// One participant's entry, as written by join_campaign.
#[event]
pub struct EntryCreated {
    pub campaign: Pubkey,
    pub entry: Pubkey,
    pub participant: Pubkey,
    pub entry_index: u32,
    pub verification_hash: [u8; 32],
    pub joined_at: i64,
}

/// Everything needed to recompute a draw, as resolved by resolve_draw.
#[event]
pub struct DrawResolved {
    pub campaign: Pubkey,
    pub randomness_target_slot: u64,
    pub randomness: [u8; 32],
    pub entry_count: u32,
    pub winner_indices: Vec<u32>,
    pub completed_at: i64,
}
