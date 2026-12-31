# PostgreSQL backup and isolated recovery runbook

## Status and scope

This runbook and `scripts/backup-school-postgres.sh` provide an operator-run encrypted database backup path. The script has been exercised only against the synthetic disposable PostgreSQL 17 database in `npm run test:school:postgres`. A current production destination, service profile, key custody, cadence and recovery target require separate verification. Do not treat this as recurring or production recovery acceptance.

The script streams `pg_dump` custom-format output into GPG encryption and writes a checksum manifest in a new mode-0700 directory. It refuses to write inside the repository, to a symlink destination, or to a destination not owned by the current operator with group/other permissions removed. The archive contains the selected database's schema and data as visible to the configured database role. It does **not** include global PostgreSQL role definitions, object-store file bytes, provider environment settings, or an export/reconciliation of provider events after restore. The role-permission and restore checks in the acceptance harness are synthetic regression evidence; they do not prove managed production role or grant recovery.

## Owner setup

1. Choose and approve a protected owner-managed backup destination and cadence. Keep it outside this repository. It must be on an encrypted device or encrypted filesystem, owned by the backup operator, and have mode `0700` (or stricter). This repo does not select a destination or schedule.
2. On the private operator machine, configure a named libpq service in a protected `pg_service.conf` and credentials through that machine's protected libpq credential mechanism. The production service must require TLS. Do not put connection strings, passwords, access tokens or project secrets in the repository or shell history.
3. Import the approved GPG public encryption key into the operator keyring. The private decryption key should be held separately under the owner's recovery controls. Record the exact 40- or 64-character public-key fingerprint privately.
4. Install compatible `pg_dump` and GPG command-line tools. Confirm the operator can connect read-only to the intended project before the first backup.

## Create a backup

Set the service name, approved existing destination, and public-key fingerprint in the operator's private shell environment, then run the script:

```sh
export PGSERVICE='owner-configured-service-name'
export BACKUP_DIR='/owner-approved/private/backup-directory'
export BACKUP_GPG_RECIPIENT='OWNER_APPROVED_PUBLIC_KEY_FINGERPRINT'
./scripts/backup-school-postgres.sh
```

The script creates a timestamped directory containing `school-database.pgdump.gpg` and `manifest.txt`. The manifest records the encrypted archive's SHA-256 checksum, tool version, UTC time, and explicit exclusions. It does not contain the service name, recipient fingerprint, project ID or connection details. It uses no plaintext dump file. Keep the encrypted directory and manifest together; copy both to the approved protected destination and verify the copied archive checksum.

Run on the owner-approved cadence and retain enough independent restore points to meet the owner's approved recovery-point objective. Review failed commands and destination capacity through a private operator channel. No automatic retention deletion is provided; do not delete older copies until the retention and restore policy has been approved and tested.

## Isolated restore rehearsal

Use a separate, network-isolated PostgreSQL project with outbound mail, calendar, Stripe and other provider jobs disabled. Never point the restore command at production. Check the encrypted checksum against `manifest.txt`, then stream the decrypted archive into `pg_restore` without saving plaintext:

```sh
archive='/owner-approved/private/backup-directory/ashtra-postgres-TIMESTAMP/school-database.pgdump.gpg'
expected=$(sed -n 's/^sha256=//p' "$(dirname -- "$archive")/manifest.txt")
actual=$(sha256sum -- "$archive" | awk '{print $1}')
test -n "$expected" && test "$actual" = "$expected"

set -o pipefail
gpg --batch --decrypt "$archive" \
  | pg_restore --exit-on-error --dbname='service=owner-configured-isolated-restore-service'
```

The target must be empty or prepared specifically for this restore. Managed role definitions and provider-owned configuration may require a separately reviewed setup; the custom database archive does not replace them. Do not resume outbound jobs or writes after restore until the operator has checked policies and grants, Auth/Storage relationships, object bytes, credit-ledger totals, reservations and calendar mappings against independent records, and reconciled provider events since the backup point.

Run `scripts/backend/school/verify-isolated-recovery.sql` against the isolated target with `psql -X -v ON_ERROR_STOP=1 -f ...`. It is read-only and reports selected record counts, policy and RLS fingerprints, foreign-key violations, and replication mode. Add checks for the actual owner-approved role/grant, storage-byte and provider-event evidence; this verifier alone does not cover them. Record backup time, restore time, recovery-point age, recovery duration, mismatches and the operator decision in the restricted recovery record, without copying customer data or provider payloads into Git.

## Acceptance still required

- Choose and document the owner-managed destination, cadence, encryption-key custody, retention, and recovery-point/recovery-time objectives.
- Run a fresh backup against the intended production project using protected credentials; verify checksum and decryption with the separate private key.
- Restore into the isolated project with provider delivery disabled. Prove managed role/grant equivalence, row and ledger consistency, storage objects/bytes, auth and reservation links, provider configuration and event reconciliation.
- Keep the full evidence and operator decision in protected storage. Update [status](STATUS.md) with a redacted result and [open work](ROADMAP.md) with unresolved gaps.
