import { useEffect, useMemo, useState } from 'react';
import { summarizeFolioStayComparison } from '../domain/folio/compareFolio';
import type { FolioStayComparisonResult, FolioComparisonStatus, GroupRoomForFolioComparison } from '../domain/folio/models';
import type { FolioWarningAcknowledgement } from '../infrastructure/storage/workspaceStore';
import type { UsdToIlsRates } from '../domain/folio/exchangeRates';
import type { IsoDate } from '../domain/shared/types';
import { hashArrayBuffer } from '../infrastructure/files/hashArrayBuffer';
import { extractPdfTextPages } from '../infrastructure/pdf/pdfTextExtractor';
import { parseFolio, type ParsedFolio } from '../infrastructure/pdf/parseFolio';

interface FolioComparisonPanelProps {
  groupRooms: GroupRoomForFolioComparison[];
  warningAcknowledgement: FolioWarningAcknowledgement | null;
  onFolioLoaded: (fileHash: string | null) => void;
  onConfirmationNumberDetected: (confirmationNumber: string | null) => void;
  onComparisonResults: (results: FolioStayComparisonResult[]) => void;
  onWarningAcknowledged: () => void;
  usdToIlsRates: UsdToIlsRates;
  onUsdToIlsRateChange: (date: IsoDate, value: string) => void;
}

