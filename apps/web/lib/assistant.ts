type Copy = [string, string, string];

export const topics = {
  workflow: [
    {
      name: ["Share a card", "कार्ड साझा करें", "कार्ड शेअर करा"],
      cues: ["share", "send", "qr", "साझा", "शेअर", "पाठव"],
      answer: [
        "Review the note, approve the card, then create a share link. The next teacher can use the link or six-character code.",
        "नोट जाँचें, कार्ड मंज़ूर करें और लिंक बनाएँ। अगले शिक्षक लिंक या छह अक्षरों का कोड इस्तेमाल कर सकते हैं।",
        "नोंद तपासून कार्ड मंजूर करा आणि लिंक तयार करा. पुढील शिक्षक लिंक किंवा सहा अक्षरांचा कोड वापरू शकतात.",
      ],
      link: "/dashboard",
    },
    {
      name: ["Record offline", "ऑफ़लाइन रिकॉर्ड करें", "ऑफलाइन नोंद करा"],
      cues: ["offline", "record", "voice", "ऑफ़लाइन", "ऑफलाइन", "रिकॉर्ड", "ध्वनी"],
      answer: [
        "Open New handover while connected at least once. When offline, save a voice or typed note on the device. It syncs when the app is online again.",
        "पहली बार इंटरनेट के साथ नया कार्ड खोलें। ऑफ़लाइन होने पर रिकॉर्डिंग या लिखा नोट डिवाइस पर सहेजें। ऐप ऑनलाइन होने पर नोट सिंक होगा।",
        "पहिल्यांदा इंटरनेट असताना नवीन हस्तांतरण उघडा. ऑफलाइन असताना ध्वनी किंवा मजकूर नोंद उपकरणावर जतन करा. अॅप ऑनलाइन झाल्यावर नोंद सिंक होईल.",
      ],
      link: "/handover/new",
    },
    {
      name: ["Open a received card", "मिला कार्ड खोलें", "मिळालेले कार्ड उघडा"],
      cues: ["open", "scan", "code", "खोल", "स्कैन", "उघड", "कोड"],
      answer: [
        "Open the scanner page to scan the QR or enter a card code. A current share link opens the same card directly.",
        "स्कैन पेज पर QR स्कैन करें या कार्ड कोड डालें। सक्रिय लिंक से वही कार्ड सीधे खुलता है।",
        "स्कॅन पानावर QR स्कॅन करा किंवा कार्ड कोड टाका. सक्रिय लिंकने तेच कार्ड थेट उघडते.",
      ],
      link: "/scan",
    },
    {
      name: ["Consent and privacy", "सहमति और गोपनीयता", "संमती आणि गोपनीयता"],
      cues: ["consent", "privacy", "delete", "सहमति", "गोपनीय", "संमती", "परवानगी"],
      answer: [
        "Record guardian consent before creating a handover. Withdrawing consent blocks sharing. A teacher can manage consent and data from the child’s profile.",
        "कार्ड बनाने से पहले अभिभावक की सहमति दर्ज करें। सहमति वापस लेने पर साझा करना बंद होता है। शिक्षक बच्चे की प्रोफ़ाइल से सहमति और डेटा संभाल सकते हैं।",
        "हस्तांतरण तयार करण्यापूर्वी पालकांची संमती नोंदवा. संमती मागे घेतल्यावर शेअरिंग बंद होते. शिक्षक मुलाच्या प्रोफाइलमधून संमती आणि माहिती सांभाळू शकतात.",
      ],
      link: "/privacy",
    },
  ],
  classroom: [
    {
      name: ["First-day activity", "पहले दिन की गतिविधि", "पहिल्या दिवसाची कृती"],
      cues: ["first day", "activity", "start", "गतिविधि", "कृती", "पहिल"],
      answer: [
        "Start with a short, low-pressure activity. For example, put five familiar objects on a table and invite the learner to count or group them. Try the suggested activity on the receiving card when one is available.",
        "कम दबाव वाली छोटी गतिविधि से शुरू करें। जैसे, मेज़ पर पाँच परिचित वस्तुएँ रखकर गिनने या समूह बनाने को कहें। कार्ड में सुझाई गई गतिविधि हो तो उसे आज़माएँ।",
        "दडपण न आणणाऱ्या छोट्या कृतीने सुरुवात करा. उदा., टेबलावर पाच ओळखीच्या वस्तू ठेवून मोजायला किंवा गट करायला सांगा. कार्डवर सुचवलेली कृती असल्यास ती करून पाहा.",
      ],
    },
    {
      name: ["Write a useful observation", "उपयोगी अवलोकन लिखें", "उपयुक्त निरीक्षण लिहा"],
      cues: ["observation", "example", "write", "अवलोकन", "निरीक्षण", "उदाहरण"],
      answer: [
        "Name the activity and what you saw. Example: “Counted five objects independently. Needed a prompt to group them in pairs. We haven’t tried subtraction yet.”",
        "गतिविधि और अपना अवलोकन लिखें। उदाहरण: “पाँच वस्तुएँ खुद गिनीं। जोड़े बनाने में संकेत चाहिए था। घटाव अभी नहीं आज़माया।”",
        "कृती आणि निरीक्षण लिहा. उदा., “पाच वस्तू स्वतः मोजल्या. जोड्या करण्यासाठी सूचना लागली. वजाबाकी अजून करून पाहिली नाही.”",
      ],
    },
    {
      name: ["Understand card statuses", "कार्ड की स्थितियाँ समझें", "कार्डवरील स्थिती समजून घ्या"],
      cues: ["status", "assessed", "tried", "help", "स्थिति", "मदद", "स्थिती", "मदत"],
      answer: [
        "Independent means the teacher observed the activity without help. With help means support was used. Not tried yet means there is no assessment for that activity.",
        "स्वतंत्र का अर्थ है कि गतिविधि बिना मदद देखी गई। मदद से का अर्थ है कि सहारा दिया गया। अभी नहीं आज़माया का अर्थ है कि उस गतिविधि का आकलन नहीं हुआ।",
        "स्वतंत्र म्हणजे कृती मदतीशिवाय करताना दिसली. मदतीने म्हणजे आधार दिला. अजून करून पाहिले नाही म्हणजे त्या कृतीचे मूल्यमापन झालेले नाही.",
      ],
    },
  ],
} satisfies Record<string, { name: Copy; cues: string[]; answer: Copy; link?: string }[]>;

export type AssistantMode = keyof typeof topics;
export type Topic = { name: Copy; cues: string[]; answer: Copy; link?: string };

export function findTopic(mode: AssistantMode, question: string): Topic | undefined {
  const input = question.normalize("NFC").toLowerCase();
  const matches = (topics[mode] as Topic[]).map((topic) => ({
    topic,
    score: topic.cues.reduce(
      (score, cue) => score + (input.includes(cue.normalize("NFC")) ? cue.length : 0),
      0,
    ),
  }));
  return matches.sort((a, b) => b.score - a.score).find(({ score }) => score > 0)?.topic;
}
