import { BuiltinActionType, type ActionEvent } from "@openuidev/lang-core";
import type { Conversation } from "./Conversation";

/** Carries out the actions a rendered UI fires: `@ToAssistant` and `@OpenUrl`. */
export class ActionRouter {
  constructor(private readonly conversation: Conversation) {}

  handle = (event: ActionEvent): void | Promise<void> => {
    switch (event.type) {
      case BuiltinActionType.ContinueConversation:
        return this.conversation.send(event.humanFriendlyMessage, {
          context: event.params.context,
          formState: event.formState,
        });
      case BuiltinActionType.OpenUrl:
        figma.openExternal(String(event.params.url));
        return;
      default:
        console.warn(`[openui-figma] No handler for action "${event.type}"`);
    }
  };
}
