import {
  CompositeCardBlock,
  CompositeCardItem,
  ContextCardBlock,
  ContextCardItem,
  OverviewCardBlock,
  OverviewCardItem,
  SnippetCardBlock,
  SnippetCardItem,
  VisualCardBlock,
  VisualCardItem,
} from "./CardBlocks";
import { Carousel } from "./Carousel";
import { ChipItem, Chips, OptionCard, OptionCards } from "./Chips";
import { DatePicker } from "./DatePicker";
import { EditableTable } from "./EditableTable";
import { Text } from "./Text";

export {
  Carousel, ChipItem, Chips, CompositeCardBlock, CompositeCardItem, ContextCardBlock, ContextCardItem,
  DatePicker, EditableTable, OptionCard, OptionCards, OverviewCardBlock, OverviewCardItem,
  SnippetCardBlock, SnippetCardItem, Text, VisualCardBlock, VisualCardItem,
};

/**
 * The remaining components of OpenUI's standard library (`openuiLibrary`), with the same names
 * and positional props. Add them with `registry.register(...extraComponents)`.
 */
export const extraComponents = [
  Text,
  SnippetCardItem, SnippetCardBlock,
  OverviewCardItem, OverviewCardBlock,
  ContextCardItem, ContextCardBlock,
  CompositeCardItem, CompositeCardBlock,
  VisualCardItem, VisualCardBlock,
  ChipItem, Chips, OptionCard, OptionCards,
  DatePicker,
  Carousel,
  EditableTable,
];
