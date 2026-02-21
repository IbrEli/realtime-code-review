import React, { useRef, useEffect, useCallback } from 'react';
import Editor from '@monaco-editor/react';

const CURSOR_COLORS = [
  '#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff',
  '#c77dff', '#ff9a3c', '#00f5d4', '#fb5607',
];

const getUserColor = (userId) => {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
};

export default function CollabEditor({
  code,
  language,
  onChange,
  onCursorChange,
  remoteCursors,
  readOnly = false,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef({});
  const isLocalChange = useRef(false);

  // Apply remote cursor decorations
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    Object.entries(remoteCursors).forEach(([userId, { position, username }]) => {
      const color = getUserColor(userId);
      const lineNumber = position?.lineNumber ?? 1;
      const column = position?.column ?? 1;

      const newDecorations = editor.deltaDecorations(
        decorationsRef.current[userId] || [],
        [
          {
            range: new monaco.Range(lineNumber, column, lineNumber, column + 1),
            options: {
              className: `remote-cursor-${userId.slice(0, 8)}`,
              glyphMarginClassName: 'remote-glyph',
              stickiness:
                monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
              hoverMessage: { value: `**${username}**` },
              afterContentClassName: `cursor-label-${userId.slice(0, 8)}`,
              before: {
                content: '|',
                inlineClassName: `cursor-caret-${userId.slice(0, 8)}`,
              },
            },
          },
        ]
      );
      decorationsRef.current[userId] = newDecorations;

      // Inject dynamic CSS for this user's cursor color
      const styleId = `cursor-style-${userId.slice(0, 8)}`;
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
          .cursor-caret-${userId.slice(0, 8)} {
            background: ${color};
            width: 2px !important;
            margin-left: -1px;
          }
          .remote-cursor-${userId.slice(0, 8)} {
            border-left: 2px solid ${color};
          }
          .cursor-label-${userId.slice(0, 8)}::after {
            content: '${username}';
            background: ${color};
            color: #000;
            font-size: 11px;
            padding: 1px 4px;
            border-radius: 0 3px 3px 3px;
            position: absolute;
            top: -18px;
            left: 0;
            white-space: nowrap;
            pointer-events: none;
            z-index: 100;
          }
        `;
        document.head.appendChild(style);
      }
    });
  }, [remoteCursors]);

  const handleMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;

      editor.onDidChangeCursorPosition((e) => {
        if (onCursorChange) {
          onCursorChange({
            lineNumber: e.position.lineNumber,
            column: e.position.column,
          });
        }
      });
    },
    [onCursorChange]
  );

  const handleChange = useCallback(
    (value) => {
      if (onChange) onChange(value ?? '');
    },
    [onChange]
  );

  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
      <Editor
        height="100%"
        language={language || 'javascript'}
        value={code}
        onChange={handleChange}
        onMount={handleMount}
        theme="vs-dark"
        options={{
          fontSize: 14,
          fontFamily: 'JetBrains Mono, Fira Code, Cascadia Code, Consolas, monospace',
          fontLigatures: true,
          minimap: { enabled: true },
          scrollBeyondLastLine: false,
          lineNumbers: 'on',
          glyphMargin: true,
          folding: true,
          automaticLayout: true,
          readOnly,
          cursorBlinking: 'smooth',
          smoothScrolling: true,
          renderWhitespace: 'selection',
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true },
          padding: { top: 8 },
          wordWrap: 'off',
          suggest: { showWords: true },
        }}
      />
    </div>
  );
}
