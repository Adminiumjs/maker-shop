/**
 * The shop's home page, while its owner has its sections on: the hero, the
 * studio's categories, the featured pieces, the three reasons to order and the studio's story, each a
 * slot a look may draw. A section with nothing to show is left out (no pieces,
 * no featured; no category with a piece in it, no categories; no story
 * written, no story). The catalogue is at `/pieces`.
 */
import { BenefitsPoint, CategoriesPoint, FeaturedPoint, HeroPoint, StoryPoint } from "../skin/points.tsx";

export function HomeScreen() {
  return (
    <div className="sh-screen sh-home">
      <HeroPoint />
      <CategoriesPoint />
      <FeaturedPoint />
      <BenefitsPoint />
      <StoryPoint />
    </div>
  );
}
