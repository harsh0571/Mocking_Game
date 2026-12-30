import type {
  AutopsyProfile,
  CrowdBreakdownItem,
  FlawDiagnosis,
  FlawKey,
  FlawProfile,
  FoldbackStory,
  PlayerArchetype,
  PsychologicalTraits,
  RecordedDecision,
  StoryScene,
} from "@/types/story";
import { HIDDEN_TIMEOUT_CHOICE_ID } from "@/types/story";
import aiWeddingOfficiantData from "./stories/aiWeddingOfficiant.json";
import notesAppPromotionReviewData from "./stories/notesAppPromotionReview.json";
import voiceNoteGroupChatData from "./stories/voiceNoteGroupChat.json";

export const INITIAL_FLAW_PROFILE: FlawProfile = {
  cowardly: 0,
  reckless: 0,
  chaotic: 0,
  paralyzed: 0,
};

export const INITIAL_NARRATOR_PATIENCE = 100;
export const PATIENCE_DROP_NORMAL = 10;
export const PATIENCE_DROP_TIMEOUT = 25;

export const FLAW_DIAGNOSES: Record<FlawKey, FlawDiagnosis> = {
  cowardly: {
    flaw: "cowardly",
    diagnosisCode: "DX-102-CWD",
    diagnosisTitle: "Weaponized Spinelessness",
    subtitle: "Survived strictly by hiding behind interns, NDAs, and clean exits.",
    clinicalSummary:
      "When the oxygen dipped, subject executed a textbook sprint toward self-preservation while leaving ethics pinned beneath the vault door.",
    fatalFlaw: "Knows the exact dollar price of their own principles down to the cent.",
    prescription: "Stand your ground during one mildly awkward Zoom call this week.",
    roastQuote: "At least your betrayal had crisp posture and decent lighting.",
    accentColor: "#10b981",
    ending_image_url: "/assets/the-billionaires-panic-room/ending-cowardly.webp",
    verdict_audio_url: "/assets/the-billionaires-panic-room/ending-cowardly.mp3",
  },
  reckless: {
    flaw: "reckless",
    diagnosisCode: "DX-514-RCK",
    diagnosisTitle: "Impulsive Adrenaline Idiot",
    subtitle: "Pressed the glowing red button before the narrator finished the sentence.",
    clinicalSummary:
      "Subject demonstrates zero respect for structural engineering, legal counsel, or lung capacity. Operates entirely on vibes and poor risk modeling.",
    fatalFlaw: "Confuses sheer velocity with actual competence.",
    prescription: "Read the warning label at least once before licking the battery.",
    roastQuote: "You treated a hostage crisis like an unreviewed Friday deploy.",
    accentColor: "#f59e0b",
    ending_image_url: "/assets/the-billionaires-panic-room/ending-reckless.webp",
    verdict_audio_url: "/assets/the-billionaires-panic-room/ending-reckless.mp3",
  },
  chaotic: {
    flaw: "chaotic",
    diagnosisCode: "DX-777-CHS",
    diagnosisTitle: "Pyromaniac with 5G",
    subtitle: "Saw a ticking bomb and asked if it had a livestream angle.",
    clinicalSummary:
      "Subject actively rejects tidy resolutions, preferring maximum collateral drama, viral humiliation, and uninsurable plot twists.",
    fatalFlaw: "Pushes the sabotaged button purely to verify the narrator isn't bluffing.",
    prescription: "Hand your phone to a trusted adult whenever a helicopter is visible.",
    roastQuote: "You left the bunker in worse shape than the global economy.",
    accentColor: "#f43f5e",
    ending_image_url: "/assets/the-billionaires-panic-room/ending-chaotic.webp",
    verdict_audio_url: "/assets/the-billionaires-panic-room/ending-chaotic.mp3",
  },
  paralyzed: {
    flaw: "paralyzed",
    diagnosisCode: "DX-404-PRZ",
    diagnosisTitle: "Human Loading Spinner",
    subtitle: "Buffer wheel of a human being. Even the timer got bored waiting.",
    clinicalSummary:
      "Subject consistently stalled out under modest time pressure, surrendering to the timer and draining the narrator's last shred of patience.",
    fatalFlaw: "Requires a 45-minute committee meeting to pick a lunch burrito.",
    prescription: "Practice flipping a coin without appealing the result twice.",
    roastQuote: "Your survival instincts are stuck on 'Checking for updates...'",
    accentColor: "#a855f7",
    ending_image_url: "/assets/the-billionaires-panic-room/ending-paralyzed.webp",
    verdict_audio_url: "/assets/the-billionaires-panic-room/ending-paralyzed.mp3",
  },
};

export const MOCK_STORY_ID = "00000000-0000-4000-8000-000000000001";
export const MOCK_STORY_SLUG = "the-billionaires-panic-room";

