"""Team books (Bagikan proyek): roles, who is where, versions, invites and encryption at rest."""
import pathlib
import sys
import tempfile
import time
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import accounts
import library
import team_books


class TeamBooks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.store = accounts.Accounts(pathlib.Path(self.tmp.name) / 'accounts.db')
        self.lib = library.Library(self.store, self.tmp.name)
        self.team = team_books.Team(self.store, self.tmp.name, self.lib.sealer)

    def member(self, email, plan='basic'):
        token = self.store.register(email, 'password-for-tests')
        if plan != 'basic':
            with self.store.connect() as db:
                db.execute('UPDATE users SET plan=?, plan_expires_at=? WHERE email=?', (plan, int(time.time()) + 86400, email))
        return self.store.user_for(token)

    def draft(self, text='Isi rahasia buku'):
        return {'id': 'x', 'title': 'Jelajah Yogyakarta', 'kind': 'buku', 'text': text, 'teamId': 'spoof', 'teamVersion': 99}

    def test_free_member_cannot_own_a_team_book(self):
        free = self.member('free@example.com')
        with self.assertRaises(accounts.AccountError) as raised:
            self.team.create(free, self.draft())
        self.assertEqual(raised.exception.status, 402)

    def test_invite_link_gives_its_title_for_the_preview(self):
        owner = self.member('owner@example.com', 'pro')
        book = self.team.create(owner, self.draft())
        token = self.team.invite(owner, book['id'], 'viewer')['token']
        self.assertEqual(self.team.title_for(token), 'Jelajah Yogyakarta')
        for bad in ('', 'x', 'a' * 24):
            self.assertIsNone(self.team.title_for(bad))
        self.team.revoke_invites(owner, book['id'])
        self.assertIsNone(self.team.title_for(token))

    def test_roles_lock_and_versions(self):
        owner = self.member('owner@example.com', 'pro')
        editor, viewer, stranger = (self.member(f'{n}@example.com') for n in ('editor', 'viewer', 'stranger'))
        book = self.team.create(owner, self.draft())
        book_id = book['id']
        self.assertEqual((book['role'], book['version']), ('owner', 1))
        with self.assertRaises(accounts.AccountError) as raised:        # not a member: the book does not exist for them
            self.team.get(stranger, book_id)
        self.assertEqual(raised.exception.status, 404)

        editor_link = self.team.invite(owner, book_id, 'editor')['token']
        viewer_link = self.team.invite(owner, book_id, 'viewer')['token']
        self.assertEqual(self.team.join(editor, editor_link)['role'], 'editor')
        self.assertEqual(self.team.join(viewer, viewer_link)['role'], 'viewer')
        with self.assertRaises(accounts.AccountError):                  # only the owner makes links
            self.team.invite(editor, book_id, 'editor')

        # both may write: a save needs only the newest version
        saved = self.team.save(editor, book_id, self.draft('dari editor'), 1)
        self.assertEqual(saved['version'], 2)
        with self.assertRaises(accounts.AccountError) as raised:        # made on an old version
            self.team.save(owner, book_id, self.draft('basi'), 1)
        self.assertEqual(raised.exception.status, 409)
        with self.assertRaises(accounts.AccountError) as raised:        # readers read only
            self.team.save(viewer, book_id, self.draft(), 2)
        self.assertEqual(raised.exception.status, 403)
        got = self.team.get(viewer, book_id)
        self.assertEqual((got['draft']['text'], got['version'], got['role']), ('dari editor', 2, 'viewer'))
        self.assertNotIn('teamId', got['draft'])                        # the server keeps its own team fields out of the book

        self.team.here(editor, book_id, [])
        listed = {row['id']: row for row in self.team.mine(viewer)}
        self.assertEqual(listed[book_id]['openBy'], 'editor')
        self.assertEqual(self.team.mine(stranger), [])

    def test_one_person_to_a_chapter(self):
        owner = self.member('owner@example.com', 'pro')
        editor, viewer = self.member('editor@example.com'), self.member('viewer@example.com')
        book_id = self.team.create(owner, self.draft())['id']
        self.team.join(editor, self.team.invite(owner, book_id, 'editor')['token'])
        self.team.join(viewer, self.team.invite(owner, book_id, 'viewer')['token'])

        first = self.team.here(owner, book_id, ['pembuka'])
        self.assertEqual((first['denied'], first['version'], first['role']), ([], 1, 'owner'))
        second = self.team.here(editor, book_id, ['pembuka', 'penutup'])
        self.assertEqual(second['denied'], ['pembuka'])                    # the owner was there first
        seen = {p['name']: p for p in second['people']}
        self.assertEqual((seen['owner']['chapters'], seen['editor']['chapters']), (['pembuka'], ['penutup']))
        self.assertEqual((seen['owner']['me'], seen['editor']['me']), (False, True))
        self.assertNotEqual(seen['owner']['color'], seen['editor']['color'])
        self.assertNotIn('userId', seen['owner'])

        reader = self.team.here(viewer, book_id, ['tengah'])             # a reader is seen but holds nothing
        self.assertEqual({p['name']: p['chapters'] for p in reader['people']}['viewer'], [])

        self.team.leave(owner, book_id)
        self.assertEqual(self.team.here(editor, book_id, ['pembuka'])['denied'], [])
        with self.store.connect() as db:                                   # a closed laptop stops counting
            db.execute('UPDATE team_presence SET seen_at=? WHERE book_id=?', (int(time.time()) - team_books.PRESENT_SECONDS - 1, book_id))
        again = self.team.here(owner, book_id, ['pembuka'])
        self.assertEqual((again['denied'], [p['name'] for p in again['people']]), ([], ['owner']))

    def test_members_can_be_changed_and_removed(self):
        owner = self.member('owner@example.com', 'pro')
        editor = self.member('editor@example.com')
        book_id = self.team.create(owner, self.draft())['id']
        self.team.join(editor, self.team.invite(owner, book_id, 'editor')['token'])
        with self.assertRaises(accounts.AccountError):
            self.team.set_role(editor, book_id, editor['id'], 'editor')
        self.team.set_role(owner, book_id, editor['id'], 'viewer')       # the demoted editor holds no chapter any more
        self.team.here(editor, book_id, ['pembuka'])
        self.assertEqual(self.team.here(owner, book_id, ['pembuka'])['denied'], [])
        listing = self.team.members(owner, book_id)
        self.assertEqual([m['role'] for m in listing['members']], ['owner', 'viewer'])
        self.assertEqual(listing['members'][1]['email'], 'editor@example.com')
        self.assertEqual(self.team.members(editor, book_id)['members'][1]['email'], '')   # only the owner sees emails
        self.team.remove_member(editor, book_id, editor['id'])           # a member may leave
        with self.assertRaises(accounts.AccountError):
            self.team.get(editor, book_id)
        with self.assertRaises(accounts.AccountError):                   # the owner cannot be removed
            self.team.remove_member(owner, book_id, owner['id'])

    def test_a_removed_member_cannot_come_back_by_the_old_link(self):
        owner = self.member('owner@example.com', 'pro')
        gone, stays = self.member('gone@example.com'), self.member('stays@example.com')
        book_id = self.team.create(owner, self.draft())['id']
        link = self.team.invite(owner, book_id, 'editor')['token']
        self.team.join(gone, link)
        self.team.join(stays, link)
        self.team.remove_member(owner, book_id, gone['id'])
        with self.assertRaises(accounts.AccountError) as raised:
            self.team.join(gone, link)
        self.assertEqual(raised.exception.status, 404)
        self.assertEqual(self.team.get(stays, book_id)['role'], 'editor')      # the others stay in
        fresh = self.team.invite(owner, book_id, 'editor')['token']
        self.team.remove_member(stays, book_id, stays['id'])                  # leaving on one's own keeps the link
        self.assertEqual(self.team.join(stays, fresh)['role'], 'editor')

    def test_revoked_link_and_delete(self):
        owner = self.member('owner@example.com', 'pro')
        late = self.member('late@example.com')
        book_id = self.team.create(owner, self.draft())['id']
        link = self.team.invite(owner, book_id, 'editor')['token']
        self.team.revoke_invites(owner, book_id)
        with self.assertRaises(accounts.AccountError) as raised:
            self.team.join(late, link)
        self.assertEqual(raised.exception.status, 404)
        with self.assertRaises(accounts.AccountError):
            self.team.delete(late, book_id)
        self.team.delete(owner, book_id)
        with self.assertRaises(accounts.AccountError):
            self.team.get(owner, book_id)
        self.assertEqual(list(pathlib.Path(self.tmp.name, 'team').glob('*.bin')), [])

    def test_book_is_encrypted_at_rest(self):
        owner = self.member('owner@example.com', 'pro')
        book_id = self.team.create(owner, self.draft('Kalimat sangat rahasia'))['id']
        raw = pathlib.Path(self.tmp.name, 'team', book_id + '.bin').read_bytes()
        self.assertNotIn(b'rahasia', raw)


if __name__ == '__main__':
    unittest.main()
