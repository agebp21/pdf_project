"""Team books ("Bagikan proyek" in Buat Buku): one book that several members work on.

The owner turns a book into a team project; the server keeps the book (the same
JSON the browser keeps), sealed at rest with the My Library key. Members join
through an invite link as editor or reader. Everyone who may edit can work at
the same time: a save names the version it was made on and is refused when a
newer one exists, and the page then joins both (assets/team-merge.js) and saves
again. Who is where is told by `here`: each open page reports the chapters it
is working on, one person to a chapter, and the claim lapses (PRESENT_SECONDS)
when the page stops reporting, so a closed laptop never blocks the team.

Who may open the feature: the owner needs a plan that keeps books on the server
(Medium or Pro, see TEAM_LIMITS). Invited members join with any plan.
"""
import json
import re
import secrets
import threading
import time
from pathlib import Path

from accounts import AccountError

MB = 1024 * 1024
MAX_DRAFT = 40 * MB            # one book, as JSON (images inside are data URLs)
PRESENT_SECONDS = 20           # an open page reports about every 4 s
TEAM_LIMITS = {'basic': 0, 'medium': 5, 'pro': 30}      # team books one member may own, per plan
MAX_MEMBERS = 20
MAX_INVITES = 10
ROLES = ('editor', 'viewer')
ID_RE = re.compile(r'[0-9a-f]{32}')
TOKEN_RE = re.compile(r'[A-Za-z0-9_-]{16,64}')
NOT_FOUND = 'Proyek tim tidak ditemukan.'


