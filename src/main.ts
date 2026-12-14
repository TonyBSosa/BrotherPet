import './styles.css';
import { AlarmModule } from './alarm';
import { CameraModule } from './camera';
import { CaregiverPoller, CloudEventPublisher, sanitizeRoomId, type CloudEvent } from './cloudSync';
import { CrossingDetector } from './crossing';
import { initInteractiveDemo } from './demo';
import { DogDetector, type InferenceBackend, type ModelBase } from './detector';
import { EventLog } from './eventLog';
import { directions, OverlayController } from './overlay';
import { CentroidTracker } from './tracker';
import type {
  AudioStatus,
  CameraStatus,
  Detection,
  SurveillanceStatus
} from './types';

const toggleBtn = document.getElementById('toggle-btn') as HTMLButtonElement;
const flipSideBtn = document.getElementById('flip-side-btn') as HTMLButtonElement;
const testAlarmBtn = document.getElementById('test-alarm-btn') as HTMLButtonElement;
const silenceAlarmBtn = document.getElementById('silence-alarm-btn') as HTMLButtonElement;
const crossingStatusEl = document.getElementById('crossing-status') as HTMLElement;
const editLineBtn = document.getElementById('edit-line-btn') as HTMLButtonElement;
const lineHelpEl = document.getElementById('line-help') as HTMLElement;
const suppressionInput = document.getElementById('suppression-input') as HTMLInputElement;
const backendSelect = document.getElementById('backend-select') as HTMLSelectElement;
const modelSelect = document.getElementById('model-select') as HTMLSelectElement | null;
const roiSelect = document.getElementById('roi-select') as HTMLSelectElement | null;
const modeSelect = document.getElementById('mode-select') as HTMLSelectElement | null;
const roomInput = document.getElementById('room-input') as HTMLInputElement | null;
const copyCaregiverBtn = document.getElementById('copy-caregiver-btn') as HTMLButtonElement | null;
const cloudStatusEl = document.getElementById('cloud-status') as HTMLElement | null;
const caregiverPanelEl = document.getElementById('caregiver-panel') as HTMLElement | null;
const caregiverToggleBtn = document.getElementById('caregiver-toggle-btn') as HTMLButtonElement | null;
const caregiverTestAlarmBtn = document.getElementById('caregiver-test-alarm-btn') as HTMLButtonElement | null;
const caregiverSilenceBtn = document.getElementById('caregiver-silence-btn') as HTMLButtonElement | null;
const caregiverStatusEl = document.getElementById('caregiver-status') as HTMLElement | null;
const caregiverLastHeadlineEl = document.getElementById('caregiver-last-headline') as HTMLElement | null;
const caregiverHeroCardEl = document.querySelector?.('.caregiver-hero-card') as HTMLElement | null ?? null;
const caregiverRoomInput = document.getElementById('caregiver-room-input') as HTMLInputElement | null;
const pickerRoomInput = document.getElementById('picker-room-input') as HTMLInputElement | null;
const landingView = document.getElementById('landing-view') as HTMLElement | null;
const pickerView = document.getElementById('picker-view') as HTMLElement | null;
const workspaceView = document.getElementById('workspace-view') as HTMLElement | null;
const pickerBackBtn = document.getElementById('picker-back-btn') as HTMLButtonElement | null;
const pickCameraBtn = document.getElementById('pick-camera-btn') as HTMLButtonElement | null;
const pickCaregiverBtn = document.getElementById('pick-caregiver-btn') as HTMLButtonElement | null;
const workspaceBackBtn = document.getElementById('workspace-back-btn') as HTMLButtonElement | null;
const workspaceTitleEl = document.getElementById('workspace-title') as HTMLElement | null;
const workspaceSubtitleEl = document.getElementById('workspace-subtitle') as HTMLElement | null;
const lineSetupGuideEl = document.getElementById('line-setup-guide') as HTMLElement | null;
const finishLineBtn = document.getElementById('finish-line-btn') as HTMLButtonElement | null;
const liveBadgeEl = document.getElementById('live-badge') as HTMLElement | null;
const openSettingsBtn = document.getElementById('open-settings-btn') as HTMLButtonElement | null;
const closeSettingsBtn = document.getElementById('close-settings-btn') as HTMLButtonElement | null;
const settingsModal = document.getElementById('settings-modal') as HTMLDialogElement | null;
const eventsTitleEl = document.getElementById('events-title') as HTMLElement | null;

