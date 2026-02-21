import React, { useState } from 'react';
import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued';

export default function DiffViewer({ prData }) {
  const [selectedFile, setSelectedFile] = useState(0);

  if (!prData) {
    return (
      <div style={styles.empty}>
        <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🔍</p>
        <p style={styles.emptyTitle}>No Pull Request loaded</p>
        <p style={styles.emptyText}>
          Use the GitHub panel to load a PR and view its diff here.
        </p>
      </div>
    );
  }

  const files = prData.files || [];
  const file = files[selectedFile];

  const { oldCode, newCode } = parsePatch(file?.patch || '');

  const statusColor = {
    modified: '#d29922',
    added: '#3fb950',
    removed: '#f85149',
    renamed: '#58a6ff',
  };

  return (
    <div style={styles.container}>
      {/* PR Header */}
      <div style={styles.prHeader}>
        <div style={styles.prTitleRow}>
          <span style={styles.prTitle}>{prData.title}</span>
          <span style={{ ...styles.prState, color: prData.state === 'open' ? '#3fb950' : '#f85149' }}>
            ● {prData.state}
          </span>
        </div>
        <div style={styles.prMeta}>
          <span>by <strong>{prData.author}</strong></span>
          <span style={styles.dot}>·</span>
          <span>{prData.base_branch} ← {prData.head_branch}</span>
          <span style={styles.dot}>·</span>
          <span>{files.length} file{files.length !== 1 ? 's' : ''} changed</span>
          {prData.html_url && (
            <>
              <span style={styles.dot}>·</span>
              <a href={prData.html_url} target="_blank" rel="noreferrer" style={styles.prLink}>
                View on GitHub ↗
              </a>
            </>
          )}
        </div>
        {prData.description && (
          <p style={styles.prDesc}>{prData.description}</p>
        )}
      </div>

      <div style={styles.body}>
        {/* File list */}
        <div style={styles.fileList}>
          <div style={styles.fileListHeader}>Files ({files.length})</div>
          {files.map((f, i) => (
            <button
              key={f.filename}
              style={{
                ...styles.fileItem,
                ...(i === selectedFile ? styles.fileItemActive : {}),
              }}
              onClick={() => setSelectedFile(i)}
            >
              <span
                style={{
                  ...styles.statusDot,
                  background: statusColor[f.status] || '#8b949e',
                }}
              />
              <span style={styles.fileName}>{f.filename}</span>
              <span style={styles.fileStats}>
                <span style={{ color: '#3fb950' }}>+{f.additions}</span>
                {' / '}
                <span style={{ color: '#f85149' }}>-{f.deletions}</span>
              </span>
            </button>
          ))}
        </div>

        {/* Diff content */}
        <div style={styles.diffPane}>
          {file ? (
            <>
              <div style={styles.diffHeader}>
                <span style={styles.diffFileName}>{file.filename}</span>
                <div style={styles.diffStats}>
                  <span style={{ color: '#3fb950' }}>+{file.additions}</span>
                  <span> / </span>
                  <span style={{ color: '#f85149' }}>-{file.deletions}</span>
                  <span
                    style={{
                      ...styles.statusBadge,
                      background: statusColor[file.status] || '#8b949e',
                    }}
                  >
                    {file.status}
                  </span>
                </div>
              </div>

              {file.patch ? (
                <div style={styles.diffContent}>
                  <ReactDiffViewer
                    oldValue={oldCode}
                    newValue={newCode}
                    splitView={false}
                    compareMethod={DiffMethod.LINES}
                    useDarkTheme={true}
                    styles={{
                      variables: {
                        dark: {
                          diffViewerBackground: '#0d1117',
                          addedBackground: '#0d1b0f',
                          addedColor: '#3fb950',
                          removedBackground: '#1b0d0d',
                          removedColor: '#f85149',
                          wordAddedBackground: '#1a3a1a',
                          wordRemovedBackground: '#3a1a1a',
                          codeFoldBackground: '#161b22',
                          codeFoldGutterBackground: '#161b22',
                          gutterBackground: '#161b22',
                          gutterBackgroundDark: '#0d1117',
                          lineNumberColor: '#6e7681',
                        },
                      },
                    }}
                  />
                </div>
              ) : (
                <div style={styles.noPatch}>
                  <p>Binary file or no diff available for this file.</p>
                </div>
              )}
            </>
          ) : (
            <div style={styles.noFile}>Select a file to view its diff</div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Parse a unified diff patch into old and new code strings.
 */
function parsePatch(patch) {
  if (!patch) return { oldCode: '', newCode: '' };

  const lines = patch.split('\n');
  const oldLines = [];
  const newLines = [];

  for (const line of lines) {
    if (line.startsWith('@@')) continue;
    if (line.startsWith('-')) {
      oldLines.push(line.slice(1));
    } else if (line.startsWith('+')) {
      newLines.push(line.slice(1));
    } else {
      const content = line.startsWith(' ') ? line.slice(1) : line;
      oldLines.push(content);
      newLines.push(content);
    }
  }

  return { oldCode: oldLines.join('\n'), newCode: newLines.join('\n') };
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    textAlign: 'center',
    padding: '2rem',
    color: 'var(--text-secondary)',
  },
  emptyTitle: { fontWeight: 600, fontSize: '1rem', marginBottom: '0.5rem' },
  emptyText: { fontSize: '0.875rem', color: 'var(--text-muted)' },
  prHeader: {
    padding: '1rem 1.25rem',
    borderBottom: '1px solid var(--border)',
    background: 'var(--bg-secondary)',
    flexShrink: 0,
  },
  prTitleRow: { display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' },
  prTitle: { fontWeight: 700, fontSize: '1rem', flex: 1 },
  prState: { fontSize: '0.8125rem', fontWeight: 600, flexShrink: 0 },
  prMeta: {
    fontSize: '0.8125rem',
    color: 'var(--text-secondary)',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    flexWrap: 'wrap',
  },
  dot: { color: 'var(--text-muted)' },
  prLink: { color: 'var(--accent)' },
  prDesc: {
    marginTop: '0.5rem',
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    borderTop: '1px solid var(--border)',
    paddingTop: '0.5rem',
    maxHeight: 80,
    overflow: 'hidden',
  },
  body: { display: 'flex', flex: 1, overflow: 'hidden' },
  fileList: {
    width: 240,
    flexShrink: 0,
    borderRight: '1px solid var(--border)',
    overflowY: 'auto',
    background: 'var(--bg-secondary)',
  },
  fileListHeader: {
    padding: '0.6rem 0.75rem',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    borderBottom: '1px solid var(--border)',
  },
  fileItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    padding: '0.5rem 0.75rem',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    width: '100%',
    textAlign: 'left',
    fontFamily: 'var(--font-sans)',
    fontSize: '0.8125rem',
    color: 'var(--text-secondary)',
    transition: 'background 0.1s',
    borderBottom: '1px solid var(--border-subtle)',
  },
  fileItemActive: {
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
  },
  statusDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  fileName: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  fileStats: { fontSize: '0.75rem', flexShrink: 0 },
  diffPane: { flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' },
  diffHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.6rem 1rem',
    background: 'var(--bg-tertiary)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  diffFileName: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.8125rem',
    color: 'var(--text-primary)',
    fontWeight: 600,
  },
  diffStats: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    fontSize: '0.8125rem',
  },
  statusBadge: {
    color: '#fff',
    padding: '0.1rem 0.4rem',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.75rem',
    fontWeight: 600,
  },
  diffContent: { flex: 1, overflow: 'auto', fontSize: '0.8125rem' },
  noPatch: {
    padding: '2rem',
    textAlign: 'center',
    color: 'var(--text-muted)',
    fontSize: '0.875rem',
  },
  noFile: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    color: 'var(--text-muted)',
    fontSize: '0.875rem',
  },
};
