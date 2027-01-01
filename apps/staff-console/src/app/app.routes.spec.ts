import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Route, provideRouter } from '@angular/router';
import { AuthService } from '@org/auth';
import { appRoutes } from './app.routes.js';

function findRoute(routes: Route[], path: string): Route | undefined {
  for (const route of routes) {
    if (route.path === path) {
      return route;
    }
    if (route.children) {
      const nested = findRoute(route.children, path);
      if (nested) {
        return nested;
      }
    }
  }
  return undefined;
}

describe('appRoutes billing-settings guard', () => {
  const route = findRoute(appRoutes, 'admin/billing-settings');

  function evaluate(permissions: string[]): unknown {
    const auth = {
      hasPermission: (permission: string) => permissions.includes(permission),
    } as unknown as AuthService;
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    const guard = route?.canActivate?.[0] as CanActivateFn | undefined;
    if (!guard) {
      throw new Error('billing-settings route has no canActivate guard');
    }
    return TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  }

  it('allows billing.read-only users to open billing settings read-only', () => {
    expect(evaluate(['billing.read'])).toBe(true);
  });

  it('keeps the existing master-data.manage path working', () => {
    expect(evaluate(['master-data.manage'])).toBe(true);
  });

  it('still rejects users who hold neither billing.read nor master-data.manage', () => {
    const result = evaluate(['billing.manage']);
    expect(result).not.toBe(true);
  });
});

describe('appRoutes privacy guards', () => {
  function evaluate(path: string, permissions: string[]): unknown {
    const route = findRoute(appRoutes, path);
    const auth = {
      hasPermission: (permission: string) => permissions.includes(permission),
    } as unknown as AuthService;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
    const guard = route?.canActivate?.[0] as CanActivateFn | undefined;
    if (!guard) {
      throw new Error(`${path} route has no canActivate guard`);
    }
    return TestBed.runInInjectionContext(() => guard({} as never, {} as never));
  }

  it('allows privacy.read users to open privacy screens', () => {
    expect(evaluate('privacy/data-subject-requests', ['privacy.read'])).toBe(
      true,
    );
    expect(evaluate('privacy/grievances', ['privacy.read'])).toBe(true);
    expect(evaluate('privacy/retention-policies', ['privacy.read'])).toBe(true);
    expect(evaluate('privacy/breach-contacts', ['privacy.read'])).toBe(true);
  });

  it('allows privacy.manage users who also hold privacy.read', () => {
    expect(
      evaluate('privacy/data-subject-requests', [
        'privacy.read',
        'privacy.manage',
      ]),
    ).toBe(true);
    expect(
      evaluate('privacy/grievances', ['privacy.read', 'privacy.manage']),
    ).toBe(true);
    expect(
      evaluate('privacy/retention-policies', [
        'privacy.read',
        'privacy.manage',
      ]),
    ).toBe(true);
    expect(
      evaluate('privacy/breach-contacts', ['privacy.read', 'privacy.manage']),
    ).toBe(true);
  });

  it('rejects users without privacy.read', () => {
    expect(
      evaluate('privacy/data-subject-requests', ['patients.read']),
    ).not.toBe(true);
    expect(evaluate('privacy/grievances', ['patients.read'])).not.toBe(true);
    expect(evaluate('privacy/retention-policies', ['patients.read'])).not.toBe(
      true,
    );
    expect(evaluate('privacy/breach-contacts', ['patients.read'])).not.toBe(
      true,
    );
  });

  it('sets titles for the retention and breach-contact screens', () => {
    expect(findRoute(appRoutes, 'privacy/retention-policies')?.title).toBe(
      'Retention Policies',
    );
    expect(findRoute(appRoutes, 'privacy/breach-contacts')?.title).toBe(
      'Breach Contacts',
    );
  });
});