const statusCameraEl = document.getElementById('status-camera') as HTMLElement;
const statusDetectorEl = document.getElementById('status-detector') as HTMLElement;
const statusSurveillanceEl = document.getElementById('status-surveillance') as HTMLElement;
const statusAudioEl = document.getElementById('status-audio') as HTMLElement;
const bannerAlertEl = document.getElementById('banner-alert') as HTMLElement;

const metricLoadEl = document.getElementById('metric-load') as HTMLElement;
const metricInferenceEl = document.getElementById('metric-inference') as HTMLElement;
const metricRateEl = document.getElementById('metric-rate') as HTMLElement;
const metricFramesEl = document.getElementById('metric-frames') as HTMLElement;
const samplingWarningEl = document.getElementById('sampling-warning') as HTMLElement;
const cameraRateEl = document.getElementById('camera-rate') as HTMLElement;
const analysisStepEl = document.getElementById('analysis-step') as HTMLElement;

const videoEl = document.getElementById('camera-video') as HTMLVideoElement;
const canvasEl = document.getElementById('overlay-canvas') as HTMLCanvasElement;
const eventsCountEl = document.getElementById('events-count') as HTMLElement;
const eventsListEl = document.getElementById('events-list') as HTMLUListElement;

const camera = new CameraModule();
const detector = new DogDetector();
const tracker = new CentroidTracker();
const crossingDetector = new CrossingDetector({ suppressionWindowMs: 5000 });
const alarm = new AlarmModule();
const eventLog = new EventLog();
const alarmTracks = new Set<string>();

function updateCloudBadge(text: string, offline = false): void {
  if (!cloudStatusEl) return;
  cloudStatusEl.textContent = text;
  cloudStatusEl.classList?.toggle('is-offline', offline);
}

const cloudPublisher = new CloudEventPublisher({
  onStatusChange: (status) => {
    const offline = status.state === 'offline_queued' || status.state === 'error';
    const text = offline
      ? status.pendingCount > 0 ? `Sin conexión (${status.pendingCount} pendiente)` : 'Sin conexión'
      : 'Conectado';
    updateCloudBadge(text, offline);
  }
});

let caregiverListening = false;
let caregiverEvents: CloudEvent[] = [];

const caregiverPoller = new CaregiverPoller({
  onEvents: (events) => {
    caregiverEvents = events;
    renderEvents();
  },
  onNewExit: () => {
    if (caregiverLastHeadlineEl) caregiverLastHeadlineEl.textContent = 'Tu perro ha cruzado el límite.';
    caregiverHeroCardEl?.classList?.add('is-alert');
    showBanner('Tu perro ha cruzado el límite.', true);
    void alarm.playAlarm().then((played) => {
      if (!played) {
        showBanner('Tu perro ha cruzado el límite. Toca "Probar sonido" para escuchar alertas.', true);
      }
    });
  },
  onNewReturn: () => {
    alarm.silence();
    if (caregiverLastHeadlineEl) caregiverLastHeadlineEl.textContent = 'Se ha detectado el regreso de tu perro.';
    caregiverHeroCardEl?.classList?.remove('is-alert');
    showBanner('Se ha detectado el regreso de tu perro.');
  },
  onStatus: (ok) => {
    updateCloudBadge(ok ? 'Conectado' : 'Sin conexión', !ok);
    if (caregiverStatusEl) {
      caregiverStatusEl.textContent = ok
        ? 'Escucha activa. Te avisaremos si cruza el límite.'
        : 'Sin conexión en este momento. Reintentando automáticamente.';
    }
  }
});

let isRunning = false;
let isStarting = false;
let sessionVersion = 0;
let surveillanceStatus: SurveillanceStatus = 'stopped';
let rafId: number | null = null;
let lastDetections: Detection[] = [];
let previousAnalysisAt: number | null = null;
let analysisIntervalMs: number | null = null;
let processedFrames = 0;
let analysisStage = 'Sin iniciar';
let stageStartedAt = performance.now();
let lastAnalysisProgressAt = performance.now();
let healthTimer: ReturnType<typeof setInterval> | null = null;

// Old diagnostic links must not silently select the slow JS engine.
const urlParams = new URLSearchParams(window.location.search);
const requestedBackend = urlParams.get('backend');
backendSelect.value = requestedBackend === 'webgl'
  ? 'webgl'
  : requestedBackend === 'wasm' || requestedBackend === 'cpu'
    ? 'wasm'
    : 'auto';
function defaultRoomCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(3);
    crypto.getRandomValues(bytes);
    const suffix = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 5);
    return `hogar-${suffix}`;
  }
  return 'hogar-demo';
}

