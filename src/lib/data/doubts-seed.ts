import type { DoubtItem } from "@/types/domain";

/**
 * Sample classroom doubts for Doubt Commons demo mode.
 * Clearly tagged with isSample = true so they are never presented as fabricated real student posts.
 */
export const SEED_DOUBTS: DoubtItem[] = [
  {
    id: "doubt_sample_1",
    lessonId: "lesson_newton_2nd",
    topic: "Net Force & Friction",
    authorLearnerId: "learner_lakshmi_demo",
    anonymousToClassmates: true,
    questionText:
      "English ప్రశ్నలలో 'net force' మరియు 'applied force' ఒకటేనా? ఘర్షణ బలాన్ని ఎప్పుడు తీసివేయాలి? (Are net force and applied force the same?)",
    language: "bilingual",
    sameDoubtCount: 4,
    sameDoubtVoterIds: ["sample_1", "sample_2", "sample_3", "sample_4"],
    status: "verified",
    isSample: true,
    createdAt: "2026-12-28T09:00:00.000Z",
    answers: [
      {
        id: "ans_sample_1a",
        authorLabel: "VidyaBridge AI (Source-grounded)",
        role: "ai",
        labelKind: "ai_generated",
        language: "bilingual",
        content:
          "No — applied force is just your push (30 N). Net force (ఫలిత బలం) is the combined total after subtracting opposing forces like friction (30 − 10 = 20 N). Source: OpenStax Ch. 5 · §5.3 · p. 203.",
        createdAt: "2026-12-28T09:02:00.000Z",
      },
      {
        id: "ans_sample_1b",
        authorLabel: "Prof. Rao (Sample Verified Note)",
        role: "teacher",
        labelKind: "teacher_verified",
        language: "bilingual",
        verifiedBy: "Prof. Rao (Sample)",
        content:
          "Always sketch opposing arrows first! Applied push (నెట్టే బలం) points with motion; kinetic friction (ఘర్షణ) opposes motion, so they subtract before dividing by mass.",
        createdAt: "2026-12-28T10:15:00.000Z",
      },
    ],
  },
  {
    id: "doubt_sample_2",
    lessonId: "lesson_newton_2nd",
    topic: "Mass & Inertia",
    authorLearnerId: "learner_rahul_demo",
    anonymousToClassmates: true,
    questionText:
      "When the same 20 N pushes a loaded autorickshaw and an empty cart, why doesn't the heavier vehicle accelerate faster?",
    language: "en",
    sameDoubtCount: 3,
    sameDoubtVoterIds: ["sample_1", "sample_2", "sample_3"],
    status: "open",
    isSample: true,
    createdAt: "2026-12-28T11:30:00.000Z",
    answers: [
      {
        id: "ans_sample_2a",
        authorLabel: "Classmate (Sample)",
        role: "student",
        labelKind: "community_answer",
        language: "en",
        content:
          "Because mass is in the denominator of a = F_net / m. More mass means more inertia resisting change, so acceleration drops.",
        createdAt: "2026-12-28T12:00:00.000Z",
      },
    ],
  },
  {
    id: "doubt_sample_3",
    lessonId: "lesson_newton_3rd",
    topic: "Action-Reaction",
    authorLearnerId: "learner_priya_demo",
    anonymousToClassmates: true,
    questionText:
      "చర్య మరియు ప్రతిచర్య బలాలు సమానం మరియు వ్యతిరేకం అయితే, వస్తువులు అసలు ఎందుకు కదులుతాయి?",
    language: "te",
    sameDoubtCount: 2,
    sameDoubtVoterIds: ["sample_1", "sample_2"],
    status: "open",
    isSample: true,
    createdAt: "2026-12-28T14:20:00.000Z",
    answers: [
      {
        id: "ans_sample_3a",
        authorLabel: "VidyaBridge AI (Source-grounded)",
        role: "ai",
        labelKind: "ai_generated",
        language: "bilingual",
        content:
          "అవి రెండు వేర్వేరు వస్తువులపై పనిచేస్తాయి కాబట్టి ఒకే వస్తువుపై రద్దు కావు. (They act on two different objects, so they never cancel on a single free-body diagram.) [OpenStax Ch. 5 · §5.5 · p. 209]",
        createdAt: "2026-12-28T14:22:00.000Z",
      },
    ],
  },
];
