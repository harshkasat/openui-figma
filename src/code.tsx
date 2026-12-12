// The demo widget: a prompt box that streams an OpenUI Lang answer and renders it live, in the
// design tokens the designer picks from the widget's toolbar.
import catalog from "../server/recordings/catalog.json";
import { SERVER_URL } from "./config";
import { applyTokens } from "./components/theme";
import { FigmaFileStyles, FileTokenPicker } from "./theme/FileStyles";
import { DEFAULT_TOKENS, type DesignTokens } from "./theme/tokens";
import { captureJsx } from "./core/jsx";
import { CanvasInserter } from "./widget/CanvasInserter";
import { Chip, chipRow, EmptyState, ErrorPanel, Header, InsertBar, WaitingPanel } from "./widget/chrome";
import { HandoffWindow } from "./widget/HandoffWindow";
import { LayerTree } from "./widget/LayerTree";
import { ServerStatus } from "./widget/ServerStatus";
import { MENU_ACTIONS, ThemeMenu } from "./widget/ThemeMenu";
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
const { AutoLayout, Input, useEffect, usePropertyMenu, useSyncedState, useWidgetNodeId, waitForTask } = widget;

/** Chips that start a new UI: one per recording in the server's catalog. */
const EXAMPLES = catalog.recordings.map(({ id, label, prompt }) => ({ id, label, prompt }));
/** A stream with no new line for this long belongs to a client that has gone away. */
const STALE_STREAM_MS = 20_000;
/** What the Remix chip asks the model, as a follow-up on the UI on screen. */
const REMIX_PROMPT =
  "Remix this: keep all the content, data and behaviour, but show it in a clearly different layout.";
const WAITING_MESSAGE = "Asking the model… this can take up to a minute";

