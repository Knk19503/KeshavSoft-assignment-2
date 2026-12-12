// Adds demo appointments (fake names/numbers) through the same service the API uses.
import { loadAppConfig } from '../src/config.js';
import { createAppointmentService } from '../src/services/appointmentService.js';

const svc = createAppointmentService({ config: loadAppConfig() });
const demo = [
  ['Aarav Sharma', '9000000001'], ['Meera Iyer', '9000000002'], ['Rohan Deshmukh', '9000000003'],
  ['Sana Khan', '9000000004'], ['Vikram Patil', '9000000005'], ['Ananya Rao', '9000000006'],
];
demo.forEach(([name, mobile]) => svc.register({ name, mobile }));
console.log(`Seeded ${demo.length} demo appointments.`);
