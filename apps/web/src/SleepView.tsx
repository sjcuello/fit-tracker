import type { SleepNight } from '@fit-tracker/contracts';

import { Chart } from './Chart.tsx';
import { HOUR, localDate, localTime, MINUTE } from './day.ts';
import { MISSING, MissingKey, Tile } from './parts.tsx';
import { shortDay } from './period.ts';
import {
  baseline,
  BASELINE_DAYS,
  BASELINE_MIN_NIGHTS,
  duration,
  outsideSession,
  pieces,
  STAGES,
  total,
  type Baseline,
  type Piece,
} from './sleep.ts';

const BAR = 20;

/** Each session on its own: adding a nap to the night would hide both. */
export function SleepView(props: {
  nights: SleepNight[];
  recentNights: SleepNight[];
  date: string;
  timeZone: string;
}) {
  const { nights, timeZone } = props;
  return (
    <section className="card" id="sueno" tabIndex={-1}>
      <h2>Sueño</h2>
      <p className="caption">
        Lo que terminó este día. Los valores son los que informa la fuente, sin
        interpretar.
      </p>
      {nights.length === 0 && (
        <p className="empty">
          No hay sueño registrado que termine este día: no se midió, o todavía
          no se sincronizó.
        </p>
      )}
      {nights.map(night => (
        <Night key={night.id} night={night} timeZone={timeZone} />
      ))}
      <details>
      <summary>Línea de base de {BASELINE_DAYS} días</summary>
      <p className="caption">
        Mediana de lo que informa la pulsera en las noches de los últimos{' '}
        {BASELINE_DAYS} días hasta este, una por día (la sesión más larga). Las
        noches sin el valor no cuentan. Hacen falta {BASELINE_MIN_NIGHTS}.
      </p>
      <dl className="tiles">
        <BaselineTile
          label="FC promedio durmiendo"
          short="FC"
          unit=" lpm"
          of={baseline(
            props.recentNights,
            props.date,
            timeZone,
            n => n.avgHeartRateBpm,
          )}
        />
        <BaselineTile
          label="HRV promedio"
          short="HRV"
          unit=" ms"
          of={baseline(
            props.recentNights,
            props.date,
            timeZone,
            n => n.avgHrvMs,
          )}
        />
      </dl>
      </details>
    </section>
  );
}

const show = (value: number | undefined, unit = '') =>
  value === undefined
    ? undefined
    : `${value.toLocaleString('es-AR', { maximumFractionDigits: 1 })}${unit}`;

function BaselineTile(props: {
  label: string;
  short: string;
  unit: string;
  of: Baseline;
}) {
  const { count, median, last } = props.of;
  const nights = `${count} ${count === 1 ? 'noche' : 'noches'} con ${props.short}`;
  if (median === undefined)
    return (
      <Tile
        label={`Base de ${props.label}`}
        value="Insuficiente"
        detail={`Línea de base insuficiente: ${count} de ${BASELINE_MIN_NIGHTS} noches con ${props.short}`}
      />
    );
  const day = last && shortDay(last.date);
  const difference = (value: number) => {
    const by = show(Math.abs(value - median), props.unit);
    if (value === median) return 'igual a la mediana';
    return `${by} ${value > median ? 'más' : 'menos'} que la mediana`;
  };
  return (
    <Tile
      label={`Base de ${props.label}, mediana`}
      value={show(median, props.unit)}
      detail={`De ${nights}. ${
        last?.value === undefined
          ? `La última noche (${day}) no tiene ${props.short}.`
          : `Última noche (${day}): ${show(last.value, props.unit)}, ${difference(last.value)}.`
      }`}
    />
  );
}

