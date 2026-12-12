// The demo widget: a prompt box that streams an OpenUI Lang answer and renders it live.
import catalog from "../server/recordings/catalog.json";
import { SERVER_URL } from "./config";
import { theme } from "./components/theme";
import {
  ActionRouter,
  Conversation,
  NodeMapper,
  ProgramRuntime,
  RenderSession,
  StreamBridge,
  createDefaultRegistry,
  type QueryData,
} from "./index";

const { widget } = figma;
const { AutoLayout, Input, Text, useEffect, useSyncedState, useWidgetNodeId, waitForTask } = widget;

/** Chips that start a new UI: one per recording in the server's catalog. */
const EXAMPLES = catalog.recordings.map(({ id, label, prompt }) => ({ id, label, prompt }));

function Chip(props: { key?: string; label: string; onClick: () => Promise<void> }) {
  return (
    <AutoLayout
      padding={{ horizontal: 10, vertical: 4 }}
      cornerRadius={12}
      fill={theme.subtle}
      hoverStyle={{ fill: theme.subtleHover }}
      onClick={props.onClick}
    >
      <Text fontSize={11} fill={theme.text}>
        {props.label}
      </Text>
    </AutoLayout>
  );
}
/** A stream with no new line for this long belongs to a client that has gone away. */
const STALE_STREAM_MS = 20_000;

const registry = createDefaultRegistry();
const bridge = new StreamBridge(__html__);
const toJson = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

function Widget() {
  // Everything the widget draws comes from these synced values, so every collaborator sees the
  // same UI. `source` grows by whole lines while an answer streams.
  const [prompt, setPrompt] = useSyncedState("prompt", "");
  const [source, setSource] = useSyncedState("source", "");
  const [isStreaming, setIsStreaming] = useSyncedState("isStreaming", false);
  const [isWaiting, setIsWaiting] = useSyncedState("isWaiting", false);
  const [streamBeat, setStreamBeat] = useSyncedState("streamBeat", 0);
  const [answerSource, setAnswerSource] = useSyncedState("answerSource", "");
  const [error, setError] = useSyncedState("error", "");
  // State of the program on screen: $variables and form fields, UI state outside the program
  // (open tab, open dropdown, form errors), and Query / Mutation results.
  const [programId, setProgramId] = useSyncedState("programId", 0);
  const [uiState, setUiState] = useSyncedState<Record<string, unknown>>("uiState", {});
  const [viewState, setViewState] = useSyncedState<Record<string, unknown>>("viewState", {});
  const [queryData, setQueryData] = useSyncedState<QueryData>("queryData", { refs: {}, loading: false });

  const conversation = new Conversation(bridge, `${SERVER_URL}/chat`, {
    source,
    prompt,
    setPrompt,
    setSource,
    setIsStreaming,
    setIsWaiting,
    setStreamBeat,
    setError,
    setAnswerSource,
    startProgram: () => {
      setProgramId(programId + 1);
      setUiState({});
      setViewState({});
      setQueryData({ refs: {}, loading: false });
    },
  });
  const session = new RenderSession({
    library: registry.library,
    // One lang-core runtime per program, so running queries survive re-renders.
    runtime: ProgramRuntime.keep(useWidgetNodeId(), String(programId), registry.library),
    source,
    isStreaming,
    state: uiState,
    onStateUpdate: (state) => setUiState(toJson(state)),
    viewState,
    onViewStateUpdate: (next) => setViewState(toJson(next)),
    queryData,
    onQueryDataUpdate: setQueryData,
    onAction: new ActionRouter(conversation).handle,
  });
  const mapper = new NodeMapper(registry, session);
  const problem = error || session.errors[0]?.message;

  useEffect(() => {
    // Stay alive until running queries have returned and their results are saved.
    waitForTask(session.settled());
    // The client that was streaming closed the file: clear its "streaming" flag.
    if (isStreaming && !bridge.busy && Date.now() - streamBeat > STALE_STREAM_MS) setIsStreaming(false);
  });

  // The recorded follow-ups of the showcase demo on screen, if it is one.
  const demo = catalog.recordings.find((candidate) =>
    [candidate.prompt, ...candidate.followUps.map((followUp) => followUp.prompt)].includes(prompt),
  );
  const followUps = demo?.followUps ?? [];
  // A model can take a minute before its first line: say so instead of looking stuck.
  const streamingStatus = isWaiting ? "Asking the model… this can take up to a minute" : "streaming…";
  const status = isStreaming ? streamingStatus : session.isLoading ? "loading data…" : "ready";
  const badge = answerSource === "live" ? "Live" : answerSource === "replay" ? "Replay" : "";

  return (
    <AutoLayout
      direction="vertical"
      spacing={12}
      padding={16}
      cornerRadius={16}
      width={440}
      fill="#F6F6F8"
      stroke={theme.border}
    >
      <AutoLayout width="fill-parent" spacing={8} verticalAlignItems="center">
        <Text fontSize={13} fontWeight={700} fill={theme.text}>
          OpenUI
        </Text>
        {badge ? (
          <AutoLayout
            padding={{ horizontal: 6, vertical: 2 }}
            cornerRadius={6}
            fill={badge === "Live" ? "#E3F6EA" : theme.subtle}
            tooltip={badge === "Live" ? "Generated by a model" : "A recorded answer"}
          >
            <Text fontSize={10} fontWeight={700} fill={theme.text}>
              {badge}
            </Text>
          </AutoLayout>
        ) : null}
        <Text fontSize={11} fill={theme.muted} width="fill-parent" horizontalAlignText="right">
          {status}
        </Text>
      </AutoLayout>

      <Input
        value={prompt}
        placeholder={source ? "Ask for a change, then press Enter" : "Ask for a UI, then press Enter"}
        onTextEditEnd={(event) => {
          const message = event.characters.trim();
          if (!message || message === prompt) return;
          // onTextEditEnd cannot return a promise, so the stream is registered explicitly.
          // With a UI on screen this is a follow-up: the server answers with a patch.
          waitForTask(conversation.send(message));
        }}
        fontSize={14}
        fill={theme.text}
        width="fill-parent"
        inputBehavior="truncate"
        inputFrameProps={{
          fill: theme.surface,
          stroke: theme.border,
          cornerRadius: theme.radius,
          padding: { horizontal: 10, vertical: 8 },
        }}
      />

      <AutoLayout spacing={6} verticalAlignItems="center" wrap={true} width="fill-parent">
        <Text fontSize={11} fill={theme.muted}>
          New:
        </Text>
        {/* A chip always starts a new UI, whatever is on screen, from its recording: instant,
            even when the server has a model. Typed prompts are what go to the model. */}
        {EXAMPLES.map((example) => (
          <Chip
            key={example.label}
            label={example.label}
            onClick={() => conversation.play(example.id, example.prompt)}
          />
        ))}
      </AutoLayout>

      {followUps.length > 0 ? (
        <AutoLayout spacing={6} verticalAlignItems="center" wrap={true} width="fill-parent">
          <Text fontSize={11} fill={theme.muted}>
            Then:
          </Text>
          {/* A follow-up chip changes part of the UI on screen with the demo's recorded patch. */}
          {followUps.map((followUp) => (
            <Chip
              key={followUp.id}
              label={followUp.label}
              onClick={() => conversation.play(`${demo?.id}/${followUp.id}`, followUp.prompt)}
            />
          ))}
        </AutoLayout>
      ) : null}

      {mapper.render(session.root)}

      {problem ? (
        <Text fontSize={11} fill="#C0392B" width="fill-parent">
          {problem}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

widget.register(Widget);
