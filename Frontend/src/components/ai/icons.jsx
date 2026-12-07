// Icon set — thin-stroke Lucide icons matching the design system.
import {
  Sparkles,
  Bot,
  Send,
  X,
  BookOpen,
  Trash2,
} from "lucide-react";

export function SparklesIcon({ size = 18 }) {
  return <Sparkles size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function BotIcon({ size = 18 }) {
  return <Bot size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function SendIcon({ size = 16 }) {
  return <Send size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function CloseIcon({ size = 16 }) {
  return <X size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function BookIcon({ size = 18 }) {
  return <BookOpen size={size} strokeWidth={1.75} aria-hidden="true" />;
}

export function ClearIcon({ size = 14 }) {
  return <Trash2 size={size} strokeWidth={1.75} aria-hidden="true" />;
}
