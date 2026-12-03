/**
 * A legal text's blocks drawn as React elements: text nodes, lists and links,
 * never HTML from the text. Each side styles them from its own sheet, under
 * its own class; a heading of the third level inside a part is an `h3`.
 */
import type { ReactNode } from "react";

import type { Block, Inline } from "@adminiumjs/legal-kit";

function Words({ parts }: { parts: readonly Inline[] }): ReactNode {
  return parts.map((part, i) =>
    part.kind === "link" ? (
      <a key={i} href={part.href} rel="noopener noreferrer" target={part.href.startsWith("http") ? "_blank" : undefined}>
        {part.text}
      </a>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

/** The blocks of one part of a text. A heading of the first two levels here (a part's own) is drawn by the caller. */
export function LegalBlocks({ blocks }: { blocks: readonly Block[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === "heading") return <h3 key={i}>{block.text}</h3>;
        if (block.kind === "para") {
          return (
            <p key={i}>
              <Words parts={block.text} />
            </p>
          );
        }
        const items = block.items.map((item, j) => (
          <li key={j}>
            <Words parts={item} />
          </li>
        ));
        return block.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
      })}
    </>
  );
}
