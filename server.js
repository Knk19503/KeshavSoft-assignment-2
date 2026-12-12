import { createApp } from './src/app.js';
import { loadAppConfig } from './src/config.js';

const config = loadAppConfig(process.env.DATA_DIR ? { DataPath: process.env.DATA_DIR } : {});
const port = Number(process.env.PORT) || 3000;
const { server, close } = createApp({ config });

server.listen(port, () => {
  console.log(`Appointment system running`);
  console.log(`  Doctor / registration : http://localhost:${port}/doctor/`);
  console.log(`  Display screen        : http://localhost:${port}/display/`);
  console.log(`  Data file             : ${config.DataPath}/appointments.json`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => close().finally(() => process.exit(0)));
}
