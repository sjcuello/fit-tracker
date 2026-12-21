import { DELETION_PHRASE } from '@fit-tracker/contracts';
import { useState } from 'react';

import { ApiFailure, deleteData } from './api.ts';

/** Deletes the health data of the account after the person types the phrase; the bands and the theme stay. */
export function DeleteButton(props: {
  token?: string;
  onExpired: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const remove = async () => {
    const typed = window.prompt(
      `Se borran tus minutos, noches y perfil en la API (no lo guardado en el teléfono). Para confirmar, escribí: ${DELETION_PHRASE}`,
    );
    if (typed?.trim().toLowerCase() !== DELETION_PHRASE) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const deleted = await deleteData(props.token);
      setMessage({
        text: `Borrados: ${deleted.minuteMetrics} minutos, ${deleted.sleepSessions} noches y ${deleted.workouts} entrenamientos.`,
      });
      props.onDeleted();
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
        return props.onExpired();
      setMessage({
        text: failure instanceof ApiFailure ? failure.message : 'No se pudo borrar.',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button disabled={busy} onClick={() => void remove()}>
        {busy ? 'Borrando…' : 'Borrar mis datos'}
      </button>
      {message && (
        <p
          role={message.error ? 'alert' : 'status'}
          className={message.error ? 'error' : undefined}>
          {message.text}
        </p>
      )}
    </>
  );
}
