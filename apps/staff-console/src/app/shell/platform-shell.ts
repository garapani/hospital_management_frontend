import { Component, computed, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '@org/auth';
import { ShellChrome } from './shell-chrome.js';
import { NavMenu } from './nav-menu/nav-menu.js';
import { NavSection } from './nav-menu/nav-menu.model.js';

/**
 * Platform console shell. Reaching this shell requires platformGuard (platform tenant). The
 * global HSN/SAC catalog entry is additionally gated by its own permission so the menu mirrors
 * the route guard and a platform account without that permission never sees a dead link.
 */
@Component({
  imports: [RouterModule, ShellChrome, NavMenu],
  selector: 'hms-platform-shell',
  templateUrl: './platform-shell.html',
})
export class PlatformShell {
  readonly auth = inject(AuthService);

  readonly navSections = computed<NavSection[]>(() => {
    const sections: NavSection[] = [
      {
        label: 'Overview',
        items: [
          {
            label: 'Dashboard',
            icon: 'pi-chart-line',
            route: '/platform/dashboard',
            exact: true,
            keywords: ['home', 'overview'],
          },
        ],
      },
      {
        label: 'Tenant Management',
        items: [
          {
            label: 'Tenants',
            icon: 'pi-building',
            route: '/platform/tenants',
            keywords: ['hospitals', 'customers', 'provisioning'],
          },
          {
            label: 'Global Catalog',
            icon: 'pi-globe',
            route: '/platform/catalog',
            keywords: ['master data', 'catalog'],
          },
        ],
      },
      {
        label: 'Platform',
        items: [
          {
            label: 'Platform Admins',
            icon: 'pi-users',
            route: '/platform/admins',
            keywords: ['accounts', 'users', 'administrators'],
          },
          {
            label: 'Platform Audit',
            icon: 'pi-history',
            route: '/platform/audit',
            keywords: ['logs', 'history', 'activity'],
          },
        ],
      },
    ];

    if (this.auth.hasPermission('billing.gst-catalog.manage')) {
      sections[1].items.push({
        label: 'HSN/SAC Template Library',
        icon: 'pi-percent',
        route: '/platform/gst-catalog',
        keywords: ['gst', 'tax', 'hsn', 'sac'],
      });
    }

    return sections;
  });
}
