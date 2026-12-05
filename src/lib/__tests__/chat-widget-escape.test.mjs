import { describe, it } from 'node:test';
import assert from 'node:assert';
import { resolveChatWidgetEscapeAction } from '../ai/chat-widget-escape.ts';

function createBaseState(overrides = {}) {
  return {
    key: 'Escape',
    isOpen: true,
    isComposing: false,
    defaultPrevented: false,
    isAuthModalOpen: false,
    hasExternalOverlay: false,
    isTargetEditableOutsideWidget: false,
    isEditingCurrentTitle: false,
    editingConvId: null,
    addContextModalOpen: false,
    isSearchOpen: false,
    modelMenuOpen: false,
    sizeMenuOpen: false,
    showClearCurrentConfirm: false,
    showClearAllConfirm: false,
    confirmDeleteId: null,
    ...overrides,
  };
}

describe('AI Tutor Chat Widget Escape Handling', () => {
  it('minimizes the chat widget when Escape is pressed and no inner overlays are open', () => {
    assert.strictEqual(resolveChatWidgetEscapeAction(createBaseState()), 'minimize_widget');
  });

  it('ignores non-Escape keys and closed widget states', () => {
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ key: 'Enter' })),
      'none'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ isOpen: false })),
      'none'
    );
  });

  it('ignores Escape during IME composition, prevented events, or external modals/inputs', () => {
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ isComposing: true })),
      'none'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ defaultPrevented: true })),
      'none'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ isAuthModalOpen: true })),
      'none'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ hasExternalOverlay: true })),
      'none'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(
        createBaseState({ isTargetEditableOutsideWidget: true })
      ),
      'none'
    );
  });

  it('dismisses inner UI layers before minimizing the widget', () => {
    assert.strictEqual(
      resolveChatWidgetEscapeAction(
        createBaseState({ isEditingCurrentTitle: true, addContextModalOpen: true })
      ),
      'cancel_current_title_edit'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ editingConvId: 'conv_1' })),
      'cancel_history_rename'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(
        createBaseState({ addContextModalOpen: true, isSearchOpen: true })
      ),
      'close_add_context_modal'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(
        createBaseState({ isSearchOpen: true, modelMenuOpen: true })
      ),
      'close_search'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(
        createBaseState({ modelMenuOpen: true, sizeMenuOpen: true })
      ),
      'close_model_menu'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ sizeMenuOpen: true })),
      'close_size_menu'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ showClearCurrentConfirm: true })),
      'cancel_clear_current_confirm'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ showClearAllConfirm: true })),
      'cancel_clear_all_confirm'
    );
    assert.strictEqual(
      resolveChatWidgetEscapeAction(createBaseState({ confirmDeleteId: 'conv_2' })),
      'cancel_delete_confirm'
    );
  });
});
