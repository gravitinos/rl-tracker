/**
 * Verified phrases from @poteto's posts. The only poteto copy the app may show:
 * components take a PotetoPhraseId, so an invented quote cannot type-check.
 */
export const POTETO_PROFILE_URL = "https://x.com/poteto";

export const POTETO_PHRASES = {
  megacooking: { text: "megacooking", url: "https://x.com/poteto/status/2132262051376721948" },
  letTheTeamCook: { text: "let the team cook", url: "https://x.com/poteto/status/2131846649836347745" },
  skillIssue: { text: "skill issue", url: "https://x.com/poteto/status/2131252096146227412" },
  generationalPrompter: { text: "generational prompter", url: "https://x.com/poteto/status/2131857166516547991" },
  buildThingsOnlyYouCan: {
    text: "build things that only you can build",
    url: "https://x.com/poteto/status/2132239697800048735",
  },
  believeInUBigDawg: { text: "i believe in u big dawg", url: "https://x.com/poteto/status/2130563337302004007" },
  nowWereTalking: { text: "now we’re talking", url: "https://x.com/poteto/status/2131489958393446786" },
  directionallyRight: { text: "directionally right", url: "https://x.com/poteto/status/2131818672524329410" },
  unironicallyTrue: { text: "unironically true", url: "https://x.com/poteto/status/2131805542356258912" },
  fiveHundredIqMove: { text: "500iq move", url: "https://x.com/poteto/status/2132372676937421277" },
  prompterOfTheYear: { text: "prompter of the year", url: "https://x.com/poteto/status/2131902019049062418" },
  learnMoreWords: { text: "learn more words", url: "https://x.com/poteto/status/2132279637657235527" },
  delusionalGoalsWork: { text: "delusional goals work", url: "https://x.com/poteto/status/2130720250438230217" },
  legendaryRun: { text: "what a legendary run", url: "https://x.com/poteto/status/2131228440674124064" },
  wellDeserved: { text: "well deserved", url: "https://x.com/poteto/status/2131420597406384434" },
  csNotDead: {
    text: "turns out computer science is not dead",
    url: "https://x.com/poteto/status/2130820658011517434",
  },
  doingMyPart: { text: "im doing my part", url: "https://x.com/poteto/status/2130380605074604506" },
  rageprompt: {
    text: "rageprompt like a super overlord",
    url: "https://x.com/poteto/status/2131783153215766591",
  },
} as const;

export type PotetoPhraseId = keyof typeof POTETO_PHRASES;
