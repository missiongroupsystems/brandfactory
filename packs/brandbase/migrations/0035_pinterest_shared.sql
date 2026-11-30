-- brandbase 1.25.0: one Pinterest account may link to several brands
-- (docs/completions/pinterest-shared-phases-1-to-1.md). A company with several brands often keeps
-- one Pinterest account for all of them. Each brand keeps its own row, its own sealed tokens from
-- its own sign-in (bound to that brand and account) and its own boards, so no brand reads or
-- changes another's row. Instagram, Facebook and TikTok stay one account to one brand: Meta's
-- webhooks find the brand by the account, and the sends to TikTok's inbox are per brand. The
-- index keeps the constraint's name, so the manifest still answers ACCOUNT_TAKEN for those.

ALTER TABLE brandbase.accounts DROP CONSTRAINT accounts_platform_account;

CREATE UNIQUE INDEX accounts_platform_account ON brandbase.accounts (platform, account_id)
  WHERE platform <> 'pinterest';
