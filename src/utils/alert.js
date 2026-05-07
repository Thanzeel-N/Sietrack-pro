import { Alert, Platform } from 'react-native';

/**
 * Cross-platform alert that works on both native and web.
 * On web, uses window.alert / window.confirm instead of Alert.alert.
 */
export function showAlert(title, message, buttons) {
  if (Platform.OS === 'web') {
    // Simple alert (no buttons or just OK)
    if (!buttons || buttons.length <= 1) {
      window.alert(`${title}\n${message || ''}`);
      if (buttons && buttons[0]?.onPress) buttons[0].onPress();
      return;
    }

    // Two buttons: Cancel + Action (like confirm dialog)
    if (buttons.length === 2) {
      const cancelBtn = buttons.find((b) => b.style === 'cancel') || buttons[0];
      const actionBtn = buttons.find((b) => b !== cancelBtn) || buttons[1];
      const result = window.confirm(`${title}\n${message || ''}`);
      if (result) {
        actionBtn.onPress?.();
      } else {
        cancelBtn.onPress?.();
      }
      return;
    }

    // Three+ buttons: use sequential confirms
    // Show main message, then ask for each action
    if (buttons.length >= 3) {
      const cancelBtn = buttons.find((b) => b.style === 'cancel');
      const actionBtns = buttons.filter((b) => b.style !== 'cancel');
      
      for (const btn of actionBtns) {
        const result = window.confirm(`${title}\n${message || ''}\n\n${btn.text}?`);
        if (result) {
          btn.onPress?.();
          return;
        }
      }
      // If all declined, treat as cancel
      cancelBtn?.onPress?.();
      return;
    }
  } else {
    Alert.alert(title, message, buttons);
  }
}

/**
 * Simple validation alert (just shows message with OK).
 */
export function showError(title, message) {
  showAlert(title, message);
}
