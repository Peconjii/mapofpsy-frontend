import { Link } from 'react-router-dom';
import checks from '../data/checks.json';

// "Checked" on a style card: what the monthly check (scripts/check-galaxy.py) found for its hand-written data, as it
// is (a weak result shows as weak), and a clear way to tell us when something is wrong.
interface Result {
  bpm?: { checked: number; inRange: number; source: string };
  tracks?: { checked: number; found: number; source: string };
  year?: { card: number; earliestTagged: number; tagged: number; source: string };
  links?: { onMap: number; inWikipedia: number; source: string };
}
const all = checks as { checkedAt: string; genres: Record<string, Result> };
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Row({ good, children, source }: { good: boolean; children: React.ReactNode; source: string }) {
  return <li className={good ? 'is-good' : 'is-weak'}><span aria-hidden="true">{good ? '✓' : '~'}</span> {children} <small>· {source}</small></li>;
}

export function Checked({ genreId, name }: { genreId: string; name: string }) {
  const r = all.genres[genreId];
  const params = new URLSearchParams({ kind: 'CORRECTION', about: 'GENRE', ref: name, from: window.location.pathname + window.location.search });
  return (
    <div className="hud__checked">
      {r && (
        <>
          <div className="hud__label">Checked</div>
          <ul>
            {r.bpm && r.bpm.checked > 0 && (
              <Row good={r.bpm.inRange / r.bpm.checked >= 0.6} source={r.bpm.source}>
                Tempo: {r.bpm.inRange} of {r.bpm.checked} key tracks in range
              </Row>
            )}
            {r.tracks && r.tracks.checked > 0 && (
              <Row good={r.tracks.found / r.tracks.checked >= 0.8} source={r.tracks.source}>
                Key tracks: {r.tracks.found} of {r.tracks.checked} found
              </Row>
            )}
            {r.year && (
              <Row good={r.year.earliestTagged >= r.year.card - 2} source={r.year.source}>
                Year: earliest release tagged with it is from {r.year.earliestTagged}
              </Row>
            )}
            {r.links && r.links.onMap > 0 && (
              <Row good={r.links.inWikipedia > 0} source={r.links.source}>
                Links: {r.links.inWikipedia} of {r.links.onMap} named on Wikipedia
              </Row>
            )}
          </ul>
          <p className="hud__checked-note">Checked {DATE.format(new Date(all.checkedAt))}. Sources can be wrong too.</p>
        </>
      )}
      <Link className="hud__wrong" to={`/feedback?${params}`}>Something wrong here? Tell us →</Link>
    </div>
  );
}
