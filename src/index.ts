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
export { ActionRouter } from "./widget/ActionRouter";
export { Conversation, type ConversationState } from "./widget/Conversation";
export { action } from "@openuidev/lang-core";
export { reactive } from "@openuidev/lang-core/runtime";
