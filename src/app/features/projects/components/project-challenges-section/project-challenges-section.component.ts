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
import { LanguageService } from '../../../../core/i18n/language.service';
import { DividerComponent } from '../../../../shared/components/divider/divider.component';
import { SliderArrowsComponent } from '../../../../shared/components/slider-arrows/slider-arrows.component';
import { ProjectChallenge } from '../../models/projects-api.model';

const MAX_SLIDES_PER_VIEW = 3.15;

@Component({
  selector: 'ct-project-challenges-section',
  standalone: true,
  imports: [DividerComponent, SliderArrowsComponent],
  templateUrl: './project-challenges-section.component.html',
  styleUrl: './project-challenges-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectChallengesSectionComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService);
  private readonly swiperRoot = viewChild<ElementRef<HTMLElement>>('swiperRoot');

  private swiper: Swiper | undefined;

  readonly label = input('');
  readonly title = input('');
  readonly items = input.required<ProjectChallenge[]>();

  readonly canPrev = signal(false);
  readonly canNext = signal(true);

  constructor() {
    afterNextRender(() => {
      this.mountSwiper();

      runInInjectionContext(this.injector, () => {
        effect(() => {
          const dir = this.language.isRtl() ? 'rtl' : 'ltr';
          untracked(() => this.applyDirection(dir));
        });

        effect(() => {
          this.items();
          untracked(() => this.remountSwiper());
        });
      });

      this.destroyRef.onDestroy(() => this.destroySwiper());
    });
  }

  prev(): void {
    this.swiper?.slidePrev();
  }

  next(): void {
    this.swiper?.slideNext();
  }

  private canUseLoop(slideCount: number): boolean {
    return slideCount >= Math.ceil(MAX_SLIDES_PER_VIEW * 2);
  }

  private applyDirection(dir: 'rtl' | 'ltr'): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      return;
    }

    swiper.changeLanguageDirection(dir);
    swiper.update();
    this.syncNavState();
    this.resumeAutoplay();
  }

  private remountSwiper(): void {
    queueMicrotask(() => this.mountSwiper());
  }

  private destroySwiper(): void {
    this.swiper?.destroy(true, true);
    this.swiper = undefined;
  }

  private mountSwiper(): void {
    const host = this.swiperRoot()?.nativeElement;
    if (!host) {
      return;
    }

    this.destroySwiper();

    const dir = this.language.isRtl() ? 'rtl' : 'ltr';
    const loop = this.canUseLoop(this.items().length);
    host.setAttribute('dir', dir);

    this.swiper = new Swiper(host, {
      modules: [Autoplay],
      slidesPerView: MAX_SLIDES_PER_VIEW,
      slidesPerGroup: 1,
      spaceBetween: 16,
      speed: 800,
      loop,
      grabCursor: true,
      autoplay: {
        delay: 4000,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      } as import('swiper/types').AutoplayOptions,
      breakpoints: {
        0: { slidesPerView: 1.15, spaceBetween: 12 },
        576: { slidesPerView: 1.5, spaceBetween: 16 },
        768: { slidesPerView: 2.15, spaceBetween: 16 },
        1200: { slidesPerView: MAX_SLIDES_PER_VIEW, spaceBetween: 16 },
      },
      on: {
        init: () => this.syncNavState(),
        slideChange: () => this.syncNavState(),
        resize: () => this.syncNavState(),
        breakpoint: () => this.syncNavState(),
      },
    });
  }

  private syncNavState(): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      return;
    }

    if (swiper.params.loop) {
      this.canPrev.set(true);
      this.canNext.set(true);
    } else {
      this.canPrev.set(!swiper.isBeginning);
      this.canNext.set(!swiper.isEnd);
    }

    this.resumeAutoplay();
  }

  private resumeAutoplay(): void {
    const swiper = this.swiper;
    if (!swiper || swiper.destroyed) {
      return;
    }

    if (swiper.autoplay?.running && swiper.autoplay.paused) {
      swiper.autoplay.resume();
    }
  }
}
