import './Preloader.css';

interface Props {
  error?: Error;
  onRetry?: () => void;
}

/** Shown while portfolio data loads; doubles as the error screen. */
export function Preloader({ error, onRetry }: Props) {
  return (
    <div className="loader" role="status" aria-live="polite">
      {error ? (
        <div className="loader__error">
          <p className="loader__title">Couldn't load the portfolio data.</p>
          <p className="loader__detail">{error.message}</p>
          <button className="btn btn--primary" onClick={onRetry}>Try again</button>
        </div>
      ) : (
        <span className="loader__spinner" aria-label="Loading" />
      )}
    </div>
  );
}
