// Auto-listen (#44): after a spoken question that asks something, or after every reply if the user chose so.
// The mic then waits one of these many seconds for words (8 unless picked).
export const LISTEN_SECS = [3, 5, 8, 10, 15];
export const listenWait = (secs) => (LISTEN_SECS.includes(secs) ? secs : 8);
export const listensAfter = (reply, every) => !!every || endsWithQuestion(reply);

// Whether a reply's last words are a question (bracketed cues, markdown links, emoji and closing quotes ignored).
export function endsWithQuestion(text) {
  const s = String(text ?? '')
    .replace(/\[[a-z][a-z ,-]{0,40}\]/gi, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // [name](url) → name
    .replace(/\[[a-z]+(?:[ ,-]+[a-z]+){0,3}\]\s*$/, '') // a free-form cue at the very end
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/[\s*_~`"'”’»)\]]+$/u, '');
  return /[?？]$/.test(s);
}
