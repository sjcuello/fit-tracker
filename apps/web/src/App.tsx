import { useEffect, useState } from 'react';
import type {
  Device,
  DevUser,
  Theme,
  TimeseriesQuery,
} from '@fit-tracker/contracts';

import {
  ApiFailure,
  dailySummary,
  devLogin,
  login,
  logout,
  openSession,
  preferences,
  sleepNights,
  timeseries,
  workouts,
  type Session,
} from './api.ts';
import { addDays, dayRange, HOUR, localDate } from './day.ts';
import { DayView, type DayData } from './DayView.tsx';
import { deviceLabel } from './devices.ts';
import { DeleteButton } from './DeleteButton.tsx';
import { ExportButton } from './ExportButton.tsx';
import { ProfileSection } from './ProfileSection.tsx';
import { SyncSection } from './SyncSection.tsx';
import { SOURCES } from './sync.ts';
import {
  periodRange,
  periodTitle,
  shiftPeriod,
  type Period,
} from './period.ts';
import { PeriodView, type PeriodData } from './PeriodView.tsx';
import { BASELINE_DAYS } from './sleep.ts';
import { applyTheme, localTheme } from './theme.ts';

type Source = TimeseriesQuery['source'];
type View = 'day' | Period;
type Shown =
  | { view: 'day'; data: DayData }
  | { view: Period; data: PeriodData };

const LABELS: Record<View, string> = { day: 'Día', week: 'Semana', month: 'Mes' };
const THEME_LABELS: Record<Theme, string> = {
  system: 'Sistema',
  light: 'Claro',
  dark: 'Oscuro',
};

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
  const [shown, setShown] = useState(false);
  /** `missing`: what a 404 means, when the route exists only in some modes. */
  const enter = async (
    open: () => Promise<Session>,
    refused: string,
    missing?: string,
  ) => {
    setBusy(true);
    setError(undefined);
    try {
      props.onLogin(await open());
    } catch (failure) {
      setError(
        failure instanceof ApiFailure && failure.kind === 'unauthenticated'
          ? refused
          : failure instanceof ApiFailure && failure.status === 404 && missing
            ? missing
          : `${describe(failure)} ${isDown(failure) ? START_API : ''}`,
      );
      setBusy(false);
    }
  };
  const enterAs = (user: DevUser) =>
    void enter(
      () => devLogin(user),
      'El usuario no existe en la base. Para crearlo: pnpm db:seed:local.',
      'La API no ofrece usuarios de desarrollo (AUTH_MODE=password). Entrá con usuario y contraseña.',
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
        <div className="password">
          <label>
            Contraseña
            <input
              name="password"
              type={shown ? 'text' : 'password'}
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <button
            type="button"
            aria-pressed={shown}
            onClick={() => setShown(!shown)}>
            {shown ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <button disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {ON_THIS_MAC && (
        <>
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
        </>
      )}
    </main>
  );
}

