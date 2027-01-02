export type UiLang = "en" | "te" | "bilingual";

export interface VidyaStrings {
  badge: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  vidyaGreeting: string;
  questionLabel: string;
  questionPlaceholder: string;
  voiceBtn: string;
  stopVoiceBtn: string;
  uploadPhotoBtn: string;
  uploadPdfBtn: string;
  uploadHandwritingBtn: string;
  readingFile: string;
  sampleHeading: string;
  alreadyTriedToggle: string;
  attemptedAnswerLabel: string;
  attemptedAnswerPlaceholder: string;
  workingStepsLabel: string;
  workingStepsPlaceholder: string;
  startBtn: string;
  startingBtn: string;
  questionStepLabel: (n: number) => string;
  submitAnswer: string;
  checkingAnswer: string;
  stillStuck: string;
  tryAgain: string;
  listen: string;
  whatIsYourAnswer: string;
  tellMeWhatYouThink: string;
  answerPlaceholderNum: string;
  answerPlaceholderText: string;
  answerPlaceholderX: string;
  howSureLabel: string;
  sureGuessing: string;
  sureLittle: string;
  sureVery: string;
  showWorkToggle: string;
  easierQuestion: string;
  easierYes: string;
  easierNo: string;
  gentleMissingAnswer: string;
  gentleRetry: string;
  previousAnswersTitle: string;
  resultsHeading: string;
  doingWell: string;
  mightConfuse: string;
  learnTogether: string;
  tryOnYourOwn: string;
  whyDoYouThink: string;
  askTeacherNote: string;
  askTeacherBtn: string;
  wordMeaningsTitle: string;
  zoomIn: string;
  zoomOut: string;
  fullscreen: string;
  closePreview: string;
  modeDiagnose: string;
  modeExplain: string;
  modePractise: string;
  newQuestionBtn: string;
  howItWorksToggle: string;
  topicsBtn: string;
  englishOnlyNotice: string;
}