export const MOCK_STORY: FoldbackStory = {
  id: MOCK_STORY_ID,
  slug: MOCK_STORY_SLUG,
  episodeNumber: 1,
  title: "The Billionaire's Panic Room",
  tagline: "Three minutes of oxygen. Two massive egos. One live camera.",
  synopsis:
    "As an underpaid Chief Vibes Officer, you get accidentally sealed inside a tech founder's titanium bunker with him, his tax-deductible panic espresso machine, and a ticking air gauge. Every choice bends the room—and exposes your moral bankruptcy.",
  intro_context:
    "Okay, pause everything — let me catch you up before this goes completely off the rails. You stayed late at work trying to look important, and somehow got locked inside a fourteen-billion-dollar panic room with your unhinged boss, Marcus. The retinal scanner died because he cried over a bad blog post, the oxygen is already dropping, and there is a live camera pointed right at your face. Here is what we are doing now: three brutal rounds, eight seconds per call, and if you choke — I am roasting you mercilessly. Ready? Let's get into it.",
  intro_audio_url: "/assets/the-billionaires-panic-room/intro.mp3",
  publishDate: "2026-12-22",
  status: "published",
  difficulty: "brutal",
  estimatedSeconds: 120,
  narratorPersona: "The Forensic Cynic",
  narratorVoice: "en-US-Ava:DragonHDLatestNeural",
  contentWarning: "Contains mild existential dread, billionaire breathwork, and aggressive button dodging.",
  coverImageUrl: "/assets/the-billionaires-panic-room/scene-1.webp",
  entrySceneId: "scene-1",
  scenes: [
    {
      id: "scene-1",
      sceneNumber: 1,
      title: "The Biometric Lockout",
      location: "Sub-Basement B4 · Titanium Panic Lounge",
      timestampLabel: "02:47 AM · O₂ AT 38%",
      narratorMood: "smug",
      imageUrl: "/assets/the-billionaires-panic-room/scene-1.webp",
      audioUrl: "/assets/the-billionaires-panic-room/scene-1-narration.mp3",
      narration_audio_url: "/assets/the-billionaires-panic-room/scene-1-narration.mp3",
      options_audio_url: "/assets/the-billionaires-panic-room/scene-1-options.mp3",
      visualTheme: {
        gradientFrom: "#18181b",
        gradientVia: "#271419",
        gradientTo: "#09090b",
        accentHex: "#f43f5e",
        svgMotif: "vault",
        captionTag: "SECTOR B4 · AIRLOCK SEALED",
      },
      narration: [
        "Congrats. You worked late to 'disrupt lunch,' and now the founder's retinal scanner failed because he cried over a negative Substack post.",
        "The tungsten vault door is sealed. The air scrubber is blinking amber. And Marcus Sterling—net worth $14B—is currently trying to negotiate with a smart thermostat using growth-hacking jargon.",
        "A red override console just woke up beside you. You have eight seconds before the panic room auto-locks into 'Heritage Preservation Mode.'",
      ],
      prompt: "The bunker is humming and Marcus is hyperventilating. What do you hit first?",
      timerSeconds: 8,
      timer_seconds: 8,
      ui_sabotage: "dodge_button",
      heckle_toast: "Tick-tock, Einstein... the oxygen isn't billing hourly.",
      choices: [
        {
          id: "s1-fix-scrubber",
          label: "Reroute the oxygen scrubber",
          subtext: "Try to be the competent adult in a room of toddlers.",
          archetype: "martyr",
          flaw: "reckless",
          flaw_delta: { reckless: 25 },
          sabotage: {
            type: "fleeing",
            tauntText: "Competence isn't in your job description!",
            maxDodges: 2,
          },
          traits: {
            survival: 22,
            morality: 20,
            ego: -5,
            panic: 5,
            delusion: -10,
          },
          roastTitle: "Ah, The Unpaid Firefighter",
          roastResponse:
            "You heroically shoved past a billionaire to do basic HVAC maintenance. The scrubber coughed out dusty mint air—and Marcus immediately claimed your fix as 'his intuition.' Enjoy the equity you'll never vest.",
          consequenceSnippet:
            "The scrubber buys you six minutes—just enough time for Marcus to panic-open the maintenance hatch straight into the glass dumbwaiter shaft.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s1-fix-scrubber.mp3",
          crowdSeedCount: 412,
          nextSceneId: "scene-2",
        },
        {
          id: "s1-blame-intern",
          label: "File a Slack blame-memo on the intern",
          subtext: "Protect your Q4 bonus before your lungs give out.",
          archetype: "schemer",
          flaw: "cowardly",
          flaw_delta: { cowardly: 25 },
          sabotage: {
            type: "guilt-swap",
            hoverLabel: "Throw a 21-year-old under the airlock",
            tauntText: "Corporate honesty filter disabled.",
          },
          traits: {
            ego: 20,
            morality: -30,
            survival: 15,
            delusion: 10,
            panic: 0,
          },
          roastTitle: "Peak Middle-Management Instinct",
          roastResponse:
            "Oxygen was literally leaking from the ceiling and your brain went straight to 'paper trail.' You sent a crisp blame thread tagging @channel. Even the AI door lock briefly paused to respect the sociopathy.",
          consequenceSnippet:
            "HR's automated pager accidentally trips the sub-floor release bolt, dropping both of you straight into the glass dumbwaiter shaft.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s1-blame-intern.mp3",
          crowdSeedCount: 289,
          nextSceneId: "scene-2",
        },
        {
          id: "s1-read-memoir",
          label: "Read Marcus's memoir aloud to soothe him",
          subtext: "Chapter 4: 'Sleep Is for People Who Hate Winning.'",
          archetype: "narcissist",
          flaw: "chaotic",
          flaw_delta: { chaotic: 25 },
          sabotage: {
            type: "tremble",
            tauntText: "Even this button is physically cringing.",
          },
          traits: {
            delusion: 30,
            ego: 15,
            survival: -10,
            morality: -10,
            panic: 10,
          },
          roastTitle: "Hostage Stockholm Speedrun",
          roastResponse:
            "You actually read a paragraph about cold plunges while actively suffocating. Marcus wept softly, handed you a branded water bottle with zero water, and forgot his thumbprint still opens the hatch.",
          consequenceSnippet:
            "Sobbing loudly, Marcus slams his elbow against the wall panel—dumping you both down into the glass dumbwaiter shaft.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s1-read-memoir.mp3",
          crowdSeedCount: 164,
          nextSceneId: "scene-2",
        },
      ],
      timeoutOutcome: {
        id: HIDDEN_TIMEOUT_CHOICE_ID,
        fallbackChoiceId: "s1-blame-intern",
        flaw: "paralyzed",
        flaw_delta: { paralyzed: 35 },
        crowdSeedCount: 112,
        roastTitle: "TIMED OUT // Executive Paralysis",
        roastResponse:
          "You stared at three glowing buttons until your amygdala filed for PTO. The room auto-triggered its default billionaire protocol: blaming an intern via automated Slack ping and dumping you down the shaft.",
        consequenceSnippet:
          "Alarm klaxons scream as the trapdoor beneath your sneakers opens into the glass dumbwaiter shaft.",
        roastAudioUrl: "/assets/the-billionaires-panic-room/scene-1-HIDDEN_TIMEOUT.mp3",
        traits: {
          panic: 30,
          survival: -15,
          delusion: 10,
          ego: -5,
          morality: -10,
        },
      },
    },
    {
      id: "scene-2",
      sceneNumber: 2,
      title: "The Fractional Air Auction",
      location: "Glass Dumbwaiter Shaft · Floor -2",
      timestampLabel: "02:51 AM · O₂ AT 21%",
      narratorMood: "manic",
      imageUrl: "/assets/the-billionaires-panic-room/scene-2.webp",
      audioUrl: "/assets/the-billionaires-panic-room/scene-2-narration.mp3",
      narration_audio_url: "/assets/the-billionaires-panic-room/scene-2-narration.mp3",
      options_audio_url: "/assets/the-billionaires-panic-room/scene-2-options.mp3",
      visualTheme: {
        gradientFrom: "#0c1524",
        gradientVia: "#1d142c",
        gradientTo: "#09090b",
        accentHex: "#f59e0b",
        svgMotif: "elevator",
        captionTag: "SHAFT 02 · LOAD LIMIT: 1 EGO",
      },
      narration: [
        "The service elevator is jammed between the wine cellar and the cryo-spa. Weight limit flashing crimson: ONE PERSON MAXIMUM.",
        "Naturally, Marcus pulls a pristine spare oxygen canister from his Patagonia vest and whispers: 'I'll trade you thirty seconds of breath for 0.02% non-voting advisory equity.'",
        "Your phone just grabbed one fragile bar of 5G. The skylight to the rooftop terrace is four feet above your head. Choose before the cable snaps.",
      ],
      prompt: "One bar of signal, one spare air tank, and a creaking steel cable.",
      timerSeconds: 8,
      timer_seconds: 8,
      ui_sabotage: "shrink_timer",
      shrink_timer_banner:
        "Narrator override: You took forever reading Scene 1. Enjoy 4 seconds instead.",
      heckle_toast: "Wow, really savoring that existential dread, huh?",
      choices: [
        {
          id: "s2-share-air",
          label: "Split your breath evenly and hold the cable",
          subtext: "Believing karma shows up in a Series C cap table.",
          archetype: "martyr",
          flaw: "reckless",
          flaw_delta: { reckless: 25 },
          sabotage: {
            type: "fake-disabled",
            tauntText: "Decency server busy... retrying.",
          },
          traits: {
            morality: 30,
            survival: -12,
            ego: -10,
            panic: 8,
            delusion: 15,
          },
          roastTitle: "Bless Your Gullible Little Lungs",
          roastResponse:
            "You waited for a morality button to unfreeze just so you could split oxygen with a guy who bills his mom for Wi-Fi. Spoiler: he inhaled 85% of it while humming a TED Talk intro.",
          consequenceSnippet:
            "The cable finally snaps upward on counterweight—catapulting both of you right onto the flooded rooftop terrace.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s2-share-air.mp3",
          crowdSeedCount: 238,
          nextSceneId: "scene-3",
        },
        {
          id: "s2-livetweet",
          label: "Post a viral thread from inside the shaft",
          subtext: "If you're going down, at least fix your follower ratio.",
          archetype: "chaos",
          flaw: "chaotic",
          flaw_delta: { chaotic: 25 },
          sabotage: {
            type: "shrinking",
            tauntText: "Attention span shrinking...",
          },
          traits: {
            ego: 25,
            delusion: 25,
            panic: 5,
            morality: -10,
            survival: 5,
          },
          roastTitle: "Certified Clout Necromancer",
          roastResponse:
            "You typed '1/7 Here's what almost dying taught me about B2B SaaS' while dangling over a concrete abyss. The thread hit 400k views in twelve seconds and summoned three news helicopters—none carrying paramedics.",
          consequenceSnippet:
            "Searchlights pierce the glass ceiling as rooftop rescuers yank the hatch wide open directly onto the press terrace.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s2-livetweet.mp3",
          crowdSeedCount: 519,
          nextSceneId: "scene-3",
        },
        {
          id: "s2-cut-alone",
          label: "Kick the ladder loose and ride up solo",
          subtext: "Minimum viable survival.",
          archetype: "coward",
          flaw: "cowardly",
          flaw_delta: { cowardly: 25 },
          sabotage: {
            type: "bait-glitch",
            tauntText: "Totally ethical green button! Definitely!",
          },
          traits: {
            survival: 28,
            morality: -35,
            ego: 12,
            panic: 15,
            delusion: -5,
          },
          roastTitle: "Look How Fast You Clicked That",
          roastResponse:
            "Didn't even blink. You launched yourself upward with the grace of a startled raccoon. Unfortunately, Marcus grabbed your ankle like a haunted spreadsheet and rode the roof hatch up with you.",
          consequenceSnippet:
            "The dumbwaiter blasts through the rooftop skylight, depositing both of you directly into a live helicopter spotlight.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s2-cut-alone.mp3",
          crowdSeedCount: 344,
          nextSceneId: "scene-3",
        },
      ],
      timeoutOutcome: {
        id: HIDDEN_TIMEOUT_CHOICE_ID,
        fallbackChoiceId: "s2-livetweet",
        flaw: "paralyzed",
        flaw_delta: { paralyzed: 35 },
        crowdSeedCount: 184,
        roastTitle: "TIMED OUT // Too Slow for Gravity",
        roastResponse:
          "You froze mid-panic while your thumb accidentally mashed 'GO LIVE' on your pocket screen. Half a million strangers watched you wheeze at a ceiling vent while Marcus pitched a meditation app.",
        consequenceSnippet:
          "The viral stream summons a swarm of news choppers that pry open the skylight onto the rooftop terrace.",
        roastAudioUrl: "/assets/the-billionaires-panic-room/scene-2-HIDDEN_TIMEOUT.mp3",
        traits: {
          panic: 30,
          delusion: 15,
          survival: -10,
          ego: 5,
          morality: -5,
        },
      },
    },
    {
      id: "scene-3",
      sceneNumber: 3,
      title: "The Rescue Livestream",
      location: "Penthouse Helipad · 4.2M Live Viewers",
      timestampLabel: "02:56 AM · MARKETS OPEN IN 6H",
      narratorMood: "clinical",
      imageUrl: "/assets/the-billionaires-panic-room/scene-3.webp",
      audioUrl: "/assets/the-billionaires-panic-room/scene-3-narration.mp3",
      narration_audio_url: "/assets/the-billionaires-panic-room/scene-3-narration.mp3",
      options_audio_url: "/assets/the-billionaires-panic-room/scene-3-options.mp3",
      visualTheme: {
        gradientFrom: "#1c1218",
        gradientVia: "#111827",
        gradientTo: "#09090b",
        accentHex: "#38bdf8",
        svgMotif: "livestream",
        captionTag: "ON AIR · 4,218,904 WATCHING",
      },
      narration: [
        "Fresh air finally hits your lungs—and immediately gets replaced by camera flashes. A rescue reporter shoves a boom mic straight into your nostrils.",
        "Behind her, Marcus is holding a wet napkin that reads: '$40M NDA + DENTAL.' Stock futures are already trembling on the jumbo screen across the street.",
        "The world wants one soundbite. The narrator wants your dignity. Eight seconds left—make it unforgettable.",
      ],
      prompt: "Four million viewers are watching. What's your closing statement?",
      timerSeconds: 8,
      timer_seconds: 8,
      ui_sabotage: "fake_edit",
      fake_edit_label:
        "Beg 4M viewers to buy my ugly panic-room JPEG for therapy money",
      heckle_toast: "Four million people are watching you sweat into a boom mic...",
      choices: [
        {
          id: "s3-truth",
          label: "Confess everything live on air",
          subtext: "Torch the brand, keep a sliver of your soul.",
          archetype: "chaos",
          flaw: "reckless",
          flaw_delta: { reckless: 30 },
          sabotage: {
            type: "fleeing",
            tauntText: "PR lawyers are dragging this button away!",
            maxDodges: 2,
          },
          traits: {
            morality: 35,
            ego: 10,
            survival: -20,
            delusion: -10,
            panic: 5,
          },
          roastTitle: "Scorched Earth Icon",
          roastResponse:
            "You looked straight down the lens and exposed the thermostat, the intern email, and the counterfeit water bottle. Stocks crashed 18% before sunrise. You're unemployable in three states—and wildly popular in every group chat.",
          consequenceSnippet:
            "The helicopter pulls back as your mic drops onto the concrete. Your Psychological Autopsy is ready for filing.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s3-truth.mp3",
          crowdSeedCount: 604,
          nextSceneId: null,
        },
        {
          id: "s3-nft",
          label: "Announce a 'Panic Room Wellness' coin",
          subtext: "Turn near-death trauma into a quarterly KPI.",
          archetype: "narcissist",
          flaw: "chaotic",
          flaw_delta: { chaotic: 30 },
          sabotage: {
            type: "guilt-swap",
            hoverLabel: "Scam your future therapy bill right now",
            tauntText: "Grift translator active.",
          },
          traits: {
            ego: 35,
            delusion: 35,
            morality: -30,
            survival: 15,
            panic: -5,
          },
          roastTitle: "We Have Lost You to the Valley",
          roastResponse:
            "You whispered the words 'minting exclusive O₂ memories' into a live broadcast microphone. Somehow the token sold out in 90 seconds. The FBI and Forbes both sent you a friend request.",
          consequenceSnippet:
            "Confetti from nowhere explodes across the helipad. Your Psychological Autopsy is now being framed in shame.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s3-nft.mp3",
          crowdSeedCount: 271,
          nextSceneId: null,
        },
        {
          id: "s3-hush-money",
          label: "Smile and take the $40M hush napkin",
          subtext: "Principles don't cover Manhattan rent.",
          archetype: "coward",
          flaw: "cowardly",
          flaw_delta: { cowardly: 30 },
          sabotage: {
            type: "tremble",
            tauntText: "Your conscience is vibrating like a cheap phone.",
          },
          traits: {
            survival: 35,
            morality: -35,
            ego: 10,
            delusion: 5,
            panic: -10,
          },
          roastTitle: "Sellout of the Fiscal Year",
          roastResponse:
            "You praised the panic room's 'cozy acoustics,' hugged Marcus like a hostage golden retriever, and pocketed the napkin. At least your moral collapse comes with a phenomenal view of the ocean.",
          consequenceSnippet:
            "The cameras dim as a black SUV idles beside the exit gate. Your Psychological Autopsy is sealed for posterity.",
          roastAudioUrl: "/assets/the-billionaires-panic-room/s3-hush-money.mp3",
          crowdSeedCount: 488,
          nextSceneId: null,
        },
      ],
      timeoutOutcome: {
        id: HIDDEN_TIMEOUT_CHOICE_ID,
        fallbackChoiceId: "s3-hush-money",
        flaw: "paralyzed",
        flaw_delta: { paralyzed: 35 },
        crowdSeedCount: 146,
        roastTitle: "TIMED OUT // Dead Air Champion",
        roastResponse:
          "Four million viewers watched you open your mouth, blink twice, and emit a single dry cough. Marcus smoothly jumped in front of the lens, thanked you for 'your quiet sacrifice,' and handed you a gift card instead of cash.",
        consequenceSnippet:
          "The broadcast cuts to a car commercial. Your Psychological Autopsy has been dispatched to your therapist.",
        roastAudioUrl: "/assets/the-billionaires-panic-room/scene-3-HIDDEN_TIMEOUT.mp3",
        traits: {
          panic: 25,
          ego: -15,
          survival: 5,
          morality: -10,
          delusion: 15,
        },
      },
    },
  ],
  autopsyProfiles: {
    martyr: {
      archetype: "martyr",
      diagnosisCode: "DX-409-MTR",
      diagnosisTitle: "Chronic Unpaid Messiah",
      subtitle: "Will hold the elevator door while the building collapses.",
      clinicalSummary:
        "Subject consistently prioritized fixing someone else's disaster over preserving their own dignity or spinal fluid. Repeatedly mistakes burnout for virtue.",
      fatalFlaw: "Apologizes to inanimate doors after bumping into them.",
      prescription: "Mute Slack after 6 PM and stop fixing printers for people who own yachts.",
      roastQuote: "You fought for survival like someone trying to earn a gold star from HR.",
      accentColor: "#38bdf8",
    },
    schemer: {
      archetype: "schemer",
      diagnosisCode: "DX-204-SCH",
      diagnosisTitle: "Tactical Spreadsheet Sociopath",
      subtitle: "Already drafted the post-mortem blaming you before you finished reading.",
      clinicalSummary:
        "In a life-or-death crisis, subject reached first for leverage, paper trails, and plausible deniability. Heart rate never exceeded a brisk brunch pace.",
      fatalFlaw: "Treats human friendship as an unsecured convertible note.",
      prescription: "Experience one emotion that cannot be resolved with a CC'd email.",
      roastQuote: "You didn't escape the panic room—you restructured it.",
      accentColor: "#a855f7",
    },
    narcissist: {
      archetype: "narcissist",
      diagnosisCode: "DX-901-NRC",
      diagnosisTitle: "Terminal Founder-Brain",
      subtitle: "Tried to turn a lack of oxygen into a thought-leadership moment.",
      clinicalSummary:
        "Subject displayed astonishing immunity to embarrassment, viewing mortal peril primarily as an underdeveloped personal brand vertical.",
      fatalFlaw: "Refuses to cry unless a photographer confirms the lighting.",
      prescription: "Delete your podcast draft folder and stand silently near a tree for 45 minutes.",
      roastQuote: "Even your survival instincts asked for a speaking fee.",
      accentColor: "#f59e0b",
    },
    chaos: {
      archetype: "chaos",
      diagnosisCode: "DX-777-CHS",
      diagnosisTitle: "Pyromaniac with 5G",
      subtitle: "Saw a crisis, poured gasoline on it, then checked the engagement metrics.",
      clinicalSummary:
        "Subject thrives exclusively when alarms are screaming and PR teams are sweating. Zero interest in clean endings—maximum devotion to the plot twist.",
      fatalFlaw: "Pushes the red button purely to verify it isn't a bluff.",
      prescription: "Hand your phone to a trusted adult whenever a helicopter is visible.",
      roastQuote: "You left the bunker in worse condition than the global economy.",
      accentColor: "#f43f5e",
    },
    coward: {
      archetype: "coward",
      diagnosisCode: "DX-102-CWD",
      diagnosisTitle: "Pragmatic Roach Royalty",
      subtitle: "No shame, no bruises, remarkably intact bank account.",
      clinicalSummary:
        "Subject abandoned morality with Olympic velocity the moment comfort or cash appeared. Historically unpleasant to root for; statistically likely to outlive us all.",
      fatalFlaw: "Knows the exact dollar price of their own principles down to the cent.",
      prescription: "Enjoy the hush money—just don't expect anyone to invite you to the reunion.",
      roastQuote: "At least your betrayal had crisp posture and decent lighting.",
      accentColor: "#10b981",
    },
  },
  flawDiagnoses: FLAW_DIAGNOSES,
  endingImages: {
    cowardly: "/assets/the-billionaires-panic-room/ending-cowardly.webp",
    reckless: "/assets/the-billionaires-panic-room/ending-reckless.webp",
    chaotic: "/assets/the-billionaires-panic-room/ending-chaotic.webp",
    paralyzed: "/assets/the-billionaires-panic-room/ending-paralyzed.webp",
  },
  source: "mock",
};

