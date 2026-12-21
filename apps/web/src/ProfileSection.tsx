import {
  parseProfileForm,
  profileForm,
  type ProfileForm,
} from '@fit-tracker/contracts';
import { useEffect, useState, type FormEvent } from 'react';

import { ApiFailure, profile } from './api.ts';

const FIELDS = [
  { key: 'heightCm', label: 'Altura (cm)', mode: 'numeric' },
  { key: 'weightKg', label: 'Peso (kg)', mode: 'decimal' },
  { key: 'birthYear', label: 'Año de nacimiento', mode: 'numeric', autoComplete: 'bday-year' },
] as const;

/** Each person's own data, kept in the account only: nothing goes to the band. */
export function ProfileSection(props: {
  token?: string;
  onExpired: () => void;
}) {
  const { token, onExpired } = props;
  const [form, setForm] = useState<ProfileForm>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  const fail = (prefix: string) => (failure: unknown) => {
    if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
      return onExpired();
    setMessage({
      text: `${prefix} ${failure instanceof ApiFailure ? failure.message : ''}`,
      error: true,
    });
  };

  useEffect(() => {
    profile(token).then(
      saved => setForm(profileForm(saved)),
      fail('No se pudo leer el perfil.'),
    );
    // fail only sets state.
  }, [token]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const change = parseProfileForm(form);
    if (!change)
      return setMessage({
        text: 'Revisá: altura de 100 a 250 cm, peso de 20 a 300 kg, año desde 1900.',
        error: true,
      });
    setBusy(true);
    setMessage(undefined);
    profile(token, change)
      .then(saved => {
        setForm(profileForm(saved));
        setMessage({ text: 'Guardado.' });
      }, fail('No se guardó.'))
      .finally(() => setBusy(false));
  };

  return (
    <details className="profile">
      <summary>Perfil</summary>
      {form && (
        <form onSubmit={save}>
          {FIELDS.map(({ key, label, mode, ...field }) => (
            <label key={key}>
              {label}
              <input
                inputMode={mode}
                // The purpose of the field, for autofill (WCAG 1.3.5); height and weight have none.
                autoComplete={'autoComplete' in field ? field.autoComplete : undefined}
                value={form[key]}
                onChange={e => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Sexo
            <select
              autoComplete="sex"
              value={form.sex}
              onChange={e =>
                setForm({ ...form, sex: e.target.value as ProfileForm['sex'] })
              }>
              <option value="">Sin dato</option>
              <option value="female">Mujer</option>
              <option value="male">Hombre</option>
            </select>
          </label>
          <button disabled={busy}>Guardar</button>
        </form>
      )}
      {message && (
        <p role={message.error ? 'alert' : 'status'} className={message.error ? 'error' : undefined}>
          {message.text}
        </p>
      )}
      <p className="note">
        Solo en tu cuenta: no se manda a la pulsera. Lo vacío queda sin dato.
      </p>
    </details>
  );
}
