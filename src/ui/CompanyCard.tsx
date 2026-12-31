import type { SearchMatch } from '../core/search';
import { Icon } from './Icon';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const date = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const statusStyles: Record<string, string> = {
  Active: 'active',
  Amalgamated: 'amalgamated',
  'Strike Off': 'strike-off',
  'Under Liquidation': 'liquidation',
};

export function CompanyCard({ match }: { match: SearchMatch }) {
  const { company, kind, field, explanation } = match;
  return (
    <li className="company-card">
      <article aria-label={`${company.name}, ${company.companyNumber}`}>
        <div className="card-top">
          <span className="building-icon">
            <Icon name="building" />
          </span>
          <span className={`status ${statusStyles[company.status]}`}>
            <span className="status-dot" />
            {company.status}
          </span>
        </div>
        <h3>{company.name}</h3>
        <p className="company-number">
          <span className="sr-only">Company number: </span>
          {company.companyNumber}
        </p>
        {(kind === 'fuzzy' || field === 'oldName') && <p className="match-note">{explanation}</p>}
        {company.oldName && field !== 'oldName' && (
          <p className="former-name">Formerly {company.oldName}</p>
        )}
        <dl className="company-details">
          <div>
            <dt>Registered state</dt>
            <dd>{company.state}</dd>
          </div>
          <div>
            <dt>Incorporated</dt>
            <dd>
              <time dateTime={company.incorporated}>
                {date.format(new Date(`${company.incorporated}T00:00:00Z`))}
              </time>
            </dd>
          </div>
          <div>
            <dt>Paid-up capital</dt>
            <dd>{currency.format(company.paidUpCapitalInr)}</dd>
          </div>
        </dl>
      </article>
    </li>
  );
}
