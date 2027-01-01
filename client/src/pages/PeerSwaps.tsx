import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Check, MessageSquare, X } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface SwapRow {
  id: string;
  requesterTeacherId: string;
  targetTeacherId: string;
  sourceScheduleId: string;
  targetScheduleId: string;
  reason?: string | null;
  status: string;
}

interface CommentRow {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export function PeerSwapsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [commentBody, setCommentBody] = useState("");

  const { data: swaps = [] } = useQuery({
    queryKey: ["peer-swaps"],
    queryFn: () => apiRequest<SwapRow[]>("/api/collaboration/swaps"),
  });
  const { data: comments = [] } = useQuery({
    queryKey: ["collab-comments"],
    queryFn: () => apiRequest<CommentRow[]>("/api/collaboration/comments"),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-list"],
    queryFn: () => apiRequest<Array<{ id: string; fullName: string }>>("/api/teachers"),
  });

  const decideSwap = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "Approved" | "Rejected" }) =>
      apiRequest(`/api/collaboration/swaps/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["peer-swaps"] });
      showToast({ title: "Swap request updated", variant: "success" });
    },
  });

  const postComment = useMutation({
    mutationFn: () =>
      apiRequest("/api/collaboration/comments", {
        method: "POST",
        body: JSON.stringify({ body: commentBody }),
      }),
    onSuccess: () => {
      setCommentBody("");
      void queryClient.invalidateQueries({ queryKey: ["collab-comments"] });
      showToast({ title: "Comment posted", variant: "success" });
    },
  });

  const teacherMap = new Map(teachers.map((t) => [t.id, t.fullName]));

  return (
    <YatraSathiShell footerText={`Collaboration & Peer Swaps | ${swaps.length} swap(s), ${comments.length} comment(s)`}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="border border-[#B8C4CC] bg-white">
          <div className="flex items-center gap-2 bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
            <ArrowLeftRight size={14} /> Teacher Peer Swap Requests
          </div>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#D9D9D9] text-left">
                <th className="border border-[#B8C4CC] px-2 py-1">From</th>
                <th className="border border-[#B8C4CC] px-2 py-1">To</th>
                <th className="border border-[#B8C4CC] px-2 py-1">Status</th>
                <th className="border border-[#B8C4CC] px-2 py-1">Action</th>
              </tr>
            </thead>
            <tbody>
              {swaps.length === 0 ? (
                <tr><td colSpan={4} className="p-4 text-center text-gray-500">No peer swap requests yet.</td></tr>
              ) : swaps.map((s) => (
                <tr key={s.id}>
                  <td className="border border-[#B8C4CC] px-2 py-1">{teacherMap.get(s.requesterTeacherId) ?? s.requesterTeacherId}</td>
                  <td className="border border-[#B8C4CC] px-2 py-1">{teacherMap.get(s.targetTeacherId) ?? s.targetTeacherId}</td>
                  <td className="border border-[#B8C4CC] px-2 py-1">{s.status}</td>
                  <td className="border border-[#B8C4CC] px-2 py-1">
                    {s.status === "Pending" && (
                      <div className="flex gap-1">
                        <button type="button" onClick={() => decideSwap.mutate({ id: s.id, status: "Approved" })} className="text-green-700"><Check size={14} /></button>
                        <button type="button" onClick={() => decideSwap.mutate({ id: s.id, status: "Rejected" })} className="text-red-700"><X size={14} /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#2454D7]">
            <MessageSquare size={14} /> Timetable Collaboration Notes
          </div>
          <div className="flex gap-2">
            <input
              className="flex-1 border border-[#B8C4CC] px-2 py-1"
              placeholder="Add a review note or change comment..."
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
            />
            <button
              type="button"
              disabled={!commentBody.trim() || postComment.isPending}
              onClick={() => postComment.mutate()}
              className="bg-[#2454D7] px-3 py-1 font-semibold text-white disabled:opacity-50"
            >
              Post
            </button>
          </div>
          <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
            {comments.map((c) => (
              <div key={c.id} className="border border-[#D9D9D9] bg-[#F8FAFC] p-2">
                <div className="flex justify-between text-[10px] text-[#555F68]">
                  <span className="font-semibold text-[#111827]">{c.authorName}</span>
                  <span>{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-xs text-[#111827]">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </YatraSathiShell>
  );
}
