// Shared with the panel, which offers Reconnect when it sees KEYCHAIN_BLOCKED. Host errors cross
// RPC as text only, so the text is the signal.
export const KEYCHAIN_BLOCKED = "The panel cannot read the Grok Bot login from the keychain. Reconnect to ask macOS again.";
export const KEYCHAIN_WAITING = "Answer the macOS keychain prompt on the machine running Grok Bot.";
