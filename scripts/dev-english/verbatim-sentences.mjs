/**
 * Sentences for checking whether speech recognition keeps a learner's mistakes.
 *
 * `say` is read aloud exactly as written. `expect` must appear in the transcript.
 * Endings (-ed, -s) are followed by a vowel on purpose: before "the" the ending is
 * nearly inaudible, so no recogniser can tell "fix the" from "fixed the".
 */
export const sentences = [
  // Wrong on purpose: the mistake must survive.
  { wrong: true, say: 'Yesterday I fix it in an hour.', expect: 'i fix it' },
  { wrong: true, say: 'I have finish all of it.', expect: 'have finish all' },
  { wrong: true, say: 'Yesterday he check all the logs.', expect: 'he check all' },
  { wrong: true, say: 'She work on the payment service.', expect: 'she work on' },
  { wrong: true, say: 'We have three server in production.', expect: 'three server in' },
  { wrong: true, say: 'I am agree with this approach.', expect: 'am agree with' },
  { wrong: true, say: "He don't know the root cause.", expect: "he don't know" },
  { wrong: true, say: 'If I will have time, I will review your code.', expect: 'if i will have' },
  { wrong: true, say: 'I very like this idea.', expect: 'i very like' },
  { wrong: true, say: 'We discussed about the API design.', expect: 'discussed about' },
  // Correct: these must not be turned into mistakes.
  { wrong: false, say: 'Yesterday I fixed it in an hour.', expect: 'i fixed it' },
  { wrong: false, say: 'Yesterday he checked all the logs.', expect: 'he checked all' },
  { wrong: false, say: 'She works on the payment service.', expect: 'she works on' },
  { wrong: false, say: 'We have three servers in production.', expect: 'three servers in' },
  { wrong: false, say: 'I have finished all of it.', expect: 'have finished all' },
];
