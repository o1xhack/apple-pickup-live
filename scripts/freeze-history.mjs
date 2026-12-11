import {DatabaseSync} from 'node:sqlite';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {HistoryExport} from '../collector/history-export.mjs';

const storage = 'state.local/public-history';
const source = 'state.local/collection.sqlite3';
const info = JSON.parse(readFileSync('data/site-info.json'));
const db = new DatabaseSync(source, {readOnly: true});
const last = db.prepare('SELECT ts, payload FROM checkpoints ORDER BY ts DESC LIMIT 1').get();
db.close();
if (!last) throw Error('No saved checkpoints');
const snapshot = JSON.parse(gunzipSync(last.payload));
if (snapshot.version !== 1 || Object.keys(snapshot.stores).length !== info.stores) {
  throw Error('Final snapshot does not match the public catalog');
}
const exporter = new HistoryExport({
  source, index: storage + '/index.sqlite3', output: storage,
  products: info.products, startedAt: info.startedAt
});
try {
  // Include the final, partial UTC day in the static date files.
  const {prepared, days} = exporter.prepare(last.ts + 86400000);
  if (prepared.cursor !== last.ts) throw Error('Final checkpoint was not indexed');
  const {bytes, data} = exporter.bundle(prepared, days, prepared, last.ts);
  if (data.currentDays.length) throw Error('The archive contains non-static days');
  const output = 'state.local/retired/public';
  mkdirSync(output, {recursive: true});
  writeFileSync(output + '/info.json', JSON.stringify(info));
  writeFileSync(output + '/latest.json', JSON.stringify(snapshot));
  writeFileSync(output + '/history.json.gz', bytes);
  console.log(JSON.stringify({through: new Date(last.ts), dates: Object.keys(data.archives).length, stores: info.stores}));
} finally {
  exporter.close();
}
