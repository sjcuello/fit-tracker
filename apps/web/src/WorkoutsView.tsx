import type { WorkoutItem } from '@fit-tracker/contracts';

import { localTime } from './day.ts';
import { MISSING } from './parts.tsx';
import { duration } from './sleep.ts';

/** The workouts that started this day, as the band reported them. */
export function WorkoutsView(props: {
  workouts: WorkoutItem[];
  timeZone: string;
}) {
  const { workouts, timeZone } = props;
  const time = (at: string) => localTime(Date.parse(at), timeZone);
  return (
    <section className="card" id="entrenamientos">
      <h2>Entrenamientos</h2>
      {/* ponytail: calories and distance stay hidden until workout-screens 0.1 confirms their units. */}
      <p className="caption">
        Los que empezaron este día. Las calorías y la distancia se van a mostrar
        cuando se confirme su unidad contra la pantalla de la pulsera.
      </p>
      {workouts.length === 0 ? (
        <p className="empty">
          No hay entrenamientos que empiecen este día: no se registró ninguno,
          o todavía no se sincronizó.
        </p>
      ) : (
        <div className="scroll">
          <table>
            <caption>Entrenamientos del día</caption>
            <thead>
              <tr>
                <th scope="col">Horario</th>
                <th scope="col">Duración</th>
                <th scope="col">Pasos</th>
                <th scope="col">FC mínima y máxima</th>
              </tr>
            </thead>
            <tbody>
              {workouts.map(w => (
                <tr key={w.id}>
                  <th scope="row">
                    {time(w.startAt)} a {time(w.endAt)}
                  </th>
                  <td>
                    {w.durationSeconds === undefined
                      ? MISSING
                      : duration(w.durationSeconds * 1000)}
                  </td>
                  <td>{w.steps?.toLocaleString('es-AR') ?? MISSING}</td>
                  <td>
                    {w.minHeartRateBpm === undefined ||
                    w.maxHeartRateBpm === undefined
                      ? MISSING
                      : `${w.minHeartRateBpm}\u00a0– ${w.maxHeartRateBpm}\u00a0lpm`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
