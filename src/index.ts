// Public API: what a widget author imports to render OpenUI Lang in their own widget.
export {
  ComponentRegistry,
  defineComponent,
  type DefinedWidgetComponent,
  type WidgetComponent,
  type WidgetLibrary,
  type WidgetRenderProps,
} from "./core/ComponentRegistry";
export { ElementScope, FormField } from "./core/ElementScope";
export { NodeMapper } from "./core/NodeMapper";
export { ProgramRuntime, type QueryData } from "./core/ProgramRuntime";
export { RenderSession, type RenderSessionOptions } from "./core/RenderSession";
export * from "./components";
export { LineBuffer } from "./stream/LineBuffer";
export { StreamBridge, type StreamHandlers } from "./stream/StreamBridge";
export type {
  StreamMeta,
  StreamRequest,
  UiToWidgetMessage,
  WidgetToUiMessage,
} from "./stream/protocol";
export { SERVER_URL } from "./config";
export { applyTokens, theme } from "./components/theme";
export { Color } from "./theme/Color";
export { FigmaFileStyles, FileTokenPicker, type FileStyles, type FileStyleSource } from "./theme/FileStyles";
export { ThemeResolver, type Theme } from "./theme/ThemeResolver";
export { DEFAULT_TOKENS, THEME_OPTIONS, THEME_PRESETS, type DesignTokens, type ThemePreset } from "./theme/tokens";
export { ActionRouter } from "./widget/ActionRouter";
export { captureJsx, isVirtualNode, type VirtualNode } from "./core/jsx";
export { CanvasInserter } from "./widget/CanvasInserter";
export { HandoffWindow } from "./widget/HandoffWindow";
export { LayerTree } from "./widget/LayerTree";
export { MENU_ACTIONS, ThemeMenu } from "./widget/ThemeMenu";
export { Conversation, type ConversationState } from "./widget/Conversation";
export { action } from "@openuidev/lang-core";
export { reactive } from "@openuidev/lang-core/runtime";
