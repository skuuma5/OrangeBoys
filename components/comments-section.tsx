"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Heart, MessageSquare, Pencil, Reply, Trash2, User } from "lucide-react";
import { CommentListSkeleton } from "@/components/ui/skeleton";

interface CommentItem {
  id: string;
  text: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  likedByMe: boolean;
  isOwner: boolean;
  user: { id: string; name: string; image: string | null };
  replies: CommentItem[];
}

interface CommentsSectionProps {
  tmdbId: string;
  contentType: "movie" | "series" | "anime";
}

function formatCommentDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
    });
  } catch { return iso; }
}

function Avatar({ image, name }: { image: string | null; name: string }) {
  return (
    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/15 bg-zinc-800 flex items-center justify-center">
      {image ? (
        <img src={image} alt={name} className="h-full w-full object-cover" />
      ) : (
        <User className="h-4 w-4 text-primary" />
      )}
    </div>
  );
}

interface CommentRowProps {
  comment: CommentItem;
  depth?: number;
  tmdbId: string;
  contentType: string;
  status: string;
  session: any;
  onLike: (id: string) => void;
  onDelete: (id: string, parentId: string | null) => void;
  onEdit: (id: string, currentText: string) => void;
  editingId: string | null;
  editText: string;
  setEditText: (v: string) => void;
  savingEdit: boolean;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  onReplyPosted: (comment: CommentItem, parentId: string) => void;
}

