import { theme } from "../theme";

export interface Tone {
  fg: string;
  bg: string;
  border: string;
}

/** Status colours for tags, callouts and icon badges, next to the neutral base theme. */
export const tones: Record<string, Tone> = {
  neutral: { fg: theme.text, bg: theme.subtle, border: theme.border },
  info: { fg: "#1D4ED8", bg: "#EAF1FF", border: "#C7D9FE" },
  success: { fg: "#17803D", bg: "#E8F7EE", border: "#BFE8CD" },
  warning: { fg: "#A15C07", bg: "#FFF4DC", border: "#F8DFA0" },
  danger: { fg: "#C0392B", bg: "#FDECEA", border: "#F6C6C0" },
};
