"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  baseKeymap,
  lift,
  setBlockType,
  toggleMark,
  wrapIn,
} from "prosemirror-commands";
import { history, redo, undo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import {
  defaultMarkdownParser,
  defaultMarkdownSerializer,
  MarkdownParser,
  schema,
} from "prosemirror-markdown";
import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from "prosemirror-schema-list";
import {
  EditorState,
  NodeSelection,
  TextSelection,
  type Command,
} from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import "prosemirror-view/style/prosemirror.css";
import { CustomSelect } from "@/components/ui/custom-select";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { ImageUpload } from "@/modules/admin/ui/primitives/admin-image";
import { Icon, type IconName } from "@/components/ui/icon";
import { Markdown } from "./markdown";
import { articleMarkdown } from "./markdown-format";

const parser = new MarkdownParser(schema, articleMarkdown, {
  ...defaultMarkdownParser.tokens,
  softbreak: { node: "hard_break" },
});
const { nodes, marks } = schema;

function inBlock(state: EditorState, type: string) {
  const { $from } = state.selection;
  for (let i = $from.depth; i > 0; i--) {
    if ($from.node(i).type.name === type) return true;
  }
  return false;
}
function hasMark(state: EditorState, type: keyof typeof marks) {
  const { from, to, empty, $from } = state.selection;
  return empty
    ? Boolean(marks[type].isInSet(state.storedMarks || $from.marks()))
    : state.doc.rangeHasMark(from, to, marks[type]);
}

export function MarkdownEditor({
  name,
  label,
  initialValue,
}: {
  name: string;
  label: string;
  initialValue: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const [state, setState] = useState<EditorState | null>(null);
  const [value, setValue] = useState(initialValue);
  const [preview, setPreview] = useState(false);
  const [insert, setInsert] = useState<"link" | "image" | null>(null);
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const labelId = useId();

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView(host.current, {
      state: EditorState.create({
        doc: parser.parse(initialValue),
        plugins: [
          history(),
          keymap({
            "Mod-b": toggleMark(marks.strong),
            "Mod-i": toggleMark(marks.em),
            "Mod-z": undo,
            "Shift-Mod-z": redo,
            "Mod-y": redo,
            Enter: splitListItem(nodes.list_item),
            "Mod-]": sinkListItem(nodes.list_item),
            "Mod-[": liftListItem(nodes.list_item),
            "Shift-Enter": (s, dispatch) => {
              if (dispatch)
                dispatch(
                  s.tr
                    .replaceSelectionWith(nodes.hard_break.create())
                    .scrollIntoView(),
                );
              return true;
            },
          }),
          keymap(baseKeymap),
        ],
      }),
      attributes: {
        class: "article-prose ad-writing-surface",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
      },
      transformPastedHTML(html) {
        const template = document.createElement("template");
        template.innerHTML = html;
        for (const el of template.content.querySelectorAll(
          "a[href], img[src]",
        )) {
          const attr = el.tagName === "A" ? "href" : "src";
          if (!isPublicImageUrl(el.getAttribute(attr) || ""))
            el.removeAttribute(attr);
        }
        return template.innerHTML;
      },
      dispatchTransaction(tr) {
        const next = editor.state.apply(tr);
        editor.updateState(next);
        setState(next);
        if (tr.docChanged)
          setValue(defaultMarkdownSerializer.serialize(next.doc));
      },
    });
    view.current = editor;
    setState(editor.state);
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [initialValue, labelId]);

  function run(command: Command) {
    if (!view.current) return;
    command(view.current.state, view.current.dispatch, view.current);
    view.current.focus();
  }
  function tool(
    label: string,
    icon: IconName,
    command: Command,
    pressed?: boolean,
    disabled = false,
  ) {
    return (
      <button
        type="button"
        className="ad-write-tool"
        title={label}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => run(command)}
      >
        <Icon name={icon} />
      </button>
    );
  }
  function openInsert(kind: "link" | "image") {
    const editor = view.current;
    if (!editor) return;
    const { doc, selection } = editor.state;
    let { from, to } = selection;
    let address = "";
    let text = "";
    if (kind === "link") {
      const { $from } = selection;
      const mark = marks.link.isInSet($from.marks());
      if (selection.empty && mark) {
        const parent = $from.parent;
        let left = $from.index();
        if (
          left === parent.childCount ||
          !mark.isInSet(parent.child(left).marks)
        )
          left--;
        let right = left + 1;
        while (left > 0 && mark.isInSet(parent.child(left - 1).marks)) left--;
        while (
          right < parent.childCount &&
          mark.isInSet(parent.child(right).marks)
        )
          right++;
        from = $from.posAtIndex(left);
        to = $from.posAtIndex(right);
        editor.dispatch(
          editor.state.tr.setSelection(TextSelection.create(doc, from, to)),
        );
      }
      text = doc.textBetween(from, to, " ");
      address = mark?.attrs.href || "";
    } else if (
      selection instanceof NodeSelection &&
      selection.node.type === nodes.image
    ) {
      address = selection.node.attrs.src;
      text = selection.node.attrs.alt || "";
    }
    setCaption(text);
    setUrl(address);
    setError("");
    setInsert(kind);
  }
  function applyInsert() {
    const editor = view.current;
    if (!editor || !insert) return;
    const address = url.trim();
    if (!isPublicImageUrl(address)) {
      setError("Nhập địa chỉ https:// hoặc đường dẫn bắt đầu bằng /.");
      return;
    }
    const { tr, selection, doc } = editor.state;
    const { from, to } = selection;
    if (insert === "image") {
      tr.replaceSelectionWith(
        nodes.image.create({ src: address, alt: caption.trim() }),
        false,
      );
    } else {
      const link = marks.link.create({ href: address });
      const text = caption.trim() || address;
      if (!selection.empty && text === doc.textBetween(from, to, " "))
        tr.addMark(from, to, link);
      else tr.replaceSelectionWith(schema.text(text, [link]), false);
    }
    editor.dispatch(tr.scrollIntoView());
    setInsert(null);
    editor.focus();
  }
  const block = state?.selection.$from.parent;
  const blockStyle =
    block?.type === nodes.heading ? String(block.attrs.level) : "p";
  return (
    <section className="ad-writing">
      <input type="hidden" name={name} value={value} />
      <div className="ad-writing-heading">
        <span id={labelId}>{label}</span>
        <button
          type="button"
          className="ad-button"
          aria-pressed={preview}
          onClick={() => {
            setPreview(!preview);
            setInsert(null);
            if (preview) requestAnimationFrame(() => view.current?.focus());
          }}
        >
          <Icon name={preview ? "edit" : "visibility"} />
          {preview ? "Tiếp tục viết" : "Xem trước"}
        </button>
      </div>
      <div className="ad-writing-frame">
        {!preview && (
          <div
            className="ad-writing-tools"
            role="group"
            aria-label="Định dạng bài viết"
          >
            <CustomSelect
              ariaLabel="Kiểu đoạn văn"
              buttonClassName="min-h-11 cursor-pointer rounded-lg px-2"
              className="w-36"
              value={blockStyle}
              onChange={(value) => {
                const level = Number(value);
                run(
                  level
                    ? setBlockType(nodes.heading, { level })
                    : setBlockType(nodes.paragraph),
                );
              }}
              options={[
                { value: "p", label: "Đoạn văn" },
                { value: "2", label: "Tiêu đề 2" },
                { value: "3", label: "Tiêu đề 3" },
                ...(Number(blockStyle) > 3
                  ? [{ value: blockStyle, label: `Tiêu đề ${blockStyle}` }]
                  : []),
              ]}
            />
            {tool(
              "In đậm",
              "format_bold",
              toggleMark(marks.strong),
              !!state && hasMark(state, "strong"),
            )}
            {tool(
              "In nghiêng",
              "format_italic",
              toggleMark(marks.em),
              !!state && hasMark(state, "em"),
            )}
            {(["bullet_list", "ordered_list"] as const).map((type) => {
              const active = !!state && inBlock(state, type);
              return (
                <span key={type}>
                  {tool(
                    type === "bullet_list"
                      ? "Danh sách dấu đầu dòng"
                      : "Danh sách đánh số",
                    type === "bullet_list"
                      ? "format_list_bulleted"
                      : "format_list_numbered",
                    active
                      ? liftListItem(nodes.list_item)
                      : wrapInList(nodes[type]),
                    active,
                  )}
                </span>
              );
            })}
            {tool(
              "Trích dẫn",
              "format_quote",
              state && inBlock(state, "blockquote")
                ? lift
                : wrapIn(nodes.blockquote),
              !!state && inBlock(state, "blockquote"),
            )}
            <button
              type="button"
              className="ad-write-tool"
              title="Chèn liên kết"
              aria-label="Chèn liên kết"
              onClick={() => openInsert("link")}
            >
              <Icon name="link" />
            </button>
            <button
              type="button"
              className="ad-write-tool"
              title="Chèn ảnh"
              aria-label="Chèn ảnh"
              onClick={() => openInsert("image")}
            >
              <Icon name="image" />
            </button>
            {tool("Hoàn tác", "undo", undo, undefined, !state || !undo(state))}
            {tool("Làm lại", "redo", redo, undefined, !state || !redo(state))}
          </div>
        )}
        {insert && (
          <div
            className="ad-writing-insert"
            role="group"
            aria-label={
              insert === "image" ? "Thông tin ảnh" : "Thông tin liên kết"
            }
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setInsert(null);
                view.current?.focus();
              }
              if (
                e.key === "Enter" &&
                e.target instanceof HTMLInputElement &&
                e.target.type !== "file"
              ) {
                e.preventDefault();
                applyInsert();
              }
            }}
          >
            <label>
              {insert === "image" ? "Mô tả ảnh" : "Văn bản liên kết"}
              <input
                autoFocus
                className="ad-input"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </label>
            <label>
              {insert === "image" ? "Địa chỉ ảnh" : "Địa chỉ liên kết"}
              <input
                className="ad-input"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError("");
                }}
              />
            </label>
            {insert === "image" && <ImageUpload onUploaded={setUrl} />}
            {error && (
              <p role="alert" className="ad-form-error">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="ad-button ad-button-primary"
                onClick={applyInsert}
              >
                Chèn vào bài
              </button>
              <button
                type="button"
                className="ad-button"
                onClick={() => {
                  setInsert(null);
                  view.current?.focus();
                }}
              >
                Hủy
              </button>
            </div>
          </div>
        )}
        <div ref={host} hidden={preview} />
        {preview && (
          <div className="ad-writing-preview">
            {value.trim() ? (
              <Markdown value={value} />
            ) : (
              <p>Chưa có nội dung để xem trước.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