const requestedRoom = urlParams.get('room');
const savedRoom = typeof localStorage !== 'undefined' ? localStorage.getItem('brotherpet_room_id') : null;
const initialRoom = sanitizeRoomId(requestedRoom || savedRoom || defaultRoomCode());
if (roomInput) roomInput.value = initialRoom;
if (pickerRoomInput) pickerRoomInput.value = initialRoom;
if (caregiverRoomInput) caregiverRoomInput.value = initialRoom;
if (modeSelect && urlParams.get('mode') === 'caregiver') {
  modeSelect.value = 'caregiver';
}
let lineRevision = 0;

function syncRoomInputs(id: string): void {
  if (roomInput && roomInput.value !== id) roomInput.value = id;
  if (pickerRoomInput && pickerRoomInput.value !== id) pickerRoomInput.value = id;
  if (caregiverRoomInput && caregiverRoomInput.value !== id) caregiverRoomInput.value = id;
}

function getRoomId(): string {
  const id = sanitizeRoomId(roomInput?.value || 'hogar-demo');
  syncRoomInputs(id);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('brotherpet_room_id', id);
  } catch { /* Ignore storage errors. */ }
  return id;
}

function isCaregiverMode(): boolean {
  return modeSelect?.value === 'caregiver';
}

function getSelectedBackend(): InferenceBackend {
  const val = backendSelect.value;
  return val === 'webgl' || val === 'wasm' || val === 'auto' ? val : 'auto';
}

function getSelectedModelBase(): ModelBase {
  return modelSelect?.value === 'lite_mobilenet_v2' ? 'lite_mobilenet_v2' : 'mobilenet_v2';
}

function setAnalysisStage(stage: string): void {
  analysisStage = stage;
  stageStartedAt = performance.now();
  analysisStepEl.textContent = stage;
}

function stopHealthTimer(): void {
  if (healthTimer !== null) clearInterval(healthTimer);
  healthTimer = null;
}

function watchAnalysis(): void {
  stopHealthTimer();
  lastAnalysisProgressAt = performance.now();
  healthTimer = setInterval(() => {
    if (!isRunning || surveillanceStatus !== 'active') return;
    const elapsed = performance.now() - stageStartedAt;
    analysisStepEl.textContent = `${analysisStage} · ${(elapsed / 1000).toFixed(0)} s`;
    if (performance.now() - lastAnalysisProgressAt > 10000) {
      surveillanceStatus = 'stalled';
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      alarm.silence();
      overlay.render([], [], videoEl.videoWidth, videoEl.videoHeight);
      crossingStatusEl.textContent = 'Análisis sin avance. La cámara abierta no significa que esté vigilando.';
      showBanner(`El análisis no avanzó durante 10 segundos en: ${analysisStage}. Usa «Reiniciar en modo fluido» y comparte este mensaje.`, true);
      stopHealthTimer();
      updateStatusUI();
    }
  }, 1000);
}

const overlay = new OverlayController(
  canvasEl,
  {
    a: { x: 0.05, y: 0.5 },
    b: { x: 0.95, y: 0.5 },
    exteriorSide: 'negative'
  },
  () => {
    lineRevision++;
    resetTrackingState();
    alarm.silence();
    alarmTracks.clear();
    const editing = overlay.isEditing();
    editLineBtn.textContent = editing ? 'Cancelar ajuste' : 'Ajustar límite';
    editLineBtn.setAttribute('aria-pressed', String(editing));
    if (lineSetupGuideEl) lineSetupGuideEl.hidden = !editing;
    canvasEl.parentElement?.classList.toggle('is-editing', editing);
    updateLineHint();
    overlay.render(
      tracker.getTracks(),
      lastDetections,
      videoEl.videoWidth,
      videoEl.videoHeight
    );
  }
);

function updateLineHint(): void {
  lineHelpEl.textContent = overlay.getSetupHint();
  const selected = overlay.isEditing() ? null : overlay.getDirection();
  for (const direction of directions) {
    document.getElementById('exit-' + direction)!.setAttribute('aria-pressed', String(direction === selected));
  }
}

for (const direction of directions) {
  document.getElementById('exit-' + direction)!.addEventListener('click', () => overlay.setDirection(direction));
}

function resetTrackingState(): void {
  alarmTracks.clear();
  tracker.reset();
  crossingDetector.reset();
  crossingStatusEl.textContent = 'Esperando ver un perro en el INTERIOR para detectar su salida.';
}

function resetRate(): void {
  previousAnalysisAt = null;
  analysisIntervalMs = null;
  metricRateEl.textContent = '—';
  samplingWarningEl.hidden = true;
  cameraRateEl.hidden = true;
}