function Night({ night, timeZone }: { night: SleepNight; timeZone: string }) {
  const start = Date.parse(night.startAt);
  const end = Date.parse(night.endAt);
  const time = (at: number) => localTime(at, timeZone);
  const dayBefore = localDate(start, timeZone) !== localDate(end, timeZone);
  const span = `${time(start)}${dayBefore ? ' del día anterior' : ''} a ${time(end)}`;
  const { minHrvBaselineMs: low, maxHrvBaselineMs: high } = night;

  const all = pieces(night);
  const rows = STAGES.filter(
    s => !s.optional || all.some(p => p.stage === s.stage),
  );
  const unmeasured = total(all, undefined);
  const outside = outsideSession(all, night).filter(p => p.stage);
  const label = (piece: Piece) =>
    STAGES.find(s => s.stage === piece.stage)?.label ?? MISSING;

  return (
    <article className="night">
      <h3>De {span}</h3>
      <dl className="tiles">
        <Tile label="Duración de la sesión" value={duration(end - start)} />
        <Tile label="Puntaje de sueño" value={show(night.sleepScore)} />
        <Tile label="HRV promedio" value={show(night.avgHrvMs, ' ms')} />
        <Tile
          label="Base de HRV, mínima y máxima"
          value={
            low === undefined && high === undefined
              ? undefined
              : `${show(low, high === undefined ? ' ms' : '') ?? MISSING} – ${show(high, ' ms') ?? MISSING}`
          }
        />
        <Tile
          label="FC promedio durmiendo"
          value={show(night.avgHeartRateBpm, ' lpm')}
        />
        <Tile label="SpO2 promedio" value={show(night.avgSpo2Percent, ' %')} />
        <Tile
          label="Respiraciones por minuto"
          value={show(night.avgBreathsPerMinute)}
        />
      </dl>
      {all.length === 0 ? (
        <p className="empty">Etapas: sin datos en esta sesión.</p>
      ) : (
        <>
          <p className="caption">
            Etapas a lo largo de la sesión. <MissingKey />
          </p>
          <StagesChart
            label={`Etapas del sueño, de ${span}`}
            all={all}
            rows={rows}
            read={piece => ({
              value: label(piece),
              detail: `${time(piece.from)} a ${time(piece.to)}, ${duration(piece.to - piece.from)}`,
            })}
            time={time}
          />
          <table>
            <caption>Total por etapa</caption>
            <thead>
              <tr>
                <th scope="col">Etapa</th>
                <th scope="col">Duración</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ stage, label: name }) => {
                const ms = total(all, stage);
                return (
                  <tr key={stage}>
                    <th scope="row">{name}</th>
                    <td>{ms === undefined ? 'No registrada' : duration(ms)}</td>
                  </tr>
                );
              })}
              {unmeasured !== undefined && (
                <tr>
                  <th scope="row">Tiempo sin datos de etapa</th>
                  <td>{duration(unmeasured)}</td>
                </tr>
              )}
            </tbody>
          </table>
          {outside.length > 0 && (
            <p className="caption">
              La pulsera mandó etapas fuera de la sesión, que suman al total
              pero no a la duración:{' '}
              {outside
                .map(
                  p =>
                    `${duration(p.to - p.from)} ${label(p).toLowerCase()} ${p.to <= start ? 'antes del inicio' : 'después del fin'} de la sesión (${time(p.from)} a ${time(p.to)})`,
                )
                .join('; ')}
              .
            </p>
          )}
          <details>
            <summary>Ver como tabla, tramo por tramo</summary>
            <div className="scroll">
              <table>
                <caption>Etapas en orden</caption>
                <thead>
                  <tr>
                    <th scope="col">Horario</th>
                    <th scope="col">Etapa</th>
                    <th scope="col">Duración</th>
                  </tr>
                </thead>
                <tbody>
                  {all.map((piece, i) => (
                    <tr key={i}>
                      <th scope="row">
                        {time(piece.from)} a {time(piece.to)}
                      </th>
                      <td>{label(piece)}</td>
                      <td>{duration(piece.to - piece.from)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </article>
  );
}

function StagesChart(props: {
  label: string;
  all: Piece[];
  rows: typeof STAGES;
  read: (piece: Piece) => { value: string; detail: string };
  time: (at: number) => string;
}) {
  const { all, rows } = props;
  // The stages may go past the edges of the session: nothing limits them when they are stored.
  const from = all[0]!.from;
  const to = Math.max(...all.map(p => p.to));
  const step = to - from > 2 * HOUR ? HOUR : 10 * MINUTE;
  const xTicks = [];
  for (let at = Math.ceil(from / step) * step; at < to; at += step)
    xTicks.push({ at, label: props.time(at) });
  const level = (piece: Piece) =>
    rows.length - rows.findIndex(r => r.stage === piece.stage);

  return (
    <Chart
      label={props.label}
      from={from}
      to={to}
      left={116}
      yTicks={[0, ...rows.map((_, i) => i + 1)]}
      yLabel={tick => rows[rows.length - tick]?.label ?? ''}
      xTicks={xTicks}
      missing={all.filter(p => !p.stage)}
      stops={all.map(p => (p.from + p.to) / 2)}
      pick={at =>
        Math.max(
          0,
          all.findLastIndex(p => p.from <= at),
        )
      }
      read={i => props.read(all[i]!)}>
      {({ x, y }, active) =>
        all.map(
          (piece, i) =>
            piece.stage && (
              <rect
                key={i}
                className={`stage ${piece.stage}${active === i ? ' active' : ''}`}
                x={x(piece.from)}
                width={Math.max(2, x(piece.to) - x(piece.from))}
                y={y(level(piece)) - BAR / 2}
                height={BAR}
              />
            ),
        )
      }
    </Chart>
  );
}
