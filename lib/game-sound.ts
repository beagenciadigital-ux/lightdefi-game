"use client";
// Sons do treino gerados via WebAudio — nenhum arquivo externo.
// O AudioContext só é criado/retomado dentro de um gesto do usuário
// (clique em rolar/comprar/etc.), respeitando as políticas de autoplay.

export type GameSound =
  | "dice" | "step" | "land" | "coin" | "buy" | "evolve"
  | "error" | "fanfare" | "mission" | "rent";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  ac: AudioContext, freq: number, startAt: number, duration: number,
  type: OscillatorType = "sine", volume = 0.12, slideTo?: number,
) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, startAt + duration);
  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

const SEQUENCES: Record<GameSound, Array<[number, number, number, OscillatorType?, number?]>> = {
  // [frequência, atraso, duração, tipo, volume]
  dice: [[320, 0, 0.07, "square", 0.05], [210, 0.08, 0.07, "square", 0.05], [420, 0.16, 0.09, "square", 0.06]],
  step: [[520, 0, 0.05, "triangle", 0.05]],
  land: [[392, 0, 0.12, "triangle", 0.1], [523, 0.07, 0.14, "triangle", 0.1]],
  coin: [[988, 0, 0.09, "sine", 0.11], [1319, 0.08, 0.18, "sine", 0.11]],
  buy: [[523, 0, 0.11, "triangle", 0.12], [659, 0.09, 0.11, "triangle", 0.12], [784, 0.18, 0.22, "triangle", 0.13]],
  evolve: [[392, 0, 0.12, "sawtooth", 0.06], [587, 0.1, 0.12, "sawtooth", 0.06], [880, 0.2, 0.28, "triangle", 0.13]],
  error: [[220, 0, 0.16, "square", 0.06], [185, 0.13, 0.22, "square", 0.06]],
  fanfare: [[523, 0, 0.14, "triangle", 0.13], [659, 0.12, 0.14, "triangle", 0.13], [784, 0.24, 0.14, "triangle", 0.13], [1047, 0.36, 0.4, "triangle", 0.15]],
  mission: [[659, 0, 0.1, "sine", 0.11], [880, 0.09, 0.2, "sine", 0.11]],
  rent: [[784, 0, 0.09, "sine", 0.1], [988, 0.08, 0.09, "sine", 0.1], [1175, 0.16, 0.2, "sine", 0.11]],
};

export function playSound(sound: GameSound, enabled: boolean): void {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime + 0.01;
  for (const [freq, delay, duration, type, volume] of SEQUENCES[sound]) {
    tone(ac, freq, now + delay, duration, type ?? "sine", volume ?? 0.12);
  }
}
