import {parentPort, workerData} from 'node:worker_threads';
import initSqlJs from 'sql.js';
import {evaluate} from '../src/grade.js';

try {
  const SQL = await initSqlJs();
  parentPort.postMessage({result:evaluate(SQL, workerData.task, workerData.source, true)});
} catch (error) {
  parentPort.postMessage({error:error.message});
}
