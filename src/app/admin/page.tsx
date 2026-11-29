// DS-007, section "Utilizatori" only (the rest of /admin comes with later plans).
import { listUsers } from '../../lib/auth/users';
import { getDb } from '../../server/db';
import { requireRole } from '../../server/guard';
import { ResetPasswordForm } from './reset-form';

const formatDate = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Bucharest' });

export default async function AdminPage() {
  const admin = await requireRole('admin', '/admin');
  const rows = await listUsers(getDb());
  const cell = 'border-b border-border-default px-3 py-2.5 text-left align-middle';

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <section className="rounded-xl border border-border-default bg-bg-surface p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-3">
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
            Utilizatori
          </h1>
          <span className="text-xs text-fg-muted">Resetarea parolei închide toate sesiunile utilizatorului.</span>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-fg-muted">Niciun utilizator înregistrat.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-3xl border-collapse text-sm">
              <thead>
                <tr>
                  <th className={cell}>Nume</th>
                  <th className={cell}>Email</th>
                  <th className={cell}>Rol</th>
                  <th className={cell}>Creat la</th>
                  <th className={cell}>Parolă nouă (minim 8 caractere)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td className={`${cell} break-words`}>
                      <strong>{u.name}</strong>
                      {u.id === admin.id && ' (tu)'}
                    </td>
                    <td className={`${cell} break-all`}>{u.email}</td>
                    <td className={cell}>{u.role}</td>
                    <td className={`${cell} tabular-nums text-fg-muted`}>{formatDate.format(u.createdAt)}</td>
                    <td className={cell}>
                      {u.id === admin.id ? <span className="text-fg-muted">—</span> : <ResetPasswordForm userId={u.id} userName={u.name} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
