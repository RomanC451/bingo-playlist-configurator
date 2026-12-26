import type { Locale } from "@/lib/i18n/locale";
import {
  AMBASSADOR_ACTION_LABELS,
  type AmbassadorActionType,
  type StarterTaskState,
} from "./scoring";

export type AmbassadorLang = Locale;

const LEVEL_NAMES: Record<Locale, Record<string, string>> = {
  en: {
    Susținător: "Supporter",
    Promotor: "Promoter",
    Ambasador: "Ambassador",
  },
  ro: {
    Susținător: "Susținător",
    Promotor: "Promotor",
    Ambasador: "Ambasador",
  },
};

const ACTION_LABELS_RO: Record<AmbassadorActionType, string> = {
  SHARE_POST: "Distribuire a unei postări oficiale",
  REPOST_STORY: "Redistribuire a unui story oficial",
  OWN_STORY: "Story propriu despre eveniment",
  OWN_POST: "Postare proprie despre eveniment",
  REEL: "Video promoțional sau reel",
  PARTICIPANT: "Participant înscris cu codul",
};

const REWARDS_RO: Record<string, string> = {
  "Bingo Muzical magnet": "Magnet Bingo Muzical",
  "Free raffle ticket": "Bilet gratuit la tombolă",
  "Personalized Bingo Muzical bag": "Geantă personalizată Bingo Muzical",
  "Free bingo card": "Carton de bingo gratuit",
  "Mention on the event page among active ambassadors":
    "Mențiune pe pagina evenimentului printre ambasadorii activi",
  "Official Ambassador Bingo Muzical shirt": "Tricou oficial Ambasador Bingo Muzical",
  "Free ticket to the event": "Bilet gratuit la eveniment",
  "Personalized digital thank-you": "Mulțumire digitală personalizată",
};

const ERRORS_RO: Record<string, string> = {
  "Sign in as an ambassador.": "Autentifică-te ca ambasador.",
  "Enter a code.": "Introdu un cod.",
  "Use 3 to 20 letters or numbers, for example MARIA10.": "Folosește între 3 și 20 de litere sau cifre.",
  "Use 3 to 20 letters or numbers.": "Folosește între 3 și 20 de litere sau cifre.",
  "Your signup still needs to be confirmed.": "Înscrierea ta încă trebuie confirmată.",
  "That code is already taken.": "Acest cod este deja folosit.",
  "Your ambassador code is already set.": "Codul tău de ambasador este deja setat.",
  "Could not save the code.": "Codul nu a putut fi salvat.",
  "Choose an activity and upload a screenshot.": "Alege o activitate și încarcă o captură de ecran.",
  "Choose an activity from the list.": "Alege o activitate din listă.",
  "Upload a screenshot of the action.": "Încarcă o captură de ecran a acțiunii.",
  "Keep the note under 500 characters.": "Nota trebuie să aibă sub 500 de caractere.",
  "Confirm your signup and choose a code before adding an action.":
    "Confirmă înscrierea și alege un cod înainte să adaugi o acțiune.",
  "Actions cannot be submitted yet.": "Acțiunile nu pot fi trimise încă.",
  "That screenshot or post link was already submitted.":
    "Această captură de ecran sau acest link a fost deja trimis.",
  "Could not save the action.": "Acțiunea nu a putut fi salvată.",
  "Could not load the ambassador page.": "Pagina de ambasador nu a putut fi încărcată.",
  "Screenshot not found.": "Captura de ecran nu a fost găsită.",
  "Could not load the screenshot.": "Captura de ecran nu a putut fi încărcată.",
  "Enter your email and password.": "Introdu emailul și parola.",
  "Invalid email or password.": "Email sau parolă greșită.",
  "Could not sign in.": "Nu te-ai putut autentifica.",
  "Enter your name, email, and password.": "Introdu numele, emailul și parola.",
  "Enter your name, a valid email, and a password of at least 8 characters.":
    "Introdu numele, un email valid și o parolă de cel puțin 8 caractere.",
  "That email was not confirmed. Sign in to request access again.":
    "Acest email nu a fost confirmat. Autentifică-te ca să ceri din nou accesul.",
  "That email is already registered.": "Acest email este deja înregistrat.",
  "Could not create the ambassador account.": "Contul de ambasador nu a putut fi creat.",
  "Could not create the account.": "Contul nu a putut fi creat.",
  "Only a rejected signup can request access again.":
    "Doar o înscriere respinsă poate cere din nou accesul.",
  "Could not request access again.": "Nu s-a putut cere din nou accesul.",
  "Could not load your score.": "Scorul nu a putut fi încărcat.",
  "Could not load the ranking.": "Clasamentul nu a putut fi încărcat.",
  "Could not copy the code.": "Codul nu a putut fi copiat.",
  "Choose a screenshot of the action.": "Alege o captură de ecran a acțiunii.",
};

