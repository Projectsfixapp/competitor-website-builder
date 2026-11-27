import type { Block, SitePage } from "../../../shared/siteModel";
import { type BlockCtx, type RenderCtx, sectionIdFor } from "./context";
import { renderContact } from "./contact";
import { renderCta } from "./cta";
import { renderFaq } from "./faq";
import { renderFeatures } from "./features";
import { renderHero } from "./hero";
import { renderScrollStory } from "./scrollStory";
import { renderStats } from "./stats";
import { renderSteps } from "./steps";
import { renderTestimonials } from "./testimonials";
import { renderTextMedia } from "./textMedia";

export function hasLeadingHero(page: SitePage): boolean {
  return page.blocks[0]?.type === "hero";
}

export function renderBlock(block: Block, ctx: RenderCtx, index: number): string {
  const bctx: BlockCtx = {
    ...ctx,
    index,
    sectionId: sectionIdFor(ctx.page, index),
    headingId: `h-${index + 1}`,
    isLeadingHero: index === 0 && block.type === "hero",
  };
  switch (block.type) {
    case "hero":
      return renderHero(block, bctx);
    case "features":
      return renderFeatures(block, bctx);
    case "textMedia":
      return renderTextMedia(block, bctx);
    case "steps":
      return renderSteps(block, bctx);
    case "faq":
      return renderFaq(block, bctx);
    case "cta":
      return renderCta(block, bctx);
    case "contact":
      return renderContact(block, bctx);
    case "stats":
      return renderStats(block, bctx);
    case "testimonials":
      return renderTestimonials(block, bctx);
    case "scrollStory":
      return renderScrollStory(block, bctx);
    default: {
      const exhaustive: never = block;
      throw new Error(`Unbekannter Block-Typ: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export function renderBlocks(ctx: RenderCtx): string {
  return ctx.page.blocks.map((b, i) => renderBlock(b, ctx, i)).join("\n");
}