class Team:
    def __init__(self, store, folder, sealer):
        self.store = store                       # accounts.Accounts (same SQLite database)
        self.sealer = sealer                     # library.Sealer: the same encryption as My Library
        self.folder = Path(folder) / 'team'
        self.folder.mkdir(parents=True, exist_ok=True)
        self._turn = threading.Lock()            # one save or claim at a time
        with store.connect() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS team_books(
                    id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    title TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, size INTEGER NOT NULL DEFAULT 0,
                    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, updated_by INTEGER,
                    lock_user INTEGER, lock_at INTEGER NOT NULL DEFAULT 0);
                CREATE INDEX IF NOT EXISTS team_owner ON team_books(owner_id);
                CREATE TABLE IF NOT EXISTS team_members(
                    book_id TEXT NOT NULL REFERENCES team_books(id) ON DELETE CASCADE,
                    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    role TEXT NOT NULL, added_at INTEGER NOT NULL, PRIMARY KEY(book_id, user_id));
                CREATE INDEX IF NOT EXISTS team_member_user ON team_members(user_id);
                CREATE TABLE IF NOT EXISTS team_invites(
                    token TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES team_books(id) ON DELETE CASCADE,
                    role TEXT NOT NULL, created_by INTEGER NOT NULL, created_at INTEGER NOT NULL);
                CREATE INDEX IF NOT EXISTS team_invite_book ON team_invites(book_id);
                CREATE TABLE IF NOT EXISTS team_presence(
                    book_id TEXT NOT NULL, user_id INTEGER NOT NULL, chapters TEXT NOT NULL DEFAULT '[]',
                    seen_at INTEGER NOT NULL, PRIMARY KEY(book_id, user_id));
            ''')

    # ---- helpers -----------------------------------------------------------
    def _path(self, book_id):
        if not book_id or not ID_RE.fullmatch(book_id):
            raise AccountError(404, NOT_FOUND)
        return self.folder / (book_id + '.bin')

    @staticmethod
    def _label(row):
        """A member's display name: nickname, name, or the part of the email before the @."""
        keys = row.keys()
        for key in ('nickname', 'name'):
            if key in keys and str(row[key] or '').strip():
                return str(row[key]).strip()[:60]
        return str(row['email'] or '').split('@')[0][:60] or 'Anggota'

    def _user_row(self, db, user_id):
        return db.execute('SELECT * FROM users WHERE id=?', (user_id,)).fetchone()

    def _name(self, db, user_id):
        row = self._user_row(db, user_id) if user_id else None
        return self._label(row) if row else ''

    def _book(self, db, book_id):
        if not book_id or not ID_RE.fullmatch(book_id):
            raise AccountError(404, NOT_FOUND)
        row = db.execute('SELECT * FROM team_books WHERE id=?', (book_id,)).fetchone()
        if not row:
            raise AccountError(404, NOT_FOUND)
        return row

    def _role(self, db, user, row):
        if row['owner_id'] == user['id']:
            return 'owner'
        member = db.execute('SELECT role FROM team_members WHERE book_id=? AND user_id=?', (row['id'], user['id'])).fetchone()
        if not member:
            raise AccountError(404, NOT_FOUND)         # not a member: the project does not exist for this person
        return member['role']

    def _present(self, db, row):
        """The members with the book open now: name, a colour number that stays theirs, and the chapters they are on."""
        ids = [row['owner_id']] + [m['user_id'] for m in db.execute(
            'SELECT user_id FROM team_members WHERE book_id=? ORDER BY added_at, user_id', (row['id'],)).fetchall()]
        people = []
        for item in db.execute('SELECT * FROM team_presence WHERE book_id=? AND seen_at>? ORDER BY user_id',
                               (row['id'], int(time.time()) - PRESENT_SECONDS)).fetchall():
            if item['user_id'] in ids:
                people.append(dict(userId=item['user_id'], name=self._name(db, item['user_id']),
                                   color=ids.index(item['user_id']), chapters=json.loads(item['chapters'])))
        return people

    def _read(self, book_id):
        path = self._path(book_id)
        try:
            return json.loads(self.sealer.open(path.read_bytes()).decode('utf-8'))
        except (OSError, ValueError):
            raise AccountError(404, NOT_FOUND)

    def _write(self, book_id, draft):
        data = json.dumps(draft, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
        if len(data) > MAX_DRAFT:
            raise AccountError(413, 'Buku terlalu besar untuk disimpan sebagai proyek tim.')
        path = self._path(book_id)
        tmp = path.with_suffix('.tmp')
        tmp.write_bytes(self.sealer.seal(data))
        tmp.replace(path)
        return len(data)

    @staticmethod
    def _clean(draft):
        if not isinstance(draft, dict) or not isinstance(draft.get('text', ''), str):
            raise AccountError(400, 'Data buku tidak valid.')
        draft = {key: value for key, value in draft.items() if not str(key).startswith('team')}      # the server owns these
        title = re.sub(r'\s+', ' ', str(draft.get('title') or '')).strip()[:150]
        draft['title'] = title      # the book may have no title yet; the list of books still needs a name
        return draft, title or 'Buku tanpa judul'

    # ---- projects ----------------------------------------------------------
    def create(self, user, draft):
        limit = TEAM_LIMITS.get(user['plan'], 0)
        if not limit:
            raise AccountError(402, 'Proyek tim tersedia di paket Medium dan Pro. Upgrade untuk membagikan buku ke tim.')
        draft, title = self._clean(draft)
        with self.store.connect() as db:
            owned = db.execute('SELECT COUNT(*) AS n FROM team_books WHERE owner_id=?', (user['id'],)).fetchone()['n']
            if owned >= limit:
                raise AccountError(402, 'Batas proyek tim paket ini sudah penuh. Hapus proyek lama atau upgrade paket.')
            book_id, now = secrets.token_hex(16), int(time.time())
            size = self._write(book_id, draft)
            db.execute('INSERT INTO team_books(id, owner_id, title, version, size, created_at, updated_at, updated_by)'
                       ' VALUES(?,?,?,?,?,?,?,?)', (book_id, user['id'], title, 1, size, now, now, user['id']))
        return dict(id=book_id, version=1, role='owner', title=title)

    def mine(self, user):
        with self.store.connect() as db:
            rows = db.execute('SELECT b.*, CASE WHEN b.owner_id=? THEN \'owner\' ELSE m.role END AS my_role FROM team_books b '
                              'LEFT JOIN team_members m ON m.book_id=b.id AND m.user_id=? '
                              'WHERE b.owner_id=? OR m.user_id=? ORDER BY b.updated_at DESC',
                              (user['id'],) * 4).fetchall()
            out = []
            for row in rows:
                others = [p['name'] for p in self._present(db, row) if p['userId'] != user['id']]
                out.append(dict(id=row['id'], title=row['title'], role=row['my_role'], version=row['version'],
                                updatedAt=row['updated_at'], updatedBy=self._name(db, row['updated_by']),
                                openBy=', '.join(others)))
        return out

    def state(self, user, book_id):
        with self.store.connect() as db:
            row = self._book(db, book_id)
            role = self._role(db, user, row)
            return dict(id=row['id'], title=row['title'], role=role, version=row['version'], updatedAt=row['updated_at'],
                        updatedBy=self._name(db, row['updated_by']),
                        owner=self._name(db, row['owner_id']))

    def get(self, user, book_id):
        info = self.state(user, book_id)
        info['draft'] = self._read(book_id)
        return info

    def save(self, user, book_id, draft, base_version):
        draft, title = self._clean(draft)
        with self._turn, self.store.connect() as db:
            row = self._book(db, book_id)
            if self._role(db, user, row) == 'viewer':
                raise AccountError(403, 'Kamu hanya bisa membaca proyek ini.')
            if int(base_version or 0) != row['version']:
                raise AccountError(409, 'Ada versi yang lebih baru dari anggota lain.')
            size = self._write(book_id, draft)
            now = int(time.time())
            db.execute('UPDATE team_books SET title=?, version=version+1, size=?, updated_at=?, updated_by=? WHERE id=?',
                       (title, size, now, user['id'], book_id))
        return dict(version=row['version'] + 1, title=title, updatedAt=now)

    def here(self, user, book_id, chapters):
        """This page reports where it is working; answers with the version and everyone present.
        A chapter someone else is already on is not given: it comes back in `denied`."""
        wanted = [str(c)[:100] for c in chapters if str(c).strip()][:30] if isinstance(chapters, list) else []
        with self._turn, self.store.connect() as db:
            row = self._book(db, book_id)
            role = self._role(db, user, row)
            if role == 'viewer':
                wanted = []
            taken = {c for p in self._present(db, row) if p['userId'] != user['id'] for c in p['chapters']}
            db.execute('INSERT INTO team_presence(book_id, user_id, chapters, seen_at) VALUES(?,?,?,?) '
                       'ON CONFLICT(book_id, user_id) DO UPDATE SET chapters=excluded.chapters, seen_at=excluded.seen_at',
                       (book_id, user['id'], json.dumps([c for c in wanted if c not in taken], ensure_ascii=False), int(time.time())))
            people = [dict(p, me=p.pop('userId') == user['id']) for p in self._present(db, row)]
        return dict(role=role, version=row['version'], people=people, denied=[c for c in wanted if c in taken])

    def leave(self, user, book_id):
        with self.store.connect() as db:
            db.execute('DELETE FROM team_presence WHERE book_id=? AND user_id=?', (book_id, user['id']))
        return dict(ok=True)

    def delete(self, user, book_id):
        with self.store.connect() as db:
            row = self._book(db, book_id)
            if self._role(db, user, row) != 'owner':
                raise AccountError(403, 'Hanya pemilik yang bisa menghapus proyek tim.')
            for table in ('team_presence', 'team_invites', 'team_members', 'team_books'):
                db.execute(f'DELETE FROM {table} WHERE ' + ('id' if table == 'team_books' else 'book_id') + '=?', (book_id,))
        try:
            self._path(book_id).unlink()
        except OSError:
            pass

    # ---- members and invites -------------------------------------------------
    def members(self, user, book_id):
        with self.store.connect() as db:
            row = self._book(db, book_id)
            role = self._role(db, user, row)
            rows = db.execute('SELECT m.user_id, m.role, u.* FROM team_members m JOIN users u ON u.id=m.user_id '
                              'WHERE m.book_id=? ORDER BY m.added_at', (book_id,)).fetchall()
            owner = self._user_row(db, row['owner_id'])
            people = [dict(userId=owner['id'], name=self._label(owner), role='owner', me=owner['id'] == user['id'],
                           email=owner['email'] if role == 'owner' else '')]
            for member in rows:
                people.append(dict(userId=member['user_id'], name=self._label(member), role=member['role'],
                                   me=member['user_id'] == user['id'], email=member['email'] if role == 'owner' else ''))
            invites = []
            if role == 'owner':
                invites = [dict(token=item['token'], role=item['role']) for item in db.execute(
                    'SELECT token, role FROM team_invites WHERE book_id=? ORDER BY created_at', (book_id,)).fetchall()]
        return dict(role=role, members=people, invites=invites)

    def invite(self, user, book_id, role):
        if role not in ROLES:
            raise AccountError(400, 'Peran tidak valid.')
        with self.store.connect() as db:
            row = self._book(db, book_id)
            if self._role(db, user, row) != 'owner':
                raise AccountError(403, 'Hanya pemilik yang bisa membuat tautan undangan.')
            if db.execute('SELECT COUNT(*) AS n FROM team_invites WHERE book_id=?', (book_id,)).fetchone()['n'] >= MAX_INVITES:
                raise AccountError(400, 'Terlalu banyak tautan undangan. Matikan tautan lama dulu.')
            token = secrets.token_urlsafe(18)
            db.execute('INSERT INTO team_invites(token, book_id, role, created_by, created_at) VALUES(?,?,?,?,?)',
                       (token, book_id, role, user['id'], int(time.time())))
        return dict(token=token, role=role)

    def title_for(self, token):
        """The title behind an invite link, for the link's preview; None when the link does not work."""
        if not token or not TOKEN_RE.fullmatch(str(token)):
            return None
        with self.store.connect() as db:
            row = db.execute('SELECT b.title FROM team_invites i JOIN team_books b ON b.id=i.book_id WHERE i.token=?', (token,)).fetchone()
        return row['title'] if row else None

    def revoke_invites(self, user, book_id):
        with self.store.connect() as db:
            row = self._book(db, book_id)
            if self._role(db, user, row) != 'owner':
                raise AccountError(403, 'Hanya pemilik yang bisa mematikan tautan undangan.')
            db.execute('DELETE FROM team_invites WHERE book_id=?', (book_id,))

    def join(self, user, token):
        if not token or not TOKEN_RE.fullmatch(str(token)):
            raise AccountError(404, 'Tautan undangan tidak berlaku lagi.')
        with self.store.connect() as db:
            invite = db.execute('SELECT * FROM team_invites WHERE token=?', (token,)).fetchone()
            if not invite:
                raise AccountError(404, 'Tautan undangan tidak berlaku lagi.')
            row = self._book(db, invite['book_id'])
            if row['owner_id'] == user['id']:
                return dict(id=row['id'], role='owner')
            member = db.execute('SELECT role FROM team_members WHERE book_id=? AND user_id=?', (row['id'], user['id'])).fetchone()
            if member:
                if member['role'] == 'viewer' and invite['role'] == 'editor':          # the link only ever raises the role
                    db.execute('UPDATE team_members SET role=? WHERE book_id=? AND user_id=?', ('editor', row['id'], user['id']))
                    return dict(id=row['id'], role='editor')
                return dict(id=row['id'], role=member['role'])
            if db.execute('SELECT COUNT(*) AS n FROM team_members WHERE book_id=?', (row['id'],)).fetchone()['n'] >= MAX_MEMBERS:
                raise AccountError(400, 'Anggota proyek ini sudah penuh.')
            db.execute('INSERT INTO team_members(book_id, user_id, role, added_at) VALUES(?,?,?,?)',
                       (row['id'], user['id'], invite['role'], int(time.time())))
        return dict(id=row['id'], role=invite['role'])

    def set_role(self, user, book_id, member_id, role):
        if role not in ROLES:
            raise AccountError(400, 'Peran tidak valid.')
        with self.store.connect() as db:
            row = self._book(db, book_id)
            if self._role(db, user, row) != 'owner':
                raise AccountError(403, 'Hanya pemilik yang bisa mengubah peran anggota.')
            db.execute('UPDATE team_members SET role=? WHERE book_id=? AND user_id=?', (role, book_id, member_id))

    def remove_member(self, user, book_id, member_id):
        with self.store.connect() as db:
            row = self._book(db, book_id)
            role = self._role(db, user, row)
            if role != 'owner' and member_id != user['id']:
                raise AccountError(403, 'Hanya pemilik yang bisa mengeluarkan anggota.')
            if member_id == row['owner_id']:
                raise AccountError(400, 'Pemilik tidak bisa dikeluarkan. Hapus proyeknya bila tidak dipakai lagi.')
            db.execute('DELETE FROM team_members WHERE book_id=? AND user_id=?', (book_id, member_id))
            if member_id != user['id']:        # removed by the owner: the links they may still hold stop letting anyone in
                db.execute('DELETE FROM team_invites WHERE book_id=?', (book_id,))