export const ambassadorCopy = {
  en: {
    header: "Ambassadors",
    language: "Language",
    english: "English",
    romanian: "Română",
    signInTitle: "Ambassador sign in",
    signInLead: "Log the actions you do for the event and follow your score.",
    email: "Email",
    password: "Password",
    signIn: "Sign in",
    signingIn: "Signing in…",
    signInFailed: "Could not sign in.",
    forgotPassword:
      "Forgot your password? Ask the organizing team to reset it. If a signup was not confirmed, sign in to request access again.",
    noAccount: "No account?",
    requestAccess: "Request access",
    registerTitle: "Become an ambassador",
    registerLead: "The organizing team confirms each signup before actions can be added.",
    name: "Name",
    sending: "Sending…",
    createFailed: "Could not create the account.",
    alreadyRegistered: "Already registered?",
    hello: (name: string) => `Hello, ${name}`,
    signOut: "Sign out",
    pendingSignup:
      "Your signup is waiting for the organizing team to confirm it. After that you can create your code, share a post or story, and create an original post or story.",
    rejectedSignup: "Your signup was not confirmed.",
    requestAgain: "Request access again",
    requestAgainFailed: "Could not request access again.",
    gettingStarted: "Getting started",
    hide: "Hide",
    tasksDone: (done: number) => `${done} of 3 done`,
    createCode: "Create your ambassador code",
    codeReady: "Your code is ready to share.",
    codeNeeded: "Participants use this code when they register.",
    setCode: "Set code",
    shareTask: "Share a post or story",
    shareDetail: "Share an official post or story, then send a screenshot.",
    shareLocked: "Set your code first. Then you can log a share.",
    addShare: "Add a share",
    originalTask: "Create an original post or story",
    originalDetail: "Post something original about the event and mention the organizer.",
    originalLocked: "Set your code first. Then you can log an original post.",
    addOriginal: "Add an original post",
    overviewTab: "Overview",
    rankingTab: "Ranking",
    rankingTitle: "Ambassador ranking",
    rankingLead: "Approved ambassadors, ordered by approved points. Points waiting for review do not change the place.",
    rulesLink: "Rules",
    rulesTitle: "Ambassador rules",
    rulesLead: "Points count only after the organizing team approves the action.",
    rulesPointsTitle: "Points",
    rulesLevelsTitle: "Reward levels",
    rulesValidTitle: "What counts",
    rulesShare: "A share or story repost must be public. Send a screenshot.",
    rulesOriginal: "An original post or story must describe the event correctly and mention the organizer. Send a screenshot.",
    rulesReel: "A promo video or reel must be public and about the event. Send a screenshot.",
    rulesParticipant: "A participant who registers with your code adds points after the organizing team credits that registration.",
    rulesScreenshot: "Social actions need a screenshot. The same screenshot or post link cannot be submitted twice.",
    rulesNeedPublic: "Public",
    rulesNeedShot: "Screenshot",
    rulesNeedEvent: "About the event",
    rulesNeedCorrect: "Correct description",
    rulesNeedOrganizer: "Mention the organizer",
    rulesNeedCredit: "After the team credits it",
    rulesNoDup: "Same screenshot or link only once",
    backToDashboard: "Back to the dashboard",
    rankingYou: "You",
    rankingEmpty: "No ambassadors are in the ranking yet.",
    rankingLoading: "Loading the ranking…",
    rankingFailed: "Could not load the ranking.",
    noCodeYet: "No code yet",
    currentScore: "Your points:",
    waitingReview: (points: string) => `${points} waiting for review`,
    yourCode: "Your code",
    copy: "Copy",
    copied: "Copied",
    codeLater: "Your code will show here after you set it.",
    nextReward: (level: string) => `Next reward: ${level}`,
    rewardsUnlocked: "Rewards unlocked",
    history: "Activity history",
    addActivity: "Add an activity",
    emptyHistory: "Nothing submitted yet. Use Add an activity to log a share or an original post.",
    emptyHistoryNoCode: "Activity will show up here after you set a code and submit one.",
    note: "Note:",
    submitted: "Submitted for review.",
    openPost: "Open post",
    notApproved: "This activity was not approved.",
    resubmitted: "Resubmitted",
    submitAgain: "Submit again",
    activitySubmitted: "Activity submitted for review.",
    codeSaved: "Ambassador code saved.",
    loadFailed: "Could not load your score.",
    loading: "Loading your score…",
    copyFailed: "Could not copy the code.",
    locked: "Locked",
    todo: "To do",
    waiting: "Waiting",
    done: "Done",
    tryAgain: "Try again",
    approved: "Approved",
    rejected: "Rejected",
    participant: "Participant",
    screenshotOf: (label: string) => `Screenshot of ${label}`,
    bannerAlt: "Bingo Muzical event banner",
    closeDialog: "Close dialog",
    activityHelp:
      "Shares must be public. Your own posts must describe the event correctly and mention the organizer.",
    activity: "Activity",
    required: "(required)",
    optional: "(optional)",
    screenshot: "Screenshot",
    chooseScreenshot: "Choose a screenshot",
    screenshotTypes: "JPEG, PNG, WebP, or GIF",
    screenshotPreview: "Selected screenshot preview",
    chooseScreenshotError: "Choose a screenshot of the action.",
    postLink: "Link to the post",
    noteField: "Note",
    cancel: "Cancel",
    saving: "Saving…",
    submitReview: "Submit for review",
    saveActionFailed: "Could not save the action.",
    invalidCode: "Use 3 to 20 letters or numbers.",
    setCodeTitle: "Set your ambassador code",
    codeHelp: "Participants enter this code when they register. Use 3 to 20 letters or numbers.",
    ambassadorCode: "Ambassador code",
    saveCode: "Save code",
    saveCodeFailed: "Could not save the code.",
    close: "Close",
  },
  ro: {
    header: "Ambasadori",
    language: "Limbă",
    english: "English",
    romanian: "Română",
    signInTitle: "Autentificare ambasador",
    signInLead: "Înregistrează acțiunile pentru eveniment și urmărește scorul.",
    email: "Email",
    password: "Parolă",
    signIn: "Intră în cont",
    signingIn: "Se autentifică…",
    signInFailed: "Nu te-ai putut autentifica.",
    forgotPassword:
      "Ți-ai uitat parola? Cere echipei de organizare să o reseteze. Dacă înscrierea nu a fost confirmată, autentifică-te ca să ceri din nou accesul.",
    noAccount: "Nu ai cont?",
    requestAccess: "Cere acces",
    registerTitle: "Devino ambasador",
    registerLead: "Echipa de organizare confirmă fiecare înscriere înainte să poți adăuga acțiuni.",
    name: "Nume",
    sending: "Se trimite…",
    createFailed: "Contul nu a putut fi creat.",
    alreadyRegistered: "Ai deja cont?",
    hello: (name: string) => `Salut, ${name}`,
    signOut: "Ieși din cont",
    pendingSignup:
      "Înscrierea ta așteaptă confirmarea echipei de organizare. După aceea poți crea codul, distribui o postare sau un story și crea o postare sau un story original.",
    rejectedSignup: "Înscrierea ta nu a fost confirmată.",
    requestAgain: "Cere din nou accesul",
    requestAgainFailed: "Nu s-a putut cere din nou accesul.",
    gettingStarted: "Primii pași",
    hide: "Ascunde",
    tasksDone: (done: number) => `${done} din 3 gata`,
    createCode: "Creează codul de ambasador",
    codeReady: "Codul tău este gata de împărtășit.",
    codeNeeded: "Participanții folosesc acest cod când se înscriu.",
    setCode: "Setează codul",
    shareTask: "Distribuie o postare sau un story",
    shareDetail: "Distribuie o postare sau un story oficial, apoi trimite o captură de ecran.",
    shareLocked: "Setează mai întâi codul. Apoi poți înregistra o distribuire.",
    addShare: "Adaugă o distribuire",
    originalTask: "Creează o postare sau un story original",
    originalDetail: "Publică ceva original despre eveniment și menționează organizatorul.",
    originalLocked: "Setează mai întâi codul. Apoi poți înregistra o postare originală.",
    addOriginal: "Adaugă o postare originală",
    overviewTab: "Prezentare",
    rankingTab: "Clasament",
    rankingTitle: "Clasamentul ambasadorilor",
    rankingLead: "Ambasadorii confirmați, ordonați după punctele aprobate. Punctele în așteptare nu schimbă locul.",
    rulesLink: "Regulament",
    rulesTitle: "Regulamentul ambasadorilor",
    rulesLead: "Punctele se adună doar după ce echipa de organizare aprobă acțiunea.",
    rulesPointsTitle: "Puncte",
    rulesLevelsTitle: "Niveluri de recompensă",
    rulesValidTitle: "Ce se ia în calcul",
    rulesShare: "Distribuirea sau redistribuirea unui story trebuie să fie publică. Trimite o captură de ecran.",
    rulesOriginal: "Postarea sau story-ul original trebuie să descrie corect evenimentul și să menționeze organizatorul. Trimite o captură de ecran.",
    rulesReel: "Videoclipul promoțional sau reel-ul trebuie să fie public și despre eveniment. Trimite o captură de ecran.",
    rulesParticipant: "Un participant care se înscrie cu codul tău aduce puncte după ce echipa de organizare creditează înscrierea.",
    rulesScreenshot: "Acțiunile pe rețele au nevoie de o captură de ecran. Aceeași captură sau același link nu pot fi trimise de două ori.",
    rulesNeedPublic: "Public",
    rulesNeedShot: "Captură",
    rulesNeedEvent: "Despre eveniment",
    rulesNeedCorrect: "Descriere corectă",
    rulesNeedOrganizer: "Menționează organizatorul",
    rulesNeedCredit: "După ce echipa creditează",
    rulesNoDup: "Aceeași captură sau același link o singură dată",
    backToDashboard: "Înapoi la panou",
    rankingYou: "Tu",
    rankingEmpty: "Încă nu există ambasadori în clasament.",
    rankingLoading: "Se încarcă clasamentul…",
    rankingFailed: "Clasamentul nu a putut fi încărcat.",
    noCodeYet: "Fără cod încă",
    currentScore: "Punctele tale:",
    waitingReview: (points: string) => `${points} în așteptarea verificării`,
    yourCode: "Codul tău",
    copy: "Copiază",
    copied: "Copiat",
    codeLater: "Codul va apărea aici după ce îl setezi.",
    nextReward: (level: string) => `Următoarea recompensă: ${level}`,
    rewardsUnlocked: "Recompense deblocate",
    history: "Istoric activități",
    addActivity: "Adaugă o activitate",
    emptyHistory:
      "Încă nu ai trimis nimic. Folosește Adaugă o activitate ca să înregistrezi o distribuire sau o postare originală.",
    emptyHistoryNoCode: "Activitățile apar aici după ce setezi un cod și trimiți una.",
    note: "Notă:",
    submitted: "Trimis spre verificare.",
    openPost: "Deschide postarea",
    notApproved: "Această activitate nu a fost aprobată.",
    resubmitted: "Retrimis",
    submitAgain: "Trimite din nou",
    activitySubmitted: "Activitatea a fost trimisă spre verificare.",
    codeSaved: "Codul de ambasador a fost salvat.",
    loadFailed: "Scorul nu a putut fi încărcat.",
    loading: "Se încarcă scorul…",
    copyFailed: "Codul nu a putut fi copiat.",
    locked: "Blocat",
    todo: "De făcut",
    waiting: "În așteptare",
    done: "Gata",
    tryAgain: "Încearcă din nou",
    approved: "Aprobat",
    rejected: "Respins",
    participant: "Participant",
    screenshotOf: (label: string) => `Captură de ecran pentru ${label}`,
    bannerAlt: "Bannerul evenimentului Bingo Muzical",
    closeDialog: "Închide fereastra",
    activityHelp:
      "Distribuirile trebuie să fie publice. Postările proprii trebuie să descrie corect evenimentul și să menționeze organizatorul.",
    activity: "Activitate",
    required: "(obligatoriu)",
    optional: "(opțional)",
    screenshot: "Captură de ecran",
    chooseScreenshot: "Alege o captură de ecran",
    screenshotTypes: "JPEG, PNG, WebP sau GIF",
    screenshotPreview: "Previzualizarea capturii selectate",
    chooseScreenshotError: "Alege o captură de ecran a acțiunii.",
    postLink: "Link către postare",
    noteField: "Notă",
    cancel: "Anulează",
    saving: "Se salvează…",
    submitReview: "Trimite spre verificare",
    saveActionFailed: "Acțiunea nu a putut fi salvată.",
    invalidCode: "Folosește între 3 și 20 de litere sau cifre.",
    setCodeTitle: "Setează codul de ambasador",
    codeHelp: "Participanții introduc acest cod când se înscriu. Folosește între 3 și 20 de litere sau cifre.",
    ambassadorCode: "Cod de ambasador",
    saveCode: "Salvează codul",
    saveCodeFailed: "Codul nu a putut fi salvat.",
    close: "Închide",
  },
} as const;

