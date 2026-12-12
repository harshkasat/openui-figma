import type { ActionPlan } from "@openuidev/lang-core";
import type { ElementScope } from "../../core/ElementScope";
import { PropReader } from "../content/PropReader";
import { theme } from "../theme";
import { CardAction } from "./CardAction";
import { pageOf, pager } from "./Pager";

const { AutoLayout } = figma.widget;

/** One card of a block: what it shows, and what a click on it tells the assistant. */
export interface CardSpec {
  content: FigmaDeclarativeNode;
  /** The human-readable label of the click, e.g. the card's title. */
  label: string;
  /** Item details added to the block's action (itemIndex is added here). */
  context: Record<string, unknown>;
  tinted?: boolean;
}

/**
 * The part every card block shares: the block props (`layout`, `action`, `gap`), cards laid out
 * `columns` per row, and the click that runs the shared action with the clicked item's details.
 * `layout: "carousel"` shows one row at a time with previous / next, since widgets cannot scroll.
 */
export class CardBlockView {
  private readonly block: PropReader;

  constructor(
    private readonly ui: ElementScope,
    blockProps: unknown,
    private readonly columns = 2,
  ) {
    this.block = new PropReader(blockProps);
  }

  render(cards: CardSpec[]): FigmaDeclarativeNode {
    if (cards.length === 0) return null;
    const gap = this.gap;
    const rows: FigmaDeclarativeNode[][] = [];
    cards.forEach((card, index) => {
      if (index % this.columns === 0) rows.push([]);
      rows[rows.length - 1].push(this.card(card, index));
    });
    const row = (cells: FigmaDeclarativeNode[], key: number) => (
      <AutoLayout key={key} spacing={gap} width="fill-parent">
        {cells}
        {/* An incomplete last row keeps its cards at column width. */}
        {Array.from({ length: this.columns - cells.length }, (_, i) => (
          <AutoLayout key={`empty${i}`} width="fill-parent" height={1} />
        ))}
      </AutoLayout>
    );
    if (this.block.text("layout") === "carousel" && rows.length > 1) {
      const [stored, setPage] = this.ui.viewState("page", 0);
      const page = pageOf(stored, rows.length);
      return (
        <AutoLayout direction="vertical" spacing={8} width="fill-parent">
          {row(rows[page], page)}
          {pager(
            `${page + 1} / ${rows.length}`,
            page > 0 ? () => setPage(page - 1) : null,
            page < rows.length - 1 ? () => setPage(page + 1) : null,
          )}
        </AutoLayout>
      );
    }
    return (
      <AutoLayout direction="vertical" spacing={gap} width="fill-parent">
        {rows.map(row)}
      </AutoLayout>
    );
  }

  private card(card: CardSpec, index: number): FigmaDeclarativeNode {
    const action = this.block.value("action") as ActionPlan | undefined;
    const clickable = Boolean(action) && !this.ui.isStreaming;
    return (
      <AutoLayout
        key={index}
        direction="vertical"
        spacing={8}
        padding={theme.pad - 4}
        cornerRadius={theme.radiusLarge}
        width="fill-parent"
        fill={card.tinted ? theme.subtle : theme.surface}
        stroke={theme.border}
        hoverStyle={clickable ? { stroke: theme.accent } : undefined}
        onClick={
          clickable
            ? () =>
                this.ui.triggerAction(
                  card.label || `Card ${index + 1}`,
                  CardAction.withItem(action as ActionPlan, { itemIndex: index, ...card.context }),
                )
            : undefined
        }
      >
        {card.content}
      </AutoLayout>
    );
  }

  /** `gap` is a pixel number or one of the spacing names (xs, s, m, l, ...). */
  private get gap(): number {
    const gap = this.block.value("gap");
    if (typeof gap === "number" && Number.isFinite(gap)) return Math.max(0, gap);
    return theme.gaps[String(gap)] ?? theme.gaps.m;
  }
}
