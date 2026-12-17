import React, { useEffect, useState } from 'react';
import { Plus, ShieldCheck, UserPlus, X } from 'lucide-react';
import { createUser, fetchUsers, type AuthUser } from '../lib/serverApi';

interface TeamModalProps {
  token: string;
  currentUser: AuthUser;
  onClose: () => void;
}

export const TeamModal: React.FC<TeamModalProps> = ({ token, currentUser, onClose }) => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const isAdmin = currentUser.role === 'Admin';

  const load = async () => {
    try {
      const result = await fetchUsers(token);
      setUsers(result.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the team.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await createUser(token, {
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setNotice(
        `${result.user.name} can now sign in at this site with ${result.user.email} and the password you set. Share it with them privately.`
      );
      setName('');
      setEmail('');
      setPassword('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that person.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#151719]/60 p-0 sm:p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#E2D9CB] dark:border-[#3B424B] bg-[#FFFDF9] dark:bg-[#1B1F24] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display-condensed text-2xl">Team</h2>
            <p className="mt-1 text-xs text-[#4A4E54] dark:text-[#B8B4AC]">
              Everyone signs in at this same site with their email and password - no email links
              or verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team settings"
            className="rounded p-1.5 text-[#4A4E54] dark:text-[#B8B4AC] hover:text-[#B60212]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2">
          {loading ? (
            <p className="text-xs text-[#4A4E54] dark:text-[#B8B4AC]">Loading team...</p>
          ) : (
            users.map((user) => (
              <div
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2D9CB] dark:border-[#3B424B] bg-[#F7F2EA]/70 dark:bg-[#24292F] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {user.name}
                    {user.id === currentUser.id ? ' (you)' : ''}
                  </p>
                  <p className="truncate text-[11px] text-[#4A4E54] dark:text-[#B8B4AC]">
                    {user.email}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    user.role === 'Admin'
                      ? 'bg-[#B60212]/10 text-[#B60212] dark:bg-[#B60212]/20 dark:text-[#E7CCB1]'
                      : 'bg-[#E7CCB1]/40 text-[#8A5A1F] dark:bg-[#24292F] dark:text-[#E7CCB1]'
                  }`}
                >
                  {user.role === 'Admin' && <ShieldCheck className="h-3 w-3" />}
                  {user.role}
                </span>
              </div>
            ))
          )}
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAdd}
            className="mt-5 space-y-2.5 border-t border-[#E2D9CB] dark:border-[#3B424B] pt-4"
          >
            <p className="text-xs font-bold">Add a partner</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
                className="rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm focus:border-[#B60212] focus:outline-none"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm focus:border-[#B60212] focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Temporary password (6+ characters)"
              className="w-full rounded-lg border border-[#D8CFC0] dark:border-[#3B424B] bg-[#F7F2EA] dark:bg-[#24292F] px-3 py-2 text-sm focus:border-[#B60212] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !name.trim() || !email.trim() || password.length < 6}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#B60212] px-4 py-2 text-xs font-semibold text-white hover:bg-[#96020F] disabled:opacity-45 sm:w-auto"
            >
              {busy ? <Plus className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
              <span>{busy ? 'Adding...' : 'Add partner account'}</span>
            </button>
          </form>
        )}

        {notice && (
          <p className="mt-3 rounded-md bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-400">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-3 text-[11px] font-medium text-[#B60212] dark:text-[#E7CCB1]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};
