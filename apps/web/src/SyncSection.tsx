import type { Device } from '@fit-tracker/contracts';
import { useEffect, useState } from 'react';

import { ApiFailure, syncStatus } from './api.ts';
import { syncLines, type SyncLine } from './sync.ts';

/** Read when Ajustes opens: the day view does not wake the database for it. */
export function SyncSection(props: {
  token?: string;
  devices: readonly Device[];
  timeZone: string;
  onExpired: () => void;
}) {
  const { token, devices, timeZone, onExpired } = props;
  const [lines, setLines] = useState<SyncLine[]>();
  const [error, setError] = useState<string>();

  const load = () => {
    setError(undefined);
    syncStatus(token).then(
      status => setLines(syncLines(status, devices, timeZone, Date.now())),
      (failure: unknown) => {
        if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
          return onExpired();
        setLines(undefined);
        setError(
          `No se pudo leer la sincronización. ${failure instanceof ApiFailure ? failure.message : ''}`,
        );
      },
    );
  };

  // Once per visit to Ajustes; load only sets state.
  useEffect(load, [token]);

  return (
    <section className="card sync">
      <h2>Sincronización</h2>
      {lines?.length === 0 && <p>Tu cuenta todavía no tiene pulseras.</p>}
      {lines?.map(line => (
        <div key={line.deviceId}>
          {/* Not a heading: without one for the section it would nest under the last h2 of the page. */}
          <strong>{line.name}</strong>
          <p className={line.late ? 'error' : undefined}>
            {line.upload}
            {line.late &&
              ' Hace más de 6 h que no llega nada: revisá que la app del teléfono esté abierta y con conexión.'}
          </p>
          {line.sources.length > 0 && (
            <ul>
              {line.sources.map(text => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="note">
        Es lo que recibió el servidor. Lo que el teléfono todavía no subió no
        figura acá.
      </p>
    </section>
  );
}
