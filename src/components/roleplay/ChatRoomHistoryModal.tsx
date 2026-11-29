'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useMounted } from '@/hooks/useMounted';
import {
  X,
  History,
  Trash2,
  Plus,
  MessageSquare,
  Clock,
  ArrowRight,
  Shield,
  Users,
  Briefcase,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Trophy,
  Check,
  Bot,
  User,
  Smile,
  Compass,
  Home,
  Laptop,
  Heart,
  Search,
  Pencil,
  Bookmark,
} from 'lucide-react';
import { RoleplayConversation } from '@/types/roleplay';
import { CharacterAvatar } from './CharacterAvatar';
import { formatConversationTime, MAX_CHAT_ROOM_CONVERSATIONS } from '@/lib/roleplay/history';
import { getConversationCounts } from '@/lib/conversation-history';

interface ChatRoomHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: RoleplayConversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversation: RoleplayConversation) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation?: (id: string, newTitle: string) => void;
  onToggleSaveConversation?: (id: string) => void;
  onClearAll: (options?: { keepSaved?: boolean }) => void;
}

export function ChatRoomHistoryModal({
  isOpen,
  onClose,
  history,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onRenameConversation,
  onToggleSaveConversation,
  onClearAll,
}: ChatRoomHistoryModalProps) {
  const mounted = useMounted();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'saved' | 'recent'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitleInput, setEditTitleInput] = useState('');

  const { savedCount, recentCount } = useMemo(
    () => getConversationCounts(history),
    [history]
  );

  const tabHistory = useMemo(() => {
    if (filterTab === 'saved') return history.filter((c) => Boolean(c.isSaved));
    if (filterTab === 'recent') return history.filter((c) => !c.isSaved);
    return history;
  }, [history, filterTab]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tabHistory;
    return tabHistory.filter((conv) => {
      if (conv.title?.toLowerCase().includes(q)) return true;
      if (conv.character.name.toLowerCase().includes(q)) return true;
      if (conv.scenario.title.toLowerCase().includes(q)) return true;
      if (conv.scenario.vietnameseTitle?.toLowerCase().includes(q)) return true;
      if (conv.lastMessageSnippet?.toLowerCase().includes(q)) return true;
      return conv.messages.some((m) => m.content.toLowerCase().includes(q));
    });
  }, [tabHistory, searchQuery]);

  const handleStartRename = (conv: RoleplayConversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitleInput(conv.title || `${conv.scenario.title} - ${conv.character.name}`);
  };

  const handleSaveRename = (id: string, e?: React.MouseEvent | React.KeyboardEvent) => {
    e?.stopPropagation();
    const trimmed = editTitleInput.trim();
    if (trimmed && onRenameConversation) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  // Close modal when pressing Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteId) {
          setConfirmDeleteId(null);
        } else if (showClearConfirm) {
          setShowClearConfirm(false);
        } else {
          onClose();
        }
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, confirmDeleteId, showClearConfirm]);

  if (!isOpen || !mounted) return null;

  const handleToggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleConfirmDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteConversation(id);
    setConfirmDeleteId(null);
    if (expandedId === id) setExpandedId(null);
  };

  const handleConfirmClearAll = (keepSaved = false) => {
    onClearAll({ keepSaved });
    setShowClearConfirm(false);
    setExpandedId(null);
  };

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-2xl max-h-[88vh] rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-white">Lịch Sử Cuộc Hội Thoại</h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                  {searchQuery.trim()
                    ? `${filteredHistory.length}/${tabHistory.length} tìm thấy`
                    : `${recentCount}/${MAX_CHAT_ROOM_CONVERSATIONS} gần nhất`}
                </span>
                {savedCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
                    <Bookmark className="w-3 h-3 fill-current" />
                    <span>{savedCount} đã lưu</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Tự động lưu tối đa {MAX_CHAT_ROOM_CONVERSATIONS} cuộc gần nhất. Hội thoại bấm <strong>Lưu</strong> không bị tính vào giới hạn này.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                onNewConversation();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all shadow-md shadow-indigo-500/20"
              title="Bắt đầu cuộc trò chuyện mới"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tạo mới</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clear All Confirmation Bar */}
        {showClearConfirm && (
          <div className="px-5 sm:px-6 py-3 bg-rose-500/10 border-b border-rose-500/25 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 animate-in fade-in duration-150">
            <div className="flex items-center gap-2 text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {savedCount > 0
                  ? `Bạn có ${savedCount} cuộc hội thoại đã lưu. Bạn muốn xóa thế nào?`
                  : 'Bạn có chắc muốn xóa tất cả lịch sử cuộc trò chuyện không?'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {savedCount > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleConfirmClearAll(true)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold transition-colors"
                  >
                    Chỉ xóa chưa lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmClearAll(false)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold transition-colors"
                  >
                    Xóa tất cả
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleConfirmClearAll(false)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold transition-colors"
                >
                  Xóa hết
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition-colors"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Filter Tabs & Search Bar */}
        {history.length > 0 && (
          <div className="px-5 sm:px-6 pt-3 pb-2.5 border-b border-slate-800/60 bg-slate-950/40 shrink-0 space-y-2.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                  filterTab === 'all'
                    ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Tất cả ({history.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('saved')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                  filterTab === 'saved'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Bookmark className={`w-3 h-3 ${filterTab === 'saved' ? 'fill-current' : ''}`} />
                <span>Đã lưu ({savedCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('recent')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
                  filterTab === 'recent'
                    ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Gần đây ({recentCount}/{MAX_CHAT_ROOM_CONVERSATIONS})
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm cuộc trò chuyện (nhân vật, tình huống, nội dung)..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500/60 focus:ring-1 focus:ring-indigo-500/30 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                  title="Xóa tìm kiếm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Conversation List Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
          {history.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-200">Chưa có cuộc trò chuyện nào được lưu</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Khi bạn gửi tin nhắn trò chuyện với nhân vật AI, lịch sử hội thoại sẽ tự động được lưu lại tại đây (tối đa 10 cuộc hội thoại gần nhất).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNewConversation();
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Bắt đầu trò chuyện ngay</span>
              </button>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center text-slate-400">
                {filterTab === 'saved' && !searchQuery.trim() ? (
                  <Bookmark className="w-6 h-6 text-amber-400/80" />
                ) : (
                  <Search className="w-6 h-6" />
                )}
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-200">
                  {filterTab === 'saved' && !searchQuery.trim()
                    ? 'Chưa có cuộc hội thoại nào được lưu'
                    : filterTab === 'recent' && !searchQuery.trim()
                    ? 'Không có cuộc hội thoại gần đây chưa lưu'
                    : 'Không tìm thấy cuộc trò chuyện phù hợp'}
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  {filterTab === 'saved' && !searchQuery.trim()
                    ? 'Nhấn nút Lưu (biểu tượng đánh dấu) trên cuộc hội thoại để giữ lại vĩnh viễn mà không bị tính vào giới hạn 10 cuộc gần nhất.'
                    : filterTab === 'recent' && !searchQuery.trim()
                    ? 'Tất cả cuộc hội thoại hiện tại của bạn đều đã được lưu.'
                    : `Không có cuộc trò chuyện nào khớp với từ khóa "${searchQuery}".`}
                </p>
              </div>
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                >
                  Xóa tìm kiếm
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFilterTab('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                >
                  Xem tất cả
                </button>
              )}
            </div>
          ) : (
            filteredHistory.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isExpanded = expandedId === conv.id;
              const isConfirmingThisDelete = confirmDeleteId === conv.id;

              const roleBadge =
                conv.character.role === 'boss'
                  ? 'bg-purple-500/15 border-purple-500/30 text-purple-300'
                  : conv.character.role === 'colleague'
                  ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                  : conv.character.role === 'staff'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : conv.character.role === 'friend'
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                  : conv.character.role === 'family'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                  : conv.character.role === 'lover'
                  ? 'bg-pink-500/15 border-pink-500/30 text-pink-300'
                  : conv.character.role === 'interviewer'
                  ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                  : 'bg-teal-500/15 border-teal-500/30 text-teal-300';

              const roleIcon =
                conv.character.role === 'boss' ? (
                  <Shield className="w-3 h-3 text-purple-400" />
                ) : conv.character.role === 'colleague' ? (
                  <Users className="w-3 h-3 text-indigo-400" />
                ) : conv.character.role === 'staff' ? (
                  <Briefcase className="w-3 h-3 text-emerald-400" />
                ) : conv.character.role === 'friend' ? (
                  <Smile className="w-3 h-3 text-amber-400" />
                ) : conv.character.role === 'family' ? (
                  <Home className="w-3 h-3 text-rose-400" />
                ) : conv.character.role === 'lover' ? (
                  <Heart className="w-3 h-3 text-pink-400" />
                ) : conv.character.role === 'interviewer' ? (
                  <Laptop className="w-3 h-3 text-blue-400" />
                ) : (
                  <Compass className="w-3 h-3 text-teal-400" />
                );

              const roleLabel =
                conv.character.role === 'boss'
                  ? 'Sếp'
                  : conv.character.role === 'colleague'
                  ? 'Đồng nghiệp'
                  : conv.character.role === 'staff'
                  ? 'Nhân viên'
                  : conv.character.role === 'friend'
                  ? 'Bạn bè'
                  : conv.character.role === 'family'
                  ? 'Người thân'
                  : conv.character.role === 'lover'
                  ? 'Người yêu'
                  : conv.character.role === 'interviewer'
                  ? 'Phỏng vấn IT'
                  : 'Người lạ / Bản địa';

              return (
                <div
                  key={conv.id}
                  className={`rounded-2xl border transition-all ${
                    isActive
                      ? 'bg-slate-800/90 border-indigo-500/60 shadow-lg shadow-indigo-500/10'
                      : conv.isSaved
                      ? 'bg-slate-900/80 hover:bg-slate-800/50 border-amber-500/30 hover:border-amber-500/50'
                      : 'bg-slate-900/80 hover:bg-slate-800/50 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="p-4 sm:p-4.5 space-y-3">
                    {/* Top Row: Character Info + Timestamp + Active Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <CharacterAvatar avatarId={conv.character.avatar} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-white truncate">
                              {conv.character.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-full border ${roleBadge}`}
                            >
                              {roleIcon}
                              <span>{roleLabel}</span>
                            </span>
                            {conv.isSaved && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
                                <Bookmark className="w-2.5 h-2.5 fill-current" />
                                <span>Đã lưu</span>
                              </span>
                            )}
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                <span>Đang mở</span>
                              </span>
                            )}
                          </div>

                          {/* Conversation Title & Rename */}
                          {editingId === conv.id ? (
                            <div
                              className="flex items-center gap-1.5 mt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editTitleInput}
                                onChange={(e) => setEditTitleInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(conv.id, e);
                                  if (e.key === 'Escape') setEditingId(null);
                                }}
                                className="px-2 py-0.5 text-xs bg-slate-950 border border-indigo-500 rounded-lg text-white focus:outline-none flex-1 min-w-0"
                                placeholder="Đặt tên cuộc trò chuyện..."
                              />
                              <button
                                type="button"
                                onClick={(e) => handleSaveRename(conv.id, e)}
                                className="p-1 rounded text-emerald-400 hover:bg-emerald-500/15 transition-colors"
                                title="Lưu tên"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1 rounded text-slate-400 hover:bg-slate-800 transition-colors"
                                title="Hủy"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <p className="text-xs text-indigo-300 font-medium truncate">
                                {conv.title || conv.scenario.title}
                              </p>
                              {onRenameConversation && (
                                <button
                                  type="button"
                                  onClick={(e) => handleStartRename(conv, e)}
                                  className="p-0.5 rounded text-slate-500 hover:text-indigo-300 hover:bg-slate-800 transition-colors shrink-0"
                                  title="Đổi tên cuộc trò chuyện"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}

                          {conv.title && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {conv.scenario.title}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{formatConversationTime(conv.updatedAt)}</span>
                      </div>
                    </div>

                    {/* Snippet */}
                    {conv.lastMessageSnippet && (
                      <p className="text-xs text-slate-300 bg-slate-950/50 rounded-xl p-2.5 border border-slate-800/80 line-clamp-2 italic leading-relaxed">
                        "{conv.lastMessageSnippet}"
                      </p>
                    )}

                    {/* Bottom Metadata & Actions */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/60">
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                          <span>{conv.messageCount} tin nhắn</span>
                        </span>

                        {conv.summary && (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                            <Trophy className="w-3.5 h-3.5" />
                            <span>{conv.summary.scoreEstimate} điểm</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Save / Unsave toggle */}
                        {onToggleSaveConversation && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleSaveConversation(conv.id);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold transition-all border ${
                              conv.isSaved
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                                : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:text-amber-300 hover:border-amber-500/40 hover:bg-amber-500/10'
                            }`}
                            title={
                              conv.isSaved
                                ? 'Bỏ lưu (sẽ tính lại vào giới hạn 10 cuộc gần nhất)'
                                : 'Lưu cuộc hội thoại (không tính vào giới hạn 10 gần nhất)'
                            }
                          >
                            <Bookmark className={`w-3.5 h-3.5 ${conv.isSaved ? 'fill-current' : ''}`} />
                            <span className="hidden sm:inline">{conv.isSaved ? 'Đã lưu' : 'Lưu'}</span>
                          </button>
                        )}

                        {/* Preview transcript toggle */}
                        <button
                          type="button"
                          onClick={() => handleToggleExpand(conv.id)}
                          className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-800 transition-colors"
                          title="Xem nhanh tin nhắn"
                        >
                          <span>{isExpanded ? 'Ẩn' : 'Xem nội dung'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {/* Delete or Confirm Delete */}
                        {isConfirmingThisDelete ? (
                          <div className="inline-flex items-center gap-1 bg-rose-500/20 border border-rose-500/40 rounded-xl px-2 py-1 text-xs">
                            <span className="text-rose-300 text-[11px]">Xác nhận xóa?</span>
                            <button
                              type="button"
                              onClick={(e) => handleConfirmDelete(conv.id, e)}
                              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] transition-colors"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(null);
                              }}
                              className="px-1.5 py-0.5 rounded text-slate-400 hover:text-white text-[10px]"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(conv.id);
                            }}
                            className="p-1.5 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            title="Xóa cuộc hội thoại này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Open / Review Button */}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-semibold transition-all shadow-sm"
                        >
                          <span>{isActive ? 'Đang mở' : 'Xem lại'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Message Thread Preview */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800 space-y-2 max-h-56 overflow-y-auto px-1 animate-in fade-in duration-150">
                        <div className="text-[11px] font-semibold text-slate-400 mb-1">
                          Nội dung cuộc hội thoại:
                        </div>
                        {conv.messages.map((m, idx) => {
                          const isUser = m.role === 'user';
                          return (
                            <div
                              key={m.id || idx}
                              className={`flex items-start gap-2 text-xs ${
                                isUser ? 'justify-end' : 'justify-start'
                              }`}
                            >
                              <div
                                className={`rounded-xl px-3 py-1.5 max-w-[85%] leading-relaxed ${
                                  isUser
                                    ? 'bg-indigo-600/80 text-white rounded-tr-sm'
                                    : 'bg-slate-950/70 border border-slate-800 text-slate-200 rounded-tl-sm'
                                }`}
                              >
                                <span className="font-semibold text-[10px] text-slate-400 block mb-0.5">
                                  {isUser ? conv.userName || 'Bạn' : conv.character.name}
                                </span>
                                <p className="whitespace-pre-wrap">{m.content}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {history.length > 0 && (
          <div className="flex items-center justify-between px-5 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/70 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              disabled={showClearConfirm}
              className="text-slate-400 hover:text-rose-400 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa toàn bộ lịch sử</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors"
            >
              Đóng
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
