import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = {
  title?: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason?: string;
};

export default function Workouts() {
  const [suggestions, setSuggestions] = useState<Workout[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ suggestions: Workout[] }>(
      `/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`,
    )
      .then((data) => setSuggestions(data.suggestions))
      .catch((requestError: unknown) => {
        setError(requestError instanceof Error ? requestError.message : 'Unable to load workout suggestions');
      });
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {error ? (
          <p role="alert">Unable to load workout suggestions: {error}</p>
        ) : suggestions === null ? (
          <p role="status">Loading workout suggestions...</p>
        ) : suggestions.length === 0 ? (
          <p>No workout suggestions</p>
        ) : (
          <ul className="list-group">
            {suggestions.map((workout, index) => (
              <li className="list-group-item" key={workout.title ?? index}>
                <strong>{workout.title ?? 'Workout'}</strong>
                {workout.reason ? ` - ${workout.reason}` : ''}
                {(workout.focus || workout.minutes !== undefined || workout.difficulty) ? (
                  <div className="small">
                    {workout.focus ? `${workout.focus} ` : ''}
                    {workout.minutes !== undefined ? `${workout.minutes} minutes ` : ''}
                    {workout.difficulty ?? ''}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