function CommentRow({
  comment, depth = 0, tmdbId, contentType, status, session,
  onLike, onDelete, onEdit, editingId, editText, setEditText, savingEdit,
  onSaveEdit, onCancelEdit, onReplyPosted,
}: CommentRowProps) {
  const [replyOpen, setReplyOpen] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [replySubmitting, setReplySubmitting] = React.useState(false);

  const handleUsername = comment.user.name.replace(/\s+/g, "");
  const isNested = depth > 0;

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || replySubmitting) return;
    setReplySubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdbId, contentType, text: trimmed, parentId: comment.id }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        onReplyPosted(data.comment, comment.id);
        setReplyText("");
        setReplyOpen(false);
      }
    } finally {
      setReplySubmitting(false);
    }
  };

  return (
    <div className={isNested ? "ml-10 mt-3 border-l border-white/8 pl-4" : ""}>
      <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4 transition hover:border-white/15">
        <div className="flex items-start gap-3">
          <Avatar image={comment.user.image} name={comment.user.name} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">@{handleUsername}</span>
              <span className="text-xs text-white/45">{formatCommentDate(comment.createdAt)}</span>
            </div>

            {editingId === comment.id ? (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="w-full resize-none rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white focus:border-primary focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={onCancelEdit} className="rounded-lg px-3 py-1 text-xs font-semibold text-white/70 hover:bg-white/10">Cancel</button>
                  <button type="button" disabled={savingEdit || !editText.trim()} onClick={() => onSaveEdit(comment.id)} className="rounded-lg bg-primary px-3.5 py-1 text-xs font-bold text-white disabled:opacity-50">
                    {savingEdit ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85">{comment.text}</p>
            )}

            {/* Action row */}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-white/55">
              {/* Like */}
              <button
                type="button"
                onClick={() => onLike(comment.id)}
                disabled={status !== "authenticated"}
                aria-label="Like comment"
                className={`inline-flex items-center gap-1.5 transition ${
                  comment.likedByMe ? "font-semibold text-primary" : "hover:text-white disabled:cursor-default"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${comment.likedByMe ? "fill-primary text-primary" : ""}`} />
                <span>{comment.likeCount}</span>
              </button>

              {/* Reply (only on top-level, not nested replies) */}
              {!isNested && status === "authenticated" && (
                <button
                  type="button"
                  onClick={() => setReplyOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  <Reply className="h-3.5 w-3.5" />
                  <span>Reply</span>
                  {comment.replies.length > 0 && (
                    <span className="text-white/35">({comment.replies.length})</span>
                  )}
                </button>
              )}

              {/* Edit / Delete */}
              {comment.isOwner && editingId !== comment.id && (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit(comment.id, comment.text)}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(comment.id, comment.parentId)}
                    className="inline-flex items-center gap-1 text-red-400/80 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Inline reply form */}
      {replyOpen && status === "authenticated" && session?.user && (
        <form onSubmit={submitReply} className="ml-10 mt-2 flex items-start gap-2.5">
          <Avatar image={session.user.image ?? null} name={session.user.name ?? "You"} />
          <div className="flex-1 space-y-2">
            <textarea
              rows={2}
              maxLength={500}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to @${handleUsername}…`}
              className="w-full resize-none rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-primary focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setReplyOpen(false); setReplyText(""); }} className="rounded-lg px-3 py-1 text-xs font-semibold text-white/60 hover:bg-white/10">Cancel</button>
              <button type="submit" disabled={replySubmitting || !replyText.trim()} className="rounded-xl bg-primary px-4 py-1.5 text-xs font-bold text-white transition hover:bg-primary/90 disabled:opacity-50">
                {replySubmitting ? "Posting…" : "Reply"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Nested replies */}
      {comment.replies.length > 0 && (
        <div className="mt-2 space-y-2">
          {comment.replies.map((reply) => (
            <CommentRow
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              tmdbId={tmdbId}
              contentType={contentType}
              status={status}
              session={session}
              onLike={onLike}
              onDelete={onDelete}
              onEdit={onEdit}
              editingId={editingId}
              editText={editText}
              setEditText={setEditText}
              savingEdit={savingEdit}
              onSaveEdit={onSaveEdit}
              onCancelEdit={onCancelEdit}
              onReplyPosted={onReplyPosted}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CommentsSection({ tmdbId, contentType }: CommentsSectionProps) {
  const { data: session, status } = useSession();
  const [comments, setComments] = React.useState<CommentItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [text, setText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editText, setEditText] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    setLoadError(null);
    fetch(`/api/comments?tmdbId=${encodeURIComponent(tmdbId)}&contentType=${encodeURIComponent(contentType)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load comments");
        return res.json();
      })
      .then((data) => { if (Array.isArray(data.comments)) setComments(data.comments); })
      .catch(() => setLoadError("Could not load comments."))
      .finally(() => setLoading(false));
  }, [tmdbId, contentType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdbId, contentType, text: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Could not post comment"); }
      else if (data.comment) { setComments((prev) => [data.comment, ...prev]); setText(""); }
    } catch { setError("Could not post comment"); }
    finally { setSubmitting(false); }
  };

  const handleSaveEdit = async (id: string) => {
    const trimmed = editText.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/comments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const data = await res.json();
      if (res.ok) {
        const updateTree = (list: CommentItem[]): CommentItem[] =>
          list.map((c) => c.id === id ? { ...c, text: data.text, updatedAt: data.updatedAt } : { ...c, replies: updateTree(c.replies) });
        setComments((prev) => updateTree(prev));
        setEditingId(null);
      }
    } finally { setSavingEdit(false); }
  };

  const handleDelete = async (id: string, parentId: string | null) => {
    const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    if (parentId) {
      setComments((prev) =>
        prev.map((c) => c.id === parentId
          ? { ...c, replies: c.replies.filter((r) => r.id !== id) }
          : c
        )
      );
    } else {
      setComments((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleToggleLike = async (id: string) => {
    if (status !== "authenticated") return;
    const res = await fetch(`/api/comments/${id}/like`, { method: "POST" });
    if (!res.ok) return;
    const data = await res.json();
    const updateLike = (list: CommentItem[]): CommentItem[] =>
      list.map((c) => c.id === id
        ? { ...c, likedByMe: Boolean(data.liked), likeCount: Number(data.likeCount ?? c.likeCount) }
        : { ...c, replies: updateLike(c.replies) }
      );
    setComments((prev) => updateLike(prev));
  };

  const handleReplyPosted = (reply: CommentItem, parentId: string) => {
    setComments((prev) =>
      prev.map((c) => c.id === parentId ? { ...c, replies: [...c.replies, reply] } : c)
    );
  };

  const totalCount = comments.reduce((n, c) => n + 1 + c.replies.length, 0);

  return (
    <section className="w-full px-5 py-10 sm:px-8 md:px-12 lg:px-16">
      <div className="mb-6 flex items-center gap-2.5">
        <span className="h-6 w-1.5 rounded-full bg-primary" />
        <h2 className="flex items-center gap-2 text-2xl font-bold text-white">
          <MessageSquare className="h-5 w-5 text-primary" />
          <span>Comments</span>
          <span className="text-sm font-medium text-white/45">({totalCount})</span>
        </h2>
      </div>

      {/* Composer */}
      {status === "authenticated" && session?.user ? (
        <form onSubmit={handleSubmit} className="mb-8 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 backdrop-blur-md">
          <div className="flex items-start gap-3">
            <Avatar image={session.user.image ?? null} name={session.user.name ?? "You"} />
            <div className="min-w-0 flex-1 space-y-3">
              <textarea
                rows={3}
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a comment..."
                className="w-full resize-none rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-primary focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-white/40">{text.length}/1000</span>
                <button
                  type="submit"
                  disabled={submitting || !text.trim()}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  {submitting ? "Posting…" : "Post Comment"}
                </button>
              </div>
              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>
          </div>
        </form>
      ) : (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-950/60 p-4">
          <p className="text-sm text-white/70">Log in to share your thoughts and like comments.</p>
          <Link href="/login" className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white transition hover:bg-primary/90 sm:text-sm">Log In</Link>
        </div>
      )}

      {/* Comments list */}
      {loading ? (
        <CommentListSkeleton count={3} />
      ) : loadError ? (
        <p role="alert" className="text-sm text-red-400">{loadError}</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-white/50">No comments yet. Be the first to comment!</p>
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              depth={0}
              tmdbId={tmdbId}
              contentType={contentType}
              status={status}
              session={session}
              onLike={handleToggleLike}
              onDelete={handleDelete}
              onEdit={(id, currentText) => { setEditingId(id); setEditText(currentText); }}
              editingId={editingId}
              editText={editText}
              setEditText={setEditText}
              savingEdit={savingEdit}
              onSaveEdit={handleSaveEdit}
              onCancelEdit={() => setEditingId(null)}
              onReplyPosted={handleReplyPosted}
            />
          ))}
        </div>
      )}
    </section>
  );
}
