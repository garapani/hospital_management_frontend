import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '@org/auth';
import { ShellChrome } from './shell-chrome.js';

/**
 * Platform console shell. Reaching this shell requires platformGuard (platform tenant). The
 * global HSN/SAC catalog entry is additionally gated by its own permission so the menu mirrors
 * the route guard and a platform account without that permission never sees a dead link.
 */
@Component({
  imports: [RouterModule, ShellChrome],
  selector: 'hms-platform-shell',
  templateUrl: './platform-shell.html',
})
export class PlatformShell {
  readonly auth = inject(AuthService);
}
