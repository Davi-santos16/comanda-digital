const SOUND_ENABLED_STORAGE_KEY = 'comanda_waiter_sound_enabled';

let sharedAudioContext: AudioContext | null = null;
const notifiedReadyItemIds = new Map<string, number>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) return null;

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }

  return sharedAudioContext;
}

/**
 * Desbloqueia o AudioContext no primeiro toque do garçom na tela do celular
 */
export function unlockAudioOnInteraction(): void {
  if (typeof window === 'undefined') return;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Ignora caso o navegador ainda bloqueie antes de interação válida
      });
    }
  };

  window.addEventListener('touchstart', unlock, { passive: true, once: true });
  window.addEventListener('pointerdown', unlock, { passive: true, once: true });
  window.addEventListener('click', unlock, { passive: true, once: true });
}

export function isWaiterSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const stored = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
  return stored === null ? true : stored === 'true';
}

export function setWaiterSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SOUND_ENABLED_STORAGE_KEY, String(enabled));
}

/**
 * Emite um som de campainha de balcão ("Ding-Dong!") usando Web Audio API
 * e aciona a vibração do celular quando disponível.
 */
export function playWaiterBellSound(force = false): void {
  if (!force && !isWaiterSoundEnabled()) return;

  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([250, 100, 250, 100, 350]);
    }
  } catch {
    // Alguns navegadores mobile bloqueiam vibrate sem interação prévia
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const playBellTone = (
    frequency: number,
     harmonic: number,
    startTime: number,
    duration: number,
  ) => {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    osc1.frequency.setValueAtTime(frequency, startTime);
    osc2.frequency.setValueAtTime(harmonic, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.45, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration);
    osc2.stop(startTime + duration);
  };

  const now = ctx.currentTime;
  // Toque duplo estilo campainha de cozinha ("Ding-Dong! Ding-Dong!")
  playBellTone(987.77, 1975.53, now, 0.35); // B5
  playBellTone(1318.51, 2637.02, now + 0.18, 0.55); // E6
  playBellTone(987.77, 1975.53, now + 0.65, 0.35); // B5
  playBellTone(1318.51, 2637.02, now + 0.83, 0.65); // E6
}

/**
 * Verifica os IDs de pedidos com status READY.
 * Toca o alerta sonoro imediatamente quando surge um pedido pronto novo
 * e repete um lembrete a cada 30 segundos enquanto não for retirado.
 */
export function notifyReadyOrderItems(readyItemIds: string[]): void {
  const now = Date.now();
  const currentSet = new Set(readyItemIds);

  // Remove IDs que já foram entregues/retirados
  for (const existingId of notifiedReadyItemIds.keys()) {
    if (!currentSet.has(existingId)) {
      notifiedReadyItemIds.delete(existingId);
    }
  }

  let shouldPlay = false;

  for (const id of readyItemIds) {
    const lastNotifiedAt = notifiedReadyItemIds.get(id);
    if (lastNotifiedAt === undefined || now - lastNotifiedAt >= 30000) {
      shouldPlay = true;
      notifiedReadyItemIds.set(id, now);
    }
  }

  if (shouldPlay) {
    playWaiterBellSound(false);
  }
}
