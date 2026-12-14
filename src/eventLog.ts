import type { ExitEvent } from './types';

export class EventLog {
  private events: ExitEvent[] = [];

  constructor() {
    window.brotherPet = window.brotherPet ?? {};
  }

  public record(event: ExitEvent): void {
    this.events.unshift(event);
    try {
      window.brotherPet?.onExitEvent?.(event);
    } catch (err) {
      console.error('Error en window.brotherPet.onExitEvent:', err);
    }
  }

  public getEvents(): readonly ExitEvent[] {
    return this.events;
  }

  public clear(): void {
    this.events = [];
  }
}
