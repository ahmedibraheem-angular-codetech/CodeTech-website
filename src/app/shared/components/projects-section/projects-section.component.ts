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
import { AutoplayOptions } from 'swiper/types';
import { LanguageService } from '../../../core/i18n/language.service';
import { DividerComponent } from '../divider/divider.component';
import { ProjectCardComponent } from '../project-card/project-card.component';
import { ProjectCardData } from '../project-card/project-card.model';
import { CardSkeletonComponent } from '../skeleton/card-skeleton.component';
import { SliderArrowsComponent } from '../slider-arrows/slider-arrows.component';

const MAX_SLIDES_PER_VIEW = 2.5;

@Component({
  selector: 'ct-projects-section',
  standalone: true,
  imports: [CardSkeletonComponent, DividerComponent, ProjectCardComponent, SliderArrowsComponent],
  templateUrl: './projects-section.component.html',
  styleUrl: './projects-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsSectionComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService);
  private readonly swiperRoot =
    viewChild<ElementRef<HTMLElement>>('swiperRoot');

  private swiper: Swiper | undefined;

  readonly label = input('');
  readonly title = input('');
  readonly projects = input<ProjectCardData[]>([]);
  readonly link = input('');
  readonly showTools = input(false);
  /** Shows shared project-card skeletons while the project list is still loading. */
  readonly loading = input(false);
  readonly skeletonSlots = [1, 2, 3];

  readonly canPrev = signal(false);
  readonly canNext = signal(false);
  readonly activeIndex = signal(0);

  constructor() {
    afterNextRender(() => {
      runInInjectionContext(this.injector, () => {
        effect(() => {
          const isLoading = this.loading();
          const count = this.projects().length;
          const dir = this.language.isRtl() ? 'rtl' : 'ltr';

          untracked(() => {
            this.destroySwiper();
            if (isLoading || count === 0) {
              return;
            }

            afterNextRender(() => this.mountSwiper(dir, count), {
              injector: this.injector,
            });
          });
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

  private destroySwiper(): void {
    if (this.swiper && !this.swiper.destroyed) {
      this.swiper.destroy(true, true);
    }
    this.swiper = undefined;
  }

  private mountSwiper(dir: 'rtl' | 'ltr', count: number): void {
    const host = this.swiperRoot()?.nativeElement;
    if (!host || this.swiper) {
      return;
    }

    host.setAttribute('dir', dir);
    const loop = count >= Math.ceil(MAX_SLIDES_PER_VIEW * 2);

    this.swiper = new Swiper(host, {
      modules: [Autoplay],
      slidesPerView: MAX_SLIDES_PER_VIEW,
      spaceBetween: 20,
      slidesPerGroup: 1,
      speed: 600,
      loop,
      grabCursor: true,
      autoplay: {
        delay: 3500,
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      } as AutoplayOptions,
      breakpoints: {
        0: { slidesPerView: 1, spaceBetween: 12 },
        576: { slidesPerView: 1, spaceBetween: 16 },
        768: { slidesPerView: 2, spaceBetween: 16 },
        992: { slidesPerView: MAX_SLIDES_PER_VIEW, spaceBetween: 20 },
      },
      on: {
        init: (swiper) => this.syncNavState(swiper),
        slideChange: (swiper) => this.syncNavState(swiper),
        resize: (swiper) => this.syncNavState(swiper),
        breakpoint: (swiper) => this.syncNavState(swiper),
      },
    });
  }

  private syncNavState(swiper: Swiper): void {
    this.activeIndex.set(swiper.realIndex);

    if (swiper.params.loop) {
      this.canPrev.set(true);
      this.canNext.set(true);
    } else {
      this.canPrev.set(!swiper.isBeginning);
      this.canNext.set(!swiper.isEnd);
    }
  }
}
