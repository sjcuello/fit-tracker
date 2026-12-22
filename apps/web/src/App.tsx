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
  longDay,
  periodRange,
  periodTitle,
  shiftPeriod,
  type Period,
} from './period.ts';
import { DEV, readRoute, routeHash, type Route, type Section } from './route.ts';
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
  useEffect(() => {
    document.title = 'Entrar · Fit Tracker';
  }, []);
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
      {DEV && ON_THIS_MAC && (
        <details className="dev">
          <summary>Desarrollo: usuarios simulados</summary>
          <p className="caption">Inventados, sin contraseña.</p>
          <div className="row">
            <button disabled={busy} onClick={() => enterAs('alice')}>
              Entrar como Alice
            </button>
            <button disabled={busy} onClick={() => enterAs('bob')}>
              Entrar como Bob
            </button>
          </div>
        </details>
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
  const expired = () => onLogout('La sesión venció. Volvé a entrar.');
  const today = localDate(Date.now(), me.timezone);
  const [route, setRoute] = useState(() => readRoute(location.hash));
  useEffect(() => {
    const follow = () => setRoute(readRoute(location.hash));
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  const go = (next: Route) => {
    location.hash = routeHash(next);
  };
  const date = route.date && route.date < today ? route.date : today;
  const view: View = route.section === 'tendencias' ? route.period : 'day';
  const [deviceId, setDeviceId] = useState(() => {
    const saved = localStorage.getItem(DEVICE_KEY);
    return devices.some(d => d.id === saved) ? saved! : defaultDevice(devices)?.id;
  });
  const device = devices.find(d => d.id === deviceId);
  const [source, setSource] = useState(sourceOf(device));
  const chooseDevice = (id: string) => {
    localStorage.setItem(DEVICE_KEY, id);
    setDeviceId(id);
    setSource(sourceOf(devices.find(d => d.id === id)));
  };
  const [reload, setReload] = useState(0);
  // Fresh data when coming back to the tab, instead of a reload button.
  useEffect(() => {
    const back = () => document.visibilityState === 'visible' && setReload(n => n + 1);
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);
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
        return expired();
      setThemeError(failure);
    });
  };

  useEffect(() => {
    if (!deviceId || (route.section !== 'hoy' && route.section !== 'tendencias')) return;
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
  }, [token, me.timezone, deviceId, source, date, view, today, reload, route.section]);

  const move = (steps: number) => {
    const next =
      view === 'day' ? addDays(date, steps) : shiftPeriod(view, date, steps);
    go({ ...route, date: next < today ? next : undefined });
  };
  const atEnd =
    view === 'day' ? date >= today : periodRange(view, date).to > today;
  const sections: [Section, string][] = [
    ['hoy', 'Hoy'],
    ['tendencias', 'Tendencias'],
    ['ajustes', 'Ajustes'],
    ...(DEV ? [['desarrollo', 'Desarrollo'] as [Section, string]] : []),
  ];
  const real = devices.filter(d => sourceOf(d) !== 'simulator');
  const sectionName = sections.find(([s]) => s === route.section)?.[1];
  useEffect(() => {
    document.title = `${sectionName} · Fit Tracker`;
  }, [sectionName]);

  return (
    <>
      <header className="bar">
        {source === 'simulator' && (
          <p className="simulated">
            <span aria-hidden="true">⚠</span> Datos simulados: son inventados,
            no son mediciones de nadie.
          </p>
        )}
        <div className="bar-inner">
          <strong className="brand">Fit Tracker</strong>
          <nav aria-label="Secciones">
            {sections.map(([section, name]) => (
              <a
                key={section}
                // A section always opens on today; the pager moves from there.
                href={routeHash({ ...route, section, date: undefined })}
                aria-current={route.section === section ? 'page' : undefined}>
                {name}
              </a>
            ))}
          </nav>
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
            <summary aria-label={`Cuenta de ${me.displayName}`}>
              <span aria-hidden="true" className="avatar">
                {me.displayName.slice(0, 1).toUpperCase()}
              </span>
            </summary>
            <div>
              <strong>{me.displayName}</strong>
              <button
                onClick={() => {
                  setLeaveError(undefined);
                  logout(props.session).then(() => onLogout(), setLeaveError);
                }}>
                Cerrar sesión
              </button>
            </div>
          </details>
        </div>
      </header>
      <main>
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

        {route.section === 'ajustes' && (
          <div className="settings">
            <h1>Ajustes</h1>
            <section className="card">
              <h2>Apariencia</h2>
              <div className="segmented" role="group" aria-label="Tema">
                {Object.entries(THEME_LABELS).map(([value, name]) => (
                  <button
                    key={value}
                    aria-pressed={theme === value}
                    onClick={() => chooseTheme(value as Theme)}>
                    {name}
                  </button>
                ))}
              </div>
            </section>
            {real.length > 1 && (
              <section className="card">
                <h2>Pulsera</h2>
                <label>
                  La que se muestra en Hoy y Tendencias
                  <select
                    // A simulator chosen in Desarrollo is not on this list: nothing looks chosen.
                    value={real.some(d => d.id === deviceId) ? deviceId : ''}
                    onChange={e => chooseDevice(e.target.value)}>
                    <option value="" disabled>
                      Elegí una pulsera
                    </option>
                    {real.map(d => (
                      <option key={d.id} value={d.id}>
                        {deviceLabel(d, devices, me.timezone)}
                      </option>
                    ))}
                  </select>
                </label>
              </section>
            )}
            <SyncSection token={token} devices={devices} timeZone={me.timezone} onExpired={expired} />
            <ProfileSection token={token} onExpired={expired} />
            <section className="card">
              <h2>Tus datos</h2>
              <div className="row">
                <ExportButton token={token} onExpired={expired} />
                <DeleteButton token={token} onExpired={expired} onDeleted={() => setReload(n => n + 1)} />
              </div>
            </section>
          </div>
        )}

        {route.section === 'desarrollo' && (
          <div className="settings">
            <h1>Desarrollo</h1>
            <p className="caption">
              Solo en la versión de desarrollo. Lo que elijas acá cambia lo que
              muestran Hoy y Tendencias.
            </p>
            <section className="card">
              <h2>Pulsera y fuente</h2>
              <div className="row filters">
                <label>
                  Pulsera
                  <select value={deviceId} onChange={e => chooseDevice(e.target.value)}>
                    {devices.map(d => (
                      <option key={d.id} value={d.id}>
                        {deviceLabel(d, devices, me.timezone)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Fuente
                  <select value={source} onChange={e => setSource(e.target.value as Source)}>
                    {Object.entries(SOURCES).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={() => setReload(n => n + 1)}>Volver a pedir los datos</button>
              </div>
              <p className="caption">
                Datos simulados: pnpm simulate alice --days 7 (o bob). Para
                entrar como Alice o Bob, cerrá sesión: los botones están en el
                login de esta Mac.
              </p>
            </section>
          </div>
        )}

        {(route.section === 'hoy' || route.section === 'tendencias') &&
          (!deviceId ? (
            <p className="empty">
              {DEV
                ? 'Este usuario no tiene pulseras. Para cargar datos simulados: pnpm simulate alice, o bob.'
                : 'Tu cuenta todavía no tiene pulseras ni datos.'}
            </p>
          ) : (
            <>
              <div className="pager">
                <button aria-label={`${LABELS[view]} anterior`} onClick={() => move(-1)}>
                  ‹
                </button>
                <div className="when">
                  <h1 aria-live="polite">
                    {view === 'day'
                      ? date === today
                        ? `Hoy, ${longDay(date)}`
                        : capitalize(longDay(date))
                      : periodTitle(view, date)}
                  </h1>
                  <input
                    type="date"
                    aria-label="Elegir fecha"
                    value={date}
                    max={today}
                    onChange={e => {
                      const { value } = e.target;
                      if (value && value <= today) go({ ...route, date: value < today ? value : undefined });
                    }}
                  />
                </div>
                <button aria-label={`${LABELS[view]} siguiente`} disabled={atEnd} onClick={() => move(1)}>
                  ›
                </button>
                {view !== 'day' && (
                  <div className="segmented" role="group" aria-label="Período">
                    {(['week', 'month'] as const).map(period => (
                      <button
                        key={period}
                        aria-pressed={route.period === period}
                        onClick={() => go({ ...route, period })}>
                        {LABELS[period]}
                      </button>
                    ))}
                  </div>
                )}
                {view === 'day' && date !== today && (
                  <a className="today" href={routeHash({ ...route, date: undefined })}>
                    Ir a hoy
                  </a>
                )}
              </div>
              <p role="status" className="status">
                {loading ? 'Cargando…' : ''}
              </p>
              {error !== undefined && (
                <p role="alert" className="error">
                  {describe(error)} {isDown(error) && START_API}
                </p>
              )}
              {shown && shown.view === view && (
                <div className={loading ? 'stale' : undefined} aria-busy={loading}>
                  {shown.view === 'day' ? (
                    <DayView data={shown.data} />
                  ) : (
                    <PeriodView
                      data={shown.data}
                      onOpenDay={day => go({ section: 'hoy', period: route.period, date: day })}
                    />
                  )}
                </div>
              )}
            </>
          ))}
      </main>
    </>
  );
}

const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const DEVICE_KEY = 'fit-tracker.device';
/** The real band used last; the simulator only when there is nothing else. */
const defaultDevice = (devices: readonly Device[]) =>
  devices
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .toSorted((a, b) => Number(sourceOf(a) === 'simulator') - Number(sourceOf(b) === 'simulator'))[0];
