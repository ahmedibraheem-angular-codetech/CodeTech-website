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
import { BlogArticleCard } from '../../models/blog-api.model';
import { CompactArticleCardComponent } from '../compact-article-card/compact-article-card.component';

@Component({
  selector: 'ct-related-articles-section',
  standalone: true,
  imports: [CompactArticleCardComponent, DividerComponent, SliderArrowsComponent],
  templateUrl: './related-articles-section.component.html',
  styleUrl: './related-articles-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RelatedArticlesSectionComponent {
  private static readonly maxSlidesPerView = 3;

  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService);
  private readonly swiperRoot = viewChild<ElementRef<HTMLElement>>('swiperRoot');

  private swiper: Swiper | undefined;

  readonly label = input('');
  readonly title = input('');
  readonly articles = input.required<BlogArticleCard[]>();

  readonly canPrev = signal(true);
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
          this.articles();
          untracked(() => this.refreshSwiper());
        });
      });

      this.destroyRef.onDestroy(() => {
        this.destroySwiper();
      });
    });
  }

  prev(): void {
    this.swiper?.slidePrev();
  }

  next(): void {
    this.swiper?.slideNext();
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
    queueMicrotask(() => {
      this.destroySwiper();
      this.mountSwiper();
    });
  }

  private destroySwiper(): void {
    this.swiper?.destroy(true, true);
    this.swiper = undefined;
  }

  private canLoop(slideCount: number): boolean {
    // Swiper loop needs at least twice the largest slidesPerView.
    return slideCount >= RelatedArticlesSectionComponent.maxSlidesPerView * 2;
  }

  private mountSwiper(): void {
    const host = this.swiperRoot()?.nativeElement;
    if (!host) {
      return;
    }

    const dir = this.language.isRtl() ? 'rtl' : 'ltr';
    host.setAttribute('dir', dir);

    const slideCount = this.articles().length;
    const enableLoop = this.canLoop(slideCount);

    this.swiper = new Swiper(host, {
      modules: [Autoplay],
      slidesPerView: RelatedArticlesSectionComponent.maxSlidesPerView,
      slidesPerGroup: 1,
      spaceBetween: 16,
      speed: 600,
      loop: enableLoop,
      rewind: !enableLoop && slideCount > 1,
      grabCursor: true,
      autoplay:
        slideCount > 1
          ? ({
              delay: 5000,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            } as import('swiper/types').AutoplayOptions)
          : false,
      breakpoints: {
        0: { slidesPerView: 1, spaceBetween: 16 },
        768: { slidesPerView: 2, spaceBetween: 16 },
        1200: { slidesPerView: RelatedArticlesSectionComponent.maxSlidesPerView, spaceBetween: 16 },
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

    const slideCount = this.articles().length;
    const slidesPerView =
      typeof swiper.params.slidesPerView === 'number' ? swiper.params.slidesPerView : 1;

    if (slideCount <= slidesPerView) {
      this.canPrev.set(false);
      this.canNext.set(false);
    } else if (swiper.params.loop || swiper.params.rewind) {
      this.canPrev.set(true);
      this.canNext.set(true);
    } else {
      this.canPrev.set(!swiper.isBeginning);
      this.canNext.set(!swiper.isEnd);
    }

    if (swiper.autoplay?.running && swiper.autoplay.paused) {
      swiper.autoplay.resume();
    }
  }
}
