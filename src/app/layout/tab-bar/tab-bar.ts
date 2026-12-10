import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { latestQuizPath, monthlyPagePath } from '@content/content';
import { LangService } from '@i18n/lang.service';

interface Tab {
  // Key of the label in STRINGS.
  label: 'navHome' | 'navToday' | 'navMock' | 'navMonthly';
  // English (default) path; LangService.path() adds /gu for Gujarati.
  path: string;
  // SVG path data (24×24, drawn as an outline).
  icon: string;
}

// Bar fixed to the bottom of the screen on phones and tablets (below the lg breakpoint, where the navbar's
// links fold into the menu), so the main pages are one tap away. App leaves room for it under the footer.
@Component({
  selector: 'tab-bar',
  imports: [RouterLink, RouterLinkActive],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <nav class="fixed inset-x-0 bottom-0 z-[3] border-t border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    [attr.aria-label]="lang.t().mainPages">
    <ul class="mx-auto grid max-w-md grid-cols-4">
      @for (tab of tabs; track tab.label) {
        <li>
          <a [routerLink]="lang.path(tab.path)" routerLinkActive="text-primary-600 dark:text-primary-400" #active="routerLinkActive"
            [routerLinkActiveOptions]="{ exact: tab.path === '/' }" [attr.aria-current]="active.isActive ? 'page' : null"
            class="flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-medium text-gray-600 dark:text-gray-400">
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path [attr.d]="tab.icon"/>
            </svg>
            <span class="truncate">{{ lang.t()[tab.label] }}</span>
          </a>
        </li>
      }
    </ul>
  </nav>
  `
})
export class TabBar {
  lang = inject(LangService);
  tabs: Tab[] = [
    { label: 'navHome', path: '/', icon: 'M3 10.5 12 3l9 7.5M5 9.5V20h5v-6h4v6h5V9.5' },
    { label: 'navToday', path: latestQuizPath, icon: 'M9 4h6M9 4a1 1 0 0 0-1 1v1h8V5a1 1 0 0 0-1-1M8 6H6v15h12V6h-2M9 12l2 2 4-4' },
    { label: 'navMock', path: '/mock-test', icon: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2.5M10 2h4' },
    ...(monthlyPagePath ? [{ label: 'navMonthly' as const, path: monthlyPagePath, icon: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6' }] : []),
  ];
}