export const AI_WEDDING_STORY: FoldbackStory =
  aiWeddingOfficiantData as unknown as FoldbackStory;

export const NOTES_APP_STORY: FoldbackStory =
  notesAppPromotionReviewData as unknown as FoldbackStory;

export const VOICE_NOTE_STORY: FoldbackStory =
  voiceNoteGroupChatData as unknown as FoldbackStory;

export const LOCAL_STORIES: FoldbackStory[] = [
  MOCK_STORY,
  AI_WEDDING_STORY,
  NOTES_APP_STORY,
  VOICE_NOTE_STORY,
];

export interface StoryLibraryCard {
  id: string;
  slug: string;
  episodeNumber: number;
  title: string;
  tagline: string;
  difficulty: FoldbackStory["difficulty"];
  estimatedSeconds: number;
  status: "playable" | "upcoming";
  publishDate: string;
  accentHex: string;
  sceneCount: number;
  coverImageUrl?: string | null;
  voiceLabel?: string;
  personaLabel?: string;
}

export const STORY_LIBRARY_CARDS: StoryLibraryCard[] = [
  {
    id: MOCK_STORY.id,
    slug: MOCK_STORY.slug,
    episodeNumber: 1,
    title: MOCK_STORY.title,
    tagline: MOCK_STORY.tagline,
    difficulty: MOCK_STORY.difficulty,
    estimatedSeconds: MOCK_STORY.estimatedSeconds,
    status: "playable",
    publishDate: MOCK_STORY.publishDate,
    accentHex: "#f43f5e",
    sceneCount: MOCK_STORY.scenes.length,
    coverImageUrl: MOCK_STORY.coverImageUrl,
  },
  {
    id: AI_WEDDING_STORY.id,
    slug: AI_WEDDING_STORY.slug,
    episodeNumber: 2,
    title: AI_WEDDING_STORY.title,
    tagline: AI_WEDDING_STORY.tagline,
    difficulty: AI_WEDDING_STORY.difficulty,
    estimatedSeconds: AI_WEDDING_STORY.estimatedSeconds,
    status: "playable",
    publishDate: AI_WEDDING_STORY.publishDate,
    accentHex: "#f59e0b",
    sceneCount: AI_WEDDING_STORY.scenes.length,
    coverImageUrl: AI_WEDDING_STORY.coverImageUrl,
    voiceLabel: "New Voice",
  },
  {
    id: NOTES_APP_STORY.id,
    slug: NOTES_APP_STORY.slug,
    episodeNumber: 3,
    title: NOTES_APP_STORY.title,
    tagline: NOTES_APP_STORY.tagline,
    difficulty: NOTES_APP_STORY.difficulty,
    estimatedSeconds: NOTES_APP_STORY.estimatedSeconds,
    status: "playable",
    publishDate: NOTES_APP_STORY.publishDate,
    accentHex: "#e11d48",
    sceneCount: NOTES_APP_STORY.scenes.length,
    coverImageUrl: NOTES_APP_STORY.coverImageUrl,
    voiceLabel: "16+ Sharp",
  },
  {
    id: VOICE_NOTE_STORY.id,
    slug: VOICE_NOTE_STORY.slug,
    episodeNumber: 4,
    title: VOICE_NOTE_STORY.title,
    tagline: VOICE_NOTE_STORY.tagline,
    difficulty: VOICE_NOTE_STORY.difficulty,
    estimatedSeconds: VOICE_NOTE_STORY.estimatedSeconds,
    status: "playable",
    publishDate: VOICE_NOTE_STORY.publishDate,
    accentHex: "#ef4444",
    sceneCount: VOICE_NOTE_STORY.scenes.length,
    coverImageUrl: VOICE_NOTE_STORY.coverImageUrl,
    voiceLabel: "18+ Raw",
  },
];

