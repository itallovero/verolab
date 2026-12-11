import { Badge, Dot } from "@/components/ui/primitives";
import { POLL_STATE_LABEL, pollStateFrom } from "@/lib/format";
import type { Poll } from "@/lib/types";

export function PollBadge({ poll }: { poll: Pick<Poll, "status" | "opens_at" | "closes_at"> | null }) {
  if (!poll) return null;
  const state = pollStateFrom(poll.status, poll.opens_at, poll.closes_at);
  if (state === "draft") return <Badge tone="neutral">Votação em breve</Badge>;
  const tone = state === "open" ? "success" : state === "scheduled" ? "blue" : state === "cancelled" ? "danger" : "neutral";
  return (
    <Badge tone={tone}>
      {state === "open" && <Dot tone="success" pulse />}
      {POLL_STATE_LABEL[state]}
    </Badge>
  );
}