export type AmbassadorCopy = (typeof ambassadorCopy)[Locale];

export function formatAmbassadorPoints(points: number, lang: Locale): string {
  if (lang === "en") return `${points} ${points === 1 ? "point" : "points"}`;
  if (points === 1) return "1 punct";
  return `${points} puncte`;
}

export function ambassadorLevelName(name: string, lang: Locale): string {
  return LEVEL_NAMES[lang][name] ?? name;
}

export function ambassadorActionLabel(type: string, lang: Locale, fallback: string): string {
  if (lang === "ro" && type in ACTION_LABELS_RO) {
    return ACTION_LABELS_RO[type as AmbassadorActionType];
  }
  if (type in AMBASSADOR_ACTION_LABELS) {
    return AMBASSADOR_ACTION_LABELS[type as AmbassadorActionType];
  }
  return fallback;
}

export function ambassadorReward(reward: string, lang: Locale): string {
  if (lang === "ro") return REWARDS_RO[reward] ?? reward;
  return reward;
}

export function translateAmbassadorError(message: string, lang: Locale): string {
  if (lang === "en") return message;
  return ERRORS_RO[message] ?? message;
}

export function starterTaskLabel(state: StarterTaskState | "locked", lang: Locale): string {
  const copy = ambassadorCopy[lang];
  if (state === "locked") return copy.locked;
  if (state === "todo") return copy.todo;
  if (state === "waiting") return copy.waiting;
  if (state === "done") return copy.done;
  return copy.tryAgain;
}