const registry = createDefaultRegistry();
const handoff = new HandoffWindow(__html__);
// There is one iframe: a stream that starts takes it over from an open Handoff window.
const bridge = new StreamBridge(__html__, () => handoff.dismiss());
const themeMenu = new ThemeMenu();
const fileStyles = new FigmaFileStyles();
const tokenPicker = new FileTokenPicker();
const serverStatus = new ServerStatus(`${SERVER_URL}/status`);
const inserter = new CanvasInserter();
/** Real frames exist only in Figma design files: elsewhere Insert on canvas is not offered. */
const CAN_INSERT = CanvasInserter.supported;
const WIDTH = 440;
/** The server is asked once per run of this sandbox whether it has a live model. */
let statusAsked = false;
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
  const [serverLive, setServerLive] = useSyncedState("serverLive", false);
  const [error, setError] = useSyncedState("error", "");
  // The design tokens: synced, so a restyle from the toolbar reaches everyone in the file.
  const [tokens, setTokens] = useSyncedState<DesignTokens>("tokens", DEFAULT_TOKENS);
  // State of the program on screen: $variables and form fields, UI state outside the program
  // (open tab, open dropdown, form errors), and Query / Mutation results.
  const [programId, setProgramId] = useSyncedState("programId", 0);
  const [uiState, setUiState] = useSyncedState<Record<string, unknown>>("uiState", {});
  const [viewState, setViewState] = useSyncedState<Record<string, unknown>>("viewState", {});
  const [queryData, setQueryData] = useSyncedState<QueryData>("queryData", { refs: {}, loading: false });

  // Resolved once, before anything is drawn: every component below reads the resulting theme.
  const theme = applyTokens(tokens);

  const widgetId = useWidgetNodeId();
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
    runtime: ProgramRuntime.keep(widgetId, String(programId), registry.library),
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
  const hasUi = source.trim() !== "";

  /** Toolbar action: take accent, neutral and font from this file's own styles. */
  const adoptFileStyles = async () => {
    const picked = tokenPicker.pick(await fileStyles.read());
    if (!picked) {
      figma.notify("This file has no local colour or text styles to use yet. Pick a theme from the toolbar instead.");
      return;
    }
    setTokens({ ...tokens, ...picked.tokens });
    figma.notify(`Using this file's styles: ${picked.summary}.`);
  };
  /** Toolbar action: show the program on screen in a window, ready to copy. */
  const openHandoff = () => {
    if (!source.trim()) return void figma.notify("Nothing to hand off yet: generate a UI first.");
    if (bridge.busy) return void figma.notify("Wait for the answer to finish, then open Handoff.");
    return handoff.open(source);
  };
  /**
   * Put the UI on screen on the canvas as editable layers: the same render (same tokens, same
   * state: open tab, typed text, votes), captured as data, cleaned for layers and created by Figma.
   */
  const insertOnCanvas = async () => {
    if (!hasUi) return void figma.notify("Nothing to insert yet: generate a UI first.");
    if (isStreaming) return void figma.notify("Wait for the answer to finish, then insert it.");
    try {
      // Another widget in the file may have rendered with its own tokens since this render.
      applyTokens(tokens);
      const screen = captureJsx(() => (
        <AutoLayout
          name={prompt.trim().slice(0, 60) || "OpenUI screen"}
          direction="vertical"
          width={WIDTH}
          padding={16}
          cornerRadius={theme.radiusLarge + 4}
          fill={theme.canvas}
        >
          {new NodeMapper(registry, session, LayerTree.label).render(session.root)}
        </AutoLayout>
      ));
      const node = await inserter.insert(screen, widgetId);
      setError("");
      figma.notify(`Inserted "${node.name}" as editable layers.`);
    } catch (problem) {
      setError(`Insert on canvas: ${problem instanceof Error ? problem.message : String(problem)}`);
    }
  };
  const canInsert = CAN_INSERT && hasUi && !isStreaming;
  usePropertyMenu(
    [
      ...themeMenu.items(tokens),
      { itemType: "separator" },
      // Offered only when it can work: a toolbar action cannot be shown disabled.
      ...(canInsert
        ? [{ itemType: "action" as const, propertyName: MENU_ACTIONS.insert, tooltip: "Insert on canvas" }]
        : []),
      { itemType: "action", propertyName: MENU_ACTIONS.handoff, tooltip: "Handoff" },
    ],
    (event) => {
      if (event.propertyName === MENU_ACTIONS.fileStyles) return adoptFileStyles();
      if (event.propertyName === MENU_ACTIONS.insert) return insertOnCanvas();
      if (event.propertyName === MENU_ACTIONS.handoff) return openHandoff();
      setTokens(themeMenu.change(tokens, event));
    },
  );

  useEffect(() => {
    // Stay alive until running queries have returned and their results are saved.
    waitForTask(session.settled());
    // The client that was streaming closed the file: clear its "streaming" flag.
    if (isStreaming && !bridge.busy && Date.now() - streamBeat > STALE_STREAM_MS) setIsStreaming(false);
    if (!statusAsked) {
      statusAsked = true;
      // Written only when it changes: every synced write redraws the widget for everyone.
      const save = (live: boolean) => void (live !== serverLive && setServerLive(live));
      waitForTask(serverStatus.isLive().then(save));
    }
  });

  // The recorded follow-ups of the showcase demo on screen, if it is one.
  const demo = catalog.recordings.find((candidate) =>
    [candidate.prompt, ...candidate.followUps.map((followUp) => followUp.prompt)].includes(prompt),
  );
  const followUps = demo?.followUps ?? [];
  // Remix needs a model: the server said it has one, or the last answer came from one.
  const canRemix = hasUi && !isStreaming && (serverLive || answerSource === "live");
  const status = isStreaming ? (isWaiting ? "waiting…" : "streaming…") : session.isLoading ? "loading data…" : "ready";
  const badge = answerSource === "live" ? "Live" : answerSource === "replay" ? "Replay" : "";
  const programProblem = session.errors[0]?.message;

  return (
    <AutoLayout
      direction="vertical"
      spacing={12}
      padding={16}
      cornerRadius={theme.radiusLarge + 4}
      width={WIDTH}
      fill={theme.canvas}
      stroke={theme.border}
      effect={theme.shadow}
    >
      <Header badge={badge} status={status} busy={isStreaming || session.isLoading} />

      <Input
        value={prompt}
        placeholder={
          hasUi
            ? "Ask for a change, e.g. make it denser, add a chart"
            : "Describe a screen, e.g. a pricing page with three plans"
        }
        onTextEditEnd={(event) => {
          const message = event.characters.trim();
          if (!message || message === prompt) return;
          // onTextEditEnd cannot return a promise, so the stream is registered explicitly.
          // With a UI on screen this is a follow-up: the server answers with a patch.
          waitForTask(conversation.send(message));
        }}
        fontSize={14}
        lineHeight={20}
        fill={theme.text}
        width="fill-parent"
        inputBehavior="wrap"
        placeholderProps={{ fill: theme.muted }}
        inputFrameProps={{
          fill: theme.surface,
          stroke: theme.borderStrong,
          cornerRadius: theme.radius + 2,
          padding: { horizontal: 14, vertical: 12 },
          effect: theme.shadow,
        }}
      />

      {/* A chip always starts a new UI, whatever is on screen, from its recording: instant, even
          when the server has a model. Typed prompts are what go to the model. */}
      {chipRow(
        hasUi ? "New" : "Try",
        EXAMPLES.map((example) => (
          <Chip
            key={example.label}
            label={example.label}
            tooltip={example.prompt}
            onClick={() => conversation.play(example.id, example.prompt)}
          />
        )),
      )}

      {/* A follow-up chip changes part of the UI on screen with the demo's recorded patch; Remix
          asks the model for another layout of the same content. */}
      {followUps.length > 0 || canRemix
        ? chipRow("Then", [
            ...followUps.map((followUp) => (
              <Chip
                key={followUp.id}
                label={followUp.label}
                tooltip={followUp.prompt}
                onClick={() => conversation.play(`${demo?.id}/${followUp.id}`, followUp.prompt)}
              />
            )),
            canRemix ? (
              <Chip
                key="remix"
                label="Remix"
                emphasis={true}
                tooltip="Ask the model for another layout of the same content"
                onClick={() => conversation.send(REMIX_PROMPT)}
              />
            ) : null,
          ])
        : null}

      {isStreaming && isWaiting ? <WaitingPanel message={WAITING_MESSAGE} firstAnswer={!hasUi} /> : null}
      {!hasUi && !isStreaming && !error ? <EmptyState /> : null}

      {mapper.render(session.root)}

      {CAN_INSERT && hasUi ? <InsertBar enabled={canInsert} onClick={insertOnCanvas} /> : null}

      {error.startsWith("Insert on canvas") ? (
        <ErrorPanel title="Nothing was added to the canvas" message={error} />
      ) : error ? (
        <ErrorPanel
          title="That request did not go through"
          message={error}
          hint="The UI on screen is unchanged. Check that the server is running, then try again."
        />
      ) : programProblem ? (
        <ErrorPanel title="Part of this program could not be drawn" message={programProblem} />
      ) : null}
    </AutoLayout>
  );
}

widget.register(Widget);
