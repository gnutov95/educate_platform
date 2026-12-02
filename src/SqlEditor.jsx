import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import {sql, SQLite} from '@codemirror/lang-sql';

const extensions = [sql({dialect:SQLite, schema:{requests:['id','service','status','duration_ms']}})];

export default function SqlEditor({source, save, theme, running}) {
  return <CodeMirror value={source} onChange={save} extensions={extensions} theme={theme} minHeight="250px" aria-label="Редактор SQL" editable={!running}/>;
}
