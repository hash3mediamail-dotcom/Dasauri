import { useEffect, useState, useRef, type FormEvent } from 'react';
import {
  Send,
  ArrowLeft,
  MessageSquare,
  Video,
  Image as ImageIcon,
  Music,
  Smile,
  X,
  Film,
  Loader2,
  Maximize2,
  Download,
  UserCheck,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import { fastUploadFile } from '../lib/fastUpload';
import type { Friendship, MessageItem, Profile } from '../types/hash3';
import { Avatar } from './Avatar';
import { formatRelativeTime } from '../lib/platform';

interface ChatViewProps {
  currentUser: Profile;
  users: Profile[];
  friendships: Friendship[];
  liveMessage: MessageItem | null;
  initialPeerId?: string | null;
  onGoFriends: () => void;
  onRefreshFriends?: () => void;
  onStartVideoCall: (peer: Profile) => void;
  onOpenProfile?: (userId: string) => void;
  onNotify: (msg: string) => void;
}

const CHAT_EMOJIS = [
  '😀', '😂', '🤣', '😊', '😍', '🥰', '😘', '😎',
  '🤩', '🥳', '😭', '😅', '🙏', '🔥', '❤️', '💯',
  '👍', '👏', '🙌', '🤝', '🎉', '✨', '🌹', '🎵',
  '🎶', '📸', '🎬', '💪', '👑', '⭐', '😇', '🤔',
];

type PendingAttachment = {
  kind: 'image' | 'video' | 'audio';
  file: File;
  previewUrl: string;
};

function isOnlyEmojis(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 16) return false;
  return !/[a-zA-Z0-9]/.test(trimmed);
}

