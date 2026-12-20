import { useI18n } from "@/lib/i18n/context";
import type { RegexMatch } from "../lib/regex";
export function RegexMatchList({ matches }: { matches: RegexMatch[] }) {
  const { t } = useI18n();
  const copy = t.regexTester;
  return (
    <div className="regex-matches-grid">
      {matches.map((match, idx) => (
        <div key={idx} className="regex-card-item">
          <div className="regex-card-top">
            <span style={{ fontWeight: 700, color: "var(--text)" }}>
              {copy.matchNumber.replace("{number}", String(idx + 1))}
            </span>
            <span>
              {copy.matchIndex
                .replace("{start}", String(match.index))
                .replace("{end}", String(match.index + match.length))
                .replace("{length}", String(match.length))}
            </span>
          </div>

          <div>
            <span className="regex-card-match-val">{match.text}</span>
          </div>

          {match.groups.length > 0 && (
            <div className="regex-groups-flow">
              {match.groups.map((grp, gIdx) => (
                <div key={gIdx} className="regex-group-row">
                  <span className="regex-group-tag">
                    {grp.name
                      ? `${grp.name}:`
                      : copy.group.replace("{index}", String(grp.index))}
                  </span>
                  <span className="regex-group-content">
                    {grp.value || copy.emptyGroup}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
