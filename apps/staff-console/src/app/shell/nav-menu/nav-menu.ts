import { Component, Input, computed, inject, signal } from '@angular/core';
import { RouterModule, NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import {
  NavSection,
  filterNavSections,
  isNavItemActive,
} from './nav-menu.model.js';

/**
 * Primary navigation shared by both consoles. The section/item data is owned by the wrapping
 * shell (so permission gating stays next to each console's own routes); this component adds
 * screen search, clear active state, and accessible current-page semantics.
 */
@Component({
  selector: 'hms-nav-menu',
  imports: [RouterModule],
  templateUrl: './nav-menu.html',
})
export class NavMenu {
  private readonly router = inject(Router);

  @Input({ required: true }) sections: NavSection[] = [];

  readonly query = signal('');
  readonly currentUrl = signal(this.router.url);
  readonly filtered = computed(() =>
    filterNavSections(this.sections, this.query()),
  );
  readonly hasQuery = computed(() => this.query().trim().length > 0);

  constructor() {
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }

  isActive(item: NavSection['items'][number]): boolean {
    return isNavItemActive(this.currentUrl(), item);
  }

  onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  clearSearch(): void {
    this.query.set('');
  }
}
