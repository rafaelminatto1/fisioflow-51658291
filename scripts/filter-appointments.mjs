import { readFile, writeFile } from 'node:fs/promises';

const TEMP = 'C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future';
const raw = JSON.parse(await readFile(`${TEMP}/calendar_events_raw.json`, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const appts = raw.filter(e => {
  const date = String(e.start ?? e.date ?? '').split(' ')[0];
  const title = String(e.title ?? e.name ?? '').trim().toLowerCase();
  return date >= today && !(title.startsWith('reuni') || title === 'reunião');
});
await writeFile(`${TEMP}/calendar_appointments_future.json`, JSON.stringify(appts, null, 2));
console.log('Appointments:', appts.length);