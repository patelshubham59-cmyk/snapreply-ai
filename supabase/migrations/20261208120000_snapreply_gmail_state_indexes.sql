-- SnapReply AI: index the private Gmail OAuth state lookup and cleanup columns.
-- This is additive and does not change or remove existing data.

create index if not exists snapreply_gmail_oauth_states_user_id_idx
  on private.snapreply_gmail_oauth_states (user_id);

create index if not exists snapreply_gmail_oauth_states_expires_at_idx
  on private.snapreply_gmail_oauth_states (expires_at);
