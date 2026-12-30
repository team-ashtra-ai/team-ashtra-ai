#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
repo_root=$(git -C "$script_dir" rev-parse --show-toplevel)

fail() {
  printf 'Backup refused: %s\n' "$1" >&2
  exit 2
}

[[ -n "${PGSERVICE:-}" ]] || fail 'set PGSERVICE to a named libpq service; do not put a password in this command.'
[[ -n "${BACKUP_DIR:-}" ]] || fail 'set BACKUP_DIR to an existing private directory outside the repository.'
[[ -n "${BACKUP_GPG_RECIPIENT:-}" ]] || fail 'set BACKUP_GPG_RECIPIENT to the exact imported public-key fingerprint.'
[[ "$BACKUP_GPG_RECIPIENT" =~ ^[[:xdigit:]]{40,64}$ ]] || fail 'BACKUP_GPG_RECIPIENT must be a 40- or 64-character hexadecimal fingerprint.'
[[ -d "$BACKUP_DIR" && ! -L "$BACKUP_DIR" ]] || fail 'BACKUP_DIR must already exist and must not be a symbolic link.'

for command_name in pg_dump gpg sha256sum realpath stat; do
  command -v "$command_name" >/dev/null 2>&1 || fail "required command is unavailable: $command_name"
done

backup_dir=$(realpath -- "$BACKUP_DIR")
case "$backup_dir/" in
  "$repo_root/"|"$repo_root/"*) fail 'the backup destination must be outside the repository.' ;;
esac

owner=$(stat -c '%u' -- "$backup_dir") || fail 'could not verify backup destination ownership.'
mode=$(stat -c '%a' -- "$backup_dir") || fail 'could not verify backup destination permissions.'
[[ "$owner" == "$(id -u)" ]] || fail 'the backup destination must be owned by the current operator.'
[[ "$mode" =~ ^[0-7]{3,4}$ ]] || fail 'could not parse backup destination permissions.'
(( (8#$mode & 077) == 0 )) || fail 'the backup destination must not grant group or other access.'

gpg --batch --list-keys "$BACKUP_GPG_RECIPIENT" >/dev/null 2>&1 || fail 'the exact GPG recipient key is not available in this operator keyring.'

stamp=$(date -u +%Y%m%dT%H%M%SZ)
stage_dir=$(mktemp -d "$backup_dir/.ashtra-postgres.XXXXXXXX")
final_dir="$backup_dir/ashtra-postgres-$stamp-$$"
cleanup() { [[ -z "${stage_dir:-}" ]] || rm -rf -- "$stage_dir"; }
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

archive_name='school-database.pgdump.gpg'
pg_dump --no-password --format=custom --compress=9 \
  | gpg --batch --yes --trust-model always --recipient "$BACKUP_GPG_RECIPIENT" \
      --output "$stage_dir/$archive_name" --encrypt

archive_sha=$(sha256sum -- "$stage_dir/$archive_name" | cut -d ' ' -f 1)
[[ "$archive_sha" =~ ^[[:xdigit:]]{64}$ ]] || fail 'could not calculate the encrypted archive checksum.'
{
  printf 'format=postgresql-custom-format-encrypted\n'
  printf 'created_utc=%s\n' "$stamp"
  printf 'pg_dump=%s\n' "$(pg_dump --version)"
  printf 'archive=%s\n' "$archive_name"
  printf 'sha256=%s\n' "$archive_sha"
  printf 'coverage=single-database-schema-and-data\n'
  printf 'global_role_definitions=not-included\n'
  printf 'storage_object_bytes=not-included\n'
  printf 'provider_environment_configuration=not-included\n'
} > "$stage_dir/manifest.txt"

[[ ! -e "$final_dir" ]] || fail 'a backup already exists for this timestamp and process.'
mv -- "$stage_dir" "$final_dir"
stage_dir=''
printf 'Encrypted database backup created: %s\n' "$final_dir"