function showBanner(message: string | null, isError = false): void {
  if (!message) {
    bannerAlertEl.hidden = true;
    bannerAlertEl.textContent = '';
    bannerAlertEl.classList.remove('is-error');
    return;
  }
  bannerAlertEl.hidden = false;
  bannerAlertEl.textContent = message;
  bannerAlertEl.classList.toggle('is-error', isError);
}

function formatCameraStatus(status: CameraStatus): string {
  switch (status) {
    case 'idle':
      return 'Sin iniciar';
    case 'requesting':
      return 'Preparando cámara';
    case 'active_rear':
      return 'Activa';
    case 'active_front_fallback':
      return 'Cámara frontal';
    case 'denied':
      return 'Permiso denegado';
    case 'error':
      return 'No disponible';
  }
}

function formatSurveillanceStatus(status: SurveillanceStatus): string {
  switch (status) {
    case 'stopped':
      return 'Vigilancia sin iniciar';
    case 'loading':
      return 'Preparando detector';
    case 'active':
      return 'Vigilancia activa';
    case 'stalled':
      return 'Sin avance — revisa la cámara';
    case 'paused_hidden':
      return 'Pausada en segundo plano';
  }
}

function formatAudioStatus(status: AudioStatus): string {
  switch (status) {
    case 'locked':
      return 'Activar sonido';
    case 'ready':
      return 'Sonido listo';
    case 'unavailable':
      return 'No disponible';
  }
}

function updateStatusUI(): void {
  statusCameraEl.textContent = formatCameraStatus(camera.getStatus());

  const metrics = detector.getMetrics();
  if (metrics.status === 'idle') {
    statusDetectorEl.textContent = 'Inactivo';
  } else if (metrics.status === 'loading') {
    statusDetectorEl.textContent = 'Cargando modelo...';
  } else if (metrics.status === 'ready') {
    const backendLabel = metrics.backend ? metrics.backend.toUpperCase() : '?';
    statusDetectorEl.textContent = `Listo (${backendLabel})`;
  } else {
    statusDetectorEl.textContent = 'Error';
  }

  statusSurveillanceEl.textContent = surveillanceStatus === 'active' && !samplingWarningEl.hidden
    ? 'Vigilancia activa · análisis lento' : formatSurveillanceStatus(surveillanceStatus);
  if (surveillanceStatus !== 'active') cameraRateEl.hidden = true;
  if (liveBadgeEl) liveBadgeEl.hidden = surveillanceStatus !== 'active';
  statusAudioEl.textContent = formatAudioStatus(alarm.getStatus());

  metricLoadEl.textContent = metrics.loadTimeMs !== null ? `${metrics.loadTimeMs} ms` : '—';
  metricInferenceEl.textContent =
    metrics.lastInferenceMs !== null ? `${metrics.lastInferenceMs} ms` : '—';

  toggleBtn.textContent = isRunning ? 'Detener vigilancia' : 'Iniciar vigilancia';
  toggleBtn.classList.toggle('is-active', isRunning);
  toggleBtn.disabled = isStarting;
  backendSelect.disabled = isRunning || isStarting;
  if (modelSelect) modelSelect.disabled = isRunning || isStarting;
}

function renderEvents(): void {
  const caregiver = isCaregiverMode();
  const events: Array<{ timestamp: string; trackId: string; confidence: number; crossingId: string; eventType: string }> =
    caregiver ? caregiverEvents : [...eventLog.getEvents()];

  eventsCountEl.textContent = String(events.length);
  eventsListEl.innerHTML = '';

  if (events.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'events-empty';
    empty.textContent = 'No se han detectado salidas en esta sesión.';
    eventsListEl.appendChild(empty);
    return;
  }

  for (const ev of events) {
    const li = document.createElement('li');
    const isReturn = ev.eventType === 'dog_return';
    li.className = isReturn ? 'event-item' : 'event-item is-exit';

    const top = document.createElement('strong');
    top.textContent = isReturn ? 'Se ha detectado el regreso de tu perro.' : 'Tu perro ha cruzado el límite.';

    const timeText = Number.isNaN(Date.parse(ev.timestamp))
      ? ev.timestamp
      : new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const idCode = document.createElement('code');
    idCode.textContent = `${timeText} · ${(ev.confidence * 100).toFixed(0)}%`;

    li.append(top, idCode);
    eventsListEl.appendChild(li);
  }
}

async function startSurveillance(): Promise<void> {
  if (isRunning || isStarting) return;
  isStarting = true;
  const session = ++sessionVersion;
  updateStatusUI();
  try {
    await initializeSurveillance(session);
  } catch (err) {
    stopSurveillance();
    showBanner(`No se pudo iniciar vigilancia: ${err instanceof Error ? err.message : String(err)}`, true);
  } finally {
    isStarting = false;
    updateStatusUI();
  }
}