export const VIDYA_COPY: Record<UiLang, VidyaStrings> = {
  en: {
    badge: "Your friendly study companion",
    welcomeTitle: "Hi! I’m Vidya. Show me the question you’re finding difficult.",
    welcomeSubtitle: "Type it, speak it, or upload a photo or diagram. We’ll work through it one simple step at a time.",
    vidyaGreeting: "No pressure — take your time. Let’s look at this together.",
    questionLabel: "Your question",
    questionPlaceholder: "Type or paste your question here…",
    voiceBtn: "Speak",
    stopVoiceBtn: "Stop",
    uploadPhotoBtn: "Upload photo / diagram",
    uploadPdfBtn: "Upload PDF",
    uploadHandwritingBtn: "Upload handwritten working",
    readingFile: "Reading your file…",
    sampleHeading: "Or try a sample question:",
    alreadyTriedToggle: "I already tried answering (optional)",
    attemptedAnswerLabel: "What answer did you get?",
    attemptedAnswerPlaceholder: "Enter your answer",
    workingStepsLabel: "Show your steps (optional)",
    workingStepsPlaceholder: "Write how you tried to solve it…",
    startBtn: "Let’s look at it",
    startingBtn: "Reading your question…",
    questionStepLabel: (n) => `Question ${n}`,
    submitAnswer: "Submit Answer",
    checkingAnswer: "Checking…",
    stillStuck: "I’m still stuck",
    tryAgain: "Try again",
    listen: "Listen",
    whatIsYourAnswer: "What’s your answer?",
    tellMeWhatYouThink: "Tell me what you think.",
    answerPlaceholderNum: "Enter your answer",
    answerPlaceholderText: "Type your explanation",
    answerPlaceholderX: "Enter the value of x",
    howSureLabel: "How sure are you?",
    sureGuessing: "Just guessing",
    sureLittle: "A little sure",
    sureVery: "Very sure",
    showWorkToggle: "Show how I solved it",
    easierQuestion: "Was this easier to understand?",
    easierYes: "Yes, clearer",
    easierNo: "Still tricky",
    gentleMissingAnswer: "Take your time! Enter an answer or tap “I’m still stuck” if you need help.",
    gentleRetry: "That’s okay. Let’s try looking at it differently.",
    previousAnswersTitle: "Your previous answers",
    resultsHeading: "Here’s what we found together",
    doingWell: "What you’re doing well",
    mightConfuse: "What might be confusing you",
    learnTogether: "Let’s understand it together",
    tryOnYourOwn: "Try a question on your own",
    whyDoYouThink: "Why do you think this?",
    askTeacherNote: "We noticed a few mixed clues, so we shared this with your teacher so you can get personal help.",
    askTeacherBtn: "Let’s ask your teacher",
    wordMeaningsTitle: "Word meanings",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fullscreen: "Enlarge image",
    closePreview: "Close",
    modeDiagnose: "Help me find where I’m stuck",
    modeExplain: "Explain it to me",
    modePractise: "Practise a similar question",
    newQuestionBtn: "Ask another question",
    howItWorksToggle: "How VidyaBridge works (for judges & teachers)",
    topicsBtn: "Topics you can practise",
    englishOnlyNotice: "This question is checking English wording directly, so it stays in English.",
  },
  te: {
    badge: "మీ స్నేహపూర్వక అధ్యయన సహాయకురాలు",
    welcomeTitle: "హాయ్! నేను విద్య. మీకు కష్టంగా ఉన్న ప్రశ్నను చూపించండి.",
    welcomeSubtitle: "టైప్ చేయండి, మాట్లాడండి, లేదా ఫోటో / పటం అప్‌లోడ్ చేయండి. ఒక్కో చిన్న అడుగుతో కలిసి అర్థం చేసుకుందాం.",
    vidyaGreeting: "తొందర ఏమీ లేదు — నిదానంగా చదవండి. కలిసి చూద్దాం.",
    questionLabel: "మీ ప్రశ్న",
    questionPlaceholder: "మీ ప్రశ్నను ఇక్కడ టైప్ చేయండి…",
    voiceBtn: "మాట్లాడండి",
    stopVoiceBtn: "ఆపండి",
    uploadPhotoBtn: "ఫోటో / పటం అప్‌లోడ్",
    uploadPdfBtn: "PDF అప్‌లోడ్",
    uploadHandwritingBtn: "చేతిరాత జవాబు అప్‌లోడ్",
    readingFile: "మీ ఫైల్ చదువుతున్నాము…",
    sampleHeading: "లేదా ఒక నమూనా ప్రశ్నను ప్రయత్నించండి:",
    alreadyTriedToggle: "నేను ఇప్పటికే ప్రయత్నించాను (ఐచ్ఛికం)",
    attemptedAnswerLabel: "మీకు ఏ సమాధానం వచ్చింది?",
    attemptedAnswerPlaceholder: "మీ సమాధానం రాయండి",
    workingStepsLabel: "మీరు చేసిన అడుగులు (ఐచ్ఛికం)",
    workingStepsPlaceholder: "మీరు ఎలా సాధించారో రాయండి…",
    startBtn: "చూద్దాం",
    startingBtn: "ప్రశ్నను చదువుతున్నాము…",
    questionStepLabel: (n) => `ప్రశ్న ${n}`,
    submitAnswer: "సమాధానం ఇవ్వండి",
    checkingAnswer: "చూస్తున్నాము…",
    stillStuck: "నాకు ఇంకా అర్థం కాలేదు",
    tryAgain: "మళ్ళీ ప్రయత్నించండి",
    listen: "వినండి",
    whatIsYourAnswer: "మీ సమాధానం ఏమిటి?",
    tellMeWhatYouThink: "మీ ఆలోచన చెప్పండి.",
    answerPlaceholderNum: "మీ సమాధానం రాయండి",
    answerPlaceholderText: "మీ వివరణ రాయండి",
    answerPlaceholderX: "x విలువ రాయండి",
    howSureLabel: "మీకు ఎంత నమ్మకం ఉంది?",
    sureGuessing: "ఊహిస్తున్నాను",
    sureLittle: "కొంచెం తెలుసు",
    sureVery: "పూర్తిగా తెలుసు",
    showWorkToggle: "నేను ఎలా చేశానో చూపిస్తాను",
    easierQuestion: "ఇది అర్థం చేసుకోవడం సులభంగా ఉందా?",
    easierYes: "అవును, స్పష్టంగా ఉంది",
    easierNo: "ఇంకా కష్టంగా ఉంది",
    gentleMissingAnswer: "నిదానంగా ఆలోచించండి! సమాధానం రాయండి లేదా సహాయం కావాలంటే “నాకు ఇంకా అర్థం కాలేదు” నొక్కండి.",
    gentleRetry: "పర్వాలేదు. దీన్ని మరో విధంగా చూద్దాం.",
    previousAnswersTitle: "మీ మునుపటి సమాధానాలు",
    resultsHeading: "మనం కలిసి కనుగొన్న విషయం",
    doingWell: "మీకు బాగా వస్తున్నది",
    mightConfuse: "మీకు గందరగోళంగా ఉన్న భాగం",
    learnTogether: "కలిసి అర్థం చేసుకుందాం",
    tryOnYourOwn: "మీరే ఒక ప్రశ్న ప్రయత్నించండి",
    whyDoYouThink: "ఎందుకు ఇలా అనుకుంటున్నారు?",
    askTeacherNote: "మీ సమాధానాలలో కొంత గందరగోళం కనిపించింది, కాబట్టి సహాయం కోసం మీ ఉపాధ్యాయులకు పంపాము.",
    askTeacherBtn: "ఉపాధ్యాయులను అడుగుదాం",
    wordMeaningsTitle: "పదాల అర్థాలు",
    zoomIn: "పెద్దది చేయండి",
    zoomOut: "చిన్నది చేయండి",
    fullscreen: "పూర్తి చిత్రం చూడండి",
    closePreview: "మూసివేయండి",
    modeDiagnose: "నాకు ఎక్కడ కష్టంగా ఉందో కనుగొనండి",
    modeExplain: "నాకు వివరించండి",
    modePractise: "ఇలాంటి ప్రశ్నలు సాధన చేయండి",
    newQuestionBtn: "మరో ప్రశ్న అడగండి",
    howItWorksToggle: "VidyaBridge ఎలా పనిచేస్తుంది (న్యాయనిర్ణేతలు & ఉపాధ్యాయులకు)",
    topicsBtn: "సాధన చేయగల అంశాలు",
    englishOnlyNotice: "ఈ ప్రశ్న ఇంగ్లీష్ పదాలను పరీక్షిస్తోంది కాబట్టి ఇంగ్లీష్‌లోనే చూపిస్తున్నాము.",
  },
  bilingual: {
    badge: "Study Companion · అధ్యయన సహాయకురాలు",
    welcomeTitle: "Hi! I’m Vidya · హాయ్! నేను విద్య.",
    welcomeSubtitle: "Show me the question you’re finding difficult — type, speak, or upload a photo. మీకు కష్టంగా ఉన్న ప్రశ్నను చూపించండి.",
    vidyaGreeting: "Take your time — నిదానంగా ఆలోచించండి. Let’s look at this together.",
    questionLabel: "Your question · మీ ప్రశ్న",
    questionPlaceholder: "Type or paste your question… / మీ ప్రశ్నను రాయండి…",
    voiceBtn: "Speak · మాట్లాడండి",
    stopVoiceBtn: "Stop · ఆపండి",
    uploadPhotoBtn: "Photo / Diagram · పటం",
    uploadPdfBtn: "PDF",
    uploadHandwritingBtn: "Handwriting · చేతిరాత",
    readingFile: "Reading file… · చదువుతున్నాము…",
    sampleHeading: "Try a sample · నమూనా ప్రశ్న:",
    alreadyTriedToggle: "I already tried (optional) · నేను ప్రయత్నించాను",
    attemptedAnswerLabel: "Your answer · మీ సమాధానం",
    attemptedAnswerPlaceholder: "Enter your answer · మీ సమాధానం",
    workingStepsLabel: "Your steps · మీ అడుగులు",
    workingStepsPlaceholder: "Show how you tried it…",
    startBtn: "Let’s look at it · చూద్దాం",
    startingBtn: "Reading… · చదువుతున్నాము…",
    questionStepLabel: (n) => `Question ${n} · ప్రశ్న ${n}`,
    submitAnswer: "Submit Answer · సమాధానం ఇవ్వండి",
    checkingAnswer: "Checking… · చూస్తున్నాము…",
    stillStuck: "I’m still stuck · నాకు ఇంకా అర్థం కాలేదు",
    tryAgain: "Try again · మళ్ళీ ప్రయత్నించండి",
    listen: "Listen · వినండి",
    whatIsYourAnswer: "What’s your answer? · మీ సమాధానం ఏమిటి?",
    tellMeWhatYouThink: "Tell me what you think · మీ ఆలోచన చెప్పండి",
    answerPlaceholderNum: "Enter your answer",
    answerPlaceholderText: "Type your explanation",
    answerPlaceholderX: "Enter the value of x",
    howSureLabel: "How sure are you? · ఎంత నమ్మకం ఉంది?",
    sureGuessing: "Just guessing · ఊహిస్తున్నాను",
    sureLittle: "A little sure · కొంచెం తెలుసు",
    sureVery: "Very sure · పూర్తిగా తెలుసు",
    showWorkToggle: "Show how I solved it · నేను ఎలా చేశాను",
    easierQuestion: "Was this easier to understand? · సులభంగా ఉందా?",
    easierYes: "Yes · అవును",
    easierNo: "Still tricky · ఇంకా కష్టం",
    gentleMissingAnswer: "Take your time! Enter an answer or tap “I’m still stuck”. / సమాధానం రాయండి లేదా “నాకు ఇంకా అర్థం కాలేదు” నొక్కండి.",
    gentleRetry: "That’s okay. Let’s try looking at it differently. · పర్వాలేదు, మరో విధంగా చూద్దాం.",
    previousAnswersTitle: "Your previous answers · మీ మునుపటి సమాధానాలు",
    resultsHeading: "What we found together · కలిసి కనుగొన్న విషయం",
    doingWell: "What you’re doing well · బాగా వస్తున్నది",
    mightConfuse: "What might be confusing you · గందరగోళంగా ఉన్న భాగం",
    learnTogether: "Let’s understand it together · కలిసి అర్థం చేసుకుందాం",
    tryOnYourOwn: "Try one on your own · మీరే ప్రయత్నించండి",
    whyDoYouThink: "Why do you think this? · ఎందుకు ఇలా?",
    askTeacherNote: "We shared this with your teacher so you can get personal help. · ఉపాధ్యాయులకు పంపాము.",
    askTeacherBtn: "Let’s ask your teacher · ఉపాధ్యాయులను అడుగుదాం",
    wordMeaningsTitle: "Word meanings · పదాల అర్థాలు",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fullscreen: "Enlarge · పెద్ద చిత్రం",
    closePreview: "Close · మూసివేయండి",
    modeDiagnose: "Help me find where I’m stuck",
    modeExplain: "Explain it to me · వివరించండి",
    modePractise: "Practise similar · సాధన",
    newQuestionBtn: "Ask another question · మరో ప్రశ్న",
    howItWorksToggle: "How VidyaBridge works (judges & teachers)",
    topicsBtn: "Topics you can practise · అంశాలు",
    englishOnlyNotice: "This step checks English wording directly, so the question stays in English.",
  },
};

