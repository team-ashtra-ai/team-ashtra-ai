# ASH-TRA service connections

Supabase is the school backend. Resend is the only email delivery provider.
The website repository is the existing local `team-ashtra-ai` checkout.

## Public configuration

- Project reference: `girhytnjqizlklfpynkk`
- API URL: `https://girhytnjqizlklfpynkk.supabase.co`
- Publishable key: `sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9`
- GitHub HTTPS: `https://github.com/team-ashtra-ai/team-ashtra-ai.git`
- GitHub SSH: `git@github.com:team-ashtra-ai/team-ashtra-ai.git`

The URL/key/provider are recorded in `assets/js/site-config.js`. This records
configuration only; it does not change the current form submission paths or
make private tables accessible. Never put a Supabase server secret, database
password or Resend API key in browser code.

## Supabase operator setup

The supplied connection string is a template, not a working credential:

```text
postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.girhytnjqizlklfpynkk.supabase.co:5432/postgres
```

Keep the real password in a private secret store, not this repository.
Do not replace HQ's own `DATABASE_URL` with the school database URL.
The founder supplied this CLI setup sequence:

```bash
supabase login
supabase init
supabase link --project-ref girhytnjqizlklfpynkk
```

Before running, check the installed CLI version/help, existing configuration
and authenticated account. Skip init when the checkout is already initialized.
These commands were recorded, not executed: login is interactive, and the
latest rechecked provider project state is ACTIVE_HEALTHY. Initialization/linking
alone does not configure the intake endpoint or private credentials.

## Email and repository operations

Resend API credentials belong in the dedicated Edge Function secret store.
The current sender function already uses Resend. Verify sender/reply-to and
review the exact recipient and message before any send.

`gh repo clone team-ashtra-ai/team-ashtra-ai` is the clone command for a new
checkout. This checkout already exists and uses the SSH origin above; do not
clone over it. Local edits are authorized. The active GitHub CLI account last
reported no push permission; SSH reads worked, while SSH writes were not tested.
No push or deployment is implied by adding this configuration.
