import { Component, ViewEncapsulation, effect, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { latestDay, months } from '@content/content';
import { daySummaries } from '@content/content.generated';
import { MetaService } from '@core/services/meta.service';
import { ProgressService } from '@core/services/progress.service';
import { LangService } from '@i18n/lang.service';
import { DatePicker } from '@shared/components/date-picker/date-picker';

// Every quiz at /archive: one card per day, grouped by month, newest first, with the visitor's saved
// score on finished days. Also the page that links search engines to every day.
@Component({
  selector: 'archive-page',
  encapsulation: ViewEncapsulation.None,
  imports: [DatePipe, RouterLink, DatePicker],
  template: `
  @let t = lang.t();
  @let locale = lang.locale();
  <div class="mx-auto max-w-5xl">
    <section id="days">
      <div class="flex flex-col items-center gap-3 text-center">
        <h1 class="text-3xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-4xl">{{ t.daywiseTitle }}</h1>
        <p class="max-w-md text-sm text-gray-600 dark:text-gray-400">{{ t.archiveText }}</p>
        <ca-date-picker [dates]="dates" [label]="t.pickFromCalendar"/>
      </div>
      @for (month of months; track month.key) {
        @let label = lang.monthLabel(month.key);
        <div class="mt-8 mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h3 class="text-sm font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">{{ label }}</h3>
          <a [routerLink]="lang.path('/current-affairs/month/' + month.key)" class="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline">{{ t.pdfCardTitle(label) }} →</a>
        </div>
        <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          @for (day of month.days; track day.date) {
            @let result = progress.results()[day.date];
            <li>
              <a [routerLink]="lang.path('/current-affairs/' + day.date)"
                class="group flex h-full items-center gap-4 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md"
                [class]="day === latest ? 'border-primary-400 bg-primary-50/60 dark:border-primary-700 dark:bg-gray-800/60' : 'border-gray-200 dark:border-gray-800 hover:border-primary-400'">
                <span class="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-sm">
                  <span class="text-xl font-bold leading-none">{{ day.date | date: 'd' : undefined : locale }}</span>
                  <span class="text-xs uppercase">{{ day.date | date: 'MMM' : undefined : locale }}</span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
                    {{ day.date | date: 'EEEE' : undefined : locale }}
                    @if (day === latest) { <span class="rounded-full bg-green-100 dark:bg-green-900/40 px-2 py-0.5 text-xs font-medium text-green-800 dark:text-green-300">{{ t.latest }}</span> }
                  </span>
                  <span class="mt-0.5 block truncate text-sm text-gray-600 dark:text-gray-400">{{ t.cardSubtitle(day.count, topics(day.categories)) }}</span>
                  @if (result) {
                    <span class="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-green-700 dark:text-green-400">✓ {{ t.savedScore(result.score, result.total) }}</span>
                  }
                </span>
                @if (result) {
                  <!-- Score ring for a finished day. -->
                  <svg viewBox="0 0 36 36" class="h-11 w-11 shrink-0 -rotate-90" aria-hidden="true">
                    <circle cx="18" cy="18" r="15" fill="none" stroke-width="4" class="stroke-gray-200 dark:stroke-gray-700"/>
                    <circle cx="18" cy="18" r="15" fill="none" stroke-width="4" stroke-linecap="round" class="stroke-green-500"
                      [attr.stroke-dasharray]="ring(result.score, result.total) + ' 94.25'"/>
                  </svg>
                } @else {
                  <span class="text-primary-600 dark:text-primary-400 transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                }
              </a>
            </li>
          }
        </ul>
      }
    </section>
  </div>
  `
})
export class ArchivePage {
  lang = inject(LangService);
  // Saved scores (this browser only).
  progress = inject(ProgressService);
  latest = latestDay;
  dates = daySummaries.map(day => day.date);
  // Days grouped by month, newest first.
  months = months;

  constructor() {
    const meta = inject(MetaService);
    effect(() => {
      const t = this.lang.t();
      meta.setMetaTags(t.daywiseTitle, t.archiveMetaDescription(daySummaries.length),
        ['current affairs archive', 'daily current affairs', 'કરન્ટ અફેર્સ', 'current affairs quiz', 'gk', 'upsc', 'gpsc', 'ssc']);
      meta.setStructuredData([meta.breadcrumbs([{ name: t.navHome, path: '/' }, { name: t.daywiseTitle, path: '/archive' }])]);
    });
  }

  // Length of the filled part of a score ring (circumference 2π·15 ≈ 94.25).
  ring(score: number, total: number): number {
    return total ? (score / total) * 94.25 : 0;
  }

  // The day's three main categories, for the card subtitle.
  topics(categories: string[]): string {
    return categories.slice(0, 3).map(name => this.lang.category(name)).join(', ');
  }
}
