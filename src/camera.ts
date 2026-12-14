import type { CameraStatus } from './types';

export interface CameraStartResult {
  status: CameraStatus;
  message: string;
}

export class CameraModule {
  private stream: MediaStream | null = null;
  private status: CameraStatus = 'idle';

  public getStatus(): CameraStatus {
    return this.status;
  }

  public async start(videoElement: HTMLVideoElement): Promise<CameraStartResult> {
    this.stop(videoElement);

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      this.status = 'error';
      return {
        status: this.status,
        message: 'getUserMedia no está disponible. Asegúrate de abrir la página por HTTPS o localhost.'
      };
    }

    this.status = 'requesting';

    try {
      // Try exact rear camera first (720p avoids noisy 480p legacy streams on Android)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      return await this.attachStream(videoElement, stream, 'active_rear', 'Cámara trasera activa.');
    } catch (rearErr) {
      if (this.isPermissionError(rearErr)) {
        this.status = 'denied';
        return {
          status: this.status,
          message: 'Permiso de cámara denegado. Habilita el acceso a la cámara en el navegador.'
        };
      }

      // Fallback to front / default camera
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        const track = fallbackStream.getVideoTracks()[0];
        const facing = track?.getSettings().facingMode;
        if (facing === 'environment') {
          return await this.attachStream(
            videoElement,
            fallbackStream,
            'active_rear',
            'Cámara trasera activa.'
          );
        }
        return await this.attachStream(
          videoElement,
          fallbackStream,
          'active_front_fallback',
          'Cámara trasera no disponible; usando cámara frontal/alternativa.'
        );
      } catch (fallbackErr) {
        if (this.isPermissionError(fallbackErr)) {
          this.status = 'denied';
          return {
            status: this.status,
            message: 'Permiso de cámara denegado. Habilita el acceso a la cámara en el navegador.'
          };
        }
        this.status = 'error';
        const reason = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        return {
          status: this.status,
          message: `No se pudo iniciar la cámara: ${reason}`
        };
      }
    }
  }

  public stop(videoElement: HTMLVideoElement): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    videoElement.srcObject = null;
    this.status = 'idle';
  }

  private async attachStream(
    videoElement: HTMLVideoElement,
    stream: MediaStream,
    status: CameraStatus,
    message: string
  ): Promise<CameraStartResult> {
    this.stream = stream;
    videoElement.srcObject = stream;
    videoElement.playsInline = true;
    videoElement.muted = true;
    try {
      await videoElement.play();
    } catch (err) {
      this.stop(videoElement);
      throw err;
    }
    this.status = status;
    return { status, message };
  }

  private isPermissionError(err: unknown): boolean {
    if (!(err instanceof DOMException || err instanceof Error)) {
      return false;
    }
    return err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
  }
}
