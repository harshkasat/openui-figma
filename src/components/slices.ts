import type { DefinedWidgetComponent } from "../core/ComponentRegistry";
import { chartComponents } from "./charts";
import { contentComponents } from "./content";
import { extraComponents } from "./extra";

/**
 * Components from the other folders (charts, content, extra). They are registered after the base
 * components, so a component defined in both places uses the slice's version.
 */
export const sliceComponents: DefinedWidgetComponent<any>[] = [
  ...contentComponents,
  ...chartComponents,
  ...extraComponents,
];
