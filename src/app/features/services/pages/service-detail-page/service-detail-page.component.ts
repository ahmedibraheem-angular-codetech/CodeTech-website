import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { bindResolvedPage } from '../../../../core/routing/bind-resolved-page';
import { FaqSectionComponent } from '../../../../shared/components/faq-section/faq-section.component';
import { FeaturesSectionComponent } from '../../../../shared/components/features-section/features-section.component';
import { IndustriesSectionComponent } from '../../../../shared/components/industries-section/industries-section.component';
import { JourneySectionComponent } from '../../../../shared/components/journey-section/journey-section.component';
import { JourneyCard } from '../../../../shared/components/journey-section/journey-section.model';
import { PageHeroComponent } from '../../../../shared/components/page-hero/page-hero.component';
import { PageErrorStateComponent } from '../../../../shared/components/page-state/page-error-state.component';
import { ProjectsSectionComponent } from '../../../../shared/components/projects-section/projects-section.component';
import { SkeletonComponent } from '../../../../shared/components/skeleton/skeleton.component';
import { SolutionsSectionComponent } from '../../components/solutions-section/solutions-section.component';
import { WhyNeededSectionComponent } from '../../components/why-needed-section/why-needed-section.component';
import { ServiceDetail, ServiceStage } from '../../models/services-api.model';
import { ServicesService } from '../../services/services.service';

@Component({
  selector: 'ct-service-detail-page',
  standalone: true,
  imports: [
    FaqSectionComponent,
    FeaturesSectionComponent,
    IndustriesSectionComponent,
    PageErrorStateComponent,
    PageHeroComponent,
    JourneySectionComponent,
    ProjectsSectionComponent,
    RouterLink,
    SkeletonComponent,
    SolutionsSectionComponent,
    TranslatePipe,
    WhyNeededSectionComponent,
  ],
  templateUrl: './service-detail-page.component.html',
  styleUrl: './service-detail-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceDetailPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly servicesService = inject(ServicesService);
  private readonly resolved = bindResolvedPage<ServiceDetail>(() =>
    this.servicesService.getServiceBySlug(this.route.snapshot.paramMap.get('slug') ?? ''),
  );

  readonly status = this.resolved.status;
  readonly service = this.resolved.page;
  readonly journeyCards = computed(() => this.mapStagesToJourneyCards(this.service()?.stages ?? []));

  retry(): void {
    this.resolved.retry();
  }

  goToContact(): void {
    void this.router.navigateByUrl('/contact-us#contact-form');
  }

  private mapStagesToJourneyCards(stages: ServiceStage[]): JourneyCard[] {
    if (stages.length === 6) {
      return [
        this.textCard(stages[0], 0),
        this.imageCard(stages[0], 'stage-1-image'),
        this.hybridOrTextCard(stages[2], 2),
        this.imageCard(stages[4], 'stage-5-image'),
        this.textCard(stages[5], 5),
        this.imageCard(stages[1], 'stage-2-image'),
        this.textCard(stages[1], 1),
        this.hybridOrTextCard(stages[3], 3),
        this.textCard(stages[4], 4),
        this.imageCard(stages[5], 'stage-6-image'),
      ].filter((card): card is JourneyCard => card !== null);
    }

    const cards: JourneyCard[] = [];

    stages.forEach((stage, index) => {
      const useHybrid = (index === 2 || index === 5) && Boolean(this.stageImageUrl(stage));
      const card = useHybrid ? this.hybridCard(stage, index) : this.textCard(stage, index);
      if (card) {
        cards.push(card);
      }

      const insertImage =
        Boolean(this.stageImageUrl(stage)) &&
        (index === 0 || index === 3 || index === stages.length - 1);

      if (insertImage) {
        const imageCard = this.imageCard(stage, `stage-${stage.id}-image`);
        if (imageCard) {
          cards.push(imageCard);
        }
      }
    });

    return cards;
  }

  private textCard(stage: ServiceStage | undefined, index: number): JourneyCard | null {
    if (!stage) {
      return null;
    }

    return {
      id: String(stage.id),
      type: 'text',
      number: this.stageNumber(index),
      title: stage.title,
      description: stage.short_description,
    };
  }

  private hybridOrTextCard(stage: ServiceStage | undefined, index: number): JourneyCard | null {
    if (!stage) {
      return null;
    }

    return this.stageImageUrl(stage) ? this.hybridCard(stage, index) : this.textCard(stage, index);
  }

  private hybridCard(stage: ServiceStage, index: number): JourneyCard {
    return {
      id: String(stage.id),
      type: 'hybrid',
      number: this.stageNumber(index),
      title: stage.title,
      description: stage.short_description,
      imageSrc: this.stageImageUrl(stage),
      imageAlt: stage.title,
    };
  }

  private imageCard(stage: ServiceStage | undefined, id: string): JourneyCard | null {
    const imageSrc = this.stageImageUrl(stage);
    if (!stage || !imageSrc) {
      return null;
    }

    return {
      id,
      type: 'image',
      imageSrc,
      imageAlt: stage.title,
    };
  }

  private stageImageUrl(stage: ServiceStage | undefined): string {
    return stage?.image?.url ?? '';
  }

  private stageNumber(index: number): string {
    return String(index + 1).padStart(2, '0');
  }
}