async function initializeSurveillance(session: number): Promise<void> {
  showBanner(null);

  // Unlock Web Audio inside user gesture
  const audioStatus = await alarm.unlock();
  updateStatusUI();
  if (audioStatus !== 'ready') {
    showBanner('No se pudo habilitar el audio automáticamente. Usa "Probar alarma" para desbloquearlo.');
  }

  // Start camera
  updateStatusUI();
  const camResult = await camera.start(videoEl);
  if (session !== sessionVersion) {
    camera.stop(videoEl);
    return;
  }
  updateStatusUI();

  if (camResult.status === 'denied' || camResult.status === 'error') {
    showBanner(camResult.message, true);
    return;
  }

  if (camResult.status === 'active_front_fallback') {
    showBanner(camResult.message, false);
  }

  overlay.syncCanvasSize(videoEl);
  isRunning = true;
  surveillanceStatus = document.visibilityState === 'hidden' ? 'paused_hidden' : 'loading';
  processedFrames = 0;
  resetRate();
  metricFramesEl.textContent = '0';
  resetTrackingState();
  lastDetections = [];
  updateStatusUI();

  // Load detector if not ready yet (RNF-07: camera stays active if model fails)
  if (!detector.isReady()) {
    const preferred = getSelectedBackend();
    const loadPromise = detector.load(preferred, getSelectedModelBase());
    updateStatusUI();
    try {
      await loadPromise;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showBanner(`Error al cargar el modelo COCO-SSD: ${msg}. La cámara sigue activa.`, true);
      surveillanceStatus = 'stopped';
    }
    updateStatusUI();
  }

  if (session === sessionVersion && isRunning) {
    surveillanceStatus = !detector.isReady() ? 'stopped'
      : document.visibilityState === 'hidden' ? 'paused_hidden' : 'active';
    updateStatusUI();
    if (surveillanceStatus === 'active') {
      watchAnalysis();
      scheduleLoop();
    }
  }
}

function stopSurveillance(): void {
  stopHealthTimer();
  resetRate();
  setAnalysisStage('Detenido');
  sessionVersion++;
  isRunning = false;
  surveillanceStatus = 'stopped';
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  camera.stop(videoEl);
  if (detector.isInferring()) detector.dispose();
  alarm.silence();
  resetTrackingState();
  crossingStatusEl.textContent = 'Vigilancia detenida.';
  lastDetections = [];
  eventLog.clear();
  renderEvents();
  overlay.render([], [], 0, 0);
  showBanner(null);
  updateStatusUI();
}

function scheduleLoop(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
  }
  setAnalysisStage('Esperando siguiente imagen');
  rafId = requestAnimationFrame(async () => {
    const session = sessionVersion;
    try {
      await loopTick();
    } catch (err) {
      if (session !== sessionVersion) return;
      const failedStage = analysisStage;
      surveillanceStatus = 'stalled';
      stopHealthTimer();
      alarm.silence();
      crossingStatusEl.textContent = 'El análisis se detuvo por un error.';
      showBanner(`Error en ${failedStage}: ${err instanceof Error ? err.message : String(err)}`, true);
      updateStatusUI();
    }
  });
}

