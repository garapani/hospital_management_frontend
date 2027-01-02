import { setupZonelessTestEnv } from 'jest-preset-angular/setup-env/zoneless';
import { ConfirmationService, MessageService } from 'primeng/api';

setupZonelessTestEnv({
  errorOnUnknownElements: true,
  errorOnUnknownProperties: true,
  // Mirror app.config.ts: every routed screen now uses the single shell-mounted toast/confirm
  // hosts, so component specs need the same app-level services available.
  extraProviders: [
    { provide: MessageService, useClass: MessageService },
    { provide: ConfirmationService, useClass: ConfirmationService },
  ],
});

// jsdom has no ResizeObserver — PrimeNG's p-tabs (TabList) binds one in ngAfterViewInit,
// which throws in any spec that renders a component containing it (e.g. patient-detail's tabs).
class ResizeObserverStub {
  observe(): void {
    // no-op: jsdom has no layout, so there's nothing to observe
  }
  unobserve(): void {
    // no-op
  }
  disconnect(): void {
    // no-op
  }
}
(
  globalThis as unknown as { ResizeObserver: typeof ResizeObserverStub }
).ResizeObserver = ResizeObserverStub;
