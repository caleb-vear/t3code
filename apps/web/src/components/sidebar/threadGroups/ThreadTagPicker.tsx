import { parseThreadTag } from "@t3tools/client-runtime/state/thread-groups/threadGroups";
import { T, useGT, Var } from "gt-react";
import { PlusIcon } from "lucide-react";
import { useId, useState } from "react";

import { Checkbox } from "../../ui/checkbox";
import { Input } from "../../ui/input";
import { threadTagColor } from "./ThreadTagChips";

/**
 * A filterable checklist of tags with a field that also creates one: Enter checks the typed tag,
 * adding it to the list when it is new.
 */
export function ThreadTagPicker(props: {
  knownTags: ReadonlyArray<string>;
  selected: ReadonlyArray<string>;
  onToggle: (tag: string, checked: boolean) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  const gt = useGT();
  const id = useId();
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const tags = [
    ...props.knownTags,
    ...props.selected.filter((tag) => !props.knownTags.includes(tag)),
  ];
  const needle = query.trim().toLowerCase();
  const filtered = needle === "" ? tags : tags.filter((tag) => tag.toLowerCase().includes(needle));
  const typed = parseThreadTag(query);
  const canCreate = typed !== null && !tags.includes(typed);
  const commitTyped = () => {
    if (query.trim() === "") return;
    if (typed === null) {
      setError(gt`Tags are one line of up to 64 characters.`);
      return;
    }
    const existing = tags.find((tag) => tag === typed);
    if (existing === undefined || !props.selected.includes(existing)) {
      props.onToggle(typed, true);
    }
    setQuery("");
    setError(null);
  };
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <Input
        nativeInput
        id={`${id}-query`}
        type="text"
        autoFocus={props.autoFocus}
        disabled={props.disabled}
        aria-label={props.label ?? gt`Filter or add a tag`}
        placeholder={gt`Filter or add a tag…`}
        value={query}
        aria-invalid={error !== null || undefined}
        onChange={(event) => {
          setQuery(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          commitTyped();
        }}
      />
      {error ? (
        <p role="alert" className="text-xs text-destructive-foreground">
          {error}
        </p>
      ) : null}
      <ul
        aria-label={gt`Tags`}
        className="flex max-h-64 min-h-0 flex-col gap-0.5 overflow-y-auto"
        data-testid="thread-tag-picker-list"
      >
        {canCreate ? (
          <li>
            <button
              type="button"
              disabled={props.disabled}
              onClick={commitTyped}
              className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <PlusIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate">
                <T>
                  Create tag “<Var>{typed}</Var>”
                </T>
              </span>
            </button>
          </li>
        ) : null}
        {filtered.map((tag) => {
          const checked = props.selected.includes(tag);
          return (
            <li key={tag}>
              <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-accent">
                <Checkbox
                  checked={checked}
                  disabled={props.disabled}
                  onCheckedChange={(next) => props.onToggle(tag, next === true)}
                />
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: threadTagColor(tag) }}
                />
                <span className="min-w-0 truncate">{tag}</span>
              </label>
            </li>
          );
        })}
        {filtered.length === 0 && !canCreate ? (
          <li className="px-2 py-3 text-center text-xs text-muted-foreground">
            {tags.length === 0 ? (
              <T>No tags yet. Type one and press Enter.</T>
            ) : (
              <T>No matching tags.</T>
            )}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