async function loopTick(): Promise<void> {
  rafId = null;
  if (!isRunning || surveillanceStatus !== 'active') {
    return;
  }

  overlay.syncCanvasSize(videoEl);

  if (detector.isReady() && !detector.isInferring()) {
    const session = sessionVersion;
    const capturedRevision = lineRevision;
    let detections: Detection[];
    try {
      setAnalysisStage('Analizando imagen con el modelo');
      const useRoi = !overlay.isEditing() && roiSelect?.value !== 'full';
      detections = await detector.detect(videoEl, useRoi ? overlay.getLine() : undefined);
    } catch (err) {
      if (session !== sessionVersion) return;
      stopSurveillance();
      showBanner(`Se detuvo la vigilancia por un error de detección: ${err instanceof Error ? err.message : String(err)}`, true);
      return;
    }
    // Re-check state after async inference
    if (session !== sessionVersion || !isRunning || surveillanceStatus !== 'active') {
      return;
    }
    lastAnalysisProgressAt = performance.now();
    processedFrames++;
    metricFramesEl.textContent = String(processedFrames);
    const analysisAt = performance.now();
    if (previousAnalysisAt !== null) {
      const interval = analysisAt - previousAnalysisAt;
      analysisIntervalMs = analysisIntervalMs === null ? interval : analysisIntervalMs * 0.8 + interval * 0.2;
      metricRateEl.textContent = (1000 / Math.max(1, analysisIntervalMs)).toFixed(1);
      // Diagnostic threshold only; a higher rate is not a guarantee of reliable detection.
      samplingWarningEl.hidden = analysisIntervalMs <= 250;
      cameraRateEl.hidden = false;
      cameraRateEl.classList.toggle('slow', !samplingWarningEl.hidden);
      const engine = detector.getMetrics().backend?.toUpperCase() ?? '';
      cameraRateEl.textContent = engine + ' · ' + metricRateEl.textContent + ' img/s' +
        (samplingWarningEl.hidden ? '' : ' · Análisis lento');
    }
    previousAnalysisAt = analysisAt;
    if (capturedRevision !== lineRevision) {
      // Never seed the new line with an image captured before the user's tap.
      scheduleLoop();
      return;
    }
    lastDetections = detections;

    setAnalysisStage('Evaluando seguimiento y cruce');
    const tracks = tracker.update(detections, videoEl.videoWidth, videoEl.videoHeight);
    const exitEvents = overlay.isEditing() ? [] : crossingDetector.evaluate(tracks, overlay.getLine(), Date.now());
    const confirmedEntries = crossingDetector.getConfirmedEntries();
    if (confirmedEntries.length > 0) {
      const hadAlarm = alarmTracks.size > 0;
      const activeIds = new Set(tracks.map((track) => track.id));
      for (const trackId of confirmedEntries) {
        alarmTracks.delete(trackId);
      }
      // If a returning dog re-entered with a new track ID, prune stale alarm IDs
      // once no active track remains on the exterior side.
      const anyExterior = tracks.some(
        (track) => track.missedFrames === 0 && crossingDetector.getTrackState(track.id).side === 'exterior'
      );
      if (!anyExterior) {
        for (const id of [...alarmTracks]) {
          if (!activeIds.has(id)) alarmTracks.delete(id);
        }
      }
      if (alarmTracks.size === 0) alarm.silence();
      if (hadAlarm && alarmTracks.size === 0) {
        void cloudPublisher.sendEvent({
          roomId: getRoomId(),
          eventType: 'dog_return',
          trackId: confirmedEntries[0],
          crossingId: `ret-${Date.now()}`,
          timestamp: new Date().toISOString(),
          confidence: 1
        });
      }
    }
    const visibleTracks = tracks.filter((track) => track.missedFrames === 0);
    const ignoredReason = crossingDetector.getLastIgnoredReason();
    crossingStatusEl.textContent = overlay.isEditing()
      ? 'Configurando línea: las alertas de cruce están pausadas.'
      : ignoredReason === 'outside_segment'
        ? 'Cruce detectado fuera del segmento A–B: alarga la línea roja para cubrir todo el paso.'
        : ignoredReason === 'suppressed'
          ? 'Cruce dentro del tiempo de supresión: esperando retorno o fin de pausa.'
          : visibleTracks.length === 0
            ? 'No veo un perro. Mantén visible su recorrido por ambos lados de la línea.'
            : visibleTracks.map((track) => {
              const state = crossingDetector.getTrackState(track.id);
              if (state.side === 'exterior') {
                return track.framesSeen <= 2 && !alarmTracks.has(track.id)
                  ? `${track.id}: apareció en EXTERIOR (sin paso previo por INTERIOR). Revisa la flecha EXTERIOR.`
                  : `${track.id}: EXTERIOR. Esperando que vuelva al INTERIOR.`;
              }
              if (state.side === 'interior') {
                return state.suppressionRemainingMs > 0
                  ? `${track.id}: INTERIOR. Otra alerta disponible en ${Math.ceil(state.suppressionRemainingMs / 1000)} s.`
                  : `${track.id}: INTERIOR. Listo para detectar otra salida.`;
              }
              return `${track.id}: cerca de la línea; esperando confirmar el lado.`;
            }).join(' ');

    if (exitEvents.length > 0) {
      setAnalysisStage('Registrando salida y reproduciendo alarma');
      const roomId = getRoomId();
      for (const ev of exitEvents) {
        alarmTracks.add(ev.trackId);
        eventLog.record(ev);
        void cloudPublisher.sendEvent({
          roomId,
          eventType: 'dog_exit',
          trackId: ev.trackId,
          crossingId: ev.crossingId,
          timestamp: ev.timestamp,
          confidence: ev.confidence
        });
      }
      renderEvents();
      const played = await alarm.playAlarm();
      if (!played) {
        showBanner('Salida detectada, pero el audio está bloqueado. Toca "Probar alarma".');
      }
    }

    setAnalysisStage('Dibujando detecciones');
    overlay.render(tracks, lastDetections, videoEl.videoWidth, videoEl.videoHeight);
    updateStatusUI();
  } else {
    overlay.render(
      tracker.getTracks(),
      lastDetections,
      videoEl.videoWidth,
      videoEl.videoHeight
    );
  }

  if (isRunning && surveillanceStatus === 'active') {
    scheduleLoop();
  }
}

