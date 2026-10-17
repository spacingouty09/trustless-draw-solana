use anchor_lang::prelude::*;

use crate::constants::{SEED_CAMPAIGN, SEED_ENTRY};
use crate::error::ChaindrawError;
use crate::state::{Campaign, CampaignState, Entry};

#[derive(Accounts)]
pub struct CloseEntry<'info> {
    #[account(
        seeds = [SEED_CAMPAIGN, campaign.authority.as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.bump,
    )]
    pub campaign: Box<Account<'info, Campaign>>,

    // Closing returns the entry's rent deposit and frees the account. What a
    // participant needs to check survives elsewhere: the EntryCreated event
    // in their join transaction, and the draw's inputs on the campaign
    // account, which is never closed.
    #[account(
        mut,
        close = verifier,
        seeds = [SEED_ENTRY, campaign.key().as_ref(), entry.participant.as_ref()],
        bump = entry.bump,
    )]
    pub entry: Account<'info, Entry>,

    /// CHECK: rent refund destination, constrained to the campaign's
    /// verifier — the account that paid this entry's rent in join_campaign.
    /// Whoever cranks this, the deposit can only go back there.
    #[account(mut, address = campaign.verifier)]
    pub verifier: UncheckedAccount<'info>,

    /// Permissionless crank — anyone may close an entry once the rules in
    /// the handler allow it; no ownership check on this account.
    pub caller: Signer<'info>,
}

pub fn close_entry_handler(ctx: Context<CloseEntry>) -> Result<()> {
    let campaign = &ctx.accounts.campaign;
    let entry = &ctx.accounts.entry;

    // Entries stay live, readable accounts the whole time participants are
    // waiting for results: nothing closes before the draw has completed...
    require!(
        campaign.state == CampaignState::Completed,
        ChaindrawError::DrawNotCompleted
    );
    require_keys_eq!(
        entry.campaign,
        campaign.key(),
        ChaindrawError::EntryCampaignMismatch
    );
    // ...nor until the grace period the campaign was created with has passed.
    require!(
        Clock::get()?.unix_timestamp
            >= campaign
                .completed_at
                .saturating_add(campaign.close_grace_period),
        ChaindrawError::GracePeriodNotOver
    );

    // A winning entry is what claim_prize pays out against, so closing it
    // before payout would strand that prize in the vault.
    let winners = &campaign.winner_indices[0..campaign.winners_drawn as usize];
    if winners.contains(&entry.entry_index) {
        require!(entry.claimed, ChaindrawError::PrizeNotClaimed);
    }

    Ok(())
}
