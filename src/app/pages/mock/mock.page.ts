import { Component, DestroyRef, ViewEncapsulation, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { formatDate } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { localizeQuestion } from '@content/content';
import { dayLoaders, daySummaries } from '@content/content.generated';
import { CurrentAffairsQuestion } from '@content/content.schema';
import { AnalyticsService } from '@core/services/analytics.service';
import { MetaService } from '@core/services/meta.service';
import { LangService } from '@i18n/lang.service';

// A question picked for the test, with the day it comes from (for the "From the quiz of …" link).
interface Picked {
  date: string;
  question: CurrentAffairsQuestion;
}

type Scope = 'week' | 'month' | 'all';

// Seconds allowed per question when the timer is on, as in most prelims papers.
const SECONDS_PER_QUESTION = 60;

// Mock test at /mock-test (linked from the home page's Mock tests section): random questions from past quizzes, answered like an exam paper:
// no feedback until "Submit", an optional countdown, then the score and every answer with its explanation.
// Questions are picked in the browser when the test starts, so the prerendered page only shows the setup.
// Nothing is saved: leaving the page ends the test.
@Component({
  selector: 'mock-page',
  encapsulation: ViewEncapsulation.None,
  imports: [RouterLink],
  template: `
  @let t = lang.t();
  <div class="mx-auto max-w-2xl">
    <header class="flex flex-col items-center gap-3 border-b border-gray-200 dark:border-gray-800 pb-8 text-center">
      <span class="flex h-14 w-14 items-center justify-center rounded-xl bg-primary-500 text-2xl font-bold text-white" aria-hidden="true">✓</span>
      <h1 class="text-3xl font-bold tracking-tight text-gray-900 dark:text-white lg:text-4xl">{{ t.mockTitle }}</h1>
      <p class="max-w-md text-gray-600 dark:text-gray-400">{{ t.mockIntro }}</p>
    </header>

    @switch (stage()) {
      @case ('setup') {
        <form class="mt-8 flex flex-col gap-8" (submit)="$event.preventDefault(); start()">
          <fieldset>
            <legend class="font-semibold text-gray-900 dark:text-white">{{ t.mockQuestions }}</legend>
            <div class="mt-3 flex flex-wrap gap-2">
              @for (n of counts; track n) {
                <button type="button" (click)="count.set(n)" [attr.aria-pressed]="count() === n" [class]="choiceClass(count() === n)">{{ n }}</button>
              }
            </div>
          </fieldset>
          <fieldset>
            <legend class="font-semibold text-gray-900 dark:text-white">{{ t.mockFrom }}</legend>
            <div class="mt-3 flex flex-wrap gap-2">
              @for (s of scopes; track s) {
                <button type="button" (click)="scope.set(s)" [attr.aria-pressed]="scope() === s" [class]="choiceClass(scope() === s)">
                  {{ t.mockScope[s] }} <span class="opacity-75">({{ t.mockQuestionCount(available()[s]) }})</span>
                </button>
              }
            </div>
          </fieldset>
          <label class="flex items-start gap-3">
            <input type="checkbox" class="mt-1 h-4 w-4 accent-primary-500" [checked]="timed()" (change)="timed.set(!timed())">
            <span>
              <span class="font-semibold text-gray-900 dark:text-white">{{ t.mockTimer }}</span>
              <span class="block text-sm text-gray-600 dark:text-gray-400">{{ t.mockTimerHint(minutes()) }}</span>
            </span>
          </label>
          <div>
            <button type="submit" [disabled]="loading()" class="rounded-lg bg-primary-500 px-6 py-3 font-medium text-white hover:bg-primary-600 disabled:opacity-60">
              {{ loading() ? t.mockLoading : t.mockStart(size()) }}
            </button>
            @if (failed()) {
              <p class="mt-3 text-sm text-red-700 dark:text-red-400" role="alert">{{ t.mockFailed }}</p>
            }
          </div>
        </form>
      }

      @case ('test') {
        <div class="sticky top-20 z-[1] mt-6 flex items-center justify-between gap-4 rounded-lg border border-gray-200 dark:border-gray-800 bg-white/90 dark:bg-gray-900/90 backdrop-blur px-4 py-3">
          <p class="text-sm text-gray-700 dark:text-gray-300">{{ t.answered(answeredCount()) }} / {{ picked().length }}</p>
          @if (timed()) {
            <p class="font-mono text-sm font-semibold" [class]="remaining() <= 60 ? 'text-red-700 dark:text-red-400' : 'text-gray-900 dark:text-white'"
              role="timer" [attr.aria-label]="t.mockTimeLeft">{{ clock(remaining()) }}</p>
          }
        </div>

        <ol class="mt-6 flex flex-col gap-6">
          @for (q of questions(); track $index; let i = $index) {
            <li class="rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <div class="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest">
                <span class="text-gray-500 dark:text-gray-400">{{ t.questionLabel }}{{ i + 1 }}</span>
                @if (q.category) { <span class="text-primary-600 dark:text-primary-400">· {{ lang.category(q.category) }}</span> }
              </div>
              <p class="font-semibold text-gray-900 dark:text-white">{{ q.question }}</p>
              <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" [attr.aria-label]="t.questionLabel + (i + 1)">
                @for (option of q.options; track $index; let o = $index) {
                  <button type="button" role="radio" [attr.aria-checked]="picks()[i] === o" (click)="pick(i, o)" [class]="testOptionClass(picks()[i] === o)">
                    <span class="me-2 font-semibold">{{ letters[o] }}.</span>{{ option }}
                  </button>
                }
              </div>
            </li>
          }
        </ol>

        <div class="mt-8 flex flex-col items-center gap-2">
          <button type="button" (click)="submit()" class="rounded-lg bg-primary-500 px-6 py-3 font-medium text-white hover:bg-primary-600">{{ t.mockSubmit }}</button>
          @if (answeredCount() < picked().length) {
            <p class="text-sm text-gray-600 dark:text-gray-400">{{ t.mockUnanswered(picked().length - answeredCount()) }}</p>
          }
        </div>
      }

      @case ('result') {
        <div class="mt-8 flex flex-col items-center gap-3 rounded-xl border-2 border-primary-500 p-6 text-center" role="status">
          @if (timedOut()) { <p class="text-sm font-semibold text-red-700 dark:text-red-400">{{ t.mockTimeUp }}</p> }
          <p class="text-3xl font-bold text-gray-900 dark:text-white">{{ score() }} / {{ picked().length }}</p>
          <p class="font-semibold text-primary-600 dark:text-primary-400">{{ verdict() }}</p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ t.mockBreakdown(score(), wrongCount(), picked().length - answeredCount()) }} · {{ t.mockTimeTaken(clock(elapsed())) }}
          </p>
          <div class="mt-2 flex flex-wrap justify-center gap-3">
            <button type="button" (click)="start()" class="rounded-lg bg-primary-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-600">{{ t.mockAgain }}</button>
            <button type="button" (click)="stage.set('setup')" class="rounded-lg border border-primary-500 px-5 py-2.5 text-sm font-medium text-primary-700 dark:text-primary-300 hover:bg-primary-500 hover:text-white">{{ t.mockChange }}</button>
          </div>
        </div>

        <ol class="mt-8 flex flex-col gap-6">
          @for (q of questions(); track $index; let i = $index) {
            <li class="rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <div class="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest">
                <span class="text-gray-500 dark:text-gray-400">{{ t.questionLabel }}{{ i + 1 }}</span>
                @if (q.category) { <span class="text-primary-600 dark:text-primary-400">· {{ lang.category(q.category) }}</span> }
              </div>
              <p class="font-semibold text-gray-900 dark:text-white">{{ q.question }}</p>
              <div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                @for (option of q.options; track $index; let o = $index) {
                  <div [class]="resultOptionClass(i, o)"><span class="me-2 font-semibold">{{ letters[o] }}.</span>{{ option }}</div>
                }
              </div>
              <div class="mt-4 rounded-lg bg-gray-50 dark:bg-gray-800/60 p-3 text-sm">
                <p class="font-semibold" [class]="resultClass(i)">{{ resultText(i) }}</p>
                @if (q.explanation) { <p class="mt-1 text-gray-600 dark:text-gray-300">{{ q.explanation }}</p> }
                <a [routerLink]="lang.path('/current-affairs/' + picked()[i].date)" class="mt-2 inline-block text-xs text-primary-600 dark:text-primary-400 hover:underline">
                  {{ t.mockFromDay(longDate(picked()[i].date)) }}
                </a>
              </div>
            </li>
          }
        </ol>
      }
    }
  </div>
  `
})
export class MockPage {
  lang = inject(LangService);
  private analytics = inject(AnalyticsService);
  letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  counts = [10, 20, 50];
  scopes: Scope[] = ['week', 'month', 'all'];

  // Setup choices.
  count = signal(20);
  scope = signal<Scope>('month');
  timed = signal(true);

  stage = signal<'setup' | 'test' | 'result'>('setup');
  loading = signal(false);
  failed = signal(false);
  picked = signal<Picked[]>([]);
  // Chosen option per question; undefined while unanswered. Can be changed until "Submit".
  picks = signal<(number | undefined)[]>([]);
  remaining = signal(0);
  elapsed = signal(0);
  timedOut = signal(false);
  private startedAt = 0;
  private timer?: ReturnType<typeof setInterval>;

  // Days in each scope, counted back from the newest quiz (not from today, so a late upload doesn't empty "last 7 days").
  private daysIn = computed<Record<Scope, typeof daySummaries>>(() => {
    const newest = daySummaries[0]?.date;
    if (!newest) return { week: [], month: [], all: [] };
    const back = (days: number) => {
      const from = new Date(`${newest}T00:00:00Z`);
      from.setUTCDate(from.getUTCDate() - days + 1);
      const cutoff = from.toISOString().slice(0, 10);
      return daySummaries.filter(d => d.date >= cutoff);
    };
    return { week: back(7), month: back(30), all: daySummaries };
  });
  available = computed(() => {
    const total = (scope: Scope) => this.daysIn()[scope].reduce((sum, d) => sum + d.count, 0);
    return { week: total('week'), month: total('month'), all: total('all') };
  });
  // Questions in this test: the chosen number, or fewer when the scope doesn't have that many.
  size = computed(() => Math.min(this.count(), this.available()[this.scope()]));
  minutes = computed(() => Math.ceil(this.size() * SECONDS_PER_QUESTION / 60));

  questions = computed(() => this.picked().map(p => localizeQuestion(p.question, this.lang.lang())));
  answeredCount = computed(() => this.picks().filter(p => p !== undefined).length);
  score = computed(() => this.picked().filter((p, i) => this.picks()[i] === p.question.answer).length);
  wrongCount = computed(() => this.answeredCount() - this.score());
  verdict = computed(() => {
    const share = this.score() / Math.max(1, this.picked().length);
    const t = this.lang.t();
    return share >= 0.8 ? t.verdictHigh : share >= 0.5 ? t.verdictMid : t.mockVerdictLow;
  });

  constructor() {
    const meta = inject(MetaService);
    effect(() => {
      const t = this.lang.t();
      meta.setMetaTags(t.mockTitle, t.mockMetaDescription, ['current affairs mock test', 'કરન્ટ અફેર્સ મોક ટેસ્ટ', 'gk mock test', 'upsc', 'gpsc', 'ssc']);
    });
    inject(DestroyRef).onDestroy(() => this.stopTimer());
    // Quick starts from the home page: /mock-test?n=20&from=month&start=1 picks those settings and,
    // with `start`, begins the test right away (in the browser only; the prerendered page shows the setup).
    const query = inject(ActivatedRoute).snapshot.queryParamMap;
    const n = Number(query.get('n'));
    if (this.counts.includes(n)) this.count.set(n);
    const from = query.get('from') as Scope;
    if (this.scopes.includes(from)) this.scope.set(from);
    if (query.has('start')) afterNextRender(() => this.start());
  }

  async start(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const days = await Promise.all(this.daysIn()[this.scope()].map(d => dayLoaders[d.date]()));
      const pool: Picked[] = days.flatMap(day => day.questions.map(question => ({ date: day.date, question })));
      this.picked.set(shuffle(pool).slice(0, this.size()));
    } catch {
      // A day's file couldn't be downloaded (usually offline).
      this.failed.set(true);
      return;
    } finally {
      this.loading.set(false);
    }
    this.picks.set(this.picked().map(() => undefined));
    this.timedOut.set(false);
    this.elapsed.set(0);
    this.startedAt = Date.now();
    this.stage.set('test');
    this.stopTimer();
    if (this.timed()) {
      const limit = this.picked().length * SECONDS_PER_QUESTION;
      this.remaining.set(limit);
      // Counted from the start time, not by ticks, so a phone that pauses the tab still keeps real time.
      this.timer = setInterval(() => {
        const left = limit - Math.floor((Date.now() - this.startedAt) / 1000);
        this.remaining.set(Math.max(0, left));
        if (left <= 0) {
          this.timedOut.set(true);
          this.submit();
        }
      }, 1000);
    }
    scrollTo({ top: 0 });
  }

  pick(index: number, option: number): void {
    this.picks.update(list => list.map((p, i) => i === index ? (p === option ? undefined : option) : p));
  }

  submit(): void {
    if (this.stage() !== 'test') return;
    this.stopTimer();
    const seconds = Math.round((Date.now() - this.startedAt) / 1000);
    this.elapsed.set(this.timed() ? Math.min(seconds, this.picked().length * SECONDS_PER_QUESTION) : seconds);
    this.stage.set('result');
    this.analytics.event('mock_test_complete', {
      score: this.score(), total: this.picked().length, scope: this.scope(), timed: this.timed() ? 1 : 0, timed_out: this.timedOut() ? 1 : 0,
    });
    scrollTo({ top: 0 });
  }

  private stopTimer(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  // "10 December 2026" / "10 ડિસેમ્બર 2026".
  longDate(date: string): string {
    return formatDate(date, 'd MMMM y', this.lang.locale());
  }

  // 125 → "2:05".
  clock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  choiceClass(active: boolean): string {
    return 'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors '
      + (active ? 'bg-primary-500 border-primary-500 text-white' : 'border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-primary-500');
  }

  testOptionClass(chosen: boolean): string {
    const base = 'w-full rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ';
    return base + (chosen
      ? 'border-primary-500 bg-primary-50 text-gray-900 dark:bg-gray-800 dark:text-white ring-1 ring-primary-500'
      : 'border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-gray-800');
  }

  resultOptionClass(index: number, option: number): string {
    const base = 'w-full rounded-lg border px-3 py-2.5 text-left text-sm ';
    if (option === this.picked()[index].question.answer) return base + 'border-green-600 bg-green-50 text-green-900 dark:bg-green-900/30 dark:text-green-200';
    if (option === this.picks()[index]) return base + 'border-red-600 bg-red-50 text-red-900 dark:bg-red-900/30 dark:text-red-200';
    return base + 'border-gray-200 dark:border-gray-800 text-gray-400 dark:text-gray-500';
  }

  resultText(index: number): string {
    const q = this.questions()[index];
    const t = this.lang.t();
    const correct = `${this.letters[q.answer]}. ${q.options[q.answer]}`;
    const picked = this.picks()[index];
    if (picked === undefined) return t.mockSkipped(correct);
    return picked === q.answer ? t.correct : t.notQuite(correct);
  }

  resultClass(index: number): string {
    const picked = this.picks()[index];
    if (picked === undefined) return 'text-gray-900 dark:text-white';
    return picked === this.picked()[index].question.answer ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400';
  }
}

// Fisher–Yates shuffle of a copy.
function shuffle<T>(items: T[]): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
