/**
 * The shop's home page, while its owner has its sections on: the hero, the
 * studio's categories, the featured pieces, the three reasons to order and the
 * studio's story, each a slot a look may draw, in the order the owner set on
 * the studio's Look screen (the shop's order until they set one), each shown
 * or not as they said. A section with nothing to show is left out (no pieces,
 * no featured; no category with a piece in it, no categories; no story
 * written, no story). The catalogue is at `/pieces`.
 */
import type { ComponentType } from "react";

import { sectionsShown, type HomeSection } from "../../theme/layout.ts";
import { BenefitsPoint, CategoriesPoint, FeaturedPoint, HeroPoint, StoryPoint } from "../skin/points.tsx";
import { useShop } from "../store.ts";

const POINTS: Record<HomeSection, ComponentType> = {
  hero: HeroPoint,
  categories: CategoriesPoint,
  featured: FeaturedPoint,
  benefits: BenefitsPoint,
  story: StoryPoint,
};

export function HomeScreen() {
  const order = useShop((s) => s.catalogue?.studio.home?.order);
  return (
    <div className="sh-screen sh-home">
      {sectionsShown(order).map((section) => {
        const Point = POINTS[section];
        return <Point key={section} />;
      })}
    </div>
  );
}
