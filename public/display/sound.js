// Notification sound (Web Audio chime, no audio file needed) + spoken announcement.
// Browsers only allow audio after a user gesture, so enable() is called from a button click.
let ctx = null;
let enabled = false;

export const isEnabled = () => enabled;

export async function enable() {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (AC && !ctx) ctx = new AC();
  await ctx?.resume();
  enabled = true;
  chime(); // short confirmation so the operator hears that it works
}

export function disable() { enabled = false; window.speechSynthesis?.cancel(); }

export function chime() {
  if (!enabled || !ctx) return;
  [[880, 0], [660, 0.35]].forEach(([freq, offset]) => {
    const t = ctx.currentTime + offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.75);
  });
}

export function announce(appointment) {
  chime();
  const synth = window.speechSynthesis;
  if (!enabled || !synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(
    `Appointment number ${appointment.pk}. ${appointment.name}. Please proceed to the doctor.`);
  u.lang = 'en-IN';
  u.rate = 0.95;
  setTimeout(() => synth.speak(u), 900); // let the chime finish first
}
