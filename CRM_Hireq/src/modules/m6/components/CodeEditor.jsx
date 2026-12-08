// Monaco code editor (requirement section 7: "code editor page (Monaco) with run and submit").
// Monaco is bundled with the app (no CDN) and only the languages Round 2 uses are loaded. This file is
// imported only by the Round 2 test page, so no other page downloads the editor.
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
// Only the editing features a candidate needs (find, brackets, comments, line moves, folding, multi-cursor,
// clipboard, Ctrl+M to leave the editor with Tab, read-only notice) – keeps the download small.
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching';
import 'monaco-editor/esm/vs/editor/contrib/comment/browser/comment';
import 'monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations';
import 'monaco-editor/esm/vs/editor/contrib/wordOperations/browser/wordOperations';
import 'monaco-editor/esm/vs/editor/contrib/folding/browser/folding';
import 'monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard';
import 'monaco-editor/esm/vs/editor/contrib/contextmenu/browser/contextmenu';
import 'monaco-editor/esm/vs/editor/contrib/cursorUndo/browser/cursorUndo';
import 'monaco-editor/esm/vs/editor/contrib/indentation/browser/indentation';
import 'monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor';
import 'monaco-editor/esm/vs/editor/contrib/toggleTabFocusMode/browser/toggleTabFocusMode';
import 'monaco-editor/esm/vs/editor/contrib/readOnlyMessage/browser/contribution';
import 'monaco-editor/esm/vs/editor/contrib/wordHighlighter/browser/wordHighlighter';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution';
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution';
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

const MONACO_LANG = { javascript: 'javascript', python: 'python', java: 'java', sql: 'sql' };

export default function CodeEditor({ value, language, onChange, onPaste, readOnly = false, label = 'Code editor', height = '100%' }) {
  const mount = (editor) => {
    // Pastes are logged (rule 6.3: copy-paste logged); the candidate is told before the test starts.
    editor.onDidPaste((e) => onPaste?.(editor.getModel()?.getValueInRange(e.range).length || 0));
  };
  return (
    <Editor
      height={height}
      language={MONACO_LANG[language] || 'plaintext'}
      value={value}
      onChange={(v) => onChange?.(v ?? '')}
      onMount={mount}
      theme="vs"
      loading={<div className="skeleton h-full w-full" aria-label="Loading the code editor" />}
      options={{
        readOnly, ariaLabel: label, fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: 14, lineHeight: 22,
        minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true, wordWrap: 'on', tabSize: language === 'python' || language === 'java' ? 4 : 2,
        renderLineHighlight: 'line', padding: { top: 12, bottom: 12 }, accessibilitySupport: 'auto', fixedOverflowWidgets: true,
      }}
    />
  );
}
