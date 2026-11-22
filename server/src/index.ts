import { createApp } from './app';
import { getDb } from './db';

const port = Number.parseInt(process.env.PORT ?? '3001', 10);

getDb(); // Create the local database file and schema on startup.
const app = createApp();

app.listen(port, () => {
  console.log(`ArthaCheck API listening on http://localhost:${port}`);
});