export function ChatView({
  currentUser,
  users,
  friendships,
  liveMessage,
  initialPeerId,
  onGoFriends,
  onRefreshFriends,
  onStartVideoCall,
  onOpenProfile,
  onNotify,
}: ChatViewProps) {
  const friendshipByPeerId = new Map<string, Friendship>();
  friendships.forEach((f) => {
    if (f.status === 'accepted' || f.status === 'pending') {
      const peerId = f.requester_id === currentUser.id ? f.addressee_id : f.requester_id;
      const existing = friendshipByPeerId.get(peerId);
      if (!existing || f.status === 'accepted') {
        friendshipByPeerId.set(peerId, f);
      }
    }
  });
  const friends = users.filter((u) => friendshipByPeerId.has(u.id));
  const [selectedPeer, setSelectedPeer] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [respondingFriend, setRespondingFriend] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{
    kind: 'image' | 'video';
    url: string;
    name?: string | null;
  } | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);

  // Open chat directly when navigated from Add Friends "Message" button
  useEffect(() => {
    if (!initialPeerId) return;
    const match = friends.find((f) => f.id === initialPeerId) || users.find((u) => u.id === initialPeerId);
    if (match) setSelectedPeer(match);
  }, [initialPeerId, friendships, users]);

  useEffect(() => {
    if (!selectedPeer) return;
    let active = true;
    setLoading(true);
    apiFetch<{ messages: MessageItem[] }>(`/api/messages/${selectedPeer.id}`)
      .then((res) => {
        if (active) setMessages(res.messages);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPeer]);

  useEffect(() => {
    if (!liveMessage || !selectedPeer) return;
    const belongs =
      (liveMessage.sender_id === currentUser.id && liveMessage.receiver_id === selectedPeer.id) ||
      (liveMessage.sender_id === selectedPeer.id && liveMessage.receiver_id === currentUser.id);
    if (!belongs) return;
    setMessages((prev) =>
      prev.some((m) => m.id === liveMessage.id) ? prev : [...prev, liveMessage]
    );
  }, [liveMessage, selectedPeer, currentUser.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
    };
  }, [attachment]);

  function pickFile(kind: 'image' | 'video' | 'audio', file?: File | null) {
    if (!file) return;
    if (file.size > 28 * 1024 * 1024) {
      onNotify('Please pick a file under 28 MB.');
      return;
    }
    if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
    setAttachment({
      kind,
      file,
      previewUrl: URL.createObjectURL(file),
    });
    setShowEmojiPicker(false);
  }

  function clearAttachment() {
    if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
    setAttachment(null);
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!selectedPeer || sending) return;
    if (!draft.trim() && !attachment) return;

    setSending(true);
    setShowEmojiPicker(false);
    try {
      let mediaUrl: string | null = null;
      let mediaType: 'text' | 'image' | 'video' | 'audio' = 'text';
      let mediaName: string | null = null;

      if (attachment) {
        const uploadKind =
          attachment.kind === 'image' ? 'photo' : attachment.kind === 'video' ? 'video' : 'audio';
        mediaUrl = await fastUploadFile(attachment.file, uploadKind);
        mediaType = attachment.kind;
        mediaName = attachment.file.name;
      }

      const body = draft.trim();
      setDraft('');
      clearAttachment();

      const res = await apiFetch<{ message: MessageItem }>('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          receiver_id: selectedPeer.id,
          body,
          media_type: mediaType,
          media_url: mediaUrl,
          media_name: mediaName,
        }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  async function handleRespondPending(friendshipId: string, action: 'accept' | 'decline', peerName: string) {
    setRespondingFriend(true);
    try {
      await apiFetch(`/api/friends/${friendshipId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      onNotify(
        action === 'accept'
          ? `Friend request accepted! You can reply to ${peerName} now.`
          : 'Friend request declined.'
      );
      if (action === 'decline') {
        setSelectedPeer(null);
      }
      onRefreshFriends?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update friend request.');
    } finally {
      setRespondingFriend(false);
    }
  }

  const selectedFriendship = selectedPeer ? friendshipByPeerId.get(selectedPeer.id) : undefined;
  const isIncomingPending =
    selectedFriendship?.status === 'pending' && selectedFriendship.addressee_id === currentUser.id;
  const isOutgoingPending =
    selectedFriendship?.status === 'pending' && selectedFriendship.requester_id === currentUser.id;

  if (friends.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E4E6EB] p-8 text-center">
        <MessageSquare className="w-10 h-10 text-[#1877F2] mx-auto mb-3" />
        <h3 className="text-base font-bold text-[#050505]">No friend conversations yet</h3>
        <p className="mt-1 text-sm text-[#65676B] max-w-sm mx-auto">
          Add friends or confirm friend requests on the Add Friends page to start chatting and video calling.
        </p>
        <button
          type="button"
          onClick={onGoFriends}
          className="mt-4 min-h-[42px] px-5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-sm font-semibold"
        >
          Add Friends
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-[#E4E6EB] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
        {/* Friends List */}
        <aside
          className={`md:col-span-4 border-r border-[#E4E6EB] flex flex-col ${
            selectedPeer ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-[#E4E6EB] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#050505]">Chats</h3>
            <span className="text-xs text-[#65676B] tabular-nums">{friends.length}</span>
          </div>
          <div className="divide-y divide-[#E4E6EB] overflow-y-auto flex-1">
            {friends.map((friend) => {
              const fs = friendshipByPeerId.get(friend.id);
              const pendingLabel =
                fs?.status === 'pending'
                  ? fs.addressee_id === currentUser.id
                    ? ' · Accept to reply'
                    : ' · Request sent'
                  : '';
              return (
                <button
                  key={friend.id}
                  type="button"
                  onClick={() => setSelectedPeer(friend)}
                  className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                    selectedPeer?.id === friend.id ? 'bg-[#E7F3FF]' : 'hover:bg-[#F0F2F5]'
                  }`}
                >
                  <Avatar name={friend.full_name} src={friend.avatar_url} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#050505] truncate">{friend.full_name}</p>
                    <p className="text-xs text-[#65676B] truncate">
                      @{friend.username}
                      {pendingLabel && <span className="text-[#1877F2] font-semibold">{pendingLabel}</span>}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Conversation */}
        <div
          className={`md:col-span-8 flex flex-col ${
            selectedPeer ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selectedPeer ? (
            <>
              {/* Header with Video Call Button at Top-Right */}
              <div className="px-3.5 py-2.5 border-b border-[#E4E6EB] flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPeer(null)}
                    className="md:hidden w-9 h-9 rounded-full hover:bg-[#F0F2F5] flex items-center justify-center shrink-0"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProfile?.(selectedPeer.id)}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <Avatar name={selectedPeer.full_name} src={selectedPeer.avatar_url} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#050505] truncate hover:underline">
                        {selectedPeer.full_name}
                      </p>
                      <p className="text-xs text-[#65676B] truncate">@{selectedPeer.username}</p>
                    </div>
                  </button>
                </div>

                {/* Top-right Video Call Button (for accepted friends) */}
                {selectedFriendship?.status === 'accepted' && (
                  <button
                    type="button"
                    onClick={() => onStartVideoCall(selectedPeer)}
                    aria-label="Start video call"
                    title="Video call"
                    className="min-h-[38px] px-3 rounded-full bg-[#E7F3FF] hover:bg-[#DBEAFE] text-[#1877F2] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Video className="w-4 h-4" />
                    <span className="hidden sm:inline">Video Call</span>
                  </button>
                )}
              </div>

              {/* Messages Feed */}
              <div className="flex-1 p-3.5 space-y-2.5 overflow-y-auto max-h-[430px] bg-[#F8F9FA]">
                {loading ? (
                  <p className="text-xs text-[#65676B] text-center py-6">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-xs text-[#65676B] text-center py-8">
                    Say hello to {selectedPeer.first_name}! Send a text, emoji, photo, video, or music.
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === currentUser.id;
                    const bigEmoji = !m.media_url && isOnlyEmojis(m.body);
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl overflow-hidden ${
                            bigEmoji
                              ? 'bg-transparent px-1 py-0.5'
                              : mine
                              ? 'bg-[#1877F2] text-white px-3 py-2'
                              : 'bg-white text-[#050505] border border-[#E4E6EB] px-3 py-2'
                          }`}
                        >
                          {m.media_type === 'image' && m.media_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxMedia({
                                  kind: 'image',
                                  url: resolveMediaUrl(m.media_url),
                                  name: m.media_name,
                                })
                              }
                              className="block w-full mb-1.5 rounded-xl overflow-hidden"
                            >
                              <img
                                src={resolveMediaUrl(m.media_url)}
                                alt={m.media_name || 'Shared photo'}
                                className="max-h-60 w-auto rounded-xl object-cover"
                              />
                            </button>
                          )}

                          {m.media_type === 'video' && m.media_url && (
                            <div className="mb-1.5 space-y-1">
                              <video
                                src={resolveMediaUrl(m.media_url)}
                                controls
                                playsInline
                                preload="metadata"
                                className="max-h-60 w-full rounded-xl bg-black"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxMedia({
                                    kind: 'video',
                                    url: resolveMediaUrl(m.media_url),
                                    name: m.media_name,
                                  })
                                }
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-lg ${
                                  mine
                                    ? 'bg-white/15 hover:bg-white/25 text-white'
                                    : 'bg-[#F0F2F5] hover:bg-[#E4E6EB] text-[#050505]'
                                }`}
                              >
                                <Maximize2 className="w-3 h-3" />
                                Open Video Fullscreen
                              </button>
                            </div>
                          )}

                          {m.media_type === 'audio' && m.media_url && (
                            <div
                              className={`rounded-xl p-2 mb-1.5 min-w-[210px] ${
                                mine ? 'bg-white/15' : 'bg-[#F0F2F5]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1 truncate">
                                <Music className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{m.media_name || 'Audio track'}</span>
                              </div>
                              <audio src={resolveMediaUrl(m.media_url)} controls className="w-full h-8" />
                            </div>
                          )}

                          {m.body && (
                            <p className={bigEmoji ? 'text-3xl leading-tight' : 'text-sm leading-snug break-words'}>
                              {m.body}
                            </p>
                          )}

                          <p
                            className={`text-[10px] mt-1 ${
                              bigEmoji
                                ? 'text-[#65676B] text-right'
                                : mine
                                ? 'text-white/80'
                                : 'text-[#65676B]'
                            }`}
                          >
                            {formatRelativeTime(m.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Pending media preview */}
              {attachment && (
                <div className="px-3 py-2 border-t border-[#E4E6EB] bg-[#F0F7FF] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {attachment.kind === 'image' ? (
                      <img
                        src={attachment.previewUrl}
                        alt="preview"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                    ) : attachment.kind === 'video' ? (
                      <div className="w-10 h-10 rounded-lg bg-[#0B1B3F] text-white flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#1877F2] text-white flex items-center justify-center shrink-0">
                        <Music className="w-5 h-5" />
                      </div>
                    )}
                    <p className="text-xs font-semibold text-[#0B1B3F] truncate">
                      {attachment.file.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearAttachment}
                    className="p-1.5 rounded-full hover:bg-white text-[#65676B]"
                    aria-label="Remove attachment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Emoji Picker Popover */}
              {showEmojiPicker && (
                <div className="px-3 py-2 border-t border-[#E4E6EB] bg-white grid grid-cols-8 gap-1">
                  {CHAT_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setDraft((prev) => prev + em)}
                      className="h-9 rounded-lg hover:bg-[#F0F2F5] text-xl flex items-center justify-center"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {/* Composer Toolbar & Input OR Accept-Request-to-Reply Guard */}
              {isIncomingPending && selectedFriendship ? (
                <div className="px-4 py-3.5 border-t border-[#E4E6EB] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#050505] flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#1877F2] shrink-0" />
                      Friend request pending
                    </p>
                    <p className="text-xs text-[#65676B] mt-0.5">
                      Accept {selectedPeer.first_name}&apos;s friend request before you can reply to their messages.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={respondingFriend}
                      onClick={() =>
                        handleRespondPending(selectedFriendship.id, 'accept', selectedPeer.first_name)
                      }
                      className="min-h-[38px] px-4 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white text-xs font-bold"
                    >
                      {respondingFriend ? 'Accepting...' : 'Accept & Reply'}
                    </button>
                    <button
                      type="button"
                      disabled={respondingFriend}
                      onClick={() =>
                        handleRespondPending(selectedFriendship.id, 'decline', selectedPeer.first_name)
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-[#E4E6EB] hover:bg-[#D8DADF] disabled:opacity-60 text-[#050505] text-xs font-bold"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {isOutgoingPending && (
                    <div className="px-3.5 py-2 border-t border-[#E4E6EB] bg-[#EFF6FF] text-[11px] font-medium text-[#1E3A8A]">
                      Friend request pending — {selectedPeer.first_name} can read your messages now and reply once they accept.
                    </div>
                  )}
                  <form
                    onSubmit={handleSend}
                    className="px-2.5 py-2.5 border-t border-[#E4E6EB] bg-white space-y-2"
                  >
                    <div className="flex items-center gap-1 flex-wrap">
                      <label
                        className="relative px-2.5 py-1.5 rounded-lg hover:bg-[#F0F2F5] text-[#16A34A] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Send picture"
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span className="text-[#475569]">Photo</span>
                        <input
                          type="file"
                          accept="image/*,.heic,.heif"
                          className="sr-only"
                          onChange={(e) => {
                            pickFile('image', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <label
                        className="relative px-2.5 py-1.5 rounded-lg hover:bg-[#F0F2F5] text-[#DC2626] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Send video"
                      >
                        <Film className="w-4 h-4" />
                        <span className="text-[#475569]">Video</span>
                        <input
                          type="file"
                          accept="video/*,.mp4,.mov,.3gp,.mkv,.webm"
                          className="sr-only"
                          onChange={(e) => {
                            pickFile('video', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <label
                        className="relative px-2.5 py-1.5 rounded-lg hover:bg-[#F0F2F5] text-[#7C3AED] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Send music"
                      >
                        <Music className="w-4 h-4" />
                        <span className="text-[#475569]">Music</span>
                        <input
                          type="file"
                          accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac"
                          className="sr-only"
                          onChange={(e) => {
                            pickFile('audio', e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                          showEmojiPicker
                            ? 'bg-[#E7F3FF] text-[#1877F2]'
                            : 'hover:bg-[#F0F2F5] text-[#D97706]'
                        }`}
                        title="Emojis"
                      >
                        <Smile className="w-4 h-4" />
                        <span className="text-[#475569]">Emoji</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={
                          attachment ? 'Add a caption (optional)...' : 'Type a message or emoji...'
                        }
                        className="flex-1 min-h-[42px] px-4 rounded-full border border-[#CED0D4] text-sm focus:border-[#1877F2] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sending || (!draft.trim() && !attachment)}
                        aria-label="Send message"
                        className="w-11 h-11 rounded-full bg-[#1877F2] disabled:opacity-50 text-white flex items-center justify-center shrink-0"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#65676B]">
              Select a friend to start chatting live.
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen photo & video viewer */}
      {lightboxMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div
            className="absolute top-4 right-4 flex items-center gap-2 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <a
              href={lightboxMedia.url}
              download={lightboxMedia.name || (lightboxMedia.kind === 'video' ? 'chat-video.mp4' : 'chat-photo.jpg')}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="Download media"
            >
              <Download className="w-5 h-5" />
            </a>
            <button
              type="button"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              onClick={() => setLightboxMedia(null)}
              aria-label="Close media preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            className="max-h-[90vh] max-w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxMedia.kind === 'video' ? (
              <video
                src={lightboxMedia.url}
                controls
                autoPlay
                playsInline
                className="max-h-[88vh] max-w-full rounded-xl bg-black"
              />
            ) : (
              <img
                src={lightboxMedia.url}
                alt={lightboxMedia.name || 'Full view'}
                className="max-h-[88vh] max-w-full rounded-xl object-contain"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