export function friendlyStageIntro(
  kind: string,
  lang: UiLang
): string {
  const map: Record<string, { en: string; te: string }> = {
    initial: {
      en: "Let’s see what you already know.",
      te: "మీకు ఇప్పటికే ఏమి తెలుసో చూద్దాం.",
    },
    telugu_equivalent: {
      en: "Let’s try the same question in Telugu.",
      te: "ఇదే ప్రశ్నను తెలుగులో ప్రయత్నిద్దాం.",
    },
    english_equivalent: {
      en: "Let’s try the same question in clear English.",
      te: "ఇదే ప్రశ్నను సులభమైన ఇంగ్లీష్‌లో ప్రయత్నిద్దాం.",
    },
    simplified_wording: {
      en: "Let’s read a shorter, simpler version.",
      te: "దీనిని చిన్నగా, సులభంగా చదువుదాం.",
    },
    vocabulary_support: {
      en: "Some of these words can be confusing. Let’s look at their meanings and try again.",
      te: "కొన్ని పదాలు గందరగోళంగా ఉండవచ్చు. వాటి అర్థాలు చూసి మళ్ళీ ప్రయత్నిద్దాం.",
    },
    diagram_representation: {
      en: "Let’s look at the picture together.",
      te: "ఈ చిత్రాన్ని కలిసి చూద్దాం.",
    },
    math_prerequisite: {
      en: "Let’s try a small calculation.",
      te: "ఒక చిన్న లెక్క చేసి చూద్దాం.",
    },
    concept_prerequisite: {
      en: "Let’s quickly revisit something you may already know.",
      te: "మీకు ఇప్పటికే తెలిసిన చిన్న విషయాన్ని మరోసారి చూద్దాం.",
    },
    interpretation_check: {
      en: "Let’s look closely at what the question is asking.",
      te: "ప్రశ్న ఏమి అడుగుతుందో నిదానంగా చూద్దాం.",
    },
    fresh_transfer: {
      en: "Ready to try one on your own?",
      te: "మీరే స్వయంగా ఒక ప్రశ్న ప్రయత్నించడానికి సిద్ధమా?",
    },
  };
  const entry = map[kind] ?? map.initial;
  if (lang === "te") return entry.te;
  if (lang === "bilingual") return `${entry.en} · ${entry.te}`;
  return entry.en;
}
