import initSqlJs from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm.wasm?url';
import {evaluate} from './grade.js';

self.onmessage = async ({data}) => {
  try {
    const SQL = await initSqlJs({locateFile:()=>wasm});
    self.postMessage({result:evaluate(SQL, data.task, data.source, data.check)});
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
