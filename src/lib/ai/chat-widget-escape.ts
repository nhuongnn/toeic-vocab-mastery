export type ChatWidgetEscapeAction =
  | 'none'
  | 'cancel_current_title_edit'
  | 'cancel_history_rename'
  | 'close_add_context_modal'
  | 'close_search'
  | 'close_model_menu'
  | 'close_size_menu'
  | 'cancel_clear_current_confirm'
  | 'cancel_clear_all_confirm'
  | 'cancel_delete_confirm'
  | 'minimize_widget';

export interface ChatWidgetEscapeState {
  key: string;
  isOpen: boolean;
  isComposing?: boolean;
  defaultPrevented?: boolean;
  isAuthModalOpen?: boolean;
  hasExternalOverlay?: boolean;
  isTargetEditableOutsideWidget?: boolean;
  isEditingCurrentTitle: boolean;
  editingConvId: string | null;
  addContextModalOpen: boolean;
  isSearchOpen: boolean;
  modelMenuOpen: boolean;
  sizeMenuOpen: boolean;
  showClearCurrentConfirm: boolean;
  showClearAllConfirm: boolean;
  confirmDeleteId: string | null;
}

/**
 * Resolve what action pressing Escape should trigger while the AI Tutor widget is mounted.
 * Dismisses inner popovers/modals/editing states first before minimizing the chat window.
 */
export function resolveChatWidgetEscapeAction(
  state: ChatWidgetEscapeState
): ChatWidgetEscapeAction {
  if (
    state.key !== 'Escape' ||
    !state.isOpen ||
    state.isComposing ||
    state.defaultPrevented ||
    state.isAuthModalOpen ||
    state.hasExternalOverlay ||
    state.isTargetEditableOutsideWidget
  ) {
    return 'none';
  }

  if (state.isEditingCurrentTitle) return 'cancel_current_title_edit';
  if (state.editingConvId !== null) return 'cancel_history_rename';
  if (state.addContextModalOpen) return 'close_add_context_modal';
  if (state.isSearchOpen) return 'close_search';
  if (state.modelMenuOpen) return 'close_model_menu';
  if (state.sizeMenuOpen) return 'close_size_menu';
  if (state.showClearCurrentConfirm) return 'cancel_clear_current_confirm';
  if (state.showClearAllConfirm) return 'cancel_clear_all_confirm';
  if (state.confirmDeleteId !== null) return 'cancel_delete_confirm';

  return 'minimize_widget';
}