function FolioComparisonPanel({
  groupRooms,
  warningAcknowledgement,
  onFolioLoaded,
  onConfirmationNumberDetected,
  onComparisonResults,
  onWarningAcknowledged,
  usdToIlsRates,
  onUsdToIlsRateChange,
}: FolioComparisonPanelProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [fileHash, setFileHash] = useState<string | null>(null);
  const [folio, setFolio] = useState<ParsedFolio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showWarningsOnly, setShowWarningsOnly] = useState(false);
  const [isExchangeRatesExpanded, setIsExchangeRatesExpanded] = useState(true);
  const [bulkExchangeRate, setBulkExchangeRate] = useState('');
  const comparison = useMemo(() => folio
    ? summarizeFolioStayComparison(groupRooms, folio.entries, folio.currency, usdToIlsRates)
    : [], [folio, groupRooms, usdToIlsRates]);
  const reportDates = [...new Set(groupRooms.map((room) => room.reportDate))].sort();
  useEffect(() => {
    onComparisonResults(comparison);
  }, [comparison, onComparisonResults]);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    if (!isPdfFile(file)) {
      setError('Unsupported file type. Please select a PDF file.');
      return;
    }
    setError(null);
    setIsProcessing(true);
    try {
      const data = await file.arrayBuffer();
      const pages = await extractPdfTextPages(data);
      const nextFileHash = await hashArrayBuffer(data);
      const parsedFolio = parseFolio(pages);
      setFolio(parsedFolio);
      setFileName(file.name);
      setFileSize(file.size);
      setFileHash(nextFileHash);
      onFolioLoaded(nextFileHash);
      onConfirmationNumberDetected(parsedFolio.confirmationNumber);
    } catch {
      setFolio(null);
      setFileName(null);
      setFileSize(null);
      setFileHash(null);
      onFolioLoaded(null);
      onConfirmationNumberDetected(null);
      setError('Could not analyze this Folio PDF.');
    } finally {
      setIsProcessing(false);
    }
  }

  function clearFolio() {
    setFolio(null);
    setFileName(null);
    setFileSize(null);
    setFileHash(null);
    setError(null);
    onFolioLoaded(null);
    onConfirmationNumberDetected(null);
    onComparisonResults([]);
  }

  const warningCount = comparison.filter((result) => result.status !== 'matched').length;
  const matchedCount = comparison.filter((result) => result.status === 'matched').length;
  const missingCount = comparison.filter((result) => result.status === 'missing-in-folio' || result.status === 'missing-in-group').length;
  const displayedComparison = showWarningsOnly
    ? comparison.filter((result) => result.status !== 'matched')
    : comparison;
  const warningsAcknowledged = Boolean(
    fileHash && warningAcknowledgement?.folioFileHash === fileHash,
  );

  return (
    <section className="folio-panel" aria-labelledby="folio-panel-title">
      <div className="folio-panel-heading">
        <div>
          <p className="eyebrow">Optional comparison</p>
          <h3 id="folio-panel-title">Folio Comparison</h3>
        </div>
        {fileName && <span className="file-name" aria-live="polite">Selected: {fileName}</span>}
      </div>
      <label className="upload-box folio-upload-box">
        <span className="upload-box-title">Upload Folio PDF</span>
        <span className="upload-box-hint">Drop one Folio PDF here, or select one to compare with the selected group.</span>
        <input
          aria-label="Folio PDF"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => void handleUpload(event.target.files?.[0])}
        />
        <span className={`upload-dropzone${isDragging ? ' dragging' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => { event.preventDefault(); setIsDragging(false); void handleUpload(event.dataTransfer.files?.[0]); }}
        >Drop Folio PDF here</span>
      </label>
      <div className={`folio-upload-status${isProcessing ? ' processing' : ''}`} role="status" aria-live="polite">
        {isProcessing ? 'Processing Folio PDF…' : folio && fileName ? `Folio ready: ${fileName} · ${formatFileSize(fileSize ?? 0)}` : 'No Folio selected'}
      </div>
      {folio && fileName && <button className="upload-remove-button" type="button" onClick={clearFolio}>Remove Folio</button>}
      {error && <p className="error-message" role="alert">{error}</p>}
      {folio && (
        <>
          <section className="folio-exchange-rates" aria-labelledby="folio-exchange-rates-title">
            <div className="folio-exchange-rates-heading">
              <div>
                <h3 id="folio-exchange-rates-title">USD → ILS Exchange Rates</h3>
                <p className="muted">Used for Folio comparison only. Excel room exports remain in USD.</p>
              </div>
              <button
                className="text-button"
                type="button"
                aria-expanded={isExchangeRatesExpanded}
                aria-controls="folio-exchange-rates-content"
                onClick={() => setIsExchangeRatesExpanded((current) => !current)}
              >
                {isExchangeRatesExpanded ? 'Collapse' : 'Expand'}
              </button>
            </div>
            <div id="folio-exchange-rates-content" hidden={!isExchangeRatesExpanded}>
              {reportDates.length > 0 && (
                <div className="folio-exchange-bulk">
                  <label className="folio-exchange-bulk-field">
                    <span>Apply one rate to all nights</span>
                    <span className="folio-exchange-input-wrap">
                      <span className="folio-exchange-prefix">1 USD =</span>
                      <input
                        aria-label="Bulk USD to ILS rate"
                        inputMode="decimal"
                        placeholder="3.60"
                        value={bulkExchangeRate}
                        onChange={(event) => setBulkExchangeRate(event.target.value)}
                      />
                      <span className="folio-exchange-suffix">ILS</span>
                    </span>
                  </label>
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={!bulkExchangeRate.trim()}
                    onClick={() => reportDates.forEach((date) => onUsdToIlsRateChange(date, bulkExchangeRate.trim()))}
                  >
                    Apply to all nights
                  </button>
                </div>
              )}
              <div className="folio-exchange-rate-table">
                {reportDates.length === 0 ? <p className="muted">No report dates available.</p> : reportDates.map((date) => (
                <label className="folio-exchange-rate-field" key={date}>
                  <span className="folio-exchange-date">{date}</span>
                  <span className="folio-exchange-input-wrap">
                    <span className="folio-exchange-prefix">1 USD =</span>
                    <input
                      aria-label={`USD to ILS rate for ${date}`}
                      inputMode="decimal"
                      placeholder="3.60"
                      value={usdToIlsRates[date] ?? ''}
                      onChange={(event) => onUsdToIlsRateChange(date, event.target.value)}
                    />
                    <span className="folio-exchange-suffix">ILS</span>
                  </span>
                  </label>
                ))}
              </div>
            </div>
          </section>
          <div className="folio-totals" aria-label="Folio totals">
            <span><strong>ILS</strong> {folio.totals.ILS ?? '—'}</span>
            <span><strong>USD</strong> {folio.totals.USD ?? '—'}</span>
          </div>
          <div className="folio-comparison-summary" aria-label="Folio comparison summary">
            <div><span>Matched</span><strong>{matchedCount}</strong></div>
            <div><span>Warnings</span><strong>{warningCount}</strong></div>
            <div><span>Missing</span><strong>{missingCount}</strong></div>
            <div><span>Total</span><strong>{comparison.length}</strong></div>
          </div>
          <p className="muted folio-review-note">
            Stay totals are aggregated by room and guest across all selected report dates. Comparison is for review only.
          </p>
          {warningCount > 0 && (
            <div className={`folio-acknowledgement${warningsAcknowledged ? ' acknowledged' : ''}`}>
              <strong>{warningCount} Folio warning(s) require review.</strong>
              <label>
                <input
                  type="checkbox"
                  checked={warningsAcknowledged}
                  onChange={(event) => {
                    if (event.target.checked) onWarningAcknowledged();
                  }}
                />
                I reviewed the Folio warnings.
              </label>
              <span role="status">
                {warningsAcknowledged
                  ? 'Warnings acknowledged for this Folio file.'
                  : 'Final export would require this acknowledgment.'}
              </span>
            </div>
          )}
          {groupRooms.length === 0 ? (
            <p className="muted">Select a group to compare its rooms.</p>
          ) : (
            <div className="folio-comparison-list">
              <div className="folio-comparison-list-heading">
                <strong>Room comparison</strong>
                <label className="folio-warning-filter">
                  <input
                    type="checkbox"
                    aria-label="Show Folio warnings only"
                    checked={showWarningsOnly}
                    onChange={(event) => setShowWarningsOnly(event.target.checked)}
                  />
                  Show warnings only
                </label>
              </div>
              <div className="folio-comparison-header" aria-hidden="true">
                <span>Room / Guest · All dates</span>
                <span>Group nights</span>
                <span>Folio nights</span>
                <span>Folio entries</span>
                <span>Group amount</span>
                <span>Folio amount</span>
                <span>Status</span>
              </div>
              {displayedComparison.map((result) => (
                <FolioComparisonRow key={`${result.roomNumber}-${result.guestName}`} result={result} />
              ))}
              {displayedComparison.length === 0 && <p className="muted">No Folio warnings found.</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function FolioComparisonRow({ result }: { result: FolioStayComparisonResult }) {
  const statusText: Record<FolioComparisonStatus, string>[FolioComparisonStatus] = {
    matched: 'Matched',
    'amount-mismatch': 'Warning: amount mismatch',
    'missing-in-folio': 'Missing in Folio',
    'missing-in-group': 'Missing in Group Report',
    'incomplete-group-report': 'Incomplete Group Report — Missing Night',
    'data-missing': 'Data missing',
  }[result.status];

  return (
    <div className={`folio-comparison-row ${result.status}`}>
      <span>
        {result.roomNumber} · {result.guestName || 'Unnamed guest'}
        {result.missingGroupReportDates?.map((date) => <small key={date}>Missing Group Report night: {date}</small>)}
        {result.coverageWarning && <small>Possible incomplete Group Report coverage</small>}
      </span>
      <span>{result.groupNightCount}</span>
      <span>{result.folioNightCount ?? 'Not stated'}</span>
      <span>{result.folioEntryCount}</span>
      <span>{result.groupAmount ?? '—'}</span>
      <span>{result.folioAmount ?? '—'}</span>
      <strong>{statusText}</strong>
    </div>
  );
}

export default FolioComparisonPanel;

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