toggleBtn.addEventListener('click', () => {
  if (isRunning) {
    stopSurveillance();
  } else {
    void startSurveillance();
  }
});

flipSideBtn.addEventListener('click', () => {
  overlay.toggleExteriorSide();
  overlay.render(tracker.getTracks(), lastDetections, videoEl.videoWidth, videoEl.videoHeight);
});

editLineBtn.addEventListener('click', () => {
  if (overlay.isEditing()) overlay.cancelLineSetup();
  else overlay.beginLineSetup();
});

testAlarmBtn.addEventListener('click', async () => {
  const status = await alarm.unlock();
  updateStatusUI();
  if (status === 'ready') {
    await alarm.playAlarm();
    showBanner(null);
  } else {
    showBanner('El audio no está disponible en este navegador.', true);
  }
});

silenceAlarmBtn.addEventListener('click', () => alarm.silence());

suppressionInput.addEventListener('change', () => {
  const seconds = Number(suppressionInput.value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    crossingDetector.setSuppressionWindowMs(seconds * 1000);
  }
});

async function reloadDetectorFromSelectors(): Promise<void> {
  const backend = getSelectedBackend();
  const modelBase = getSelectedModelBase();
  if (detector.isReady()) {
    try {
      await detector.switchBackend(backend, modelBase);
      updateStatusUI();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showBanner(`No se pudo cambiar el detector (${backend} / ${modelBase}): ${msg}`, true);
    }
  }
}

backendSelect.addEventListener('change', () => { void reloadDetectorFromSelectors(); });
modelSelect?.addEventListener('change', () => { void reloadDetectorFromSelectors(); });

type AppView = 'landing' | 'picker' | 'workspace';

function showAppView(view: AppView): void {
  if (landingView) landingView.hidden = view !== 'landing';
  if (pickerView) pickerView.hidden = view !== 'picker';
  if (workspaceView) workspaceView.hidden = view !== 'workspace';
  if (document.body?.dataset) {
    document.body.dataset.theme = view === 'workspace' ? 'dark' : 'light';
  }
  if (view === 'workspace') {
    applyAppMode();
  }
  if (typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0);
  }
}

function applyAppMode(): void {
  const caregiver = isCaregiverMode();
  if (caregiver && isRunning) {
    stopSurveillance();
  }
  if (!caregiver && caregiverListening) {
    caregiverPoller.stop();
    caregiverListening = false;
  }

  toggleBtn.hidden = caregiver;
  if (caregiverPanelEl) caregiverPanelEl.hidden = !caregiver;
  if (copyCaregiverBtn) copyCaregiverBtn.hidden = caregiver;
  if (openSettingsBtn) openSettingsBtn.hidden = caregiver;
  if (workspaceTitleEl) workspaceTitleEl.textContent = caregiver ? 'Modo Cuidador' : 'Modo Cámara';
  if (workspaceSubtitleEl) {
    workspaceSubtitleEl.textContent = caregiver
      ? 'Escucha de alertas en primer plano'
      : 'Procesamiento local en este teléfono';
  }
  if (eventsTitleEl) {
    eventsTitleEl.textContent = 'Alertas recientes';
  }

  if (typeof document.querySelector === 'function') {
    for (const selector of ['.stage-section', '.controls-bar', '.status-strip', '.privacy-footer-note']) {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (el) el.hidden = caregiver;
    }
  }

  if (caregiver) {
    crossingStatusEl.textContent = 'Modo Cuidador activo.';
  } else if (!isRunning) {
    crossingStatusEl.textContent = 'Prepara el límite y pulsa Iniciar vigilancia.';
  }
  renderEvents();
}

function updateCaregiverButtonUI(): void {
  if (!caregiverToggleBtn) return;
  caregiverToggleBtn.textContent = caregiverListening ? 'Detener escucha de alertas' : 'Activar escucha de alertas';
  caregiverToggleBtn.classList?.toggle('is-active', caregiverListening);
}