export function getStoryBySlug(slug: string): FoldbackStory | null {
  if (slug === "today") {
    return VOICE_NOTE_STORY;
  }
  return LOCAL_STORIES.find((story) => story.slug === slug) ?? null;
}

export function getStoryById(id: string): FoldbackStory | null {
  return LOCAL_STORIES.find((story) => story.id === id) ?? null;
}

export function getSceneById(
  story: FoldbackStory,
  sceneId: string
): StoryScene | undefined {
  return story.scenes.find((scene) => scene.id === sceneId);
}

/**
 * Computes normalized crowd percentages guaranteed to sum to 100%.
 */
export function computeCrowdBreakdown(
  scene: StoryScene,
  selectedChoiceId: string,
  overrides?: Record<string, number>,
  includeCurrentVote = true
): { totalVotes: number; crowd: CrowdBreakdownItem[] } {
  const isTimeout = selectedChoiceId === HIDDEN_TIMEOUT_CHOICE_ID;
  const entries = scene.choices.map((choice) => ({
    choiceId: choice.id,
    label: choice.label,
    seed: choice.crowdSeedCount,
  }));

  // Include 4th hidden timeout bucket when triggered or present in overrides
  if (isTimeout || (overrides && HIDDEN_TIMEOUT_CHOICE_ID in overrides)) {
    entries.push({
      choiceId: HIDDEN_TIMEOUT_CHOICE_ID,
      label: "Froze Solid",
      seed: scene.timeoutOutcome.crowdSeedCount ?? 120,
    });
  }

  const counts = entries.map((entry) => {
    const base = overrides?.[entry.choiceId] ?? entry.seed;
    const isSelected = entry.choiceId === selectedChoiceId;
    return {
      choiceId: entry.choiceId,
      label: entry.label,
      votes: base + (includeCurrentVote && !overrides && isSelected ? 1 : 0),
      isSelected,
    };
  });

  const totalVotes = counts.reduce((sum, item) => sum + item.votes, 0);
  if (totalVotes === 0) {
    return {
      totalVotes: 0,
      crowd: counts.map((item) => ({ ...item, percentage: 0 })),
    };
  }

  // Largest-remainder rounding so percentages always sum cleanly to 100
  const raw = counts.map((item) => (item.votes / totalVotes) * 100);
  const floored = raw.map((val) => Math.floor(val));
  let remainder = 100 - floored.reduce((a, b) => a + b, 0);

  const indicesByFraction = raw
    .map((val, idx) => ({ idx, frac: val - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < indicesByFraction.length && remainder > 0; i++) {
    floored[indicesByFraction[i].idx] += 1;
    remainder -= 1;
  }

  return {
    totalVotes,
    crowd: counts.map((item, idx) => ({
      ...item,
      percentage: floored[idx],
    })),
  };
}

export function mergeFlawProfile(
  current: FlawProfile,
  delta?: Partial<FlawProfile>
): FlawProfile {
  return {
    cowardly: current.cowardly + (delta?.cowardly ?? 0),
    reckless: current.reckless + (delta?.reckless ?? 0),
    chaotic: current.chaotic + (delta?.chaotic ?? 0),
    paralyzed: current.paralyzed + (delta?.paralyzed ?? 0),
  };
}

export function formatCrowdStatBadge(
  percentage: number,
  flaw: FlawKey,
  timedOut: boolean
): string {
  if (timedOut) {
    return percentage <= 18
      ? `Only ${percentage}% of players froze solid here`
      : `${percentage}% of players also stared blankly until 0.0s`;
  }
  if (percentage <= 22) {
    return `Only ${percentage}% of players were ${flaw} enough to pick this`;
  }
  if (percentage <= 40) {
    return `${percentage}% of players were ${flaw} enough to make this call`;
  }
  return `${percentage}% of players share your ${flaw} instincts`;
}

export function calculateFlawDiagnosis(
  flawProfile: FlawProfile,
  decisions: RecordedDecision[]
): {
  diagnosis: FlawDiagnosis;
  averageDecisionTimeMs: number;
  totalTimeouts: number;
} {
  const totalTimeouts = decisions.filter((d) => d.timedOut).length;
  const averageDecisionTimeMs =
    decisions.length > 0
      ? Math.round(
          decisions.reduce((sum, d) => sum + d.time_taken_ms, 0) /
            decisions.length
        )
      : 0;

  // Two or more timeouts cements 'paralyzed' as dominant diagnosis
  let dominant: FlawKey;
  if (totalTimeouts >= 2) {
    dominant = "paralyzed";
  } else {
    dominant = (
      Object.entries(flawProfile) as Array<[FlawKey, number]>
    ).sort((a, b) => b[1] - a[1])[0][0];
  }

  return {
    diagnosis: FLAW_DIAGNOSES[dominant],
    averageDecisionTimeMs,
    totalTimeouts,
  };
}

export function clampTrait(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export const INITIAL_TRAITS: PsychologicalTraits = {
  ego: 50,
  panic: 25,
  delusion: 40,
  morality: 55,
  survival: 50,
};

export function mergeTraits(
  current: PsychologicalTraits,
  delta: Partial<PsychologicalTraits>
): PsychologicalTraits {
  return {
    ego: clampTrait(current.ego + (delta.ego ?? 0)),
    panic: clampTrait(current.panic + (delta.panic ?? 0)),
    delusion: clampTrait(current.delusion + (delta.delusion ?? 0)),
    morality: clampTrait(current.morality + (delta.morality ?? 0)),
    survival: clampTrait(current.survival + (delta.survival ?? 0)),
  };
}

export function calculateAutopsyProfile(
  story: FoldbackStory,
  decisions: RecordedDecision[],
  traits: PsychologicalTraits
): AutopsyProfile {
  const counts: Record<PlayerArchetype, number> = {
    martyr: 0,
    schemer: 0,
    narcissist: 0,
    chaos: 0,
    coward: 0,
  };

  for (const decision of decisions) {
    // Timeouts nudge players toward coward/panic unless overridden by active choices
    counts[decision.archetype] += decision.timedOut ? 0.6 : 1;
  }

  // Subtle tie-breakers from final trait profile
  if (traits.morality >= 70) counts.martyr += 0.4;
  if (traits.delusion >= 70) counts.narcissist += 0.4;
  if (traits.panic >= 65) counts.coward += 0.3;
  if (traits.ego >= 70 && traits.morality <= 40) counts.schemer += 0.35;

  const winningArchetype = (
    Object.entries(counts) as Array<[PlayerArchetype, number]>
  ).sort((a, b) => b[1] - a[1])[0][0];

  return story.autopsyProfiles[winningArchetype];
}
