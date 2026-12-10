import { Component, ViewEncapsulation, computed, effect, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { latestDay, localizeQuestion, questionId } from '@content/content';
import { daySummaries } from '@content/content.generated';
import { CurrentAffairsDay } from '@content/content.schema';
import { MetaService } from '@core/services/meta.service';
import examMockTests from '@data/mock-tests.data';
import site from '@data/site.json';
import { ProgressService } from '@core/services/progress.service';
import { LangService } from '@i18n/lang.service';
import { DatePicker } from '@shared/components/date-picker/date-picker';
import { TelegramJoin } from '@shared/components/telegram-join/telegram-join';
import { VisitorCount } from '@shared/components/visitor-count/visitor-count';

// Home page: a hero with the newest day's first question to try right away, what the site is,
// the mock tests, and a way into past days (the full list is on /archive).
@Component({
  selector: 'home-page',
  encapsulation: ViewEncapsulation.None,
  imports: [DatePipe, RouterLink, DatePicker, TelegramJoin, VisitorCount],
  template: `
  @let t = lang.t();
  @let locale = lang.locale();
  <div class="mx-auto max-w-5xl">
    <!-- Hero: headline and buttons, with today's first question beside them. -->
    <!-- Only the blob layer clips; clipping the whole header would cut off the "Choose a day" pop-up on desktop. -->
    <header class="relative rounded-3xl bg-gradient-to-br from-primary-50 via-white to-amber-50 dark:from-gray-800 dark:via-gray-900 dark:to-gray-900 px-5 py-10 ring-1 ring-primary-100 dark:ring-gray-800 sm:px-10 lg:py-14">
      <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl" aria-hidden="true">
        <div class="home-blob -left-20 -top-24 bg-primary-300/50 dark:bg-primary-700/30"></div>
        <div class="home-blob -bottom-28 -right-16 bg-amber-200/60 dark:bg-amber-700/20 [animation-delay:-4s]"></div>
      </div>

      <div class="relative grid items-center gap-10 lg:grid-cols-2">
        <div class="flex flex-col items-center gap-5 text-center lg:items-start lg:text-left">
          <div class="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            <span class="inline-flex items-center gap-2 rounded-full bg-white/80 dark:bg-gray-800/80 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary-700 dark:text-primary-300 shadow-sm ring-1 ring-primary-200 dark:ring-gray-700">
              <span class="relative flex h-2 w-2" aria-hidden="true">
                <span class="absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75 motion-safe:animate-ping"></span>
                <span class="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
              </span>
              {{ t.updatedDaily }}
            </span>
            <ca-visitor-count/>
          </div>
          <h1 class="text-4xl font-extrabold leading-tight tracking-tight text-gray-900 dark:text-white sm:text-5xl">
            {{ t.heroLead }}
            <span class="home-highlight bg-gradient-to-r from-primary-500 via-fuchsia-500 to-amber-500 bg-clip-text text-transparent">{{ t.heroHighlight }}</span>
          </h1>
          <p class="max-w-xl text-gray-600 dark:text-gray-300">{{ t.heroText }}</p>
          @if (latest; as day) {
            <div class="flex flex-wrap justify-center gap-3 lg:justify-start">
              <a [routerLink]="lang.path('/current-affairs/' + day.date)"
                class="group inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-primary-500/30 transition hover:-translate-y-0.5 hover:bg-primary-600">
                {{ t.startToday }} · {{ day.date | date: 'd MMM' : undefined : locale }}
                <span class="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
              </a>
              <ca-date-picker [dates]="dates"/>
            </div>
          }
          <!-- This visitor's own progress, saved in their browser; appears after the first finished quiz. -->
          @if (progress.finishedCount(); as finished) {
            <p class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full bg-amber-100/80 dark:bg-amber-900/30 px-4 py-1.5 text-sm text-amber-900 dark:text-amber-100">
              @if (progress.streak(); as streak) {
                <span class="font-semibold">{{ t.streak(streak) }}</span>
                @if (!progress.playedToday()) { <span>{{ t.streakPending }}</span> }
              }
              <span>{{ t.quizzesFinished(finished) }}</span>
            </p>
          }
        </div>

        <!-- Teaser: the newest day's first question, answerable here; the answer carries over to the quiz page. -->
        @if (teaserQuestion(); as q) {
          <div class="relative">
            <div class="absolute -inset-2 rotate-2 rounded-3xl bg-gradient-to-br from-primary-400 to-amber-400 opacity-30 blur-sm dark:opacity-20" aria-hidden="true"></div>
            <div class="relative rounded-2xl bg-white dark:bg-gray-900 p-5 shadow-xl ring-1 ring-gray-200 dark:ring-gray-700 sm:p-6">
              <div class="flex items-center justify-between gap-3">
                <p class="text-sm font-bold text-gray-900 dark:text-white">✨ {{ t.tryNow }}</p>
                <span class="shrink-0 rounded-full bg-green-100 dark:bg-green-900/40 px-2.5 py-0.5 text-xs font-semibold text-green-800 dark:text-green-300">{{ teaser()!.date | date: 'd MMM' : undefined : locale }}</span>
              </div>
              @if (q.category) {
                <p class="mt-4 text-xs font-semibold uppercase tracking-widest text-primary-600 dark:text-primary-400">{{ t.questionLabel }}1 · {{ lang.category(q.category) }}</p>
              }
              <p class="mt-1 font-semibold text-gray-900 dark:text-white">{{ q.question }}</p>
              <div class="mt-4 grid gap-2">
                @for (option of q.options; track option; let o = $index) {
                  <button type="button" (click)="choose(o)" [disabled]="picked() !== undefined" [class]="optionClass(o)">
                    <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-xs font-bold">{{ letters[o] }}</span>
                    <span>{{ option }}</span>
                  </button>
                }
              </div>
              @if (picked() !== undefined) {
                <div class="mt-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 p-3 text-sm" role="status">
                  <p class="font-semibold" [class]="picked() === q.answer ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'">
                    {{ picked() === q.answer ? t.teaserCorrect : t.notQuite(letters[q.answer] + '. ' + q.options[q.answer]) }}
                  </p>
                  @if (q.explanation) { <p class="mt-1 line-clamp-3 text-gray-600 dark:text-gray-300">{{ q.explanation }}</p> }
                </div>
                <a [routerLink]="lang.path('/current-affairs/' + teaser()!.date)"
                  class="mt-4 flex items-center justify-center gap-2 rounded-xl bg-gray-900 dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-gray-900 transition hover:opacity-90">
                  {{ t.teaserMore(teaser()!.questions.length - 1) }} →
                </a>
              }
            </div>
          </div>
        }
      </div>
    </header>

    <!-- The last few days, one tap each: for a student catching up on a missed day. -->
    <section class="mt-8" aria-labelledby="recent-title">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="recent-title" class="text-sm font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">{{ t.recentQuizzes }}</h2>
        <a [routerLink]="lang.path('/archive')" class="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline">{{ t.allQuizzes(days.length) }} →</a>
      </div>
      <ul class="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
        @for (day of recent; track day.date) {
          @let result = progress.results()[day.date];
          <li class="shrink-0">
            <a [routerLink]="lang.path('/current-affairs/' + day.date)"
              class="flex min-w-28 flex-col rounded-xl border px-3 py-2.5 transition hover:-translate-y-0.5 hover:border-primary-400 hover:shadow-md"
              [class]="result ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : day === latest ? 'border-primary-400 bg-primary-50 dark:bg-gray-800' : 'border-gray-200 dark:border-gray-800'">
              <span class="text-xs text-gray-500 dark:text-gray-400">{{ day.date | date: 'EEEE' : undefined : locale }}</span>
              <span class="font-semibold text-gray-900 dark:text-white">{{ day.date | date: 'd MMM' : undefined : locale }}</span>
              @if (result) {
                <span class="mt-0.5 text-xs font-semibold text-green-700 dark:text-green-400">✓ {{ result.score }}/{{ result.total }}</span>
              } @else if (day === latest) {
                <span class="mt-0.5 text-xs font-semibold text-primary-600 dark:text-primary-400">{{ t.latest }}</span>
              } @else {
                <span class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ t.questionsCount(day.count) }}</span>
              }
            </a>
          </li>
        }
      </ul>
    </section>

    <!-- Mock tests: the current affairs test now; exam-wise tests (src/app/data/mock-tests.data.ts) as they are added. -->
    <section id="mock-tests" class="mt-14">
      <div class="flex flex-col items-center gap-2 text-center">
        <h2 class="text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{{ t.mockSectionTitle }}</h2>
        <p class="max-w-xl text-gray-600 dark:text-gray-400">{{ t.mockSectionText }}</p>
      </div>

      <div class="relative mt-8 overflow-hidden rounded-3xl bg-gradient-to-br from-primary-500 to-primary-700 p-6 text-white shadow-xl shadow-primary-500/20 sm:p-8">
        <div class="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden="true"></div>
        <div class="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div class="max-w-lg">
            <span class="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest">{{ t.mockAvailable }}</span>
            <h3 class="mt-3 text-2xl font-bold">{{ t.mockTitle }}</h3>
            <p class="mt-2 text-white/85">{{ t.mockCardText(totalQuestions) }}</p>
          </div>
          <div class="flex flex-col gap-2 sm:min-w-72">
            @for (preset of mockPresets; track preset.n) {
              <a [routerLink]="lang.path('/mock-test')" [queryParams]="{ n: preset.n, from: preset.from, start: 1 }"
                class="group flex items-center justify-between gap-3 rounded-xl bg-white/15 px-4 py-3 text-sm font-semibold ring-1 ring-white/25 transition hover:bg-white hover:text-primary-700">
                <span>{{ t.mockPreset(preset.n, t.mockScope[preset.from]) }}</span>
                <span class="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
              </a>
            }
            <a [routerLink]="lang.path('/mock-test')" class="mt-1 text-center text-sm font-medium text-white/85 underline-offset-4 hover:underline">{{ t.mockCustomise }}</a>
          </div>
        </div>
      </div>

      <h3 class="mt-10 text-sm font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">{{ t.examMocksTitle }}</h3>
      <ul class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        @for (exam of examMockTests; track exam.id; let i = $index) {
          <li>
            @if (exam.path) {
              <a [routerLink]="lang.path(exam.path)" class="group flex h-full items-start gap-4 rounded-2xl border border-gray-200 dark:border-gray-800 p-4 transition hover:-translate-y-0.5 hover:border-primary-400 hover:shadow-md">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl" [class]="iconTints[i % iconTints.length]" aria-hidden="true">{{ exam.icon }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block font-semibold text-gray-900 dark:text-white">{{ exam.name[lang.lang()] }}</span>
                  <span class="mt-0.5 block text-sm text-gray-600 dark:text-gray-400">{{ exam.text[lang.lang()] }}</span>
                  <span class="mt-2 inline-block text-sm font-semibold text-primary-600 dark:text-primary-400">{{ t.mockStartShort }} →</span>
                </span>
              </a>
            } @else {
              <div class="flex h-full items-start gap-4 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-4">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl opacity-70" [class]="iconTints[i % iconTints.length]" aria-hidden="true">{{ exam.icon }}</span>
                <span class="min-w-0 flex-1">
                  <span class="flex flex-wrap items-center gap-2">
                    <span class="font-semibold text-gray-900 dark:text-white">{{ exam.name[lang.lang()] }}</span>
                    <span class="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-200">{{ t.comingSoon }}</span>
                  </span>
                  <span class="mt-0.5 block text-sm text-gray-600 dark:text-gray-400">{{ exam.text[lang.lang()] }}</span>
                </span>
              </div>
            }
          </li>
        }
      </ul>
      @if (telegramUrl) {
        <p class="mt-4 text-center text-sm text-gray-600 dark:text-gray-400">{{ t.examMocksNotify }}</p>
      }

    </section>

    <!-- Numbers at a glance. -->
    <section class="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4">
      @for (label of t.statTiles; track $index; let i = $index) {
        <div class="rounded-2xl border border-gray-200 dark:border-gray-800 p-4 text-center transition hover:-translate-y-0.5 hover:border-primary-400 hover:shadow-md">
          <p class="text-3xl font-extrabold text-primary-600 dark:text-primary-400">{{ statValues[i] }}</p>
          <p class="mt-1 text-xs font-medium text-gray-600 dark:text-gray-400">{{ label }}</p>
        </div>
      }
    </section>

    <!-- Exams, scrolling sideways. -->
    <section class="mt-10" [attr.aria-label]="t.usefulFor">
      <p class="text-center text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400">{{ t.examsStrip }}</p>
      <div class="home-marquee mt-3 overflow-hidden">
        <div class="home-marquee-track flex w-max gap-3">
          @for (copy of [0, 1]; track copy) {
            @for (exam of t.exams; track exam) {
              <span class="whitespace-nowrap rounded-full border border-primary-200 dark:border-gray-700 bg-primary-50 dark:bg-gray-800 px-4 py-1.5 text-sm font-medium text-primary-800 dark:text-gray-200"
                [attr.aria-hidden]="copy === 1 ? 'true' : null">🎯 {{ exam }}</span>
            }
          }
        </div>
      </div>
    </section>

    <section class="mt-16">
      <h2 class="text-center text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{{ t.whyTitle }}</h2>
      <p class="mx-auto mt-2 max-w-xl text-center text-gray-600 dark:text-gray-400">{{ t.whyText }}</p>
      <div class="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        @for (reason of t.reasons; track $index; let i = $index) {
          <div class="group rounded-2xl border border-gray-200 dark:border-gray-800 p-4 sm:p-5 transition hover:-translate-y-1 hover:border-primary-400 hover:shadow-lg">
            <span class="flex h-10 w-10 items-center justify-center rounded-xl text-xl sm:h-11 sm:w-11 sm:text-2xl transition-transform group-hover:scale-110" [class]="iconTints[i % iconTints.length]" aria-hidden="true">{{ reasonIcons[i] }}</span>
            <p class="mt-3 text-sm font-semibold text-gray-900 dark:text-white sm:text-base">{{ reason.title }}</p>
            <p class="mt-1 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">{{ reason.text }}</p>
          </div>
        }
      </div>
    </section>

    <!-- Three steps in one row on every screen. -->
    <section class="mt-16">
      <h2 class="text-center text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{{ t.howTitle }}</h2>
      <div class="relative mt-6">
      <div class="absolute left-[16%] right-[16%] top-5 h-0.5 bg-gradient-to-r from-primary-300 via-fuchsia-300 to-amber-300 sm:top-6" aria-hidden="true"></div>
      <ol class="relative grid grid-cols-3 gap-2 sm:gap-4">
        @for (step of t.steps; track $index; let i = $index) {
          <li class="relative flex flex-col items-center text-center">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-fuchsia-500 font-bold text-white shadow-lg ring-4 ring-white dark:ring-gray-900 sm:h-12 sm:w-12 sm:text-lg">{{ i + 1 }}</span>
            <p class="mt-2 text-sm font-semibold text-gray-900 dark:text-white sm:text-base">{{ step.title }}</p>
            <p class="mt-1 hidden text-sm text-gray-600 dark:text-gray-400 sm:block">{{ step.text }}</p>
          </li>
        }
      </ol>
      </div>
    </section>

    <!-- Past days: the date picker and the full list on /archive. -->
    <section class="mt-16 flex flex-col items-center gap-3 rounded-2xl bg-gray-50 dark:bg-gray-800/60 p-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <div>
          <p class="font-semibold text-gray-900 dark:text-white">{{ t.pastQuizTitle }}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400">{{ t.archiveText }}</p>
        </div>
        <div class="flex flex-wrap justify-center gap-2">
          <ca-date-picker [dates]="dates" [label]="t.pickFromCalendar"/>
          <a [routerLink]="lang.path('/archive')" class="inline-flex items-center rounded-lg border border-primary-500 px-4 py-2 text-sm font-medium text-primary-700 dark:text-primary-300 hover:bg-primary-500 hover:text-white">{{ t.allQuizzes(days.length) }} →</a>
        </div>
    </section>

    <div class="mt-16">
      <ca-telegram-join variant="card"/>
    </div>


    <p class="mt-12 text-center text-xs text-gray-500 dark:text-gray-400">
      {{ t.homeFootnote }}
      <a [routerLink]="lang.path('/about')" fragment="contact" class="underline hover:text-primary-600">{{ t.letUsKnow }}</a>.
    </p>
  </div>
  `,
  styles: `
    .home-blob { position: absolute; height: 18rem; width: 18rem; border-radius: 9999px; filter: blur(48px); animation: home-float 10s ease-in-out infinite; }
    @keyframes home-float { 0%, 100% { transform: translate(0, 0) scale(1); } 50% { transform: translate(24px, 16px) scale(1.08); } }
    .home-highlight { background-size: 200% auto; animation: home-shine 6s linear infinite; }
    @keyframes home-shine { to { background-position: 200% center; } }
    .home-marquee { mask-image: linear-gradient(to right, transparent, black 8%, black 92%, transparent); }
    .home-marquee-track { animation: home-scroll 30s linear infinite; }
    .home-marquee:hover .home-marquee-track { animation-play-state: paused; }
    @keyframes home-scroll { to { transform: translateX(calc(-50% - 0.375rem)); } }
    @media (prefers-reduced-motion: reduce) {
      .home-blob, .home-highlight, .home-marquee-track { animation: none; }
      .home-marquee-track { flex-wrap: wrap; justify-content: center; width: auto; }
      .home-marquee-track > [aria-hidden] { display: none; }
      .home-marquee { mask-image: none; }
    }
  `
})
export class HomePage {
  lang = inject(LangService);
  // Saved scores and streak (this browser only).
  progress = inject(ProgressService);
  // The newest day, from latestDayResolver; its first question is the hero teaser.
  teaser = input<CurrentAffairsDay>();
  // Newest first.
  days = daySummaries;
  latest = latestDay;
  dates = this.days.map(day => day.date);
  totalQuestions = this.days.reduce((sum, day) => sum + day.count, 0);
  // Values for the stat tiles, in the order of t.statTiles.
  statValues = ['10', `${this.totalQuestions}+`, '5', '₹0'];
  // Quick starts on the current affairs mock test card.
  mockPresets: { n: number; from: 'week' | 'month' | 'all' }[] = [{ n: 10, from: 'week' }, { n: 20, from: 'month' }, { n: 50, from: 'all' }];
  examMockTests = examMockTests;
  telegramUrl = site.telegramUrl;
  // The newest five days, for the Recent quizzes row.
  recent = daySummaries.slice(0, 5);
  letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  // One per entry of t.reasons.
  reasonIcons = ['📅', '🎯', '📝', '💡', '⚡', '🔗', '🗂️', '🆓'];
  iconTints = [
    'bg-primary-100 dark:bg-primary-900', 'bg-amber-100 dark:bg-amber-900/40', 'bg-green-100 dark:bg-green-900/40', 'bg-fuchsia-100 dark:bg-fuchsia-900/40',
  ];

  teaserQuestion = computed(() => {
    const q = this.teaser()?.questions[0];
    return q ? localizeQuestion(q, this.lang.lang()) : undefined;
  });
  // Saved under the same id as on the quiz page, so the answer is already there when the student continues.
  private teaserId = computed(() => {
    const q = this.teaser()?.questions[0];
    return q ? questionId(q) : '';
  });
  picked = computed(() => {
    const day = this.teaser();
    return day ? this.progress.answer(day.date, this.teaserId()) : undefined;
  });

  constructor() {
    const meta = inject(MetaService);
    effect(() => {
      const t = this.lang.t();
      meta.setMetaTags(t.homeMetaTitle, t.homeMetaDescription,
        ['current affairs', 'કરન્ટ અફેર્સ', 'daily current affairs', 'gujarati current affairs', 'current affairs quiz', 'gk', 'upsc', 'gpsc', 'ssc', 'bank exams']);
    });
  }

  choose(option: number): void {
    const day = this.teaser();
    if (!day || this.picked() !== undefined) return;
    this.progress.setAnswer(day.date, this.teaserId(), option);
  }

  optionClass(option: number): string {
    const base = 'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ';
    const picked = this.picked();
    const answer = this.teaserQuestion()?.answer;
    if (picked === undefined) {
      return base + 'border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:-translate-y-0.5 hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-gray-800';
    }
    if (option === answer) return base + 'border-green-600 bg-green-50 text-green-900 dark:bg-green-900/30 dark:text-green-200';
    if (option === picked) return base + 'border-red-600 bg-red-50 text-red-900 dark:bg-red-900/30 dark:text-red-200';
    return base + 'border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-500';
  }

}
