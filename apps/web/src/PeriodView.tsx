import {
  kcal,
  type DailySummary,
  type DaySummary,
} from '@fit-tracker/contracts';
import type { ReactNode } from 'react';

import { Chart, type Scale } from './Chart.tsx';
import { MINUTE, ticks } from './day.ts';
import { MISSING, MissingKey, Tile } from './parts.tsx';
import {
  completeAverage,
  firstDataIndex,
  heartCoverage,
  longDay,
  shortDay,
} from './period.ts';
import { duration } from './sleep.ts';

const number = (value: number) => Math.round(value).toLocaleString('es-AR');
const hours = (minutes: number) => duration(minutes * MINUTE);

export interface PeriodData {
  summary: DailySummary;
  /** Later days have not happened: they are not missing. */
  today: string;
  /** Hours of today begun when it was read. */
  todayHours: number;
}

export function PeriodView(props: {
  data: PeriodData;
  onOpenDay: (date: string) => void;
}) {
  const { total } = props.data.summary;
  const { steps, heartRate, sleep } = total;
  const { today, todayHours } = props.data;
  // The days before the first measured one are not gaps: the period counts from it.
  const start = firstDataIndex(
    props.data.summary.days.filter(d => d.date <= today),
  );
  const days = props.data.summary.days.slice(start);
  const passed = days.filter(d => d.date <= today);
  const of = (withData: number) => `${withData} de ${passed.length} días`;
  const average = (read: (d: DaySummary) => number | undefined) =>
    completeAverage(passed, read, today, todayHours);
  /** "Promedio de 2 de 4 días; 1 incompleto afuera". */
  const averageDetail = (a: { days: number; skipped: number }) =>
    `Promedio de ${of(a.days)}${a.skipped ? `; ${a.skipped} ${a.skipped === 1 ? 'incompleto afuera' : 'incompletos afuera'}` : ''}`;
  const stepsAverage = average(d => d.steps?.total);
  const caloriesAverage = average(d => d.calories && kcal(d.calories.cal));
  const coverage = (d: DaySummary) => heartCoverage(d, today, todayHours);
  const incomplete = passed.filter(d => coverage(d)?.incomplete).length;
  /** "9 de 24 h, día incompleto". */
  const hoursWithHeart = (d: DaySummary) => {
    const c = coverage(d);
    return (
      c && `${c.hours} de ${c.of} h${c.incomplete ? ', día incompleto' : ''}`
    );
  };

  if (!steps && !heartRate && !sleep)
    return (
      <p className="empty">
        No hay datos en este período. No significa 0:
        no se midió, o todavía no se sincronizó.
      </p>
    );

  const heartTicks = heartRate
    ? ticks(heartRate.minBpm, heartRate.maxBpm)
    : [0, 1];

  return (
    <>
      <p className="caption">
        Cada día se cuenta en la zona {props.data.summary.timezone}; el sueño,
        en el día en que terminó. Los promedios usan solo los días con datos
        que no son incompletos.
        {start > 0 && ` Se cuenta desde el ${longDay(passed[0]!.date)}, el primer día con datos.`}
      </p>
      <dl className="tiles">
        <Tile
          label="Pasos en total"
          value={steps && number(steps.total)}
          detail={
            steps && `${number(steps.minutes)} min medidos en ${of(steps.days)}`
          }
        />
        <Tile
          label="Pasos por día con datos"
          value={stepsAverage && number(stepsAverage.average)}
          detail={stepsAverage && averageDetail(stepsAverage)}
        />
        <Tile
          label="Calorías por día con datos"
          value={caloriesAverage && `${number(caloriesAverage.average)}\u00a0kcal`}
          detail={caloriesAverage && `${averageDetail(caloriesAverage)}, según la pulsera`}
        />
        <Tile
          label="FC promedio"
          value={heartRate && `${number(heartRate.averageBpm)}\u00a0lpm`}
          detail={
            heartRate &&
            `${heartRate.minBpm}–${heartRate.maxBpm} lpm · ${number(heartRate.hours)} h en ${of(heartRate.days)}; ${incomplete} ${incomplete === 1 ? 'incompleto' : 'incompletos'}`
          }
        />
        <Tile
          label="Sueño promedio"
          value={sleep && hours(sleep.averageLongestMinutes)}
          detail={sleep && `La sesión más larga de cada día; promedio de ${of(sleep.days)}`}
        />
        <Tile
          label="Puntaje de sueño"
          value={sleep?.sleepScore && number(sleep.sleepScore.average)}
          detail={
            sleep?.sleepScore &&
            `Promedio de ${sleep.sleepScore.days} ${sleep.sleepScore.days === 1 ? 'noche' : 'noches'} con puntaje`
          }
        />
      </dl>

      <div className="charts">
      <section className="card">
        <h2>Pasos por día</h2>
        <p className="caption">
          Un día medido con 0 pasos no tiene barra ni sombra. <MissingKey />
        </p>
        <DailyChart
          label="Pasos por día"
          days={days}
          passed={passed.length}
          yTicks={ticks(
            0,
            Math.max(0, ...days.map(d => d.steps?.total ?? 0)),
          )}
          read={d => d.steps && `${number(d.steps.total)} pasos`}
          draw={(d, slot, scale, active) =>
            d.steps?.total ? (
              <Bar
                {...slot}
                top={scale.y(d.steps.total)}
                base={scale.base}
                className={active ? 'bar active' : 'bar'}
              />
            ) : null
          }
        />
      </section>

      <section className="card">
        <h2>Frecuencia cardíaca por día</h2>
        <p className="caption">
          La línea va de la mínima a la máxima del día; el punto es el promedio
          de sus minutos medidos. Un día pasado con FC en menos de 12 de sus 24
          horas es un día incompleto. <MissingKey />
        </p>
        <DailyChart
          label="Frecuencia cardíaca por día"
          days={days}
          passed={passed.length}
          yTicks={heartTicks}
          read={d =>
            d.heartRate &&
            `${number(d.heartRate.averageBpm)} lpm promedio, ${d.heartRate.minBpm} – ${d.heartRate.maxBpm}; FC en ${hoursWithHeart(d)}`
          }
          draw={(d, { left, width }, { y }, active) => {
            if (!d.heartRate) return null;
            const x = left + width / 2;
            return (
              <g>
                <path
                  className="line"
                  d={`M${x} ${y(d.heartRate.minBpm)}V${y(d.heartRate.maxBpm)}${d.heartRate.minBpm === d.heartRate.maxBpm ? 'h0.01' : ''}`}
                />
                <circle
                  className="marker"
                  cx={x}
                  cy={y(d.heartRate.averageBpm)}
                  r={active ? 6 : 4}
                />
              </g>
            );
          }}
        />
      </section>

      <section className="card">
        <h2>Sueño por día</h2>
        <p className="caption">
          La sesión más larga que terminó ese día; una siesta no se suma a la
          noche. <MissingKey />
        </p>
        <DailyChart
          label="Sesión de sueño más larga por día"
          days={days}
          passed={passed.length}
          yTicks={ticks(
            0,
            Math.max(1, ...days.map(d => (d.sleep?.longestMinutes ?? 0) / 60)),
          )}
          yLabel={tick => `${tick} h`}
          read={d =>
            d.sleep &&
            `${hours(d.sleep.longestMinutes)}${d.sleep.sessions > 1 ? `, ${d.sleep.sessions} sesiones` : ''}`
          }
          draw={(d, slot, scale, active) =>
            d.sleep?.longestMinutes ? (
              <Bar
                {...slot}
                top={scale.y(d.sleep.longestMinutes / 60)}
                base={scale.base}
                className={active ? 'stage active' : 'stage'}
              />
            ) : null
          }
        />
      </section>

      </div>

      <section className="card">
        <h2>Día por día</h2>
        <div className="scroll">
          <table>
            <caption>Resumen de cada día; elegí uno para verlo entero</caption>
            <thead>
              <tr>
                <th scope="col">Día</th>
                <th scope="col">Pasos</th>
                <th scope="col">Minutos con pasos</th>
                <th scope="col">Calorías</th>
                <th scope="col">FC promedio</th>
                <th scope="col">FC mínima y máxima</th>
                <th scope="col">Horas con FC</th>
                <th scope="col">Sesión de sueño más larga</th>
                <th scope="col">Sesiones</th>
                <th scope="col">Puntaje</th>
              </tr>
            </thead>
            <tbody>
              {passed.map(d => (
                <tr key={d.date}>
                  <th scope="row">
                    <button
                      // Starts with the visible text, so voice control finds it.
                      aria-label={`${shortDay(d.date)}: ver el ${longDay(d.date)}`}
                      onClick={() => props.onOpenDay(d.date)}>
                      {shortDay(d.date)}
                    </button>
                  </th>
                  <td>{d.steps ? number(d.steps.total) : MISSING}</td>
                  <td>{d.steps ? d.steps.minutes : MISSING}</td>
                  <td>
                    {d.calories ? `${number(kcal(d.calories.cal))} kcal` : MISSING}
                  </td>
                  <td>
                    {d.heartRate
                      ? `${number(d.heartRate.averageBpm)} lpm`
                      : MISSING}
                  </td>
                  <td>
                    {d.heartRate
                      ? `${d.heartRate.minBpm} – ${d.heartRate.maxBpm} lpm`
                      : MISSING}
                  </td>
                  <td>{hoursWithHeart(d) ?? MISSING}</td>
                  <td>{d.sleep ? hours(d.sleep.longestMinutes) : MISSING}</td>
                  <td>{d.sleep ? d.sleep.sessions : MISSING}</td>
                  <td>
                    {d.sleep?.sleepScore === undefined
                      ? MISSING
                      : number(d.sleep.sleepScore)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

interface Slot {
  left: number;
  width: number;
}

function Bar(props: Slot & { top: number; base: number; className: string }) {
  const { base, top } = props;
  const width = Math.min(24, props.width - 2);
  const left = props.left + (props.width - width) / 2;
  const r = Math.min(4, base - top, width / 2);
  return (
    <path
      className={props.className}
      d={`M${left} ${base}V${top + r}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}V${base}z`}
    />
  );
}

/** One slot per day of the period: the axis counts days, not instants. */
function DailyChart(props: {
  label: string;
  days: DaySummary[];
  /** The first days, the ones that have happened. */
  passed: number;
  yTicks: number[];
  yLabel?: (tick: number) => string;
  /** Undefined when the day has no value. */
  read: (day: DaySummary) => string | undefined;
  draw: (
    day: DaySummary,
    slot: Slot,
    scale: Scale,
    active: boolean,
  ) => ReactNode;
}) {
  const { days, passed } = props;
  const happened = days.slice(0, passed);
  return (
    <Chart
      label={props.label}
      from={0}
      to={days.length}
      yTicks={props.yTicks}
      yLabel={props.yLabel}
      // A month only fits the day of the month.
      xTicks={days.map((d, i) => ({
        at: i + 0.5,
        label:
          days.length > 7 ? String(Number(d.date.slice(8))) : shortDay(d.date),
      }))}
      missing={happened.flatMap((d, i) =>
        props.read(d) === undefined ? [{ from: i, to: i + 1 }] : [],
      )}
      stops={happened.map((_, i) => i + 0.5)}
      read={i => ({
        value: props.read(happened[i]!) ?? MISSING,
        detail: longDay(happened[i]!.date),
      })}>
      {(scale, active) =>
        happened.map((d, i) => (
          <g key={d.date}>
            {props.draw(
              d,
              { left: scale.x(i), width: scale.x(i + 1) - scale.x(i) },
              scale,
              active === i,
            )}
          </g>
        ))
      }
    </Chart>
  );
}
