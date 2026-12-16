import type { GenTable } from '../../schema';
import { Html } from '../ui/Html';

export function Table({ t }: { t: GenTable }) {
  return (
    <div className="table-wrap">
      {t.title && <div className="table-title">{t.title}</div>}
      <table>
        <thead>
          <tr>
            {t.columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>
                  <Html inline html={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
