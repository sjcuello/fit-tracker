import { useState } from 'react';

import { ApiFailure, exportData } from './api.ts';

/** Downloads every record of the account as the JSON file of GET /v1/export. */
export function ExportButton(props: {
  token?: string;
  onExpired: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const download = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const url = URL.createObjectURL(await exportData(props.token));
      const link = document.createElement('a');
      link.href = url;
      link.download = `fit-tracker-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      // After the click has handed the file to the browser.
      setTimeout(() => URL.revokeObjectURL(url));
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
        return props.onExpired();
      setError(
        failure instanceof ApiFailure ? failure.message : 'No se pudo exportar.',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button disabled={busy} onClick={() => void download()}>
        {busy ? 'Exportando…' : 'Exportar mis datos'}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
