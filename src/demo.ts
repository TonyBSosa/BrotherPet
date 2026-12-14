/**
 * Isolated interactive demonstration for the landing page.
 * Never accesses the real camera, Web Audio alarm, or AWS endpoints.
 */
export interface DemoController {
  destroy(): void;
}

interface DemoStep {
  dogX: number;
  dogY: number;
  detected: boolean;
  alerted: boolean;
  caption: string;
  phoneTitle: string;
  phoneSub: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    dogX: 210,
    dogY: 222,
    detected: false,
    alerted: false,
    caption: '1. El perro descansa dentro de casa, en la zona permitida.',
    phoneTitle: 'En espera',
    phoneSub: 'Sin novedades en la puerta'
  },
  {
    dogX: 210,
    dogY: 196,
    detected: true,
    alerted: false,
    caption: '2. La cámara detecta al perro localmente y sigue su posición.',
    phoneTitle: 'Vigilancia activa',
    phoneSub: 'Mascota en zona interior'
  },
  {
    dogX: 210,
    dogY: 162,
    detected: true,
    alerted: false,
    caption: '3. El perro se aproxima al límite virtual marcado en la puerta.',
    phoneTitle: 'Vigilancia activa',
    phoneSub: 'Cerca del límite'
  },
  {
    dogX: 210,
    dogY: 112,
    detected: true,
    alerted: true,
    caption: '4. Cruza hacia el exterior: el segundo teléfono recibe la alerta.',
    phoneTitle: 'Tu perro ha cruzado el límite',
    phoneSub: 'Hace unos segundos · Aviso enviado'
  },
  {
    dogX: 210,
    dogY: 198,
    detected: true,
    alerted: false,
    caption: '5. Al regresar al interior, la alerta se silencia y queda listo.',
    phoneTitle: 'Regreso detectado',
    phoneSub: 'Alarma silenciada'
  }
];

export function initInteractiveDemo(): DemoController | null {
  const root = document.getElementById('interactive-demo');
  if (!root) return null;

  const dogGroup = document.getElementById('demo-dog-group');
  const bbox = document.getElementById('demo-bbox');
  const captionEl = document.getElementById('demo-step-caption');
  const phoneCard = document.getElementById('demo-phone-alert');
  const phoneTitleEl = document.getElementById('demo-phone-title');
  const phoneSubEl = document.getElementById('demo-phone-sub');
  const playBtn = document.getElementById('demo-play-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('demo-reset-btn') as HTMLButtonElement | null;

  let stepIndex = 0;
  let playing = true;
  let timer: ReturnType<typeof setInterval> | null = null;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReducedMotion) {
    playing = false;
    stepIndex = 3; // Show the clear crossing + alert state immediately when motion is reduced.
  }

  function renderStep(): void {
    const step = DEMO_STEPS[stepIndex];
    if (dogGroup) {
      dogGroup.setAttribute('transform', `translate(${step.dogX}, ${step.dogY})`);
    }
    if (bbox) {
      bbox.setAttribute('opacity', step.detected ? '1' : '0');
      bbox.setAttribute('stroke', step.alerted ? '#F4A261' : '#22c55e');
    }
    if (captionEl) {
      captionEl.textContent = step.caption;
    }
    if (phoneCard) {
      phoneCard.classList.toggle('is-alert', step.alerted);
    }
    if (phoneTitleEl) {
      phoneTitleEl.textContent = step.phoneTitle;
    }
    if (phoneSubEl) {
      phoneSubEl.textContent = step.phoneSub;
    }
    if (playBtn) {
      playBtn.textContent = playing ? 'Pausar demo' : 'Reproducir demo';
      playBtn.setAttribute('aria-pressed', String(playing));
    }
  }

  function startTimer(): void {
    stopTimer();
    timer = setInterval(() => {
      stepIndex = (stepIndex + 1) % DEMO_STEPS.length;
      renderStep();
    }, 1800);
  }

  function stopTimer(): void {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    if (playing) {
      startTimer();
    } else {
      stopTimer();
    }
    renderStep();
  });

  resetBtn?.addEventListener('click', () => {
    stepIndex = 0;
    renderStep();
    if (playing) {
      startTimer();
    }
  });

  renderStep();
  if (playing) {
    startTimer();
  }

  return {
    destroy() {
      stopTimer();
    }
  };
}
