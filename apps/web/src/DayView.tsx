import { kcal, type SleepNight, type WorkoutItem } from '@fit-tracker/contracts';

import { Chart } from './Chart.tsx';
import {
  coverage,
  gaps,
  HOUR,
  hourly,
  localTime,
  MINUTE,
  runs,
  summarize,
  ticks,
  type Point,
} from './day.ts';
import { MISSING, MissingKey, Tile } from './parts.tsx';
import { SleepView } from './SleepView.tsx';
import { WorkoutsView } from './WorkoutsView.tsx';
import { duration, mainNight } from './sleep.ts';

const number = (value: number) => Math.round(value).toLocaleString('es-AR');

export interface DayData {
  from: number;
  to: number;
  timeZone: string;
  /** When it was read: later hours have not happened, they are not missing. */
  readAt: number;
  steps: Point[];
  heartRate: Point[];
  /** Small calories per minute, as the band sends them. */
  calories: Point[];
  /** The band's stress score, one point per measurement (~every 30 min). */
  stress: Point[];
  /** SpO2 %, one point per measured minute. */
  spo2: Point[];
  /** The ones that start this day. */
  workouts: WorkoutItem[];
  /** The ones that end this day. */
  nights: SleepNight[];
  /** The local date of the day. */
  date: string;
  /** The ones that end in the BASELINE_DAYS up to this day, this one included. */
  recentNights: SleepNight[];
}

