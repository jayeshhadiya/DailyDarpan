import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import site from '@data/site.json';
import { LangService } from '@i18n/lang.service';
import { telegram } from '@icon/icons';
import { TelegramLink } from '@shared/directives/telegram-link.directive';
import { Icon } from '@shared/components/icon/icon';

// Small Telegram button fixed to the bottom-left corner on every page (scroll-to-top uses the right).
// Icon only on phones, with a label from the md breakpoint. Hidden while `telegramUrl` is empty, and on quiz
// and mock test pages, where it would cover answer options (those pages have their own Telegram prompt).
@Component({
  selector: 'telegram-float',
  imports: [Icon, TelegramLink],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  @if (url && !onQuiz()) {
    <a [href]="url" telegramLink="float" target="_blank" rel="noopener" [attr.aria-label]="lang.t().joinChannelAria"
      class="fixed bottom-20 left-4 z-50 lg:bottom-4 inline-flex items-center gap-2 rounded-full bg-[#229ED9] p-3 font-medium text-white shadow-lg transition-colors hover:bg-[#1b8cc2] md:px-4 md:py-2.5 print:hidden">
      <icon [path]="icon" [size]="24" color="#fff"/>
      <span class="hidden text-sm md:inline">{{ lang.t().joinTelegramShort }}</span>
    </a>
  }
  `
})
export class TelegramFloat {
  lang = inject(LangService);
  url = site.telegramUrl;
  icon = telegram;
  private router = inject(Router);
  onQuiz = toSignal(this.router.events.pipe(
    filter(e => e instanceof NavigationEnd),
    map(() => isQuizPage(this.router.url)),
  ), { initialValue: isQuizPage(this.router.url) });
}

// A day's quiz (/current-affairs/2026-12-10) or the mock test, in either language.
function isQuizPage(url: string): boolean {
  return /^(\/gu)?\/(current-affairs\/\d{4}-\d{2}-\d{2}|mock-test)(?=[/?#]|$)/.test(url);
}