/** The API refuses the login without password by any other name (ADR 0011). */
const ON_THIS_MAC = ['127.0.0.1', 'localhost'].includes(location.hostname);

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
  const [view, setView] = useState<View>('day');
  const [deviceId, setDeviceId] = useState(latest?.id);
  const [source, setSource] = useState(sourceOf(latest));
  const [reload, setReload] = useState(0);
  const [shown, setShown] = useState<Shown>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(false);
  const [leaveError, setLeaveError] = useState<unknown>();
  const [theme, setTheme] = useState(localTheme);
  const [themeError, setThemeError] = useState<unknown>();

  // The choice saved in the account wins over the copy of this browser.
  useEffect(() => {
    preferences(token).then(
      saved => {
        if (!saved) return;
        applyTheme(saved.theme);
        setTheme(saved.theme);
      },
      // The local copy is good enough; the data below reports a broken session or API.
      () => undefined,
    );
  }, [token]);

  const chooseTheme = (next: Theme) => {
    applyTheme(next);
    setTheme(next);
    setThemeError(undefined);
    preferences(token, { theme: next }).catch((failure: unknown) => {
      if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
        return onLogout('La sesión venció. Volvé a entrar.');
      setThemeError(failure);
    });
  };

  useEffect(() => {
    if (!deviceId) return;
    const abort = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(undefined);
      try {
        const query = { deviceId, source };
        if (view !== 'day') {
          const summary = await dailySummary(
            token,
            query,
            periodRange(view, date),
            abort.signal,
          );
          if (abort.signal.aborted) return;
          const todayHours = Math.ceil(
            (Date.now() - dayRange(today, me.timezone).from) / HOUR,
          );
          setShown({ view, data: { summary, today, todayHours } });
          setLoading(false);
          return;
        }
        const range = dayRange(date, me.timezone);
        const readAt = Date.now();
        const baselineFrom = dayRange(
          addDays(date, 1 - BASELINE_DAYS),
          me.timezone,
        ).from;
        const [steps, heartRate, calories, stress, spo2, dayWorkouts, recentNights] =
          await Promise.all([
          timeseries(token, 'steps', query, range, abort.signal),
          timeseries(token, 'heartRate', query, range, abort.signal),
          timeseries(token, 'calories', query, range, abort.signal),
          timeseries(token, 'stress', query, range, abort.signal),
          timeseries(token, 'spo2', query, range, abort.signal),
          workouts(token, query, range, abort.signal),
          sleepNights(
            token,
            query,
            { from: baselineFrom, to: range.to },
            abort.signal,
          ),
        ]);
        if (abort.signal.aborted) return;
        setShown({
          view,
          data: {
            ...range,
            timeZone: me.timezone,
            readAt,
            steps,
            heartRate,
            calories,
            stress,
            spo2,
            workouts: dayWorkouts,
            nights: recentNights.filter(
              n => Date.parse(n.endAt) >= range.from,
            ),
            date,
            recentNights,
          },
        });
      } catch (failure) {
        if (abort.signal.aborted) return;
        if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
          return onLogout('La sesión venció. Volvé a entrar.');
        // Data of another day under the new date would be a lie.
        setShown(undefined);
        setError(failure);
      }
      setLoading(false);
    };
    void load();
    return () => abort.abort();
    // onLogout only sets state of App.
  }, [token, me.timezone, deviceId, source, date, view, today, reload]);

  const move = (steps: number) => {
    const next =
      view === 'day' ? addDays(date, steps) : shiftPeriod(view, date, steps);
    setDate(next < today ? next : today);
  };
  const atEnd =
    view === 'day' ? date >= today : periodRange(view, date).to > today;

  return (
    <main>
      <header>
        <h1>Fit Tracker</h1>
        <label className="inline">
          <span className="wide">Tema</span>
          <select
            aria-label="Tema"
            value={theme}
            onChange={e => chooseTheme(e.target.value as Theme)}>
            {Object.entries(THEME_LABELS).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {/* Name, export and logout fold into one button: one line on a phone. */}
        <details
          className="account"
          // Esc closes the menu and leaves the focus on its button.
          onKeyDown={e => {
            const menu = e.currentTarget;
            if (e.key !== 'Escape' || !menu.open) return;
            menu.open = false;
            menu.querySelector('summary')?.focus();
          }}>
          <summary>{me.displayName}</summary>
          <div>
            <ExportButton
              token={token}
              onExpired={() => onLogout('La sesión venció. Volvé a entrar.')}
            />
            <DeleteButton
              token={token}
              onExpired={() => onLogout('La sesión venció. Volvé a entrar.')}
              onDeleted={() => setReload(n => n + 1)}
            />
            <button
              onClick={() => {
                setLeaveError(undefined);
                logout(props.session).then(() => onLogout(), setLeaveError);
              }}>
              Cerrar sesión
            </button>
          </div>
        </details>
      </header>
      {leaveError !== undefined && (
        <p role="alert" className="error">
          La sesión sigue abierta. {describe(leaveError)}
        </p>
      )}
      {themeError !== undefined && (
        <p role="alert" className="error">
          El tema se aplicó acá pero no se guardó en tu cuenta.{' '}
          {describe(themeError)}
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
            <label>
              Ver
              <select
                value={view}
                onChange={e => setView(e.target.value as View)}>
                {Object.entries(LABELS).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="row day">
              <button
                aria-label={`${LABELS[view]} anterior`}
                onClick={() => move(-1)}>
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
                aria-label={`${LABELS[view]} siguiente`}
                disabled={atEnd}
                onClick={() => move(1)}>
                ›
              </button>
            </div>
            {/* With one device there is nothing to choose: its source follows from it. */}
            {devices.length > 1 && (
              <>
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
                        {deviceLabel(d, devices, me.timezone)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fuente
                  <select
                    value={source}
                    onChange={e => setSource(e.target.value as Source)}>
                    {Object.entries(SOURCES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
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
          {shown && (
            <div className={loading ? 'stale' : undefined} aria-busy={loading}>
              {shown.view === 'day' ? (
                <DayView data={shown.data} />
              ) : (
                <>
                  <h2>
                    {periodTitle(
                      shown.view,
                      shown.data.summary.days[0]!.date,
                    )}
                  </h2>
                  <PeriodView
                    data={shown.data}
                    onOpenDay={day => {
                      setView('day');
                      setDate(day);
                    }}
                  />
                </>
              )}
            </div>
          )}
        </>
      )}
      <SyncSection
        token={token}
        devices={devices}
        timeZone={me.timezone}
        onExpired={() => onLogout('La sesión venció. Volvé a entrar.')}
      />
      <ProfileSection
        token={token}
        onExpired={() => onLogout('La sesión venció. Volvé a entrar.')}
      />
    </main>
  );
}
