// Public website copy. Product names, release status and support routing come
// from the mobile catalog. Keep these independent practice examples local.
const safety = "https://www.foodsafety.gov/keep-food-safe/4-steps-to-food-safety";
const rules = "https://www.ecfr.gov/current/title-14/chapter-I/subchapter-F/part-107/subpart-B/section-107.51";
const pilot = "https://www.faa.gov/uas/commercial_operators/become_a_drone_pilot";

export const subjects = {
  servsafe: {
    theme: "kitchen",
    category: "Food safety",
    tagline: "Short quizzes and timed practice",
    headline: ["Ten questions.", "One break."],
    lead: "Studying for the ServSafe® exam? Take a 10‑question quiz on your iPhone, then go back over the ones you missed.",
    scene: "Think like a chef.",
    alt: "A chef checks a food thermometer beside a roast chicken.",
    modes: ["Quick quizzes", "Missed questions", "Exam simulation"],
    tips: [
      ["What can I do on a short break?", "Try the Question of the Day or start a 10‑question quiz. Save any questions you want to revisit after your shift."],
      ["How do I practice under time pressure?", "Choose Exam Simulation, set aside a stretch of uninterrupted time, and review your results by topic when you finish."],
    ],
    questions: [
      {
        prompt: "You just cut raw chicken. Which board should you use for lettuce?",
        choices: ["The same board, wiped dry", "A separate clean board", "The same board, rinsed briefly", "The other side of the same board"], correct: 1,
        explanation: "Use separate cutting boards for raw poultry and ready-to-eat produce. Raw chicken juices can carry germs onto the lettuce.",
        url: safety, reference: "FoodSafety.gov · Separate foods",
      },
      {
        prompt: "How should you wash a whole tomato before slicing it?",
        choices: ["Under running water", "With dish soap", "In a bowl of soapy water", "With a dry towel only"], correct: 0,
        explanation: "Rinse produce under running water before cutting it. Soap can leave residue on the food.",
        url: safety, reference: "FoodSafety.gov · Washing produce",
      },
    ],
  },
  "faa-107": {
    theme: "flight",
    category: "Drone pilot",
    tagline: "Airspace, charts and flight rules",
    headline: ["Before you fly,", "test yourself."],
    lead: "Preparing for the FAA Part 107 knowledge test? Review airspace charts, check flight rules and try a timed practice test.",
    scene: "Think like a pilot.",
    alt: "A remote pilot follows a quadcopter in flight above the mountains.",
    modes: ["Quick quizzes", "Chart review", "Exam simulation"],
    tips: [
      ["What can I practice here?", "The three sample questions cover runway numbers, visibility and ground speed. Each explanation links to the rule or FAA guidance behind it."],
      ["Does the app issue a pilot certificate?", "No. This is an independent study tool. The FAA sets the requirements for earning and maintaining a Remote Pilot Certificate.", "Read the FAA guide", pilot],
    ],
    questions: [
      {
        prompt: "Under standard Part 107 rules, what’s the minimum flight visibility at the control station?",
        choices: ["1 statute mile", "2 statute miles", "3 statute miles", "5 statute miles"], correct: 2,
        explanation: "Without a waiver, flight visibility must be at least 3 statute miles, measured from the control station.",
        url: rules, reference: "14 CFR § 107.51(c)",
      },
      {
        prompt: "What’s the maximum ground speed for a small drone under Part 107 without a waiver?",
        choices: ["87 knots", "60 knots", "100 knots", "120 knots"], correct: 0,
        explanation: "The limit is 87 knots, equivalent to 100 miles per hour. The rule refers to ground speed.",
        url: rules, reference: "14 CFR § 107.51(a)",
      },
    ],
  },
};
