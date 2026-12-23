// Gemini Live prebuilt voices (speech-to-speech) and each look's default voice.
// These are the voices a Live call speaks in; they are not used for Classic replies, which are always text.
export const LIVE_DEFAULT_VOICE = 'Kore';
// Each look's own Live voice until the user picks another for it.
export const LIVE_LOOK_VOICES = { jarvis: 'Charon', glayos: 'Erinome', ultren: 'Algenib', sarah: 'Sulafat', adrian: 'Achird', rita: 'Despina' };
// The prebuilt voices and how Google describes each.
export const LIVE_VOICES = [
  ['Zephyr', 'Bright'], ['Puck', 'Upbeat'], ['Charon', 'Informative'], ['Kore', 'Firm'], ['Fenrir', 'Excitable'], ['Leda', 'Youthful'],
  ['Orus', 'Firm'], ['Aoede', 'Breezy'], ['Callirrhoe', 'Easy-going'], ['Autonoe', 'Bright'], ['Enceladus', 'Breathy'], ['Iapetus', 'Clear'],
  ['Umbriel', 'Easy-going'], ['Algieba', 'Smooth'], ['Despina', 'Smooth'], ['Erinome', 'Clear'], ['Algenib', 'Gravelly'], ['Rasalgethi', 'Informative'],
  ['Laomedeia', 'Upbeat'], ['Achernar', 'Soft'], ['Alnilam', 'Firm'], ['Schedar', 'Even'], ['Gacrux', 'Mature'], ['Pulcherrima', 'Forward'],
  ['Achird', 'Friendly'], ['Zubenelgenubi', 'Casual'], ['Vindemiatrix', 'Gentle'], ['Sadachbia', 'Lively'], ['Sadaltager', 'Knowledgeable'], ['Sulafat', 'Warm'],
].map(([id, style]) => ({ id, style }));
export const liveLookVoice = (look) => LIVE_LOOK_VOICES[look] ?? LIVE_DEFAULT_VOICE;