export function DayView({ data }: { data: DayData }) {
  const { from, to, timeZone, steps, heartRate, nights } = data;
  const until = Math.max(from, Math.min(to, data.readAt));
  const time = (at: number) => localTime(at, timeZone);
  const hourLabel = (at: number) => `${time(at)} a ${time(at + HOUR)}`;

  const totalSteps = summarize(steps);
  const calories = summarize(data.calories);
  const stress = summarize(data.stress);
  const spo2 = summarize(data.spo2);
  const heart = summarize(heartRate);
  const night = mainNight(nights);
  const stepHours = hourly(steps, from, to).filter(h => h.start < until);
  const heartHours = hourly(heartRate, from, to).filter(h => h.start < until);
  const last = Math.max(
    steps.at(-1)?.at ?? 0,
    heartRate.at(-1)?.at ?? 0,
    ...nights.map(n => Date.parse(n.endAt)),
  );
  const elapsed = Math.floor((until - from) / MINUTE);
  const heartCoverage = coverage(heartRate, from, to, until);
  const covered = (minutes: number) =>
    `${number(minutes)} de ${number(elapsed)} min`;
  const xTicks = hourly([], from, to).map(h => ({
    at: h.start,
    label: time(h.start),
  }));

  if (!totalSteps && !heart && nights.length === 0)
    return (
      <p className="empty">
        No hay datos de esta pulsera y fuente para este día. No significa 0
        pasos: no se midió, o todavía no se sincronizó.
      </p>
    );

  const heartTicks = heart ? ticks(heart.min, heart.max) : [0, 1];
  const stepTicks = ticks(
    0,
    Math.max(0, ...stepHours.map(h => h.summary?.sum ?? 0)),
  );

  return (
    <>
      <dl className="tiles">
        <Tile
          label="Pasos"
          value={totalSteps && number(totalSteps.sum)}
          detail={totalSteps && covered(totalSteps.minutes)}
        />
        <Tile
          label="Frecuencia cardíaca"
          value={heart && `${number(heart.average)}\u00a0lpm`}
          detail={
            heart && `${heart.min}–${heart.max} lpm en el día`
          }
        />
        <Tile
          label={
            <a
              href="#sueno"
              // The hash is the route: scroll to the section instead of navigating.
              onClick={e => {
                e.preventDefault();
                const sleep = document.getElementById('sueno');
                sleep?.scrollIntoView({ block: 'start' });
                sleep?.focus({ preventScroll: true });
              }}>
              Sueño
            </a>
          }
          value={
            night &&
            duration(Date.parse(night.endAt) - Date.parse(night.startAt))
          }
          detail={
            night?.sleepScore === undefined
              ? undefined
              : `Puntaje ${night.sleepScore}`
          }
        />
        <Tile
          label="SpO2"
          value={
            spo2 &&
            (spo2.min === spo2.max
              ? `${spo2.min}\u00a0%`
              : `${spo2.min}–${spo2.max}\u00a0%`)
          }
          detail={
            spo2 &&
            `${spo2.minutes} ${spo2.minutes === 1 ? 'medición' : 'mediciones'}`
          }
        />
        <Tile
          label="Estrés"
          // One value when the day has a single measurement.
          value={
            stress &&
            (stress.min === stress.max
              ? `${stress.min}`
              : `${stress.min}–${stress.max}`)
          }
          detail={
            stress &&
            `${stress.minutes} ${stress.minutes === 1 ? 'medición' : 'mediciones'}`
          }
        />
        <Tile
          label="Calorías"
          value={calories && `${number(kcal(calories.sum))}\u00a0kcal`}
          detail={calories && 'Según la pulsera'}
        />
      </dl>
      {time(last) && (
        <p className="caption">Último dato del día: {time(last)}</p>
      )}

      <div className="charts">
      <section className="card">
        <h2>Frecuencia cardíaca</h2>
        <p className="caption">
          Latidos por minuto
          {heart && `, medidos en ${heartCoverage.hours} de ${heartCoverage.of} horas`}. La
          línea se corta después de 5 minutos sin datos.{' '}
          <MissingKey />
        </p>
        {heart ? (
          <Chart
            label="Frecuencia cardíaca por minuto"
            from={from}
            to={to}
            yTicks={heartTicks}
            xTicks={xTicks}
            missing={gaps(heartRate, from, until)}
            stops={heartRate.map(p => p.at)}
            read={i => ({
              value: `${heartRate[i]!.value} lpm`,
              detail: time(heartRate[i]!.at),
            })}>
            {({ x, y, base }, active) => {
              const point =
                active === undefined ? undefined : heartRate[active];
              return (
                <>
                  {runs(heartRate).map(run => (
                    <path
                      key={run[0]!.at}
                      className="line"
                      // A single minute has no length: the round cap makes it a dot.
                      d={`M${run.map(p => `${x(p.at).toFixed(1)} ${y(p.value).toFixed(1)}`).join('L')}${run.length === 1 ? 'h0.01' : ''}`}
                    />
                  ))}
                  {point && (
                    <>
                      <line
                        className="crosshair"
                        x1={x(point.at)}
                        x2={x(point.at)}
                        y1={12}
                        y2={base}
                      />
                      <circle
                        className="marker"
                        cx={x(point.at)}
                        cy={y(point.value)}
                        r={5}
                      />
                    </>
                  )}
                </>
              );
            }}
          </Chart>
        ) : (
          <p className="empty">No hay frecuencia cardíaca medida este día.</p>
        )}
        <details>
          <summary>Ver como tabla, por hora</summary>
          <div className="scroll">
            <table>
              <caption>Frecuencia cardíaca por hora, en lpm</caption>
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Mínima</th>
                  <th scope="col">Promedio</th>
                  <th scope="col">Máxima</th>
                  <th scope="col">Minutos medidos</th>
                </tr>
              </thead>
              <tbody>
                {heartHours.map(({ start, summary }) => (
                  <tr key={start}>
                    <th scope="row">{hourLabel(start)}</th>
                    <td>{summary?.min ?? MISSING}</td>
                    <td>{summary ? number(summary.average) : MISSING}</td>
                    <td>{summary?.max ?? MISSING}</td>
                    <td>{summary?.minutes ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="card">
        <h2>Pasos por hora</h2>
        <p className="caption">
          Una hora medida con 0 pasos no tiene barra ni sombra. <MissingKey />
        </p>
        {totalSteps ? (
          <Chart
            label="Pasos por hora"
            from={from}
            to={to}
            yTicks={stepTicks}
            xTicks={xTicks}
            missing={gaps(steps, from, until)}
            stops={stepHours.map(h => h.start + HOUR / 2)}
            read={i => {
              const { start, summary } = stepHours[i]!;
              return {
                value: summary ? `${number(summary.sum)} pasos` : MISSING,
                detail: `${hourLabel(start)}${summary ? `, ${summary.minutes} min medidos` : ''}`,
              };
            }}>
            {({ x, y, base }, active) =>
              stepHours.map(({ start, summary }, i) => {
                if (!summary?.sum) return null;
                const slot = x(start + HOUR) - x(start);
                const width = Math.min(24, slot - 2);
                const left = x(start) + (slot - width) / 2;
                const top = y(summary.sum);
                const r = Math.min(4, base - top, width / 2);
                return (
                  <path
                    key={start}
                    className={active === i ? 'bar active' : 'bar'}
                    d={`M${left} ${base}V${top + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${base}z`}
                  />
                );
              })
            }
          </Chart>
        ) : (
          <p className="empty">No hay pasos medidos este día.</p>
        )}
        <details>
          <summary>Ver como tabla</summary>
          <div className="scroll">
            <table>
              <caption>Pasos por hora</caption>
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Pasos</th>
                  <th scope="col">Minutos medidos</th>
                </tr>
              </thead>
              <tbody>
                {stepHours.map(({ start, summary }) => (
                  <tr key={start}>
                    <th scope="row">{hourLabel(start)}</th>
                    <td>{summary ? number(summary.sum) : MISSING}</td>
                    <td>{summary?.minutes ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      </div>

      <div className="split">
        <SleepView
          nights={nights}
          recentNights={data.recentNights}
          date={data.date}
          timeZone={timeZone}
        />
        <WorkoutsView workouts={data.workouts} timeZone={timeZone} />
      </div>
    </>
  );
}
