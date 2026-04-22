'use client';

import { useState, useCallback, useMemo } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const ITEMS_PER_PAGE = 50;

interface JobResponse {
  readonly jobId: string;
  readonly status: string;
}

interface ScrapedItem {
  readonly title: string;
  readonly price: number | null;
  readonly rating: number | null;
  readonly availability: string | null;
  readonly url: string | null;
}

interface ScrapeResult {
  readonly items: readonly ScrapedItem[];
  readonly totalFound: number;
  readonly filtered: number;
  readonly sourceUrl: string;
  readonly scrapedAt: string;
}

interface JobDetails {
  readonly id: string;
  readonly status: string;
  readonly payload: {
    readonly url: string;
    readonly strategy: string;
    readonly ticketCount: number;
  };
  readonly result?: {
    readonly selectedSeats: ReadonlyArray<{
      readonly row: string;
      readonly number: number;
      readonly price: number;
      readonly score: number;
    }>;
    readonly logs: readonly string[];
    readonly error?: string;
    readonly scrapeResult?: ScrapeResult;
  };
  readonly createdAt: string;
  readonly updatedAt: string;
}

function getPageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | '...')[] = [1];
  if (current > 3) pages.push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

export default function Home() {
  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [url, setUrl] = useState('https://books.toscrape.com/');
  const [strategy, setStrategy] = useState('scrape');
  const [ticketCount, setTicketCount] = useState(2);
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');

  const [jobResult, setJobResult] = useState<JobResponse | null>(null);
  const [jobDetails, setJobDetails] = useState<JobDetails | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const isScrape = strategy === 'scrape';
  const scrapeResult = jobDetails?.result?.scrapeResult;

  const totalItems = scrapeResult?.items.length ?? 0;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);

  const paginatedItems = useMemo(() => {
    if (!scrapeResult) return [];
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return scrapeResult.items.slice(start, start + ITEMS_PER_PAGE);
  }, [scrapeResult, currentPage]);

  const register = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error ?? 'Registration failed'); return; }
      setToken(data.data.token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally { setLoading(false); }
  }, [username, password]);

  const login = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error ?? 'Login failed'); return; }
      setToken(data.data.token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally { setLoading(false); }
  }, [username, password]);

  const submitJob = useCallback(async () => {
    setError('');
    setJobResult(null);
    setJobDetails(null);
    setCurrentPage(1);
    setLoading(true);
    try {
      const body: Record<string, unknown> = { url, strategy, ticketCount };
      if (maxPrice) body.maxPrice = parseFloat(maxPrice);
      if (minRating) body.minRating = parseFloat(minRating);

      const res = await fetch(`${API_URL}/jobs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) { setError(data.error ?? 'Job creation failed'); return; }
      setJobResult(data.data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally { setLoading(false); }
  }, [token, url, strategy, ticketCount, maxPrice, minRating]);

  const checkStatus = useCallback(async () => {
    if (!jobResult) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/jobs/${jobResult.jobId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!data.success) { setError(data.error ?? 'Failed to fetch job'); return; }
      setJobDetails(data.data);
      setCurrentPage(1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally { setLoading(false); }
  }, [token, jobResult]);

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageNumbers = getPageNumbers(currentPage, totalPages);

  return (
    <div style={{ maxWidth: 960, margin: '40px auto', padding: '0 24px' }}>
      <h1 style={{ marginBottom: 32, fontSize: 28 }}>AutoSeat</h1>

      {!token ? (
        <div style={boxStyle}>
          <h2 style={{ marginTop: 0 }}>Login / Register</h2>
          <input style={inputStyle} placeholder="Username" value={username}
            onChange={(e) => setUsername(e.target.value)} />
          <input style={inputStyle} placeholder="Password" type="password" value={password}
            onChange={(e) => setPassword(e.target.value)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={btnPrimary} onClick={login} disabled={loading}>Login</button>
            <button style={btnSecondary} onClick={register} disabled={loading}>Register</button>
          </div>
        </div>
      ) : (
        <>
          <div style={boxStyle}>
            <h2 style={{ marginTop: 0 }}>Create Job</h2>
            <input style={inputStyle} placeholder="Target URL" value={url}
              onChange={(e) => setUrl(e.target.value)} />
            <select style={inputStyle} value={strategy}
              onChange={(e) => setStrategy(e.target.value)}>
              <option value="scrape">Scrape (Extract Data)</option>
              <option value="mock">Mock (Seat Selection)</option>
              <option value="standard">Standard (Seat Selection)</option>
              <option value="aggressive">Aggressive (Seat Selection)</option>
            </select>

            {isScrape ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input style={{ ...inputStyle, flex: 1 }} type="number" step="0.01"
                  placeholder="Max price (optional)" value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)} />
                <input style={{ ...inputStyle, flex: 1 }} type="number" min={0} max={5}
                  placeholder="Min rating 1-5 (optional)" value={minRating}
                  onChange={(e) => setMinRating(e.target.value)} />
              </div>
            ) : (
              <input style={inputStyle} type="number" min={1} max={10}
                placeholder="Ticket count" value={ticketCount}
                onChange={(e) => setTicketCount(parseInt(e.target.value, 10) || 1)} />
            )}

            <button style={btnPrimary} onClick={submitJob} disabled={loading}>
              {isScrape ? 'Start Scraping' : 'Submit Job'}
            </button>
          </div>

          {jobResult && (
            <div style={boxStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <p style={{ margin: '0 0 4px', fontSize: 13, color: '#888' }}>
                    Job ID: <code>{jobResult.jobId}</code>
                  </p>
                  <p style={{ margin: 0, fontSize: 15 }}>
                    Status: <strong style={{ color: jobDetails?.status === 'COMPLETED' ? '#4ade80' : jobDetails?.status === 'FAILED' ? '#ef4444' : '#facc15' }}>
                      {jobDetails?.status ?? jobResult.status}
                    </strong>
                  </p>
                </div>
                <button style={btnPrimary} onClick={checkStatus} disabled={loading}>
                  Refresh Status
                </button>
              </div>

              {jobDetails && (
                <div style={{ marginTop: 20 }}>

                  {/* Scraped items */}
                  {scrapeResult && scrapeResult.items.length > 0 && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                        <h3 style={{ margin: 0 }}>
                          Scraped Data
                          <span style={{ fontWeight: 400, fontSize: 14, color: '#888', marginLeft: 8 }}>
                            {scrapeResult.filtered} of {scrapeResult.totalFound} items
                          </span>
                        </h3>
                        <span style={{ fontSize: 12, color: '#666' }}>
                          {scrapeResult.scrapedAt.split('T')[1]?.split('.')[0] ?? ''}
                        </span>
                      </div>

                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                          <thead>
                            <tr style={{ borderBottom: '2px solid #333' }}>
                              <th style={thStyle}>#</th>
                              <th style={{ ...thStyle, textAlign: 'left', minWidth: 280 }}>Title</th>
                              <th style={{ ...thStyle, textAlign: 'right' }}>Price</th>
                              <th style={{ ...thStyle, textAlign: 'center' }}>Rating</th>
                              <th style={{ ...thStyle, textAlign: 'left' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedItems.map((item, i) => (
                              <tr key={startIndex + i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                                <td style={{ ...tdStyle, color: '#555', width: 40 }}>{startIndex + i + 1}</td>
                                <td style={{ ...tdStyle, maxWidth: 400 }}>
                                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {item.title}
                                  </div>
                                </td>
                                <td style={{ ...tdStyle, textAlign: 'right', color: '#4ade80', fontWeight: 500, whiteSpace: 'nowrap' }}>
                                  {item.price != null ? `$${item.price.toFixed(2)}` : '—'}
                                </td>
                                <td style={{ ...tdStyle, textAlign: 'center', color: '#facc15', whiteSpace: 'nowrap', letterSpacing: 1 }}>
                                  {item.rating != null ? '★'.repeat(item.rating) + '☆'.repeat(5 - item.rating) : '—'}
                                </td>
                                <td style={{ ...tdStyle, fontSize: 12, color: '#888' }}>
                                  {item.availability ?? '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination */}
                      {totalPages > 1 && (
                        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: 13, color: '#666' }}>
                            Showing {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, totalItems)} of {totalItems}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button
                              style={currentPage <= 1 ? { ...pageBtn, opacity: 0.3, cursor: 'default' } : pageBtn}
                              disabled={currentPage <= 1}
                              onClick={() => setCurrentPage((p) => p - 1)}
                            >
                              Prev
                            </button>
                            {pageNumbers.map((pg, idx) =>
                              pg === '...' ? (
                                <span key={`dots-${idx}`} style={{ padding: '0 4px', color: '#555' }}>...</span>
                              ) : (
                                <button
                                  key={pg}
                                  style={{
                                    ...pageBtn,
                                    background: pg === currentPage ? '#2563eb' : 'transparent',
                                    color: pg === currentPage ? '#fff' : '#999',
                                    borderColor: pg === currentPage ? '#2563eb' : '#333',
                                  }}
                                  onClick={() => setCurrentPage(pg)}
                                >
                                  {pg}
                                </button>
                              )
                            )}
                            <button
                              style={currentPage >= totalPages ? { ...pageBtn, opacity: 0.3, cursor: 'default' } : pageBtn}
                              disabled={currentPage >= totalPages}
                              onClick={() => setCurrentPage((p) => p + 1)}
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Seat selection */}
                  {jobDetails.result?.selectedSeats && jobDetails.result.selectedSeats.length > 0 && (
                    <div>
                      <h3>Selected Seats</h3>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                        <thead>
                          <tr style={{ borderBottom: '2px solid #333' }}>
                            <th style={thStyle}>Seat</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Price</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {jobDetails.result.selectedSeats.map((seat, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid #1a1a1a' }}>
                              <td style={tdStyle}>{seat.row}{seat.number}</td>
                              <td style={{ ...tdStyle, textAlign: 'right', color: '#4ade80' }}>${seat.price}</td>
                              <td style={{ ...tdStyle, textAlign: 'right' }}>{seat.score}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Logs */}
                  {jobDetails.result?.logs && jobDetails.result.logs.length > 0 && (
                    <details style={{ marginTop: 16 }}>
                      <summary style={{ cursor: 'pointer', color: '#888', fontSize: 14 }}>
                        Logs ({jobDetails.result.logs.length} entries)
                      </summary>
                      <pre style={{ background: '#111', padding: 12, borderRadius: 6, fontSize: 11, overflow: 'auto', maxHeight: 250, marginTop: 8, lineHeight: 1.5 }}>
                        {jobDetails.result.logs.join('\n')}
                      </pre>
                    </details>
                  )}

                  {jobDetails.result?.error && (
                    <p style={{ color: '#ef4444', marginTop: 12 }}>Error: {jobDetails.result.error}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <button style={{ ...btnSecondary, marginTop: 16 }}
            onClick={() => { setToken(''); setJobResult(null); setJobDetails(null); }}>
            Logout
          </button>
        </>
      )}

      {error && <p style={{ color: '#ef4444', marginTop: 16 }}>{error}</p>}
    </div>
  );
}

const boxStyle: React.CSSProperties = {
  marginBottom: 24,
  padding: 20,
  border: '1px solid #222',
  borderRadius: 10,
  background: '#111',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 14px',
  marginBottom: 10,
  borderRadius: 6,
  border: '1px solid #333',
  background: '#0a0a0a',
  color: '#ededed',
  fontSize: 14,
  boxSizing: 'border-box',
  outline: 'none',
};

const btnPrimary: React.CSSProperties = {
  padding: '10px 22px',
  borderRadius: 6,
  border: 'none',
  background: '#2563eb',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 500,
};

const btnSecondary: React.CSSProperties = {
  padding: '10px 22px',
  borderRadius: 6,
  border: '1px solid #333',
  background: 'transparent',
  color: '#999',
  cursor: 'pointer',
  fontSize: 14,
};

const pageBtn: React.CSSProperties = {
  padding: '5px 10px',
  borderRadius: 4,
  border: '1px solid #333',
  background: 'transparent',
  color: '#999',
  cursor: 'pointer',
  fontSize: 13,
  minWidth: 32,
};

const thStyle: React.CSSProperties = {
  padding: '8px 10px',
  fontSize: 12,
  color: '#666',
  textTransform: 'uppercase',
  letterSpacing: 0.5,
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: '10px',
};
