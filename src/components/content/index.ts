import { Callout, TextCallout } from "./Callout";
import { Icon, IconButton, IconText, Tag, TagBlock } from "./Icon";
import {
  Buttons,
  EntityList,
  FollowUpBlock,
  FollowUpItem,
  ListBlock,
  ListItem,
  SectionBlock,
  SectionItem,
  Steps,
  StepsItem,
} from "./Lists";
import { Image, ImageBlock, ImageGallery, ImageText, ImageTextLarge } from "./Media";
import {
  BoldText,
  CardHeader,
  CodeBlock,
  InlineHeader,
  MarkDownRenderer,
  Separator,
  TextContent,
} from "./Typography";

export { StandardText } from "./Typography";

/**
 * The standard library's layout and content components. Register them on a registry:
 * `createDefaultRegistry().register(...contentComponents)`.
 */
export const contentComponents = [
  CardHeader,
  InlineHeader,
  TextContent,
  MarkDownRenderer,
  CodeBlock,
  Separator,
  BoldText,
  Callout,
  TextCallout,
  Image,
  ImageBlock,
  ImageGallery,
  ImageText,
  ImageTextLarge,
  Icon,
  IconText,
  IconButton,
  Tag,
  TagBlock,
  Steps,
  StepsItem,
  ListBlock,
  ListItem,
  EntityList,
  FollowUpBlock,
  FollowUpItem,
  Buttons,
  SectionBlock,
  SectionItem,
];
