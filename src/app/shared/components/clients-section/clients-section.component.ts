import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  runInInjectionContext,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import Swiper from 'swiper';
import { Autoplay } from 'swiper/modules';
import { LanguageService } from '../../../core/i18n/language.service';
import { DividerComponent } from '../divider/divider.component';
import { SliderArrowsComponent } from '../slider-arrows/slider-arrows.component';
import { ClientLogo } from './clients-section.config';

const MARQUEE_SPEED = 8000;
const STEP_SPEED = 400;
const RESUME_DELAY = 800;

@Component({
  selector: 'ct-clients-section',
  standalone: true,
  imports: [DividerComponent, SliderArrowsComponent],
  templateUrl: './clients-section.component.html',
  styleUrl: './clients-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientsSectionComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService);
  private readonly swiperRoot =
    viewChild.required<ElementRef<HTMLElement>>('swiperRoot');

  private swiper: Swiper | undefined;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private manualPause = false;
  private ignoreTransitionEnd = false;

  readonly logos = input<ClientLogo[]>([]);
  readonly label = input('');
  readonly title = input('');

  readonly canPrev = signal(false);
  readonly canNext = signal(false);

  constructor() {
    afterNextRender(() => {
      this.mountSwiper();

      runInInjectionContext(this.injector, () => {
        effect(() => {
          const dir = this.language.isRtl() ? 'rtl' : 'ltr';
          untracked(() => this.applyDirection(dir));
        });

        effect(() => {
          this.logos();
          untracked(() => this.refreshSwiper());
        });
      });

      this.destroyRef.onDestroy(() => {
        this.clearResumeTimer();
        this.destroySwiper();
      });
    });
  }

  prev(): void {
    if (!this.canPrev()) {
      return;
    }

    this.step(-1);
  }

  next(): void {
    if (!this.canNext()) {
      return;
    }

    this.step(1);
  }

  private applyDirection(dir: 'rtl' | 'ltr'): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      return;
    }

    swiper.changeLanguageDirection(dir);
    swiper.update();
    this.syncNavState();
  }

  private refreshSwiper(): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      return;
    }

    queueMicrotask(() => {
      if (!this.swiper || this.swiper.destroyed) {
        return;
      }

      this.swiper.update();
      this.syncNavState();
    });
  }

  private destroySwiper(): void {
    this.swiper?.destroy(true, true);
    this.swiper = undefined;
  }

  private mountSwiper(): void {
    const host = this.swiperRoot().nativeElement;

    host.setAttribute('dir', this.language.isRtl() ? 'rtl' : 'ltr');

    this.swiper = new Swiper(host, {
      modules: [Autoplay],
      slidesPerView: 5,
      spaceBetween: 30,
      rewind: true,
      speed: MARQUEE_SPEED,
      grabCursor: true,
      autoplay: {
        delay: 0,
        disableOnInteraction: false,
      },
      breakpoints: {
        0: { slidesPerView: 2, spaceBetween: 16 },
        576: { slidesPerView: 2, spaceBetween: 20 },
        768: { slidesPerView: 3, spaceBetween: 24 },
        992: { slidesPerView: 5, spaceBetween: 30 },
      },
      on: {
        init: () => this.syncNavState(),
        slideChange: () => this.syncNavState(),
        resize: () => this.syncNavState(),
        breakpoint: () => this.syncNavState(),
        transitionEnd: () => this.onTransitionEnd(),
      },
    });

    this.syncNavState();
  }

  private syncNavState(): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      this.canPrev.set(false);
      this.canNext.set(false);
      return;
    }

    const canSlide = this.canSlide(swiper);
    this.canPrev.set(canSlide);
    this.canNext.set(canSlide);

    if (!canSlide) {
      this.clearResumeTimer();
      this.manualPause = false;
      swiper.autoplay?.stop();
      return;
    }

    if (!this.manualPause && !swiper.autoplay?.running) {
      swiper.params.speed = MARQUEE_SPEED;
      swiper.autoplay?.start();
    }
  }

  private canSlide(swiper: Swiper): boolean {
    return swiper.slides.length > this.slidesPerView(swiper);
  }

  private slidesPerView(swiper: Swiper): number {
    const value = swiper.params.slidesPerView;
    return typeof value === 'number' ? value : 1;
  }

  private step(direction: 1 | -1): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed || !this.canSlide(swiper)) {
      return;
    }

    this.clearResumeTimer();
    this.manualPause = true;
    swiper.autoplay?.stop();
    this.releaseCurrentTransition(swiper);
    swiper.params.speed = STEP_SPEED;

    const count = swiper.slides.length;
    let target = swiper.activeIndex + direction;
    if (target >= count) {
      target = 0;
    }
    if (target < 0) {
      target = count - 1;
    }

    const moved = swiper.slideTo(target, STEP_SPEED);
    if (!moved) {
      this.scheduleResume();
    }
  }

  private releaseCurrentTransition(swiper: Swiper): void {
    if (!swiper.animating) {
      return;
    }

    this.ignoreTransitionEnd = true;
    swiper.wrapperEl.style.transitionDuration = '0ms';
    swiper.setTranslate(swiper.getTranslate());
    swiper.animating = false;
    this.ignoreTransitionEnd = false;
  }

  private onTransitionEnd(): void {
    if (this.ignoreTransitionEnd || !this.manualPause || this.swiper?.animating) {
      return;
    }

    this.scheduleResume();
  }

  private scheduleResume(): void {
    this.clearResumeTimer();
    this.resumeTimer = setTimeout(() => {
      this.resumeTimer = null;
      this.manualPause = false;

      const swiper = this.swiper;
      if (!swiper || swiper.destroyed) {
        return;
      }

      swiper.params.speed = MARQUEE_SPEED;
      swiper.autoplay?.start();
    }, RESUME_DELAY);
  }

  private clearResumeTimer(): void {
    if (this.resumeTimer === null) {
      return;
    }

    clearTimeout(this.resumeTimer);
    this.resumeTimer = null;
  }
}
