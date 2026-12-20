import { useEffect, useState } from 'react';
import type { Device, DevUser, TimeseriesQuery } from '@fit-tracker/contracts';

import {
  ApiFailure,
  devLogin,
  login,
  logout,
  openSession,
  sleepNights,
  timeseries,
  type Session,
} from './api.ts';
import { addDays, dayRange, localDate } from './day.ts';
import { DayView, type DayData } from './DayView.tsx';

type Source = TimeseriesQuery['source'];

const describe = (error: unknown) =>
  error instanceof ApiFailure
    ? error.message
    : 'La respuesta de la API no es la esperada.';

const START_API = 'Para levantarla: docker compose up -d.';
const isDown = (error: unknown) =>
  error instanceof ApiFailure && error.kind === 'unreachable';

export function App() {
  const [session, setSession] = useState<Session>();
  const [notice, setNotice] = useState<string>();
  const [restoring, setRestoring] = useState(true);
  useEffect(() => {
    openSession()
      .then(setSession, (error: unknown) => {
        // Without a session there is nothing to explain; a failure must not look like a logout.
        if (!(error instanceof ApiFailure && error.kind === 'unauthenticated'))
          setNotice(`${describe(error)} ${isDown(error) ? START_API : ''}`);
      })
      .finally(() => setRestoring(false));
  }, []);

  if (restoring)
    return (
      <main className="login">
        <p role="status">Cargando…</p>
      </main>
    );
  if (session)
    return (
      <Dashboard
        session={session}
        onLogout={reason => {
          setSession(undefined);
          setNotice(reason);
        }}
      />
    );
  return <Login notice={notice} onLogin={setSession} />;
}

function Login(props: {
  notice?: string;
  onLogin: (session: Session) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const enter = async (open: () => Promise<Session>, refused: string) => {
    setBusy(true);
    setError(undefined);
    try {
      props.onLogin(await open());
    } catch (failure) {
      setError(
        failure instanceof ApiFailure && failure.kind === 'unauthenticated'
          ? refused
          : `${describe(failure)} ${isDown(failure) ? START_API : ''}`,
      );
      setBusy(false);
    }
  };
  const enterAs = (user: DevUser) =>
    void enter(
      () => devLogin(user),
      'El usuario no existe en la base. Para crearlo: pnpm db:seed:local.',
    );
  return (
    <main className="login">
      <h1>Fit Tracker</h1>
      {props.notice && !error && <p role="status">{props.notice}</p>}
      <form
        onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void enter(
            () =>
              login(
                fields.get('username') as string,
                fields.get('password') as string,
              ),
            'Usuario o contraseña incorrectos.',
          );
        }}>
        <label>
          Usuario
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            pattern=" *[A-Za-z0-9][A-Za-z0-9._\-]{2,31} *"
            title="De 3 a 32 letras sin acento, números, punto, guion o guion bajo"
          />
        </label>
        <label>
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <button disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <h2>Datos simulados</h2>
      <p>Usuarios inventados de desarrollo, sin contraseña.</p>
      <div className="row">
        <button disabled={busy} onClick={() => enterAs('alice')}>
          Entrar como Alice
        </button>
        <button disabled={busy} onClick={() => enterAs('bob')}>
          Entrar como Bob
        </button>
      </div>
    </main>
  );
}

const sourceOf = (device?: Device): Source =>
  device?.manufacturer === 'Synthetic' ? 'simulator' : 'huawei_history';

function Dashboard(props: {
  session: Session;
  onLogout: (reason?: string) => void;
}) {
  const { token, me, devices } = props.session;
  const { onLogout } = props;
  const latest = devices.toSorted((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  )[0];
  const today = localDate(Date.now(), me.timezone);
  const [date, setDate] = useState(today);
  const [deviceId, setDeviceId] = useState(latest?.id);
  const [source, setSource] = useState(sourceOf(latest));
  const [reload, setReload] = useState(0);
  const [data, setData] = useState<DayData>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(false);
  const [leaveError, setLeaveError] = useState<unknown>();

  useEffect(() => {
    if (!deviceId) return;
    const abort = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const range = dayRange(date, me.timezone);
        const readAt = Date.now();
        const query = { deviceId, source };
        const [steps, heartRate, nights] = await Promise.all([
          timeseries(token, 'steps', query, range, abort.signal),
          timeseries(token, 'heartRate', query, range, abort.signal),
          sleepNights(token, query, range, abort.signal),
        ]);
        if (abort.signal.aborted) return;
        setData({
          ...range,
          timeZone: me.timezone,
          readAt,
          steps,
          heartRate,
          nights,
        });
      } catch (failure) {
        if (abort.signal.aborted) return;
        if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
          return onLogout('La sesión venció. Volvé a entrar.');
        // Data of another day under the new date would be a lie.
        setData(undefined);
        setError(failure);
      }
      setLoading(false);
    };
    void load();
    return () => abort.abort();
    // onLogout only sets state of App.
  }, [token, me.timezone, deviceId, source, date, reload]);

  return (
    <main>
      <header>
        <h1>Fit Tracker</h1>
        <span>{me.displayName}</span>
        <button
          onClick={() => {
            setLeaveError(undefined);
            logout(props.session).then(() => onLogout(), setLeaveError);
          }}>
          Cerrar sesión
        </button>
      </header>
      {leaveError !== undefined && (
        <p role="alert" className="error">
          La sesión sigue abierta. {describe(leaveError)}
        </p>
      )}

      {!deviceId ? (
        <p className="empty">
          {token
            ? 'Este usuario no tiene pulseras. Para cargar datos simulados: pnpm simulate alice, o bob.'
            : 'Tu cuenta todavía no tiene pulseras ni datos.'}
        </p>
      ) : (
        <>
          <div className="row filters">
            <div className="row day">
              <button
                aria-label="Día anterior"
                onClick={() => setDate(addDays(date, -1))}>
                ‹
              </button>
              <label>
                Fecha
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={e => {
                    const { value } = e.target;
                    if (value && value <= today) setDate(value);
                  }}
                />
              </label>
              <button
                aria-label="Día siguiente"
                disabled={date >= today}
                onClick={() => setDate(addDays(date, 1))}>
                ›
              </button>
            </div>
            <label>
              Pulsera
              <select
                value={deviceId}
                onChange={e => {
                  const { value } = e.target;
                  setDeviceId(value);
                  setSource(sourceOf(devices.find(d => d.id === value)));
                }}>
                {devices.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.manufacturer} {d.model}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fuente
              <select
                value={source}
                onChange={e => setSource(e.target.value as Source)}>
                <option value="huawei_history">Medido por la pulsera</option>
                <option value="simulator">Simulado</option>
              </select>
            </label>
            <button onClick={() => setReload(n => n + 1)}>Actualizar</button>
          </div>

          {source === 'simulator' && (
            <p className="simulated">
              <span aria-hidden="true">⚠</span> Datos simulados: son
              inventados, no son mediciones de nadie.
            </p>
          )}
          <p role="status" className="status">
            {loading ? 'Cargando…' : ''}
          </p>
          {error !== undefined && (
            <p role="alert" className="error">
              {describe(error)} {isDown(error) && START_API}
            </p>
          )}
          {data && (
            <div className={loading ? 'stale' : undefined} aria-busy={loading}>
              <DayView data={data} />
            </div>
          )}
        </>
      )}
    </main>
  );
}
