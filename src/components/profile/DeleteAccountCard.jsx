const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useState } from 'react';

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const CARD = 'bcp-panel bcp-panel-m p-5';

export default function DeleteAccountCard({ email }) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function close(next) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      setConfirmText('');
      setError('');
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await db.functions.invoke('deleteAccount', {});
      window.localStorage.removeItem('base44_access_token');
      window.localStorage.removeItem('token');
      window.location.href = '/';
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || 'Could not delete the account.');
      setBusy(false);
    }
  }

  const ready = confirmText.trim().toUpperCase() === 'DELETE';

  return (
    <div className={CARD}>
      <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-opponent/80">Danger zone</p>
      <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight text-foreground">
        Delete my account
      </h2>
      <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted-foreground">
        Permanently removes your account, decks, unlocks and match history. This can't be undone.
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 rounded-full border border-opponent/50 px-4 py-2.5 font-heading text-[12px] text-opponent transition-colors hover:bg-opponent/10"
      >
        Delete my account
      </button>

      <AlertDialog open={open} onOpenChange={close}>
        <AlertDialogContent className="rounded-2xl border-border/70 bg-card">
          <AlertDialogHeader>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-opponent/80">Danger zone</p>
            <AlertDialogTitle className="font-display text-xl font-medium tracking-tight">
              Delete your account?
            </AlertDialogTitle>
            <AlertDialogDescription className="font-mono text-[10px] leading-relaxed text-muted-foreground">
              Your profile, decks, card unlocks, achievements, friend links and match history are
              deleted right away for {email}. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <label className="mt-1 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
            Type DELETE to confirm
          </label>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            disabled={busy}
            placeholder="DELETE"
            className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 font-mono text-[12px] tracking-[0.14em] outline-none placeholder:text-muted-foreground/40 focus:border-opponent/60"
          />

          {error && (
            <p className="mt-2 font-mono text-[10px] leading-relaxed text-opponent">{error}</p>
          )}

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => close(false)}
              disabled={busy}
              className="rounded-full border border-border px-4 py-2.5 font-heading text-[12px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={!ready || busy}
              className="rounded-full bg-opponent px-4 py-2.5 font-heading text-[12px] font-medium text-white transition-all hover:brightness-110 disabled:opacity-40"
            >
              {busy ? 'Deleting\u2026' : 'Delete account'}
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}