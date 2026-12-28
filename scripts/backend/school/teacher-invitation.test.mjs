import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canDeliverMessage } from '../../../supabase/functions/send-approved-email/policy.mjs';

const migration = await readFile(new URL('../../../supabase/migrations/20261228153000_allow_inactive_teacher_invites.sql', import.meta.url), 'utf8');

test('teacher invitations can be sent before publication and require an administrator', () => {
  assert.match(migration, /not public\.ashtra_school_is_admin\(\)/);
  assert.match(migration, /lower\(btrim\(coalesce\(p_email/);
  assert.match(migration, /where t\.id=p_teacher_id;/);
  assert.doesNotMatch(migration, /where t\.id=p_teacher_id and t\.active/);
  assert.match(migration, /teacher_accounts where teacher_id=p_teacher_id/);
  assert.match(migration, /'enrollment_invite','approved'/);
  assert.match(migration, /insert into ashtra_school\.teacher_invites/);
  assert.match(migration, /expires_at=excluded\.expires_at/);
  assert.match(migration, /revoke all on function public\.ashtra_invite_teacher/);
  assert.match(migration, /grant execute on function public\.ashtra_invite_teacher\(uuid,text,text\) to authenticated/);
  assert.equal(canDeliverMessage({
    status: 'approved', approved_by: 'administrator', approved_at: new Date().toISOString(),
    channel: 'email', category: 'transactional', template_key: 'enrollment_invite',
    payload: { subject: 'Invitation', text: 'Register at ash-tra.com/portal/register/' },
  }), true);
});