modeSelect?.addEventListener('change', applyAppMode);
function handleRoomChange(raw: string): void {
  const room = sanitizeRoomId(raw);
  syncRoomInputs(room);
  getRoomId();
  if (caregiverListening) {
    caregiverPoller.start(room);
  } else {
    updateCloudBadge('Conectado');
  }
}

roomInput?.addEventListener('change', () => handleRoomChange(roomInput.value));
pickerRoomInput?.addEventListener('change', () => handleRoomChange(pickerRoomInput.value));
caregiverRoomInput?.addEventListener('change', () => handleRoomChange(caregiverRoomInput.value));

if (typeof document.querySelectorAll === 'function') {
  for (const btn of document.querySelectorAll('.js-open-start')) {
    btn.addEventListener('click', () => showAppView('picker'));
  }
}
pickerBackBtn?.addEventListener('click', () => showAppView('landing'));
pickCameraBtn?.addEventListener('click', () => {
  if (modeSelect) modeSelect.value = 'camera';
  showAppView('workspace');
});
pickCaregiverBtn?.addEventListener('click', () => {
  if (modeSelect) modeSelect.value = 'caregiver';
  showAppView('workspace');
});
workspaceBackBtn?.addEventListener('click', () => {
  if (isRunning) stopSurveillance();
  if (caregiverListening) {
    caregiverPoller.stop();
    caregiverListening = false;
    updateCaregiverButtonUI();
  }
  showAppView('picker');
});
finishLineBtn?.addEventListener('click', () => overlay.cancelLineSetup());
openSettingsBtn?.addEventListener('click', () => {
  if (typeof settingsModal?.showModal === 'function') settingsModal.showModal();
});
closeSettingsBtn?.addEventListener('click', () => {
  if (typeof settingsModal?.close === 'function') settingsModal.close();
});

copyCaregiverBtn?.addEventListener('click', async () => {
  const room = getRoomId();
  const shareUrl = `${window.location.origin}${window.location.pathname}?mode=caregiver&room=${encodeURIComponent(room)}`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showBanner(`Enlace de Cuidador copiado para la sala "${room}". Ábrelo en el segundo teléfono.`);
  } catch {
    showBanner(`Abre en el segundo teléfono: ${shareUrl}`);
  }
});

caregiverToggleBtn?.addEventListener('click', async () => {
  if (caregiverListening) {
    caregiverPoller.stop();
    alarm.silence();
    caregiverListening = false;
    updateCaregiverButtonUI();
    if (caregiverStatusEl) caregiverStatusEl.textContent = 'Escucha detenida.';
    return;
  }
  await alarm.unlock();
  updateStatusUI();
  caregiverListening = true;
  updateCaregiverButtonUI();
  caregiverPoller.start(getRoomId());
});

caregiverTestAlarmBtn?.addEventListener('click', async () => {
  const status = await alarm.unlock();
  updateStatusUI();
  if (status === 'ready') {
    await alarm.playAlarm();
    showBanner(null);
  } else {
    showBanner('El audio no está disponible en este navegador.', true);
  }
});

caregiverSilenceBtn?.addEventListener('click', () => alarm.silence());

window.addEventListener('online', () => {
  void cloudPublisher.flush();
});

document.addEventListener('visibilitychange', () => {
  if (!isRunning) return;

  if (document.visibilityState === 'hidden') {
    stopHealthTimer();
    setAnalysisStage('Pausado: página oculta');
    alarm.silence();
    crossingStatusEl.textContent = 'Vigilancia pausada: página oculta.';
    surveillanceStatus = 'paused_hidden';
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    updateStatusUI();
  } else {
    // Initialization owns starting the loop once loading completes. Returning to
    // this page must not invalidate its session or leave surveillance stopped.
    if (isStarting) {
      surveillanceStatus = 'loading';
      updateStatusUI();
      return;
    }
    sessionVersion++;
    if (!detector.isReady()) {
      surveillanceStatus = 'stopped';
      updateStatusUI();
      return;
    }
    surveillanceStatus = 'active';
    resetRate();
    resetTrackingState();
    lastDetections = [];
    updateStatusUI();
    watchAnalysis();
    scheduleLoop();
  }
});

window.addEventListener('beforeunload', () => {
  caregiverPoller.stop();
  stopSurveillance();
  detector.dispose();
  void alarm.dispose();
});

// Initial paint
initInteractiveDemo();
updateLineHint();
overlay.render([], [], 0, 0);
updateStatusUI();
const startView: AppView = urlParams.get('mode') === 'caregiver' || requestedBackend
  ? 'workspace'
  : urlParams.get('start') === '1'
    ? 'picker'
    : 'landing';
showAppView(startView);
updateCloudBadge('Conectado');
